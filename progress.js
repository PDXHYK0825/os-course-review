(() => {
  "use strict";
  // Each question has independent completion and wrong-book entries. Later actions on
  // one question never overwrite another question or clear the whole notebook.
  const english = document.body.dataset.subject === "english";
  const root = english ? "english-reading:v1:" : "os-course-review:v1:";
  const syncFunction = english ? "en_review_sync" : "os_review_sync";
  const guest = "guest";
  const config = window.OS_CLOUD || {};
  const client =
    config.url && config.publishableKey && window.supabase
      ? window.supabase.createClient(config.url, config.publishableKey)
      : null;
  let owner = guest;
  let session = null;
  let records = new Map();
  let timer;
  let activeSync = null;
  let cloudMessage = "";
  let storageWarning = false;
  const volatileRecords = new Map();
  const prefix = (scope) => root + scope + ":";
  const keyFor = (scope, slot) => prefix(scope) + slot;
  const announce = (reason) =>
    window.dispatchEvent(new CustomEvent("os-progress", { detail: reason }));

  function readScope(scope) {
    const found = new Map();
    const keyPrefix = prefix(scope);
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith(keyPrefix)) continue;
        try {
          const row = JSON.parse(localStorage.getItem(key));
          if (row && Number.isSafeInteger(row.stamp) && typeof row.slot === "string")
            found.set(row.slot, row);
        } catch {
          /* Leave a damaged entry isolated from other questions. */
        }
      }
    } catch {
      storageWarning = true;
    }
    for (const [key, row] of volatileRecords)
      if (key.startsWith(keyPrefix)) found.set(row.slot, row);
    return found;
  }
  function persist(scope, row) {
    const key = keyFor(scope, row.slot);
    try {
      localStorage.setItem(key, JSON.stringify(row));
      volatileRecords.delete(key);
    } catch {
      storageWarning = true;
      volatileRecords.set(key, row);
    }
    if (scope === owner) records.set(row.slot, row);
  }
  function order(a, b) {
    if (!b) return 1;
    if (a.stamp !== b.stamp) return a.stamp - b.stamp;
    return a.nonce === b.nonce ? 0 : a.nonce > b.nonce ? 1 : -1;
  }
  // An older tab can sync the same answer without its choice. Republish only
  // that exact revision, never a previous answer or one superseded by a reset.
  function restoreMissingChoice(row, current) {
    if (row.choice != null || current?.choice == null || order(row, current) !== 0) return false;
    persist(owner, { ...current, stamp: current.stamp + 1, nonce: uuid(), dirty: true });
    schedule();
    return true;
  }
  function uuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const h = Array.from(bytes, (n) => n.toString(16).padStart(2, "0")).join("");
    return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
  }
  function schedule(delay = 400) {
    if (!session) return;
    clearTimeout(timer);
    timer = setTimeout(sync, delay);
  }
  function mark(pairs) {
    for (const [slot, value, choice] of pairs) {
      const old = records.get(slot);
      persist(owner, {
        slot,
        value,
        choice,
        stamp: Math.max(Date.now(), (old?.stamp || 0) + 1),
        nonce: uuid(),
        dirty: true,
      });
    }
    announce("local");
    schedule();
  }
  function switchSession(next) {
    const nextOwner = next?.user.id || guest;
    const changed = nextOwner !== owner;
    session = next;
    if (changed) {
      owner = nextOwner;
      records = readScope(owner);
      cloudMessage = "";
    }
    announce(changed ? "account" : "status");
    if (next) schedule(0);
  }
  async function sync() {
    if (!client || !session) return false;
    const scope = owner;
    if (activeSync) {
      const current = activeSync;
      const ok = await current.promise;
      if (owner !== scope) return false;
      if (current.scope === scope && (!ok || ![...records.values()].some((row) => row.dirty)))
        return ok;
      return sync();
    }
    const promise = syncScope(scope).finally(() => {
      activeSync = null;
    });
    activeSync = { scope, promise };
    return promise;
  }
  async function syncScope(scope) {
    clearTimeout(timer);
    try {
      const dirty = [...records.values()].filter((row) => row.dirty);
      // The RPC applies a batch and returns one consistent view of this account.
      for (let i = 0; i < Math.max(dirty.length, 1); i += 150) {
        if (owner !== scope) return false;
        const changes = dirty
          .slice(i, i + 150)
          .map(({ slot, value, choice, stamp, nonce }) => ({ slot, value, choice, stamp, nonce }));
        // Bind the write to the account whose rows were collected. The SDK's
        // default token lookup can otherwise observe a sign-in on another tab.
        const { data, error } = await client
          .rpc(syncFunction, { changes })
          .setHeader("Authorization", "Bearer " + session.access_token);
        if (error) throw error;
        if (scope !== owner) return false;
        for (const row of data || []) {
          const current = records.get(row.slot);
          if (restoreMissingChoice(row, current)) continue;
          const cmp = order(row, current);
          if (cmp > 0 || (cmp === 0 && current.dirty)) persist(scope, { ...row, dirty: false });
        }
      }
      cloudMessage = "已同步";
      announce("remote");
      return true;
    } catch {
      if (owner === scope) {
        cloudMessage = "暂未同步，本机记录已保留。联网后可重试。";
        announce("status");
      }
      return false;
    }
  }
  function importGuest() {
    if (!session) return;
    for (const row of readScope(guest).values()) {
      // Resetting a guest round must not erase an account's completed questions.
      const guestReset = row.slot.startsWith("d:") && row.value === "0";
      if (!guestReset && order(row, records.get(row.slot)) > 0)
        persist(owner, { ...row, dirty: true });
      const key = keyFor(guest, row.slot);
      try {
        localStorage.removeItem(key);
      } catch {
        /* in-memory fallback */
      }
      volatileRecords.delete(key);
    }
    announce("remote");
    schedule(0);
  }
  records = readScope(owner);
  if (client) {
    client.auth.onAuthStateChange((_event, next) => switchSession(next));
    window.addEventListener("online", () => schedule(0));
    window.addEventListener("focus", () => schedule(0));
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) schedule(0);
    });
    setInterval(() => {
      if (session && !document.hidden) schedule(0);
    }, 45000);
  }
  let storageTimer;
  window.addEventListener("storage", ({ key, newValue }) => {
    if (!key || key.startsWith(prefix(owner))) {
      // Merge immediately so an older sync response cannot undo another tab's reset.
      if (newValue) {
        try {
          const row = JSON.parse(newValue);
          if (key !== keyFor(owner, row.slot) || !Number.isSafeInteger(row.stamp)) return;
          const current = records.get(row.slot);
          if (restoreMissingChoice(row, current)) return;
          if (order(row, current) >= 0) records.set(row.slot, row);
        } catch {
          return;
        }
      } else records = readScope(owner);
      // Only redraw once for a batch of changes.
      clearTimeout(storageTimer);
      storageTimer = setTimeout(() => {
        announce("remote");
        schedule();
      }, 30);
    }
  });
  window.StudyProgress = {
    get: (slot) => records.get(slot)?.value,
    choice: (id) => records.get("d:" + id)?.choice,
    answeredAt: (id) => records.get("d:" + id)?.stamp,
    revision: (slot) => records.get(slot)?.nonce,
    mark,
    sync,
    importGuest,
    client,
    hasGuest: () => readScope(guest).size > 0,
    get user() {
      return session?.user || null;
    },
    get message() {
      return cloudMessage;
    },
    get storageWarning() {
      return storageWarning;
    },
  };
})();
