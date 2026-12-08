/* 3 分鐘測驗中心：Google 登入＋存紀錄（全站共用，2026-12-08）
 * 登入一次，全站（同一個網域）都算登入；和 36 問共用同一組帳號資料（localStorage "c36.auth"）。
 * 每頁用法：
 *   <div class="acct-save" data-kind="partner" data-title="天選伴侶算法" data-from="#result-grid"></div>
 *     data-from  ：要存的內容（CSS 選擇器，可用逗號列多個，依頁面順序合併文字）
 *     data-text  ：或給全域函式名稱，回傳要存的文字（優先於 data-from）
 *     data-link  ：全域函式名稱，回傳可以打開還原的連結（選填）
 *   <div class="acct-bar"></div>      頂部登入列（名字、我的紀錄、登出）
 *   <div class="acct-records"></div>  我的紀錄清單（首頁用）
 *   <script src="account.js" defer></script>
 */
(function () {
  "use strict";
  var CLIENT_ID = "527208434591-85l5bgsuas2id7nkle8qrjeh5a8d4gbb.apps.googleusercontent.com";
  var API = "https://counter.3minstest.com";
  var KEY = "c36.auth";
  var HOME = "index.html#records";
  var KINDS = { chakra36: "36 個問題", partner: "天選伴侶算法", sanguan: "三觀檢測", "sanguan-compare": "三觀對照", talent: "天選職業", symptoms: "看診前症狀整理" };
  var ICONS = { chakra36: "🌈", partner: "💞", sanguan: "🧭", "sanguan-compare": "🧭", talent: "⭐", symptoms: "🩺" };

  var CSS = [
    ".acct-box{margin:18px auto 0;padding:16px 18px;border:1px solid rgba(127,127,127,.35);border-radius:16px;background:rgba(127,127,127,.08);text-align:left;max-width:680px;line-height:1.6}",
    ".acct-box h4{margin:0 0 4px;font-size:1.02rem}",
    ".acct-box p{margin:0;font-size:.9rem;opacity:.85}",
    ".acct-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:10px}",
    ".acct-btn{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:8px 16px;border-radius:12px;border:0;background:var(--acct-ac,#7c3aed);color:#fff;font:inherit;font-weight:700;font-size:.95rem;cursor:pointer;text-decoration:none}",
    ".acct-btn.ghost{background:transparent;color:inherit;border:1.5px solid rgba(127,127,127,.45)}",
    ".acct-btn:disabled{opacity:.6;cursor:default}",
    ".acct-msg{font-size:.88rem;opacity:.9}",
    ".acct-who{display:inline-flex;align-items:center;gap:8px;font-size:.9rem}",
    ".acct-who img{width:28px;height:28px;border-radius:50%}",
    ".acct-link{color:inherit;font-weight:700;font-size:.9rem;text-decoration:underline;cursor:pointer;background:none;border:0;padding:0;font-family:inherit}",
    ".acct-gsi{min-height:44px}",
    ".acct-bar{display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:12px;margin-top:18px;min-height:44px}",
    ".acct-list{display:grid;gap:10px;margin-top:12px}",
    ".acct-item{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid rgba(127,127,127,.35);border-radius:12px;background:rgba(127,127,127,.06);cursor:pointer;text-align:left;color:inherit;font:inherit;width:100%}",
    ".acct-item:hover{border-color:var(--acct-ac,#7c3aed)}",
    ".acct-item .ic{font-size:1.4rem;line-height:1.2}",
    ".acct-item b{display:block;font-size:.98rem}",
    ".acct-item small{display:block;opacity:.75;font-size:.82rem;margin-top:2px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}",
    ".acct-dlg{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px}",
    ".acct-dlg>div{background:#fff;color:#16232a;border-radius:16px;max-width:720px;width:100%;max-height:88vh;display:flex;flex-direction:column;overflow:hidden}",
    ".acct-dlg header{padding:14px 18px;border-bottom:1px solid #e2e8f0}",
    ".acct-dlg header b{font-size:1.05rem}",
    ".acct-dlg header small{display:block;color:#64748b}",
    ".acct-dlg pre{margin:0;padding:14px 18px;overflow:auto;white-space:pre-wrap;word-break:break-word;font:15px/1.7 'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif;flex:1}",
    ".acct-dlg footer{display:flex;flex-wrap:wrap;gap:8px;padding:12px 18px;border-top:1px solid #e2e8f0}",
    ".acct-dlg footer .acct-btn.ghost{color:#16232a}",
    ".acct-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#16232a;color:#fff;padding:10px 18px;border-radius:12px;font-size:.92rem;z-index:1001;opacity:0;transition:opacity .2s;pointer-events:none}",
    ".acct-toast.on{opacity:1}",
    "@media print{.acct-box,.acct-bar,.acct-dlg,.acct-toast{display:none!important}}"
  ].join("\n");

  function $(s, r) { return (r || document).querySelector(s); }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function auth() { try { var a = JSON.parse(localStorage.getItem(KEY) || "null"); return a && a.token ? a : null; } catch (e) { return null; } }
  function setAuth(a) { try { a ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY); } catch (e) {} renderAll(); }
  function fmt(t) { var d = new Date(t * 1000); return d.getFullYear() + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0") + " " + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); }
  function newId() { var a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a, function (b) { return "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]; }).join(""); }
  function safeLink(u) { if (!u) return ""; try { var x = new URL(u, location.href); return (x.origin === location.origin || x.origin === "https://questions.3minstest.com") ? x.href : ""; } catch (e) { return ""; } }
  function toast(t) {
    var e = $(".acct-toast"); if (!e) { e = el("div", "acct-toast"); e.setAttribute("role", "status"); document.body.appendChild(e); }
    e.textContent = t; e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(function () { e.classList.remove("on"); }, 2000);
  }

  async function api(path, opt) {
    opt = opt || {}; var a = auth(), h = { "Content-Type": "application/json" };
    if (a && !opt.anon) h.Authorization = "Bearer " + a.token;
    var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, opt.timeout || 10000), r;
    try { r = await fetch(API + path, { method: opt.method || "GET", headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined, signal: ctl.signal }); }
    catch (e) { throw new Error("連不上紀錄服務，請稍後再試。"); }
    finally { clearTimeout(tm); }
    var j = null; try { j = await r.json(); } catch (e) {}
    if (r.status === 401 && !opt.anon) { setAuth(null); throw new Error("登入已過期，請重新登入。"); }
    if (!r.ok) throw new Error((j && j.detail) || ("錯誤 " + r.status));
    return j;
  }

  /* ── Google 登入 ── */
  var gsiReady = null;
  function loadGsi() {
    if (gsiReady) return gsiReady;
    gsiReady = new Promise(function (ok, bad) {
      if (location.protocol === "file:") return bad(new Error("本機檔案無法使用 Google 登入，請到網站上登入。"));
      if (!$("script[src*='accounts.google.com/gsi/client']")) { var s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; document.head.appendChild(s); }
      var n = 0; (function wait() {
        if (window.google && google.accounts && google.accounts.id) {
          google.accounts.id.initialize({ client_id: CLIENT_ID, callback: onCredential, ux_mode: "popup", auto_select: false });
          return ok();
        }
        if (++n > 75) return bad(new Error("Google 登入元件載入失敗（可能被擋廣告外掛擋住）。"));
        setTimeout(wait, 200);
      })();
    });
    return gsiReady;
  }
  async function onCredential(resp) {
    try { var j = await api("/c36/login", { method: "POST", body: { credential: resp.credential }, anon: true }); setAuth(j); toast("歡迎，" + j.user.name + "！之後可以把結果存到「我的紀錄」"); }
    catch (e) { toast("登入失敗：" + e.message); }
  }
  function gsiButton(host) {
    var box = el("div", "acct-gsi"); host.appendChild(box);
    var msg = el("span", "acct-msg"); host.appendChild(msg);
    loadGsi().then(function () {
      google.accounts.id.renderButton(box, { theme: "outline", size: "large", shape: "pill", text: "signin_with", locale: "zh-TW", width: 250 });
    }).catch(function (e) { msg.textContent = e.message; });
  }
  function logout() { try { google.accounts.id.disableAutoSelect(); } catch (e) {} setAuth(null); toast("已登出"); }

  /* ── 存紀錄 ── */
  function textOf(w) {
    var fn = w.dataset.text;
    if (fn && typeof window[fn] === "function") return String(window[fn]() || "");
    var sel = w.dataset.from; if (!sel) return "";
    return Array.from(document.querySelectorAll(sel)).map(function (n) { return (n.innerText || n.textContent || "").trim(); }).filter(Boolean).join("\n\n").replace(/\n{3,}/g, "\n\n");
  }
  function linkOf(w) { var fn = w.dataset.link; return fn && typeof window[fn] === "function" ? safeLink(String(window[fn]() || "")) : safeLink(location.origin + location.pathname); }
  async function save(w, btn, msg) {
    var text = textOf(w).trim();
    if (!text) { msg.textContent = "目前沒有內容可以存。"; return; }
    if (w._last === text) { msg.textContent = "這份已經存過了。"; return; }
    btn.disabled = true; msg.textContent = "儲存中…";
    var id = newId();
    try {
      await api("/c36/items/" + id, { method: "PUT", body: { kind: w.dataset.kind, title: w.dataset.title || KINDS[w.dataset.kind] || document.title, text: text, link: linkOf(w) } });
      w._last = text;
      msg.textContent = "✓ 已存到我的紀錄（" + fmt(Date.now() / 1000) + "）";
      toast("已存到我的紀錄");
    } catch (e) { msg.textContent = e.message; }
    btn.disabled = false;
  }
  function renderSave(w) {
    w.innerHTML = ""; w.classList.add("acct-box"); var a = auth();
    if (!a) {
      w.appendChild(el("h4", "", "💾 想把結果存起來？"));
      w.appendChild(el("p", "", "用 Google 帳號（Gmail）登入，就能把這次的結果存到「我的紀錄」，換手機或電腦也看得到。不登入也能照常使用。"));
      var r = el("div", "acct-row"); w.appendChild(r); gsiButton(r); return;
    }
    w.appendChild(el("h4", "", "💾 存到我的紀錄"));
    var who = el("p"); who.textContent = "已用 " + (a.user.email || a.user.name) + " 登入。"; w.appendChild(who);
    var row = el("div", "acct-row"), btn = el("button", "acct-btn", "💾 存到我的紀錄"), msg = el("span", "acct-msg");
    btn.type = "button"; btn.onclick = function () { save(w, btn, msg); };
    var go = el("a", "acct-btn ghost", "我的紀錄 →"); go.href = HOME;
    var out = el("button", "acct-link", "登出"); out.type = "button"; out.onclick = logout;
    row.append(btn, go, out, msg); w.appendChild(row);
  }

  /* ── 頂部登入列 ── */
  function renderBar(b) {
    b.innerHTML = ""; var a = auth();
    if (!a) { var t = el("span", "acct-msg", "用 Google 登入，測驗結果可以存到「我的紀錄」"); b.appendChild(t); gsiButton(b); return; }
    var who = el("span", "acct-who");
    if (a.user.picture) { var im = el("img"); im.src = a.user.picture; im.alt = ""; im.referrerPolicy = "no-referrer"; who.appendChild(im); }
    who.appendChild(el("span", "", a.user.name || a.user.email));
    var go = el("a", "acct-btn", "📂 我的紀錄"); go.href = $(".acct-records") ? "#records" : HOME;
    var out = el("button", "acct-btn ghost", "登出"); out.type = "button"; out.onclick = logout;
    b.append(who, go, out);
  }

  /* ── 我的紀錄（首頁） ── */
  async function renderRecords(box) {
    box.innerHTML = ""; box.classList.add("acct-box"); box.style.maxWidth = "1032px";
    box.appendChild(el("h4", "", "📂 我的紀錄"));
    var a = auth();
    if (!a) { box.appendChild(el("p", "", "登入後，這裡會列出你在各個測驗存下的結果（36 個問題、天選伴侶、三觀、天選職業、症狀整理）。")); var r = el("div", "acct-row"); box.appendChild(r); gsiButton(r); return; }
    var note = el("p", "", "讀取中…"); box.appendChild(note);
    var list = el("div", "acct-list"); box.appendChild(list);
    var items = [], errs = [];
    await Promise.all([
      api("/c36/items").then(function (x) { items = items.concat(x || []); }).catch(function (e) { errs.push(e.message); }),
      api("/c36/records").then(function (x) {
        (x || []).forEach(function (r) { items.push({ id: r.id, kind: "chakra36", title: "36 個問題" + (r.mode === "advanced" ? "（進階）" : ""), summary: (r.done ? "已完成" : "寫到一半") + "，已回答 " + r.answered + " 題", updated: r.updated, c36: true }); });
      }).catch(function (e) { errs.push(e.message); })
    ]);
    if (!auth()) return;
    items.sort(function (x, y) { return y.updated - x.updated; });
    note.textContent = errs.length && !items.length ? errs[0] : items.length ? "共 " + items.length + " 份，點一下可以查看、複製或刪除。" : "還沒有紀錄。做完任何一個測驗，在結果頁按「存到我的紀錄」就會出現在這裡。";
    items.forEach(function (it) {
      var b = el("button", "acct-item"); b.type = "button";
      b.appendChild(el("span", "ic", ICONS[it.kind] || "📝"));
      var t = el("span"); t.appendChild(el("b", "", (it.title || KINDS[it.kind] || "紀錄") + "　" + fmt(it.updated)));
      t.appendChild(el("small", "", it.summary || "")); b.appendChild(t);
      b.onclick = function () { it.c36 ? (location.href = "chakra36.html#records") : openItem(it.id, box); };
      list.appendChild(b);
    });
  }
  async function openItem(id, box) {
    var it; try { it = await api("/c36/items/" + encodeURIComponent(id)); } catch (e) { toast(e.message); return; }
    var dlg = el("div", "acct-dlg"), card = el("div"); dlg.appendChild(card);
    var hd = el("header"); hd.appendChild(el("b", "", (ICONS[it.kind] || "📝") + " " + (it.title || KINDS[it.kind] || "紀錄"))); hd.appendChild(el("small", "", "存於 " + fmt(it.updated)));
    var pre = el("pre", "", it.text || ""), ft = el("footer");
    var close = function () { dlg.remove(); document.removeEventListener("keydown", esc); };
    var esc = function (e) { if (e.key === "Escape") close(); };
    var link = safeLink(it.link);
    if (link) { var o = el("a", "acct-btn", "打開原頁面"); o.href = link; ft.appendChild(o); }
    var cp = el("button", "acct-btn ghost", "複製文字"); cp.type = "button";
    cp.onclick = function () { navigator.clipboard.writeText(it.text || "").then(function () { toast("已複製"); }, function () { toast("無法自動複製，請手動選取"); }); };
    var del = el("button", "acct-btn ghost", "刪除"); del.type = "button";
    del.onclick = async function () { if (!confirm("刪除這份紀錄？刪除後無法復原。")) return; try { await api("/c36/items/" + encodeURIComponent(id), { method: "DELETE" }); toast("已刪除"); close(); renderRecords(box); } catch (e) { toast(e.message); } };
    var x = el("button", "acct-btn ghost", "關閉"); x.type = "button"; x.onclick = close;
    ft.append(cp, del, x); card.append(hd, pre, ft);
    dlg.onclick = function (e) { if (e.target === dlg) close(); };
    document.addEventListener("keydown", esc); document.body.appendChild(dlg);
  }

  function renderAll() {
    document.querySelectorAll(".acct-save").forEach(renderSave);
    document.querySelectorAll(".acct-bar").forEach(renderBar);
    document.querySelectorAll(".acct-records").forEach(renderRecords);
  }
  function init() {
    if (!$("#acct-style")) { var s = el("style"); s.id = "acct-style"; s.textContent = CSS; document.head.appendChild(s); }
    renderAll();
    window.addEventListener("storage", function (e) { if (e.key === KEY) renderAll(); });
  }
  window.Account = { auth: auth, api: api, refresh: renderAll, toast: toast };
  document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", init) : init();
})();
