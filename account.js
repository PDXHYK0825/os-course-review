window.setupProfile = (toast) => {
  "use strict";
  const state = window.StudyProgress;
  const $ = (id) => document.getElementById(id);
  const esc = (value) => {
    const e = document.createElement("span");
    e.textContent = value;
    return e.innerHTML.replaceAll('"', "&quot;");
  };
  window.addEventListener("os-progress", (e) => {
    if (e.detail === "account" && $("profile").open) renderAuth();
    if ($("sync-state")) $("sync-state").textContent = state.message || "正在同步…";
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
};
