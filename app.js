(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (text) =>
    String(text).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  const icon = (name) => '<i class="bi bi-' + name + '" aria-hidden="true"></i>';
  const state = window.StudyProgress;
  const chapters = window.OS_BANK.sort((a, b) => a.id - b.id);
  const byId = new Map();
  for (const ch of chapters) {
    ch.mc = [];
    ch.sa = [];
    for (const topic of ch.topics)
      for (const type of ["mc", "sa"]) {
        for (const entry of topic[type]) {
          const q = {
            ...entry,
            chapter: ch.id,
            type,
            topic: topic.name,
            source: entry.source || topic.source,
          };
          ch[type].push(q);
          byId.set(q.id, q);
        }
      }
    for (const type of ["mc", "sa"]) ch[type].sort((a, b) => a.p - b.p);
  }
  if (!chapters.length) {
    $("questions").textContent = "题库未能加载，请刷新页面。";
    return;
  }
  const mcAll = chapters.flatMap((ch) => ch.mc);
  const levels = ["", "重点", "常规", "拓展"];
  const pageSize = 6;
  const letter = (i) => "ABCD"[i];
  const wrong = (id) => state.get("w:" + id) === "1";
  const complete = (id) => state.get("d:" + id) === "1";
  let chapter = chapters[0],
    type = "mc",
    page = 1,
    priority = 0,
    list = [];
  let pendingScroll = null,
    navigationIntent = false,
    wrongIds = "",
    toastTimer;
  const reviewChoices = new Map(),
    expanded = new Set();
  const isBook = () => type === "wrong";
  const shown = () => list.slice((page - 1) * pageSize, page * pageSize);
  const displayedVersions = new Map();
  const resetDialog = $("reset-dialog");
  const resetForm = $("reset-form");
  function questionStatus(id) {
    if (isBook()) return "待重练";
    if (!complete(id)) return "";
    const status = wrong(id) ? "未掌握" : "已做";
    return state.choice(id) == null ? status + " · 未记录选项" : status;
  }
  function updateChoiceNote() {
    const note = $("choice-note");
    const missing = (q) => complete(q.id) && state.choice(q.id) == null;
    note.hidden = type !== "mc" || !shown().some(missing);
    if (note.hidden) return;
    const previous = chapter.mc.filter(missing);
    const last = new Date(Math.max(...previous.map((q) => state.answeredAt(q.id))));
    const time = last.toLocaleString("zh-CN", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    note.textContent =
      "本章有 " +
      previous.length +
      " 道题未记录选项（最近一次作答于 " +
      time +
      "）。直接重新选择即可保留红绿框，已做题数不变。";
  }
  function toast(msg) {
    $("notice").textContent = msg;
    $("notice").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      $("notice").hidden = true;
    }, 2600);
  }
  function markPosition(q) {
    if (q && !isBook()) state.mark([["position", q.id]]);
  }
  function readRoute() {
    if (resetDialog.open) resetDialog.close();
    clearTimeout(scrollTimer);
    manualScroll = false;
    const parts = location.hash.replace(/^#\/?/, "").split("/");
    type = parts[0] === "wrong" ? "wrong" : parts[1] === "sa" ? "sa" : "mc";
    chapter = chapters.find((c) => c.id === Number(parts[0])) || chapters[0];
    page = Math.max(1, parseInt(isBook() ? parts[1] : parts[2], 10) || 1);
    priority = [1, 2, 3].includes(Number(parts[3])) && !isBook() ? Number(parts[3]) : 0;
    reviewChoices.clear();
    expanded.clear();
    render();
    if (navigationIntent && !isBook() && !pendingScroll) markPosition(shown()[0]);
    if (pendingScroll) {
      const id = pendingScroll;
      pendingScroll = null;
      requestAnimationFrame(() =>
        document.getElementById("q-" + id)?.scrollIntoView({ block: "start" }),
      );
    } else if (navigationIntent) window.scrollTo(0, 0);
    navigationIntent = false;
    $("sidebar").classList.remove("open");
    $("menu").setAttribute("aria-expanded", "false");
  }
  function go(ch, nextType, n = 1, filter = 0, target = null) {
    navigationIntent = true;
    pendingScroll = target;
    const dest =
      nextType === "wrong"
        ? "#/wrong/" + n
        : "#/" + ch + "/" + nextType + "/" + n + (filter ? "/" + filter : "");
    if (location.hash === dest) readRoute();
    else location.hash = dest;
  }
  function updateList() {
    list = isBook()
      ? mcAll.filter((q) => wrong(q.id)).sort((a, b) => a.p - b.p || a.chapter - b.chapter)
      : chapter[type].filter((q) => !priority || priority === q.p);
    page = Math.min(page, Math.max(1, Math.ceil(list.length / pageSize)));
  }
  function sidebar() {
    updateChoiceNote();
    const done = mcAll.filter((q) => complete(q.id)).length;
    const misses = mcAll.filter((q) => wrong(q.id)).map((q) => q.id);
    wrongIds = misses.join(",");
    $("wrong-count").textContent = misses.length;
    $("percent").textContent = Math.round((done * 100) / mcAll.length) + "%";
    $("meter-fill").style.width = $("percent").textContent;
    $("progress-copy").textContent = "已完成 " + done + " / " + mcAll.length + " 题";
    $("resume").hidden = !byId.has(state.get("position"));
    $("account").innerHTML =
      icon(state.user ? "cloud-check" : "cloud-arrow-up") +
      "<span>" +
      (state.user ? "我的进度" : "同步进度") +
      "</span>";
  }
  function chapterLinks() {
    $("chapter-nav").innerHTML = chapters
      .map((ch) => {
        const active = !isBook() && ch.id === chapter.id;
        return (
          '<a class="chapter' +
          (active ? " active" : "") +
          '" href="#/' +
          ch.id +
          '/mc/1" data-ch="' +
          ch.id +
          '"' +
          (active ? ' aria-current="page"' : "") +
          '><span class="ch-num">' +
          String(ch.id).padStart(2, "0") +
          '</span><span class="ch-title">' +
          esc(ch.title) +
          "</span></a>"
        );
      })
      .join("");
    $("wrong-nav").classList.toggle("active", isBook());
  }
  function card(q, n) {
    // Retrying an item starts blank and never changes the chapter's last answer.
    const answer = isBook() ? reviewChoices.get(q.id) : state.choice(q.id);
    const checked =
      q.type === "mc" && Number.isInteger(answer) && answer >= 0 && answer < q.o.length;
    displayedVersions.set(q.id, state.revision("d:" + q.id));
    const meta =
      '<div class="cardmeta"><span class="qindex">Q ' +
      String(n).padStart(2, "0") +
      '</span><span class="badge p' +
      q.p +
      '">' +
      levels[q.p] +
      "</span>" +
      (isBook() ? "<span>第 " + q.chapter + " 章</span>" : "") +
      '<span class="done">' +
      questionStatus(q.id) +
      "</span></div>";
    const stem =
      '<h2 role="button" tabindex="0" class="stem" aria-controls="exp-' +
      q.id +
      '" aria-expanded="' +
      expanded.has(q.id) +
      '" title="双击查看题解，键盘可按回车">' +
      esc(q.q) +
      "</h2>";
    const opts =
      q.type === "mc"
        ? '<div class="options">' +
          q.o
            .map((o, i) => {
              const chosen = answer === i;
              const result = chosen ? (i === q.a ? " right" : " wrong") : "";
              return (
                '<button type="button" class="opt' +
                result +
                '" data-opt="' +
                i +
                '" aria-pressed="' +
                chosen +
                '"><span class="letter">' +
                letter(i) +
                "</span><span>" +
                esc(o) +
                "</span>" +
                (chosen ? icon(i === q.a ? "check-circle-fill" : "x-circle-fill") : "") +
                "</button>"
              );
            })
            .join("") +
          "</div>"
        : "";
    let feedback = "";
    if (checked) {
      const correct = answer === q.a;
      let message = correct ? "回答正确" : "回答错误";
      if (!correct && !isBook() && wrong(q.id)) message = "回答错误，已加入「未掌握」";
      if (!correct && isBook()) message = "回答错误，仍保留在「未掌握」";
      if (correct && !isBook() && wrong(q.id)) message = "回答正确，已在「未掌握」中";
      const guess =
        correct && !isBook() && !wrong(q.id)
          ? '<button class="secondary" type="button" data-guess>' +
            icon("journal-bookmark") +
            "蒙对了</button>"
          : "";
      feedback = '<p class="feedback" role="status">' + message + guess + "</p>";
    }
    let explanation =
      '<div class="explanation" id="exp-' +
      q.id +
      '"' +
      (expanded.has(q.id) ? "" : " hidden") +
      ">";
    explanation +=
      "<strong>" +
      (q.type === "mc" ? "正确选项 " + letter(q.a) : "参考答案") +
      "</strong><p>" +
      esc(q.e) +
      "</p><small>" +
      esc(q.topic) +
      " · " +
      esc(q.source) +
      "</small></div>";
    return (
      '<article class="qcard ' +
      q.type +
      '" data-id="' +
      q.id +
      '" id="q-' +
      q.id +
      '">' +
      meta +
      stem +
      opts +
      feedback +
      explanation +
      "</article>"
    );
  }
  function render() {
    updateList();
    sidebar();
    chapterLinks();
    $("page-title").textContent = isBook() ? "未掌握" : chapter.title;
    $("chapter-kicker").textContent = isBook()
      ? "我的练习"
      : "CHAPTER " + String(chapter.id).padStart(2, "0");
    $("hero-info").innerHTML = isBook()
      ? "<span>待重练 <b>" + list.length + "</b> 题</span><span>重做答对一次即可移出</span>"
      : "<span><b>" +
        chapter.mc.length +
        "</b> 道选择题</span><span><b>" +
        chapter.sa.length +
        "</b> 道简答题</span><span><b>" +
        chapter.topics.length +
        "</b> 组考点</span>";
    $("tabs").innerHTML = isBook()
      ? '<button class="tab active" type="button">' + icon("journal-bookmark") + "待重练</button>"
      : ["mc", "sa"]
          .map(
            (t) =>
              '<button class="tab ' +
              (t === type ? "active" : "") +
              '" data-type="' +
              t +
              '" aria-pressed="' +
              (t === type) +
              '">' +
              icon(t === "mc" ? "ui-checks" : "pencil-square") +
              (t === "mc" ? "选择题" : "简答题") +
              "</button>",
          )
          .join("");
    $("priority-label").hidden = isBook();
    $("reset-progress").hidden = type !== "mc";
    $("priority").value = String(priority);
    $("list-title").textContent = list.length
      ? "第 " +
        ((page - 1) * pageSize + 1) +
        "–" +
        Math.min(page * pageSize, list.length) +
        " 题 / 共 " +
        list.length +
        " 题"
      : "共 0 题";
    $("tip").hidden = !list.length;
    $("questions").innerHTML = list.length
      ? shown()
          .map((q, i) => card(q, (page - 1) * pageSize + i + 1))
          .join("")
      : '<div class="empty">' +
        icon("journal-check") +
        "<h2>" +
        (isBook() ? "暂无未掌握的题目" : "当前优先级暂无题目") +
        "</h2><p>" +
        (isBook()
          ? "答错的选择题和标记为「蒙对了」的题目都会收在这里。"
          : "可以切换到其他优先级继续练习。") +
        "</p></div>";
    const pages = Math.ceil(list.length / pageSize);
    $("pagination").innerHTML =
      pages <= 1
        ? ""
        : '<button class="page-btn" data-step="-1" ' +
          (page === 1 ? "disabled" : "") +
          ">" +
          icon("chevron-left") +
          "上一页</button><span>" +
          page +
          " / " +
          pages +
          '</span><button class="page-btn" data-step="1" ' +
          (page === pages ? "disabled" : "") +
          ">下一页" +
          icon("chevron-right") +
          "</button>";
    document.title = $("page-title").textContent + " · 操作系统复习题库";
  }
  function refreshCard(id, optionFocus) {
    const el = document.getElementById("q-" + id);
    if (!el) return;
    const idx = list.findIndex((q) => q.id === id);
    el.outerHTML = card(byId.get(id), idx + 1);
    if (optionFocus !== undefined)
      document
        .querySelector("#q-" + id + ' [data-opt="' + optionFocus + '"]')
        ?.focus({ preventScroll: true });
  }
  function grade(q, choice, keyboard) {
    if (isBook() && !wrong(q.id)) return;
    if (isBook()) reviewChoices.set(q.id, choice);
    const pairs = isBook()
      ? []
      : [
          ["d:" + q.id, "1", choice],
          ["position", q.id],
        ];
    if (choice !== q.a || isBook()) pairs.push(["w:" + q.id, choice === q.a ? "0" : "1"]);
    state.mark(pairs);
    refreshCard(q.id, keyboard ? choice : undefined);
    if (isBook() && choice === q.a) {
      reviewChoices.delete(q.id);
      expanded.delete(q.id);
      toast("回答正确，已移出「未掌握」");
      setTimeout(() => {
        if (isBook()) render();
      }, 650);
    }
  }
  function toggleStem(stem) {
    const el = stem.closest("[data-id]");
    const id = el.dataset.id;
    if (expanded.has(id)) expanded.delete(id);
    else expanded.add(id);
    stem.setAttribute("aria-expanded", String(expanded.has(id)));
    $("exp-" + id).hidden = !expanded.has(id);
    markPosition(byId.get(id));
    window.getSelection()?.removeAllRanges();
  }
  const questions = $("questions");
  questions.addEventListener("click", (event) => {
    const guess = event.target.closest("[data-guess]");
    if (guess && !isBook()) {
      const id = guess.closest("[data-id]").dataset.id;
      state.mark([["w:" + id, "1"]]);
      refreshCard(id);
      toast("已加入「未掌握」");
      return;
    }
    const opt = event.target.closest("[data-opt]");
    if (!opt) return;
    const q = byId.get(opt.closest("[data-id]").dataset.id);
    grade(q, Number(opt.dataset.opt), event.detail === 0);
  });
  let lastTouch = null,
    lastTouchTime = 0;
  questions.addEventListener("pointerup", (event) => {
    if (event.pointerType !== "touch") return;
    const stem = event.target.closest(".stem");
    if (!stem) {
      lastTouch = null;
      return;
    }
    const now = performance.now();
    lastTouchTime = now;
    if (
      lastTouch &&
      lastTouch.stem === stem &&
      now - lastTouch.time < 400 &&
      Math.hypot(event.clientX - lastTouch.x, event.clientY - lastTouch.y) < 35
    ) {
      toggleStem(stem);
      lastTouch = null;
    } else lastTouch = { stem, time: now, x: event.clientX, y: event.clientY };
  });
  questions.addEventListener("dblclick", (event) => {
    const stem = event.target.closest(".stem");
    if (stem && (!lastTouchTime || performance.now() - lastTouchTime > 550)) toggleStem(stem);
  });
  questions.addEventListener("keydown", (event) => {
    if (event.target.matches(".stem") && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      toggleStem(event.target);
    }
  });
  document.addEventListener("click", (event) => {
    const ch = event.target.closest("[data-ch]");
    if (ch && !event.ctrlKey && !event.metaKey) {
      event.preventDefault();
      go(Number(ch.dataset.ch), "mc");
      return;
    }
    const tab = event.target.closest("[data-type]");
    if (tab) {
      go(chapter.id, tab.dataset.type);
      return;
    }
    const step = event.target.closest("[data-step]");
    if (step) go(chapter.id, type, page + Number(step.dataset.step), priority);
  });
  $("menu").onclick = () => {
    const open = $("sidebar").classList.toggle("open");
    $("menu").setAttribute("aria-expanded", String(open));
  };
  $("wrong-nav").onclick = () => go(chapter.id, "wrong");
  $("priority").onchange = () => go(chapter.id, type, 1, Number($("priority").value));
  function describeReset() {
    const all = resetForm.elements.scope.value === "all";
    const count = (items) =>
      "已做 " + items.filter((q) => complete(q.id)).length + " / " + items.length;
    $("scope-chapter").textContent = "当前章（第 " + chapter.id + " 章）";
    $("chapter-done").textContent = count(chapter.mc);
    $("all-done").textContent = count(mcAll);
    $("reset-hint").textContent =
      "将从第 " +
      (all ? chapters[0] : chapter).id +
      " 章第 1 题重新开始，保留「未掌握」中的全部题目。" +
      (state.user ? "重置会同步到同一账号的其他设备。" : "仅重置此浏览器的访客进度。");
  }
  $("reset-progress").onclick = () => {
    resetForm.reset();
    describeReset();
    resetDialog.showModal();
  };
  resetForm.onchange = describeReset;
  $("cancel-reset").onclick = () => resetDialog.close();
  resetForm.onsubmit = (event) => {
    event.preventDefault();
    const all = resetForm.elements.scope.value === "all";
    resetDialog.close();
    // Write explicit resets even for questions last answered on another device.
    state.mark((all ? mcAll : chapter.mc).map((q) => ["d:" + q.id, "0"]));
    go((all ? chapters[0] : chapter).id, "mc");
    toast(all ? "已重置全部九章的选择题进度" : "已重置本章选择题进度");
  };
  $("resume").onclick = () => {
    const q = byId.get(state.get("position"));
    if (!q) return;
    const c = chapters.find((c) => c.id === q.chapter);
    const n = Math.floor(c[q.type].indexOf(q) / pageSize) + 1;
    go(q.chapter, q.type, n, 0, q.id);
  };
  let scrollTimer,
    manualScroll = false;
  for (const name of ["wheel", "touchmove"])
    window.addEventListener(
      name,
      () => {
        manualScroll = true;
      },
      { passive: true },
    );
  window.addEventListener("keydown", (e) => {
    if (["PageDown", "PageUp", "ArrowDown", "ArrowUp"].includes(e.key)) manualScroll = true;
  });
  window.addEventListener(
    "scroll",
    () => {
      if (!manualScroll || isBook()) return;
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        manualScroll = false;
        if (isBook()) return;
        const el = [...questions.querySelectorAll(".qcard")].find((node) => {
          const r = node.getBoundingClientRect();
          return r.bottom > 80 && r.top < innerHeight;
        });
        if (el) markPosition(byId.get(el.dataset.id));
      }, 220);
    },
    { passive: true },
  );
  window.addEventListener("hashchange", readRoute);
  window.addEventListener("os-progress", (e) => {
    const previous = wrongIds;
    sidebar();
    if (e.detail === "account") {
      if (resetDialog.open) resetDialog.close();
      reviewChoices.clear();
      expanded.clear();
      render();
      if ($("profile").open) renderAuth();
    } else if (e.detail === "remote") {
      if (resetDialog.open) describeReset();
      if (isBook() && previous !== wrongIds) {
        for (const q of list) {
          if (wrong(q.id)) continue;
          reviewChoices.delete(q.id);
          expanded.delete(q.id);
        }
        render();
      } else if (type === "mc")
        questions.querySelectorAll(".qcard").forEach((el) => {
          const id = el.dataset.id;
          // A remote reset also closes a solution opened on an unanswered question.
          if (displayedVersions.get(id) !== state.revision("d:" + id)) {
            expanded.delete(id);
            refreshCard(id);
          } else if (el.querySelector(".done").textContent !== questionStatus(id)) {
            refreshCard(id);
          }
        });
    }
    if (state.user && $("profile").open && $("sync-state"))
      $("sync-state").textContent = state.message || "正在同步…";
  });

  // Log in only when the learner chooses to save records across devices.
  const dialog = $("profile");
  let email = "",
    step = "email",
    lastSend = 0;
  function renderAuth() {
    $("auth-info").textContent = "";
    if (state.user) {
      $("auth-body").innerHTML =
        "<p>已登录 <b>" +
        esc(state.user.email || "") +
        '</b><br><span id="sync-state">' +
        esc(state.message || "正在同步…") +
        "</span></p>" +
        (state.hasGuest()
          ? '<p>此浏览器还有访客练习记录。</p><button type="button" class="secondary" id="import-guest">将访客记录转入此账号</button><hr>'
          : "") +
        '<div class="authactions"><button class="primary" id="sync-now">立即同步</button><button class="secondary" id="logout">退出此设备</button></div>';
      if ($("import-guest"))
        $("import-guest").onclick = () => {
          state.importGuest();
          renderAuth();
        };
      $("sync-now").onclick = () => state.sync();
      $("logout").onclick = async () => {
        try {
          if (!(await state.sync())) {
            $("auth-info").textContent = "请等待同步成功后再退出，以保留最近的练习记录。";
            return;
          }
          const { error } = await state.client.auth.signOut({ scope: "local" });
          if (error) throw error;
          email = "";
          step = "email";
          renderAuth();
        } catch {
          $("auth-info").textContent = "退出失败，请联网后重试。";
        }
      };
      return;
    }
    if (!state.client) {
      $("auth-body").innerHTML = "<p>云同步尚未配置。当前浏览器可保存未掌握的题目和练习位置。</p>";
      return;
    }
    const code = step === "code";
    $("auth-body").innerHTML =
      "<p>" +
      (code
        ? "验证码已请求发送至 <b>" + esc(email) + "</b>。请检查收件箱和垃圾邮件。"
        : "手机和电脑用同一邮箱验证，即可同步「未掌握」和刷题进度。") +
      '</p><form id="auth-form"><label class="field">' +
      (code
        ? '邮箱验证码<input id="auth-input" inputmode="numeric" pattern="[0-9]{6,10}" maxlength="10" autocomplete="one-time-code" placeholder="输入邮件中的数字" required>'
        : '邮箱地址<input id="auth-input" type="email" autocomplete="email" placeholder="name@example.com" required value="' +
          esc(email) +
          '">') +
      '</label><div class="authactions"><button type="submit" class="primary">' +
      (code ? "验证并同步" : "发送验证码") +
      "</button>" +
      (code
        ? '<button type="button" class="secondary" id="back-email">更换邮箱或重发</button>'
        : "") +
      "</div></form>";
    if (code)
      $("back-email").onclick = () => {
        step = "email";
        renderAuth();
      };
    $("auth-form").onsubmit = async (event) => {
      event.preventDefault();
      const value = $("auth-input").value.trim();
      const btn = event.target.querySelector("[type=submit]");
      const info = $("auth-info");
      btn.disabled = true;
      info.textContent = code ? "正在验证…" : "正在请求验证码…";
      try {
        if (code) {
          const { error } = await state.client.auth.verifyOtp({
            email,
            token: value,
            type: "email",
          });
          if (error) throw error;
          step = "email";
          renderAuth();
          toast("已登录，正在同步练习记录");
        } else {
          if (value === email && Date.now() - lastSend < 60000) {
            info.textContent = "请稍后再请求同一邮箱的验证码。";
            return;
          }
          const { error } = await state.client.auth.signInWithOtp({ email: value });
          if (error) throw error;
          email = value;
          lastSend = Date.now();
          step = "code";
          renderAuth();
          $("auth-input")?.focus();
        }
      } catch (error) {
        info.textContent =
          error.status === 429
            ? "发送过于频繁，请稍后重试。"
            : code
              ? "验证码无效或已过期，请核对后重试。"
              : "验证码发送失败，请稍后再试。" + (error.message ? "（" + error.message + "）" : "");
      } finally {
        btn.disabled = false;
      }
    };
  }
  $("account").onclick = () => {
    renderAuth();
    dialog.showModal();
  };
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        dialog.close();
    }
  });
  readRoute();
  if (state.storageWarning) toast("浏览器限制本地存储，本次练习可能无法保留。");
})();
