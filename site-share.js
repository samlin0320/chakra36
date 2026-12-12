/*! questions.3minstest.com 共用分享設定（2026-12-12）
 * 依賴 share-kit.js（ShareKit 分享方式元件，19 項功能全部保留）。
 * SiteShare.cards(容器)  → 把結果卡片（.result-card）轉成 {text, short, rows}
 * SiteShare.mount(元素, 選項) → 用本站預設值建立 ShareKit
 * SiteShare.sharedNote(元素, 文字, 連結) → 在結果上方加「這是別人分享給你的結果」提示
 */
(function (g) {
  "use strict";
  var clean = function (s) { return String(s || "").replace(/ /g, " ").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(); };
  var txt = function (el) { return el ? clean(el.innerText || el.textContent) : ""; };

  function cards(container, skip) {
    var root = typeof container === "string" ? document.querySelector(container) : container;
    var list = root ? Array.prototype.slice.call(root.querySelectorAll(".result-card")) : [];
    var items = list.filter(function (c) { return !(skip && (c.matches(skip) || c.querySelector(skip))); }).map(function (c) {
      return {
        label: txt(c.querySelector(".rc-label")),
        title: txt(c.querySelector(".partner-type-name, .big-type-name, .rc-title")),
        body: txt(c.querySelector(".rc-body")),
        tags: Array.prototype.map.call(c.querySelectorAll(".tag"), function (t) { return txt(t); }).filter(Boolean)
      };
    });
    var block = function (x, withBody) {
      return ["【" + x.label + "】" + x.title, withBody ? x.body : "", x.tags.length ? "標籤：" + x.tags.join("、") : ""].filter(Boolean).join("\n");
    };
    return {
      items: items,
      text: items.map(function (x) { return block(x, true); }).join("\n\n"),
      short: items.map(function (x) { return block(x, false); }).join("\n"),
      rows: items.map(function (x) { return [x.label, x.title + (x.tags.length ? "（" + x.tags.join("、") + "）" : "")]; })
    };
  }

  function mount(el, opt) {
    var box = typeof el === "string" ? document.querySelector(el) : el;
    if (!box || !g.ShareKit) return null;
    box.hidden = false;
    var o = Object.assign({ imageFooter: "questions.3minstest.com", accent: "#7c3aed" }, opt || {});
    if (box._kit && box._kitKey === o.title) { box._kit.update(); return box._kit; }
    box._kit = g.ShareKit(Object.assign({ mount: box }, o));
    box._kitKey = o.title;
    return box._kit;
  }

  function sharedNote(beforeEl, text, href) {
    var host = typeof beforeEl === "string" ? document.querySelector(beforeEl) : beforeEl;
    if (!host) return;
    var n = document.getElementById("shared-note");
    if (!n) { n = document.createElement("div"); n.id = "shared-note"; host.parentNode.insertBefore(n, host); }
    n.style.cssText = "max-width:760px;margin:0 auto 16px;padding:12px 16px;border-radius:12px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.08);font-size:.95rem;line-height:1.6";
    n.innerHTML = "";
    n.appendChild(document.createTextNode(text + "　"));
    var a = document.createElement("a"); a.href = href || (location.origin + location.pathname); a.textContent = "我也要測 →";
    a.style.cssText = "color:inherit;font-weight:700"; n.appendChild(a);
  }

  g.SiteShare = { cards: cards, mount: mount, sharedNote: sharedNote, clean: clean };
})(window);
