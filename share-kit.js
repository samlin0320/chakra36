/*!
 * ShareKit「分享方式」元件 v2.1（2026-12-12：加 getLink、getShortText；各管道網址自動縮到長度上限內，修 Telegram 400）
 * 來源：https://questions.3minstest.com/symptoms.html 的「分享方式」區塊，原樣抽出、改成通用版。
 * 功能（全部保留，不可刪減）：
 *   依裝置自動偵測（iPhone／iPad、Android、Windows、Mac、Chromebook、Linux）＋「切換」下拉選單
 *   偵測 LINE／Facebook／Instagram／Telegram 內建瀏覽器並標示
 *   系統分享（navigator.share；Windows 分享／macOS 分享）、分享摘要圖片（分享檔案）
 *   LINE、Telegram、簡訊（iOS／Android 不同格式）、WhatsApp、Email（mailto）、Gmail 網頁版
 *   下載圖片 PNG（手機為「產生圖片」長按儲存）、列印／存成 PDF、複製摘要文字、複製分享連結
 *   分享連結：內容壓縮（deflate-raw）後放在網址 # 後面，不經伺服器；對方打開可看到並修改
 *   各裝置的使用提示、圖片預覽框（下載圖片／分享圖片）、複製成功提示（toast）
 * 用法見同資料夾的 ../SKILL.md 與 demo.html。
 */
(function (global) {
  "use strict";
  var CSS = [
    ".sk{background:#fff;border:1px solid var(--sk-line,#d3dcdf);border-radius:18px;padding:16px 18px;margin-top:14px;color:var(--sk-ink,#16232a);text-align:left}",
    ".sk h3{margin:0 0 4px;font-size:1.08rem}",
    ".sk-dev{display:flex;flex-wrap:wrap;align-items:center;gap:8px;color:var(--sk-mute,#52626a);font-size:.9rem}",
    ".sk-dev select{width:auto;margin:0 0 0 4px;padding:6px 10px;border:1.5px solid var(--sk-line,#d3dcdf);border-radius:10px;background:#fbfcfc;color:inherit;font:inherit;font-size:.95rem}",
    ".sk-acts{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px;margin-top:12px}",
    ".sk-btn{display:flex;align-items:center;gap:10px;min-height:50px;padding:8px 12px;border-radius:12px;border:1.5px solid var(--sk-line,#d3dcdf);background:#fff;color:var(--sk-ink,#16232a);font:inherit;font-weight:700;font-size:.96rem;text-decoration:none;cursor:pointer;text-align:left;box-sizing:border-box;justify-content:flex-start;width:auto;margin:0;text-transform:none;letter-spacing:normal;line-height:1.35;box-shadow:none}",
    ".sk .sk-btn>span:last-child{flex:1;min-width:0}",
    ".sk-btn:hover{border-color:var(--sk-ac,#0e7490)}",
    ".sk-ic{width:30px;height:30px;border-radius:8px;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:.78rem;font-weight:800;flex:none}",
    ".sk-btn small{display:block;font-weight:400;color:var(--sk-mute,#52626a);font-size:.78rem;line-height:1.3}",
    ".sk-tip{color:var(--sk-mute,#52626a);font-size:.84rem;margin:10px 0 0}",
    ".sk-ibx{margin-top:12px}",
    ".sk-ibx img{max-width:min(100%,430px);border:1px solid var(--sk-line,#d3dcdf);border-radius:12px;margin:8px 0;display:block}",
    ".sk-ibx .sk-btn{display:inline-flex;margin:4px 8px 0 0}",
    ".sk-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#16232a;color:#fff;padding:10px 18px;border-radius:12px;font-size:.92rem;z-index:99;opacity:0;transition:opacity .2s;pointer-events:none}",
    ".sk-toast.on{opacity:1}",
    "@media print{.sk,.sk-toast{display:none!important}}"
  ].join("\n");

  var enc = encodeURIComponent;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function dstr() { var d = new Date(); return d.getFullYear() + "/" + String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0"); }
  function lab(x) { return typeof x === "function" ? x() : x; }

  /* ── 分享連結：內容壓縮後放在網址 # 後面，不經伺服器 ── */
  async function pack(obj) {
    var b = new TextEncoder().encode(JSON.stringify(obj)), fl = "j";
    if (global.CompressionStream) {
      try { b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); fl = "z"; } catch (e) {}
    }
    var s = ""; b.forEach(function (c) { s += String.fromCharCode(c); });
    return fl + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  async function unpack(t) {
    var fl = t[0], s = atob(t.slice(1).replace(/-/g, "+").replace(/_/g, "/"));
    var u = Uint8Array.from(s, function (c) { return c.charCodeAt(0); });
    if (fl === "z") u = new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    return JSON.parse(new TextDecoder().decode(u));
  }

  /* ── 裝置偵測 ── */
  function detect() {
    var u = navigator.userAgent || "", p = (navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || "";
    var inApp = / Line\//i.test(u) ? "LINE" : /FBAN|FBAV|Instagram/i.test(u) ? "Facebook／Instagram" : /Telegram/i.test(u) ? "Telegram" : "";
    var os = "other", name = "這台裝置";
    if (/iPhone|iPod/.test(u)) { os = "ios"; name = "iPhone（iOS）"; }
    else if (/iPad/.test(u) || (/Mac/i.test(p) && navigator.maxTouchPoints > 1)) { os = "ios"; name = "iPad（iPadOS）"; }
    else if (/Android/i.test(u)) { os = "android"; name = /Mobile/i.test(u) ? "Android 手機" : "Android 平板"; }
    else if (/Win/i.test(p) || /Windows/i.test(u)) { os = "win"; name = "Windows 電腦"; }
    else if (/Mac/i.test(p)) { os = "mac"; name = "Mac 電腦"; }
    else if (/CrOS/.test(u)) { os = "other"; name = "Chromebook"; }
    else if (/Linux/i.test(p)) { os = "other"; name = "Linux 電腦"; }
    return { os: os, name: name, inApp: inApp };
  }
  function fileOK() {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File([new Uint8Array(1)], "a.png", { type: "image/png" })] })); } catch (e) { return false; }
  }

  function toast(t) {
    var el = document.getElementById("sk-toast");
    if (!el) { el = document.createElement("div"); el.id = "sk-toast"; el.className = "sk-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(function () { el.classList.remove("on"); }, 1800);
  }
  async function copy(t, msg) {
    try { await navigator.clipboard.writeText(t); toast(msg); }
    catch (e) {
      var a = document.createElement("textarea"); a.value = t; document.body.appendChild(a); a.select();
      try { document.execCommand("copy"); toast(msg); } catch (e2) { toast("無法自動複製，請手動選取"); }
      a.remove();
    }
  }

  var DEF_TIPS = {
    ios: "iPhone／iPad：建議用「系統分享」或「分享摘要圖片」，圖片可存到相簿隨時打開。若在 LINE 裡打開本頁，存圖請先點右上角「⋯」→「以瀏覽器開啟」。",
    android: "Android：「系統分享」可以直接選 LINE、Telegram、Gmail 等 App；圖片可存到相簿。",
    win: "Windows 電腦：可以複製文字貼到任何地方、用 Telegram 電腦版或 LINE 傳送，也可以「列印／存成 PDF」。",
    mac: "Mac：可以用 AirDrop 傳到 iPhone，或列印／存成 PDF。",
    other: "可以複製文字、傳到 Telegram／LINE、寄 Email，或下載圖片。"
  };
  var DEF_ORDER = {
    ios: ["native", "img", "line", "tg", "sms", "mail", "wa", "dl", "copy", "link"],
    android: ["native", "img", "line", "tg", "sms", "wa", "mail", "dl", "copy", "link"],
    win: ["copy", "tg", "line", "gmail", "mail", "dl", "print", "native", "wa", "link"],
    mac: ["native", "copy", "tg", "line", "mail", "gmail", "dl", "print", "wa", "link"],
    other: ["native", "copy", "tg", "line", "mail", "gmail", "dl", "print", "wa", "link"]
  };

  /**
   * ShareKit(opt)
   *  mount     必填：放元件的元素或選擇器（例如 "#share"）
   *  title     分享標題、Email 主旨、圖片標題（預設 document.title）
   *  getText   必填：() => 摘要純文字（複製、LINE、Telegram、Email 都用它）
   *  getState  選填：() => 要放進分享連結的資料物件；有它才會產生「可還原」的分享連結
   *  rows      選填：() => [[標籤, 內容], …]，給圖片用；沒給就把 getText() 每行「標籤：內容」拆開
   *  drawImage 選填：() => <canvas>，完全自訂圖片
   *  fileName  圖片檔名（不含 .png，預設同 title）
   *  accent    主色（圖片抬頭、按鈕 hover），預設 #0e7490
   *  imageSubtitle / imageFooter  圖片副標與頁尾（預設：日期／網站網域）
   *  linkLabel 文字裡分享連結前面的說明（預設「完整內容（可開啟修改）：」）
   *  tips      覆蓋各裝置提示 {ios,android,win,mac,other}
   *  hashKey   分享連結的參數名（預設 "d" → 網址 #d=…）
   *  heading   區塊標題（預設「分享方式」）
   *  getLink   選填：() => 自訂分享連結（例如伺服器短網址、邀請連結）；給了就不用 getState 產生 #d=
   *  getShortText 選填：() => 較短的文字，給 LINE、Telegram、簡訊、WhatsApp、Email、Gmail 用（網址有長度限制）；
   *            複製摘要文字、系統分享仍用 getText() 的全文
   *  linkHint  選填：「複製分享連結」按鈕下的小字
   * 回傳 { update(), text, link }：內容改變時呼叫 update()。
   * 讀取別人分享的連結：const st = await ShareKit.readLink();（沒有就回傳 null）
   */
  function ShareKit(opt) {
    opt = opt || {};
    if (!document.getElementById("sk-style")) { var st = document.createElement("style"); st.id = "sk-style"; st.textContent = CSS; document.head.appendChild(st); }
    var root = typeof opt.mount === "string" ? document.querySelector(opt.mount) : opt.mount;
    if (!root) throw new Error("ShareKit：找不到 mount 元素");
    var T = opt.title || document.title, FN = (opt.fileName || T) + ".png", KEY = opt.hashKey || "d";
    var PAGE = opt.pageUrl || (location.origin + location.pathname), AC = opt.accent || "#0e7490";
    var TIPS = Object.assign({}, DEF_TIPS, opt.tips || {});
    root.classList.add("sk"); root.style.setProperty("--sk-ac", AC);
    root.innerHTML =
      '<h3>' + esc(opt.heading || "分享方式") + '</h3>' +
      '<div class="sk-dev"><span class="sk-name">偵測裝置中…</span><label>切換：<select aria-label="切換裝置的分享方式">' +
      '<option value="auto">自動偵測</option><option value="ios">iPhone／iPad</option><option value="android">Android</option>' +
      '<option value="win">Windows 電腦</option><option value="mac">Mac 電腦</option><option value="other">其他裝置</option></select></label></div>' +
      '<div class="sk-acts"></div><p class="sk-tip sk-devtip"></p>' +
      '<div class="sk-ibx" hidden><p class="sk-tip sk-imgtip"></p><img alt="' + esc(T) + ' 摘要圖片">' +
      '<a class="sk-btn sk-dl" download="' + esc(FN) + '"><span class="sk-ic" style="background:' + AC + '">⇩</span>下載圖片</a>' +
      '<button class="sk-btn sk-shimg" type="button" hidden><span class="sk-ic" style="background:#475569">⇪</span>分享圖片</button></div>';
    var q = function (s) { return root.querySelector(s); };
    var DEV = detect(), OS = DEV.os, TXT = "", SHORT = "", LINK = PAGE, timer;
    var HASLINK = !!(opt.getState || opt.getLink);
    var MOBILE = function () { return OS === "ios" || OS === "android"; };
    var label = function () { return HASLINK ? (opt.linkLabel || (opt.getLink ? "完整結果：" : "完整內容（可開啟修改）：")) : ""; };
    var full = function () { return TXT + "\n\n" + label() + LINK; };
    var short = function () { return (SHORT || TXT) + "\n\n" + label() + LINK; };
    var subj = function () { return T + " " + dstr(); };
    /* 各管道網址長度上限（2026-12-12 實測：Telegram 超過約 4,100 字元回 400；LINE 約 8,000～12,000 之間回 414） */
    var MAXURL = { tg: 4000, line: 7500, sms: 7500, wa: 7500, mail: 7500, gmail: 7500 };
    var NOTE = "…（內容較長，完整版請開連結）";
    /* 組出不超過上限的網址：body 從尾端截短並加註記；tail（連結）放不下時改用本頁網址 */
    function fit(pre, body, tail, max, post) {
      post = post || "";
      var u = function (b, t) { return pre + enc(b + t) + post; };
      if (u(body, tail).length <= max) return u(body, tail);
      if (tail && u(NOTE, tail).length > max) tail = tail.replace(LINK, PAGE);
      var ch = Array.from(body), lo = 0, hi = ch.length;
      while (lo < hi) { var m = (lo + hi + 1) >> 1; if (u(ch.slice(0, m).join("") + NOTE, tail).length <= max) lo = m; else hi = m - 1; }
      return u(ch.slice(0, lo).join("") + NOTE, tail);
    }
    var body = function () { return SHORT || TXT; };
    var tailL = function () { return "\n\n" + label() + LINK; };

    var ACTS = {
      native: { ic: "⇪", c: "#475569",
        l: function () { return { ios: "系統分享", android: "系統分享", win: "Windows 分享", mac: "macOS 分享" }[OS] || "系統分享"; },
        s: function () { return { ios: "訊息、AirDrop、LINE、備忘錄…", android: "選擇要分享的 App", win: "傳到附近裝置或其他 App", mac: "AirDrop、訊息、備忘錄…" }[OS] || "選擇要分享的 App"; },
        ok: function () { return !!navigator.share; },
        run: async function () { try { await navigator.share({ title: T, text: full() }); } catch (e) {} } },
      img: { ic: "▣", c: AC, l: "分享摘要圖片", s: "傳給家人或存到相簿", ok: fileOK, run: function () { shareImage(); } },
      line: { ic: "L", c: "#06c755", l: "LINE", s: "傳給家人、朋友", href: function () { return fit("https://line.me/R/share?text=", body(), tailL(), MAXURL.line); } },
      tg: { ic: "TG", c: "#229ed9", l: "Telegram", s: "傳給聯絡人或存到「儲存的訊息」", href: function () { var L = enc(LINK).length > 3600 ? PAGE : LINK; return fit("https://t.me/share/url?url=" + enc(L) + "&text=", body(), "", MAXURL.tg); } },
      sms: { ic: "✉", c: "#16a34a", l: "簡訊", s: "用手機簡訊傳送", href: function () { return fit(OS === "ios" ? "sms:&body=" : "sms:?body=", body(), tailL(), MAXURL.sms); } },
      wa: { ic: "W", c: "#25d366", l: "WhatsApp", s: "", href: function () { return fit("https://wa.me/?text=", body(), tailL(), MAXURL.wa); } },
      mail: { ic: "@", c: "#8a6d3b", l: "Email", s: function () { return MOBILE() ? "用手機的郵件 App" : "用電腦預設的郵件程式"; },
        href: function () { return fit("mailto:?subject=" + enc(subj()) + "&body=", body(), tailL(), MAXURL.mail); } },
      gmail: { ic: "G", c: "#d93025", l: "Gmail 網頁版", s: "在瀏覽器開新郵件",
        href: function () { return fit("https://mail.google.com/mail/?view=cm&fs=1&su=" + enc(subj()) + "&body=", body(), tailL(), MAXURL.gmail); } },
      dl: { ic: "⇩", c: AC, l: function () { return MOBILE() ? "產生圖片" : "下載圖片 PNG"; }, s: function () { return MOBILE() ? "長按圖片即可儲存" : "存檔後可列印或傳送"; }, run: function () { showImage(); } },
      print: { ic: "⎙", c: "#334155", l: "列印／存成 PDF", s: "只印出摘要", run: function () { global.print(); } },
      copy: { ic: "⧉", c: "#64748b", l: "複製摘要文字", s: "貼到任何地方", run: function () { copy(TXT, "摘要已複製"); } },
      link: { ic: "🔗", c: "#64748b", l: "複製分享連結", s: function () { return opt.linkHint || (opt.getLink ? "對方打開就能看到結果" : opt.getState ? "對方打開可看到並修改" : "複製本頁網址"); }, run: function () { copy(LINK, "分享連結已複製"); } }
    };
    var ORDER = Object.assign({}, DEF_ORDER, opt.order || {});

    function refresh() {
      root.querySelectorAll(".sk-acts a[data-a]").forEach(function (a) { a.href = ACTS[a.dataset.a].href(); });
    }
    function renderActs() {
      var sel = q("select");
      q(".sk-name").textContent = (OS === DEV.os ? "你的裝置：" + DEV.name : "目前顯示：" + sel.selectedOptions[0].textContent + " 的分享方式") +
        (DEV.inApp && OS === DEV.os ? "（在 " + DEV.inApp + " 內建瀏覽器）" : "");
      q(".sk-devtip").textContent = TIPS[OS] || TIPS.other;
      q(".sk-acts").innerHTML = ORDER[OS].filter(function (k) { return ACTS[k] && (!ACTS[k].ok || ACTS[k].ok()); }).map(function (k) {
        var a = ACTS[k], sub = lab(a.s);
        var inner = '<span class="sk-ic" style="background:' + a.c + '">' + a.ic + '</span><span>' + esc(lab(a.l)) + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</span>";
        return a.href ? '<a class="sk-btn" data-a="' + k + '" target="_blank" rel="noopener">' + inner + "</a>"
                      : '<button class="sk-btn" type="button" data-a="' + k + '">' + inner + "</button>";
      }).join("");
      refresh();
    }

    /* ── 圖片 ── */
    function rowsOf() {
      if (opt.rows) return opt.rows();
      return TXT.split("\n").filter(function (l) { return l.trim(); }).map(function (l) {
        var i = l.indexOf("："); return i > 0 && i <= 14 ? [l.slice(0, i), l.slice(i + 1)] : ["", l];
      });
    }
    function drawCard() {
      if (opt.drawImage) return opt.drawImage();
      var W = 760, P = 34, LW = 196, FT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', KF = "bold 22px " + FT, VF = "25px " + FT;
      var m = document.createElement("canvas").getContext("2d");
      var wrap = function (font, t, w) { m.font = font; var out = [], l = ""; for (var c of String(t)) { if (m.measureText(l + c).width > w && l) { out.push(l); l = c; } else l += c; } out.push(l); return out; };
      var R = rowsOf().map(function (r) {
        var o = { k: String(r[0] || ""), v: String(r[1] == null ? "" : r[1]) };
        o.kl = o.k ? wrap(KF, o.k, LW) : [];
        o.vl = wrap(VF, o.v || " ", o.k ? W - 2 * P - LW - 14 : W - 2 * P);
        o.h = Math.max(o.kl.length * 30, o.vl.length * 36) + 26; return o;
      });
      var H = 112 + R.reduce(function (a, r) { return a + r.h; }, 0) + 84;
      var cv = document.createElement("canvas"); cv.width = W * 2; cv.height = H * 2;
      var x = cv.getContext("2d"); x.scale(2, 2); x.textBaseline = "top";
      x.fillStyle = "#fff"; x.fillRect(0, 0, W, H); x.fillStyle = AC; x.fillRect(0, 0, W, 96);
      x.fillStyle = "#fff"; x.font = "bold 32px " + FT; x.fillText(T, P, 15);
      x.font = "20px " + FT; x.fillText(dstr() + (opt.imageSubtitle ? "　" + opt.imageSubtitle : ""), P, 60);
      var y = 112;
      R.forEach(function (r, i) {
        if (i % 2) { x.fillStyle = "#edf6f8"; x.fillRect(0, y, W, r.h); }
        x.fillStyle = AC; x.font = KF; r.kl.forEach(function (t, n) { x.fillText(t, P, y + 14 + n * 30); });
        x.fillStyle = "#16232a"; x.font = VF; r.vl.forEach(function (t, n) { x.fillText(t, r.k ? P + LW + 14 : P, y + 12 + n * 36); });
        y += r.h;
      });
      x.fillStyle = "#d3dcdf"; x.fillRect(P, y + 16, W - 2 * P, 2);
      x.fillStyle = "#52626a"; x.font = "19px " + FT; x.fillText(opt.imageFooter || location.hostname || "", P, y + 32);
      return cv;
    }
    /* 同步把 canvas 轉成 File，分享時才不會失去「使用者手勢」 */
    function imageFile() {
      var url = drawCard().toDataURL("image/png"), bin = atob(url.split(",")[1]), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return { url: url, file: new File([u], FN, { type: "image/png" }) };
    }
    function showImage() {
      var r = imageFile();
      q(".sk-ibx img").src = r.url; q(".sk-dl").href = r.url; q(".sk-ibx").hidden = false; q(".sk-shimg").hidden = !fileOK();
      q(".sk-imgtip").textContent = MOBILE() ? "圖片已產生：長按圖片 →「儲存影像／加入照片」，之後可直接打開給別人看。" : "圖片已產生：按「下載圖片」存檔，可以列印或傳給家人。";
      if (!MOBILE()) q(".sk-dl").click();
      try { q(".sk-ibx").scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
    }
    async function shareImage() {
      var r = imageFile();
      try { await navigator.share({ files: [r.file], title: T }); } catch (e) { if (e && e.name !== "AbortError") showImage(); }
    }

    q(".sk-acts").addEventListener("click", function (e) { var b = e.target.closest("button[data-a]"); if (b) ACTS[b.dataset.a].run(); });
    q("select").addEventListener("change", function (e) { OS = e.target.value === "auto" ? DEV.os : e.target.value; renderActs(); });
    q(".sk-shimg").addEventListener("click", shareImage);

    function update() {
      TXT = String(opt.getText ? opt.getText() : "");
      SHORT = opt.getShortText ? String(opt.getShortText() || "") : "";
      if (opt.getLink) LINK = opt.getLink() || PAGE;
      refresh();
      if (opt.getState && !opt.getLink) {
        var st = opt.getState();
        clearTimeout(timer);
        timer = setTimeout(async function () { try { LINK = PAGE + "#" + KEY + "=" + await pack(st); } catch (e) { LINK = PAGE; } refresh(); }, 120);
      }
    }
    renderActs(); update();
    return { update: update, get text() { return TXT; }, get link() { return LINK; }, showImage: showImage };
  }

  ShareKit.readLink = async function (key) {
    var m = location.hash.match(new RegExp("#" + (key || "d") + "=([\\w-]+)"));
    if (!m) return null;
    try { return await unpack(m[1]); } catch (e) { return null; }
  };
  ShareKit.pack = pack; ShareKit.unpack = unpack; ShareKit.detect = detect; ShareKit.toast = toast; ShareKit.copy = copy;
  global.ShareKit = ShareKit;
})(window);
