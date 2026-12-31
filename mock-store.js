(() => {
  "use strict";
  const cfg = window.OS_CLOUD;
  const client = cfg?.url && cfg.publishableKey && window.supabase
    ? supabase.createClient(cfg.url, cfg.publishableKey) : null;
  const key = (p, n) => p + "-" + n;
  let session = null, owner = "guest", runs = new Map(), active, timer;
  let message = "", storageError = false;
  const prefix = () => "english-mock:v1:" + owner + ":";
  const hint = () => storageError ? "本机存储不可用，请勿关闭页面" : message;
  const notify = detail => window.dispatchEvent(new CustomEvent("os-progress", { detail }));
  function local(id) {
    try {
      const row = JSON.parse(localStorage.getItem(prefix()+id));
      if (row?.fields && key(row.paper,row.attempt)===id) return row;
    } catch { storageError = true; }
  }
  function save(row) {
    const id = key(row.paper,row.attempt);
    runs.set(id,row);
    try { localStorage.setItem(prefix()+id, JSON.stringify(row)); }
    catch { storageError = true; }
  }
  function load() {
    runs = new Map();
    storageError = false;
    try {
      for (const k of Object.keys(localStorage)) {
        if (!k.startsWith(prefix())) continue;
        const id = k.slice(prefix().length), row = local(id);
        if (row) runs.set(id,row);
      }
    } catch { storageError = true; }
  }
  function after(a,b) {
    return !b || a[0]>b[0] || (a[0]===b[0] && a[1]>b[1]);
  }
  function schedule(delay=550) {
    if (!session) return;
    clearTimeout(timer);
    timer = setTimeout(sync,delay);
  }
  function change(paper,attempt,patch) {
    const id = key(paper,attempt);
    const row = local(id) || runs.get(id) || {paper,attempt,fields:{}};
    const fields = {...row.fields};
    for (const [k,v] of Object.entries(patch)) {
      if (fields.sent && k[0]!=="g") continue;
      if (fields[k]?.[2]===v) continue;
      const stamp = Math.max(Date.now(),(fields[k]?.[0]||0)+1);
      fields[k] = [stamp, crypto.randomUUID(), v];
    }
    save({paper,attempt,fields,dirty:true});
    message = session ? "已存本机 · 待同步" : "已保存到本机 · 访客";
    notify("status");
    schedule();
  }
  // The server owns submitted answers. Keep edits made while a request was in flight.
  function receive(remote) {
    const id = key(remote.paper,remote.attempt);
    const here = runs.get(id);
    const fields = {...remote.fields};
    let dirty = false;
    if (here?.dirty) {
      for (const [k,v] of Object.entries(here.fields)) {
        if (remote.fields.sent && k[0]!=="g") continue;
        if (after(v,fields[k])) { fields[k]=v; dirty=true; }
      }
    }
    const changed = !here || Object.keys(fields).length!==Object.keys(here.fields).length ||
      Object.entries(fields).some(([k,v])=>v[1]!==here.fields[k]?.[1]);
    if (changed || dirty!==here?.dirty) save({...remote,fields,dirty});
    return changed;
  }
  async function transfer(scope,token) {
    try {
      let changed = false;
      do {
        if (scope!==owner) return false;
        const changes = [...runs.values()].filter(r=>r.dirty).slice(0,64)
          .map(({paper,attempt,fields})=>({paper,attempt,fields}));
        const {data,error} = await client.rpc("en_mock_sync",{changes})
          .setHeader("Authorization","Bearer "+token);
        if (scope!==owner) return false;
        if (error || !Array.isArray(data)) throw error;
        for (const row of data) changed = receive(row) || changed;
        if (changed) { notify("remote"); changed=false; }
      } while ([...runs.values()].some(r=>r.dirty));
      message="已同步";
      notify("status");
      return true;
    } catch {
      if (scope===owner) {
        message = "未同步 · 联网后重试";
        notify("status");
      }
      return false;
    }
  }
  async function sync() {
    if (!session) return false;
    clearTimeout(timer);
    const scope = owner;
    if (active) {
      const ok = await active.task;
      if (scope!==owner) return false;
      if (ok && ![...runs.values()].some(r=>r.dirty)) return true;
      if (active) return active.task;
    }
    const job = { task: transfer(scope,session.access_token) };
    active=job;
    try { return await job.task; }
    finally { if (active===job) active=null; }
  }
  load();
  message="仅保存在本机 · 访客";
  window.StudyProgress = {
    client, change, sync, hasGuest:()=>false,
    get user(){return session?.user;},
    get message(){return hint();},
    list: p => [...runs.values()].filter(r=>r.paper===p).sort((a,b)=>b.attempt-a.attempt),
    fields: (p,n) => runs.get(key(p,n))?.fields || {}
  };
  if (client) {
    client.auth.onAuthStateChange((_,next)=>{
      session=next;
      const nextOwner=next?.user.id || "guest";
      if (nextOwner!==owner) {
        owner=nextOwner;
        load();
        message=session?"正在同步…":"仅保存在本机 · 访客";
        notify("account");
      }
      schedule(0);
    });
    for (const e of ["online","focus"]) window.addEventListener(e,()=>schedule(0));
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)schedule(0);});
    setInterval(()=>{if(!document.hidden && session) schedule(0);},30000);
  }
  window.addEventListener("storage",e=>{
    if(!e.key?.startsWith(prefix())) return;
    const id=e.key.slice(prefix().length), row=local(id);
    if (row) {
      runs.set(id,row);
      notify("remote");
      if (row.dirty) schedule();
    }
  });
})();
