(function () {
  "use strict";

  var S = window.SITE;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "text") node.textContent = attrs[k];
        else if (k === "class") node.className = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    (children || []).forEach(function (c) { if (c) node.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return node;
  }

  function icon(id) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ic");
    var use = document.createElementNS("http://www.w3.org/2000/svg", "use");
    use.setAttribute("href", "#" + id);
    svg.appendChild(use);
    return svg;
  }

  var store = {
    get: function (key, fallback) {
      try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* хранилище недоступно */ }
    }
  };

  function speakerName(n) {
    n = Number(n);
    return n === 0 ? "Вся команда" : (S.team[n - 1] || "Спикер " + n);
  }

  var embed = /[?&]embed=1/.test(location.search);
  if (embed) document.documentElement.classList.add("embed");

  /* ---------- Резерв: вопросы преподавателя из SITE.faq ---------- */
  (function faqSlides() {
    var anchor = document.getElementById("res");
    if (!anchor || !S.faq) return;
    var after = anchor;
    S.faq.forEach(function (f, i) {
      var sec = el("section", { class: "slide", id: "faq-" + (i + 1), "data-speaker": "0", "data-part": "Резерв", "data-title": "Вопрос: " + f.q });
      var inner = el("div", { class: "inner" });
      inner.appendChild(el("p", { class: "kicker rv" }, [icon("i-question"), "Вероятный вопрос " + (i + 1) + " из " + S.faq.length]));
      inner.appendChild(el("h2", { class: "h-m rv", text: f.q }));
      var box = el("div", { class: "faq-a rv" });
      f.a.forEach(function (t) { box.appendChild(el("p", { text: t })); });
      inner.appendChild(box);
      inner.appendChild(el("p", { class: "src rv", text: "Источник: " + f.src }));
      sec.appendChild(inner);
      after.parentNode.insertBefore(sec, after.nextSibling);
      after = sec;
    });
  })();

  /* ---------- Команда ---------- */
  $$("[data-team]").forEach(function (box) {
    S.team.forEach(function (name, i) {
      box.appendChild(el("span", { "data-speaker": String(i + 1), text: name }));
    });
  });
  $$("[data-name]").forEach(function (n) { n.textContent = speakerName(n.dataset.name); });

  /* ---------- Слайды ---------- */
  var slides = $$(".slide");
  var current = 0;
  var deckMode = false;
  var mq = window.matchMedia("(min-width: 821px) and (min-height: 481px)");

  slides.forEach(function (s) {
    var tags = el("div", { class: "tags" }, [
      el("span", { class: "chip", text: s.dataset.part }),
      el("span", { class: "chip sp", text: speakerName(s.dataset.speaker) })
    ]);
    s.insertBefore(tags, s.firstChild);
    $$(".rv", s).forEach(function (r, i) { r.style.setProperty("--i", i); });
    if (!s.classList.contains("dark")) {
      s.insertBefore(el("span", { class: "blob b2", "aria-hidden": "true" }), s.firstChild);
      s.insertBefore(el("span", { class: "blob b1", "aria-hidden": "true" }), s.firstChild);
      var m = /^Вопрос (\d)/.exec(s.dataset.part || "");
      if (m) s.appendChild(el("span", { class: "bgnum", "aria-hidden": "true", text: "0" + m[1] }));
    }
  });

  /* Прогресс по слайдам, цвет по спикеру */
  var prog = $("#prog");
  slides.forEach(function (s) {
    prog.appendChild(el("span", { "data-speaker": s.dataset.speaker, style: "flex:1" }, [el("i")]));
  });
  var progBits = $$("i", prog);

  var notesPanel = $("#notesPanel");
  var notesOn = store.get("notes", false);

  function updateNotes() {
    var note = $(".notes", slides[current]);
    notesPanel.innerHTML = "";
    notesPanel.appendChild(el("b", { text: "Подсказка спикеру: " + speakerName(slides[current].dataset.speaker) }));
    var body = el("div", { class: "nbody" });
    if (note) body.innerHTML = note.innerHTML; else body.textContent = "На этом слайде подсказки нет.";
    notesPanel.appendChild(body);
    notesPanel.hidden = !notesOn || !deckMode;
  }

  var pendingTimer = null;

  function updateFar() {
    slides.forEach(function (s, i) {
      var keep = !deckMode || Math.abs(i - current) <= 1 || s.classList.contains("leaving") || s.classList.contains("sink");
      s.classList.toggle("far", !keep);
    });
  }

  function go(n, fromHash) {
    if (pendingTimer) { clearTimeout(pendingTimer); pendingTimer = null; }
    n = Math.max(0, Math.min(slides.length - 1, n));
    var prevSlide = slides[current];
    if (deckMode && prevSlide && current !== n) {
      prevSlide.classList.add("leaving");
      clearTimeout(prevSlide._leaveTimer);
      prevSlide._leaveTimer = setTimeout(function () {
        prevSlide.classList.remove("leaving");
        updateFar();
      }, 1250);
    }
    slides[n].classList.remove("leaving");
    current = n;
    updateFar();
    slides.forEach(function (s, i) {
      s.classList.toggle("is-active", i === n);
      s.classList.toggle("is-past", i < n);
      s.setAttribute("aria-hidden", deckMode && i !== n ? "true" : "false");
    });
    var s = slides[n];
    document.body.classList.toggle("dark-now", s.classList.contains("dark"));
    $("#counter").textContent = (n + 1) + " / " + slides.length;
    progBits.forEach(function (b, i) { b.style.width = i <= n ? "100%" : "0"; });
    var inner = $(".inner", s);
    if (inner) inner.scrollTop = 0;
    s.scrollTop = 0; s.scrollLeft = 0;
    var deck = $("#deck"); deck.scrollTop = 0; deck.scrollLeft = 0;
    if (!fromHash) {
      try { history.replaceState(null, "", "#" + s.id); } catch (e) { /* без адреса */ }
    }
    updateNotes();
    if (typeof onEnter === "function") onEnter(s);
    if (typeof sendState === "function") sendState();
  }

  var ALIAS = { q1: "q1-def", q2: "q2-flow", q3: "q3-venn", q4: "q4-idea", q5: "q5-agenda" };
  function indexFromHash() {
    var id = decodeURIComponent((location.hash || "").slice(1));
    if (ALIAS[id]) id = ALIAS[id];
    var i = slides.findIndex(function (s) { return s.id === id; });
    return i < 0 ? 0 : i;
  }

  function setMode() {
    var was = deckMode;
    deckMode = mq.matches;
    if (was !== deckMode) { try { window.dispatchEvent(new Event("deck-mode-change")); } catch (e) { /* старый браузер */ } }
    document.body.classList.toggle("deck-mode", deckMode);
    document.body.classList.toggle("scroll-mode", !deckMode);
    if (deckMode) {
      var first = !document.body.classList.contains("booted");
      document.body.classList.add("booted");
      if (first && !reduced) {
        requestAnimationFrame(function () { requestAnimationFrame(function () { go(indexFromHash(), true); }); });
      } else {
        go(indexFromHash(), true);
      }
    } else {
      slides.forEach(function (s) { s.classList.add("is-active"); s.classList.remove("is-past", "far"); s.removeAttribute("aria-hidden"); });
      notesPanel.hidden = true;
      if (typeof refreshSeen === "function") refreshSeen();
      var t = document.getElementById(decodeURIComponent((location.hash || "").slice(1)));
      if (t) setTimeout(function () { t.scrollIntoView(); }, 50);
    }
  }
  if (mq.addEventListener) mq.addEventListener("change", setMode); else mq.addListener(setMode);

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var busy = false;

  function navigate(n) {
    if (!deckMode || busy) return;
    n = Math.max(0, Math.min(slides.length - 1, n));
    if (n === current) return;
    var from = slides[current], to = slides[n];
    if (!reduced && from.dataset.part !== to.dataset.part) {
      busy = true;
      var btn = n > current ? $("#btnNext") : $("#btnPrev");
      var r = btn.getBoundingClientRect();
      to.style.setProperty("--cx", ((r.left + r.width / 2) / window.innerWidth * 100).toFixed(1) + "%");
      to.style.setProperty("--cy", ((r.top + r.height / 2) / window.innerHeight * 100).toFixed(1) + "%");
      from.classList.add("sink");
      to.classList.add("circle-in");
      go(n);
      setTimeout(function () {
        from.classList.remove("sink");
        to.classList.remove("circle-in");
        busy = false;
        updateFar();
      }, 1200);
    } else {
      go(n);
    }
  }
  function next() { navigate(current + 1); }
  function prev() { navigate(current - 1); }

  $("#btnNext").addEventListener("click", next);
  $("#btnPrev").addEventListener("click", prev);

  function toggleNotes() { notesOn = !notesOn; store.set("notes", notesOn); updateNotes(); }
  $("#btnNotes").addEventListener("click", toggleNotes);

  function toggleFull() {
    try {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen();
      else document.exitFullscreen();
    } catch (e) { /* полный экран недоступен */ }
  }
  $("#btnFull").addEventListener("click", toggleFull);

  /* Оглавление */
  var overview = $("#overview"), ovBody = $("#ovBody");
  function buildOverview() {
    ovBody.innerHTML = "";
    var group = null, list = null;
    slides.forEach(function (s, i) {
      var key = s.dataset.part + "|" + s.dataset.speaker;
      if (key !== group) {
        group = key;
        var box = el("div", { class: "ov-group", "data-speaker": s.dataset.speaker });
        box.appendChild(el("h3", { text: s.dataset.part + ": " + speakerName(s.dataset.speaker) }));
        list = el("div", { class: "ov-list" });
        box.appendChild(list);
        ovBody.appendChild(box);
      }
      var b = el("button", { type: "button", class: i === current ? "cur" : "" }, [
        el("span", { class: "no", text: String(i + 1) }), s.dataset.title
      ]);
      b.addEventListener("click", function () { closeOverview(); go(i); });
      list.appendChild(b);
    });
  }
  function openOverview() { if (!deckMode) return; buildOverview(); overview.hidden = false; var c = $(".cur", overview); if (c) c.focus(); }
  function closeOverview() { overview.hidden = true; }
  $("#btnOverview").addEventListener("click", openOverview);
  $("#ovClose").addEventListener("click", closeOverview);

  document.addEventListener("keydown", function (e) {
    if (!deckMode || embed || e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea") return;
    if (!overview.hidden) { if (e.key === "Escape" || e.key === "o" || e.key === "щ") closeOverview(); return; }
    var k = e.key;
    if (k === "ArrowRight" || k === "ArrowDown" || k === "PageDown" || (k === " " && tag !== "button")) { e.preventDefault(); next(); }
    else if (k === "ArrowLeft" || k === "ArrowUp" || k === "PageUp") { e.preventDefault(); prev(); }
    else if (k === "Home") { e.preventDefault(); if (!busy) go(0); }
    else if (k === "End") { e.preventDefault(); if (!busy) go(slides.length - 1); }
    else if (k === "n" || k === "т") toggleNotes();
    else if (k === "o" || k === "щ") openOverview();
    else if (k === "f" || k === "а") toggleFull();
    else if (k === "p" || k === "з") openPresenter();
  });

  /* Колесо мыши и тачпад: один жест — один слайд */
  var wheelSum = 0, wheelLock = false, lastWheel = 0, lockedAt = 0;
  function canScrollInside(target, dy) {
    var node = target;
    while (node && node !== document.body) {
      if (node.classList && node.classList.contains("inner")) {
        if (node.scrollHeight <= node.clientHeight + 2) return false;
        if (dy > 0) return node.scrollTop + node.clientHeight < node.scrollHeight - 2;
        return node.scrollTop > 2;
      }
      node = node.parentNode;
    }
    return false;
  }
  document.addEventListener("wheel", function (e) {
    if (!deckMode || !overview.hidden) return;
    var dy = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (canScrollInside(e.target, dy)) return;
    e.preventDefault();
    var now = Date.now();
    if (wheelLock) {
      lastWheel = now;
      return;
    }
    if (now - lastWheel > 250) wheelSum = 0;
    lastWheel = now;
    wheelSum += dy;
    if (Math.abs(wheelSum) >= 40) {
      if (wheelSum > 0) next(); else prev();
      wheelSum = 0;
      wheelLock = true;
      lockedAt = now;
      (function release() {
        setTimeout(function () {
          if (Date.now() - lastWheel > 220 && Date.now() - lockedAt > 850) wheelLock = false;
          else release();
        }, 120);
      })();
    }
  }, { passive: false });

  /* Свайп на планшете: влево-вправо и вверх-вниз */
  var tx = null, ty = null;
  document.addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  document.addEventListener("touchend", function (e) {
    if (tx === null || !deckMode) return;
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) next(); else prev(); }
    else if (Math.abs(dy) > 70 && !canScrollInside(e.target, -dy)) { if (dy < 0) next(); else prev(); }
    tx = ty = null;
  });

  /* ---------- Фоновая сеть на тёмных слайдах ---------- */
  function rand(seed) {
    var h = 2166136261;
    for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    return function () { h += 0x6D2B79F5; var t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  var NS = "http://www.w3.org/2000/svg";
  $$("svg.net").forEach(function (svg, k) {
    var r = rand((svg.dataset.net || "n") + k);
    svg.setAttribute("viewBox", "0 0 1600 900");
    svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
    var center = { x: 1180 + r() * 120, y: 420 + r() * 80 };
    var pts = [];
    for (var i = 0; i < 26; i++) {
      var a = r() * Math.PI * 2, d = 140 + r() * 420;
      var x = center.x + Math.cos(a) * d * 1.1, y = center.y + Math.sin(a) * d * 0.8;
      if (x < 760) x = 760 + r() * 120;
      pts.push({ x: x, y: Math.max(40, Math.min(860, y)), kind: x < center.x ? "s" : "d" });
    }
    pts.forEach(function (p, i) {
      var near = pts.map(function (q, j) { return { j: j, d: Math.hypot(p.x - q.x, p.y - q.y) }; })
        .filter(function (o) { return o.j !== i; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 2);
      near.forEach(function (o) {
        var q = pts[o.j];
        var l = document.createElementNS(NS, "line");
        svg.appendChild(l);
        l.setAttribute("x1", p.x); l.setAttribute("y1", p.y); l.setAttribute("x2", q.x); l.setAttribute("y2", q.y);
        l.setAttribute("class", p.kind);
      });
      if (i % 3 === 0) {
        var l2 = document.createElementNS(NS, "line");
        l2.setAttribute("x1", p.x); l2.setAttribute("y1", p.y); l2.setAttribute("x2", center.x); l2.setAttribute("y2", center.y);
        l2.setAttribute("class", p.kind);
        svg.appendChild(l2);
      }
    });
    pts.forEach(function (p, i) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", p.x); c.setAttribute("cy", p.y); c.setAttribute("r", 4 + r() * 5);
      c.setAttribute("class", p.kind); c.style.setProperty("--i", i);
      svg.appendChild(c);
    });
    var cc = document.createElementNS(NS, "circle");
    cc.setAttribute("cx", center.x); cc.setAttribute("cy", center.y); cc.setAttribute("r", 16);
    cc.setAttribute("class", "p");
    svg.appendChild(cc);
  });

  /* ---------- Карта власти ---------- */
  (function powerMap() {
    var map = $("#powerMap"), svg = $("#mapLines"), info = $("#mapInfo");
    if (!map) return;
    var byId = {};
    S.mapNodes.forEach(function (n) { byId[n.id] = n; });
    S.mapEdges.forEach(function (e) {
      var a = byId[e[0]], b = byId[e[1]];
      var line = document.createElementNS(NS, "line");
      line.setAttribute("x1", a.x * 5.6); line.setAttribute("y1", a.y * 4.6);
      line.setAttribute("x2", b.x * 5.6); line.setAttribute("y2", b.y * 4.6);
      line.setAttribute("class", e[2]);
      line.dataset.a = e[0]; line.dataset.b = e[1];
      svg.appendChild(line);
    });
    S.mapNodes.forEach(function (n) {
      var btn = el("button", { type: "button", class: "node " + n.kind, "aria-pressed": "false", text: n.label });
      btn.style.left = n.x + "%"; btn.style.top = n.y + "%";
      btn.addEventListener("click", function () { select(n.id); });
      map.appendChild(btn);
      n.btn = btn;
    });
    function select(id) {
      var n = byId[id];
      S.mapNodes.forEach(function (m) { m.btn.setAttribute("aria-pressed", m.id === id ? "true" : "false"); });
      map.classList.add("has-focus");
      $$("line", svg).forEach(function (l) { l.classList.toggle("on", l.dataset.a === id || l.dataset.b === id); });
      info.innerHTML = "";
      info.appendChild(el("h3", { text: n.title }));
      info.appendChild(el("p", { class: "kind", text: n.type }));
      info.appendChild(el("p", { text: n.how }));
      info.appendChild(el("p", { class: "ex", text: "Пример: " + n.ex }));
    }
  })();

  /* ---------- Игры: по одной ситуации ---------- */
  $$("[data-game]").forEach(function (box) {
    var game = S.games[box.dataset.game];
    var idx, results;

    function start() { idx = 0; results = []; show(); }

    function dots() {
      var d = el("div", { class: "dots" });
      game.items.forEach(function (_, i) {
        var cls = results[i] === true ? "ok" : results[i] === false ? "no" : "";
        if (i === idx) cls += " cur";
        d.appendChild(el("i", { class: cls.trim() }));
      });
      return d;
    }

    function show() {
      var item = game.items[idx];
      box.innerHTML = "";
      box.appendChild(el("div", { class: "count" }, [el("span", { text: "Ситуация " + (idx + 1) + " из " + game.items.length }), dots()]));
      box.appendChild(el("div", { class: "situ", text: item.text }));
      var ans = el("div", { class: "answers" });
      var foot = el("div", { class: "qfoot" });
      game.options.forEach(function (opt) {
        var b = el("button", { type: "button", text: opt });
        b.addEventListener("click", function () {
          var ok = opt === item.answer;
          results[idx] = ok;
          $$("button", ans).forEach(function (x) {
            x.disabled = true;
            if (x.textContent === item.answer) x.classList.add("right");
          });
          if (!ok) b.classList.add("wrong");
          box.insertBefore(el("div", { class: "verdict " + (ok ? "ok" : "no") }, [
            icon(ok ? "i-check" : "i-x"),
            el("div", null, [el("b", { text: ok ? "Верно!" : "Правильный ответ: " + item.answer }), item.why])
          ]), foot);
          var last = idx === game.items.length - 1;
          var nb = el("button", { type: "button", class: "btn primary small", text: last ? "Итог" : "Следующая ситуация" });
          nb.addEventListener("click", function () { if (last) finish(); else { idx++; show(); } });
          foot.appendChild(nb);
          $(".count", box).replaceChild(dots(), $(".dots", box));
          nb.focus();
        });
        ans.appendChild(b);
      });
      box.appendChild(ans);
      box.appendChild(foot);
    }

    function finish() {
      var right = results.filter(Boolean).length;
      box.innerHTML = "";
      box.appendChild(el("div", { class: "count" }, [el("span", { text: "Готово" }), dots()]));
      box.appendChild(el("div", { class: "score-big grad", text: right + " из " + game.items.length }));
      box.appendChild(el("p", { class: "muted", text: right === game.items.length ? "Все ответы верные." : "Правильных ответов. Ошибки разобрали выше." }));
      var again = el("button", { type: "button", class: "btn small", text: "Пройти снова" });
      again.addEventListener("click", start);
      box.appendChild(again);
    }

    start();
  });

  /* ---------- Плитки ресурсов ---------- */
  /* Открыта только одна карточка, иначе слайд не помещается */
  $$("[data-tiles]").forEach(function (box) {
    var tiles = $$(".tile", box);
    var detail = box.dataset.detail ? document.getElementById(box.dataset.detail) : null;
    var empty = detail ? detail.innerHTML : "";
    tiles.forEach(function (t) {
      t.addEventListener("click", function () {
        var open = t.getAttribute("aria-expanded") !== "true";
        tiles.forEach(function (o) { o.setAttribute("aria-expanded", "false"); });
        t.setAttribute("aria-expanded", open ? "true" : "false");
        if (detail) {
          if (!open) { detail.innerHTML = empty; detail.classList.remove("on"); return; }
          var ex = $(".ex", t);
          detail.innerHTML = "";
          var hc = $("h3", t).cloneNode(true); $$(".tip", hc).forEach(function (x) { x.remove(); });
          detail.appendChild(el("h3", { text: hc.textContent.replace(/\s+/g, " ").trim() }));
          var body = el("div", { class: "td-body" });
          body.innerHTML = ex.innerHTML;
          var img = $("img", body);
          if (img) { detail.classList.add("has-pic"); detail.insertBefore(img, detail.firstChild); } else detail.classList.remove("has-pic");
          detail.appendChild(body);
          detail.classList.remove("on"); void detail.offsetWidth; detail.classList.add("on");
        }
      });
    });
  });

  /* ---------- Кнопки «Показать ответ» ---------- */
  $$(".reveal").forEach(function (b) {
    b.addEventListener("click", function () {
      var a = b.nextElementSibling;
      a.hidden = !a.hidden;
      b.textContent = a.hidden ? (b.dataset.label || "Показать ответ") : "Скрыть";
    });
    b.dataset.label = b.textContent;
  });

  /* ---------- Схема власти РК ---------- */
  (function scheme() {
    var info = $("#branchInfo");
    var btns = $$("[data-branch]");
    btns.forEach(function (b) {
      b.addEventListener("click", function () {
        var d = S.branches[b.dataset.branch];
        btns.forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        info.innerHTML = "";
        info.appendChild(el("h3", { text: d.title }));
        var ul = el("ul");
        d.items.forEach(function (t, i) { var li = el("li", { text: t }); li.style.animationDelay = (i * 0.06) + "s"; ul.appendChild(li); });
        info.appendChild(ul);
      });
    });
  })();

  /* ---------- Курултай: полукруг ---------- */
  (function hemicycle() {
    var svg = $("#hemi"), list = $("#parties");
    if (!svg) return;
    var total = S.parties.reduce(function (s, p) { return s + p.seats; }, 0);
    var rows = 7, r0 = 78, r1 = 188, cx = 200, cy = 205;
    var radii = [], sum = 0;
    for (var i = 0; i < rows; i++) { radii.push(r0 + (r1 - r0) * i / (rows - 1)); sum += radii[i]; }
    var counts = radii.map(function (r) { return Math.floor(total * r / sum); });
    var left = total - counts.reduce(function (a, b) { return a + b; }, 0);
    for (var j = rows - 1; left > 0; j--, left--) counts[j]++;
    var seats = [];
    radii.forEach(function (r, ri) {
      var n = counts[ri];
      for (var k = 0; k < n; k++) {
        var a = Math.PI - (n === 1 ? Math.PI / 2 : Math.PI * k / (n - 1));
        seats.push({ x: cx + r * Math.cos(a), y: cy - r * Math.sin(a), a: a });
      }
    });
    seats.sort(function (p, q) { return q.a - p.a; });
    var pi = 0, used = 0;
    seats.forEach(function (st, i) {
      while (used >= S.parties[pi].seats) { pi++; used = 0; }
      used++;
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", st.x.toFixed(1)); c.setAttribute("cy", st.y.toFixed(1)); c.setAttribute("r", 6.2);
      c.setAttribute("fill", S.parties[pi].color);
      c.style.setProperty("--i", i);
      svg.appendChild(c);
    });
    var t = document.createElementNS(NS, "text");
    t.setAttribute("x", cx); t.setAttribute("y", cy - 14); t.setAttribute("text-anchor", "middle");
    t.setAttribute("font-family", "Unbounded, sans-serif"); t.setAttribute("font-size", "34"); t.setAttribute("font-weight", "700"); t.setAttribute("fill", "#121a2e");
    t.textContent = total;
    t.setAttribute("data-count", total);
    svg.appendChild(t);
    S.parties.forEach(function (p) {
      var dot = el("i"); dot.style.background = p.color;
      list.appendChild(el("li", { class: "rv" }, [dot, el("span", { text: p.name }), el("b", { text: String(p.seats), "data-count": String(p.seats) })]));
    });
  })();

  /* ---------- Симулятор ленты ---------- */
  (function feedSim() {
    var topics = S.feed.topics;
    var feedEl = $("#feed"), barsEl = $("#feedBars"), noteEl = $("#feedNote"), roundEl = $("#feedRound");
    var weights, round, current, used;
    var TOPIC_COLORS = ["linear-gradient(135deg,#4c6ef5,#7048e8)", "linear-gradient(135deg,#20c997,#0b8a63)", "linear-gradient(135deg,#f06595,#ae3ec9)", "linear-gradient(135deg,#ffa94d,#e8590c)", "linear-gradient(135deg,#66d9e8,#1098ad)", "linear-gradient(135deg,#ffd43b,#f59f00)"];

    function reset() {
      weights = {}; used = {};
      topics.forEach(function (t) { weights[t] = 1; used[t] = 0; });
      round = 1; noteEl.hidden = true;
      current = topics.slice().sort(function () { return Math.random() - 0.5; });
      render();
    }
    function pickTopic() {
      var total = topics.reduce(function (s, t) { return s + weights[t]; }, 0);
      var r = Math.random() * total;
      for (var i = 0; i < topics.length; i++) { r -= weights[topics[i]]; if (r <= 0) return topics[i]; }
      return topics[topics.length - 1];
    }
    function postTitle(topic) {
      var list = S.feed.posts[topic];
      var t = list[used[topic] % list.length]; used[topic]++; return t;
    }
    function render() {
      feedEl.innerHTML = "";
      current.forEach(function (topic, i) {
        var like = el("button", { type: "button", class: "like", "aria-pressed": "false", text: "Нравится" });
        like.dataset.topic = topic;
        like.addEventListener("click", function () {
          like.setAttribute("aria-pressed", like.getAttribute("aria-pressed") === "true" ? "false" : "true");
        });
        var av = el("span", { class: "av" });
        av.style.background = TOPIC_COLORS[topics.indexOf(topic) % TOPIC_COLORS.length];
        var li = el("li", { class: "post" }, [el("div", { class: "t" }, [av, el("div", null, [el("span", { class: "topic", text: topic }), postTitle(topic)])]), like]);
        li.style.animationDelay = (i * 0.05) + "s";
        feedEl.appendChild(li);
      });
      var counts = {};
      topics.forEach(function (t) { counts[t] = 0; });
      current.forEach(function (t) { counts[t]++; });
      barsEl.innerHTML = "";
      topics.forEach(function (t) {
        var share = Math.round(counts[t] / current.length * 100);
        var fill = el("i");
        barsEl.appendChild(el("li", null, [t + ": " + share + "%", el("div", { class: "bar" }, [fill])]));
        requestAnimationFrame(function () { requestAnimationFrame(function () { fill.style.width = share + "%"; }); });
      });
      roundEl.textContent = "Обновлений ленты: " + (round - 1);
      var top = topics.reduce(function (a, b) { return counts[a] >= counts[b] ? a : b; });
      var share = counts[top] / current.length;
      if (round > 1 && share >= 0.5) {
        noteEl.hidden = false;
        noteEl.innerHTML = "";
        noteEl.appendChild(el("b", { text: Math.round(share * 100) + "% ленты — тема «" + top + "». " }));
        noteEl.appendChild(document.createTextNode("Вы ничего не настраивали, это сделал алгоритм по вашим лайкам. Так возникает «пузырь фильтров»: человек видит всё больше одного и того же и не встречает других мнений."));
      } else if (round > 3) {
        noteEl.hidden = false;
        noteEl.textContent = "Вы лайкаете разное, поэтому лента остаётся разнообразной. Попробуйте лайкать только одну тему.";
      }
    }
    $("#feedNext").addEventListener("click", function () {
      $$(".like", feedEl).forEach(function (b) { if (b.getAttribute("aria-pressed") === "true") weights[b.dataset.topic] *= 2.6; });
      current = [];
      for (var i = 0; i < 6; i++) current.push(pickTopic());
      round++;
      render();
    });
    $("#feedReset").addEventListener("click", reset);
    reset();
  })();

  /* ---------- Голосование ---------- */
  (function poll() {
    var tabs = $("#pollTabs"), box = $("#poll");
    var empty = function () { return S.polls.map(function (p) { return p.opts.map(function () { return 0; }); }); };
    var counts = store.get("poll-counts", empty());
    if (!Array.isArray(counts) || counts.length !== S.polls.length) counts = empty();
    var active = 0;
    S.polls.forEach(function (p, i) {
      var t = el("button", { type: "button", class: "tab", role: "tab", "aria-selected": i === 0 ? "true" : "false", text: "Вопрос " + (i + 1) });
      t.addEventListener("click", function () { active = i; draw(); });
      tabs.appendChild(t);
    });
    function draw() {
      $$(".tab", tabs).forEach(function (t, i) { t.setAttribute("aria-selected", i === active ? "true" : "false"); });
      var p = S.polls[active], c = counts[active];
      var total = c.reduce(function (s, x) { return s + x; }, 0);
      box.innerHTML = "";
      box.appendChild(el("p", { class: "poll-q", text: p.q }));
      p.opts.forEach(function (o, j) {
        var fill = el("i");
        var pct = total ? Math.round(c[j] / total * 100) : 0;
        var minus = el("button", { type: "button", "aria-label": "Убрать голос: " + o, text: "−" });
        var plus = el("button", { type: "button", "aria-label": "Добавить голос: " + o, text: "+" });
        minus.addEventListener("click", function () { if (c[j] > 0) { c[j]--; save(); } });
        plus.addEventListener("click", function () { c[j]++; save(); });
        box.appendChild(el("div", { class: "popt" }, [
          el("span", { class: "name", text: o }),
          el("div", { class: "ctl" }, [minus, el("span", { class: "cnt", text: c[j] + " · " + pct + "%" }), plus]),
          el("div", { class: "bar" }, [fill])
        ]));
        requestAnimationFrame(function () { fill.style.width = pct + "%"; });
      });
      box.appendChild(el("p", { class: "small muted", text: "Всего голосов: " + total }));
    }
    function save() { store.set("poll-counts", counts); draw(); }
    $("#pollReset").addEventListener("click", function () { counts[active] = counts[active].map(function () { return 0; }); save(); });
    draw();
  })();

  /* ---------- Дискуссия (резерв) ---------- */
  (function discussion() {
    var list = $("#discussList");
    if (!list) return;
    S.discuss.forEach(function (q) {
      var b = el("button", { type: "button", "aria-pressed": "false", text: q });
      b.addEventListener("click", function () {
        $$("button", list).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      });
      list.appendChild(el("li", null, [b]));
    });
  })();

  /* ---------- Позиции в споре к кейсу ---------- */
  (function debate() {
    var box = $("#debate"), d = S.debate;
    if (!box || !d) return;
    box.appendChild(el("p", { class: "debate-q", text: d.q }));
    var cols = el("div", { class: "debate-cols" });
    [["power", "Это власть", "i-bolt"], ["influence", "Это только влияние", "i-megaphone"]].forEach(function (side) {
      var col = el("div", { class: "pos " + side[0] }, [el("h3", null, [icon(side[2]), side[1]])]);
      d[side[0]].forEach(function (arg, i) {
        var b = el("button", { type: "button", class: "reveal", text: "Аргумент " + (i + 1) });
        var a = el("div", { class: "answer", text: arg });
        a.hidden = true;
        b.addEventListener("click", function () { a.hidden = !a.hidden; b.textContent = a.hidden ? "Аргумент " + (i + 1) : "Скрыть"; });
        col.appendChild(el("div", { class: "arg" }, [b, a]));
      });
      cols.appendChild(col);
    });
    box.appendChild(cols);
  })();

  /* ---------- Таймеры: цвет и короткий сигнал в конце ---------- */
  var muted = store.get("timer-muted", false);
  function beep() {
    if (muted) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      var ctx = new AC();
      [0, 0.35, 0.7].forEach(function (t) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.value = 880;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.25);
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
      });
      setTimeout(function () { try { ctx.close(); } catch (e) { /* нет звука */ } }, 1500);
    } catch (e) { /* звук недоступен */ }
  }
  function syncMute() {
    $$(".t-mute").forEach(function (b) {
      b.setAttribute("aria-pressed", muted ? "true" : "false");
      b.setAttribute("aria-label", muted ? "Звук выключен" : "Звук включён");
      b.innerHTML = "";
      b.appendChild(icon(muted ? "i-mute" : "i-volume"));
    });
  }
  $$("[data-timer]").forEach(function (box) {
    var FULL = parseInt(box.dataset.timer, 10) || 120, left = FULL, timer = null;
    var clock = $(".clock", box), ring = $(".fg", box), start = $(".t-start", box);
    var C = 2 * Math.PI * 44;
    ring.style.strokeDasharray = C;
    function show() {
      var m = Math.floor(left / 60), s = left % 60;
      clock.textContent = m + ":" + (s < 10 ? "0" : "") + s;
      box.classList.toggle("warn", left > 0 && left <= 30);
      box.classList.toggle("done", left === 0);
      ring.style.strokeDashoffset = C * (1 - left / FULL);
    }
    start.addEventListener("click", function () {
      if (timer) { clearInterval(timer); timer = null; start.textContent = "Продолжить"; return; }
      if (left === 0) left = FULL;
      start.textContent = "Пауза";
      timer = setInterval(function () {
        left--; show();
        if (left <= 0) { clearInterval(timer); timer = null; start.textContent = "Старт"; beep(); }
      }, 1000);
    });
    $(".t-reset", box).addEventListener("click", function () { clearInterval(timer); timer = null; left = FULL; start.textContent = "Старт"; show(); });
    $(".t-mute", box).addEventListener("click", function () { muted = !muted; store.set("timer-muted", muted); syncMute(); });
    show();
  });
  syncMute();

  /* ---------- Опрос с телефонов: 10 вопросов и живые результаты ---------- */
  var votePoll = (function () {
    var V = S.vote || {}, Q = V.questions || [];
    var tiles = $("#vpTiles"), cards = $("#vpCards");
    var none = { enter: function () {} };
    if (!tiles || !cards || !Q.length) return none;
    var COL = ["#9c36b5", "#e64980", "#3657d6", "#e59a12"];
    var okId = /^[a-z0-9-]{4,24}$/;
    var online = !!V.db;
    var data = null, linkOk = null, busy = false, timer = null;

    function plural(n, one, few, many) {
      var a = n % 10, b = n % 100;
      if (a === 1 && b !== 11) return one;
      if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
      return many;
    }
    function today() {
      var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
      return "d" + d.getFullYear() + (m < 10 ? "0" : "") + m + (day < 10 ? "0" : "") + day;
    }
    function rnd(n) {
      var abc = "abcdefghijkmnpqrstuvwxyz23456789", s = "";
      for (var i = 0; i < n; i++) s += abc.charAt(Math.floor(Math.random() * abc.length));
      return s;
    }
    // Сессия опроса: своя на каждый день. «Начать опрос заново» создаёт новую,
    // чтобы ответы прогона не смешались с ответами на защите.
    var sess = store.get("vote-session", null);
    if (!sess || sess.day !== today() || !okId.test(sess.id || "")) { sess = { day: today(), id: today() }; store.set("vote-session", sess); }

    // Автоочистка базы: при каждом открытии сайта удаляются дни опроса старше
    // позавчера (сегодня и вчера не трогаем). Сама база не растёт бесконечно.
    if (online) {
      var base = new Date();
      for (var di = 2; di <= 30; di++) {
        var pd = new Date(base.getFullYear(), base.getMonth(), base.getDate() - di);
        var pm = pd.getMonth() + 1, pday = pd.getDate();
        var oldId = "d" + pd.getFullYear() + (pm < 10 ? "0" : "") + pm + (pday < 10 ? "0" : "") + pday;
        fetch(V.db.replace(/\/+$/, "") + "/v/" + oldId + ".json", { method: "DELETE" }).catch(function () {});
      }
    }

    function pollUrl() { return V.page + "?s=" + sess.id; }
    function drawQr() {
      var box = $("#vpQr");
      box.innerHTML = "";
      var q = el("div", { class: "qr-img" });
      try { q.innerHTML = QR.svg(pollUrl(), { label: "QR-код опроса" }); } catch (e) { q.textContent = ""; }
      box.appendChild(q);
      box.appendChild(el("p", { text: "Наведите камеру телефона" }));
      box.appendChild(el("a", { class: "vp-open small", href: pollUrl(), target: "_blank", rel: "noopener", text: "Открыть опрос на этом устройстве" }));
      $("#vpSess").textContent = "Сессия: " + sess.id;
    }

    function tally() {
      var a = (data && data.a) || {}, seen = (data && data.s) || {}, devs = {}, done = 0;
      var counts = Q.map(function (q) { return q.o.map(function () { return 0; }); });
      Object.keys(seen).forEach(function (d) { devs[d] = 1; });
      Object.keys(a).forEach(function (d) {
        var row = a[d] || {}, n = 0;
        devs[d] = 1;
        Q.forEach(function (q, i) {
          var v = row["q" + i];
          if (typeof v === "number" && v >= 0 && v < q.o.length && v === Math.floor(v)) { counts[i][v]++; n++; }
        });
        if (n === Q.length) done++;
      });
      return { joined: Object.keys(devs).length, done: done, counts: counts };
    }
    function sum(arr) { return arr.reduce(function (x, y) { return x + y; }, 0); }
    function pct(c, n) { return n ? Math.round(c / n * 100) : 0; }

    function drawTiles(t) {
      $("#vpJoined").textContent = t.joined;
      $("#vpDone").textContent = t.done;
      tiles.innerHTML = "";
      Q.forEach(function (q, i) {
        var c = t.counts[i], n = sum(c);
        var stack = el("div", { class: "vp-stack" });
        c.forEach(function (x, j) { if (x) stack.appendChild(el("i", { style: "width:" + (x / n * 100) + "%;background:" + COL[j % COL.length] })); });
        tiles.appendChild(el("div", { class: "vp-tile" }, [
          el("div", { class: "n" }, [String(i + 1), el("em", { text: q.t })]),
          el("div", { class: "q", text: q.h || q.q }),
          stack,
          el("div", { class: "c", text: n + " " + plural(n, "ответ", "ответа", "ответов") })
        ]));
      });
    }
    function drawCards(t) {
      var rates = Q.map(function (q, i) { var n = sum(t.counts[i]); return q.r === undefined || !n ? null : pct(t.counts[i][q.r], n); });
      var known = rates.filter(function (r) { return r !== null; });
      var best = known.length > 1 ? Math.max.apply(null, known) : null, hard = known.length > 1 ? Math.min.apply(null, known) : null;
      if (best === hard) { best = null; hard = null; }
      var sumBox = $("#vpSum");
      sumBox.innerHTML = "";
      if (!online) sumBox.appendChild(document.createTextNode("Опрос с телефонов не подключён. Голосуем руками на прошлом слайде."));
      else if (!t.joined) sumBox.appendChild(document.createTextNode("Пока нет ответов. QR-код для опроса — на прошлом слайде."));
      else {
        sumBox.appendChild(document.createTextNode("Участников: "));
        sumBox.appendChild(el("b", { text: String(t.joined) }));
        sumBox.appendChild(document.createTextNode(". "));
        if (known.length) {
          sumBox.appendChild(document.createTextNode("На вопросы на знание верно в среднем "));
          sumBox.appendChild(el("b", { text: Math.round(sum(known) / known.length) + "%" }));
          sumBox.appendChild(document.createTextNode("."));
        }
      }
      if (online && linkOk === false) sumBox.appendChild(el("span", { class: "vp-off", text: data ? " Нет связи с опросом: показаны последние полученные данные." : " Нет связи с опросом. Проверьте интернет." }));
      cards.innerHTML = "";
      var bestDone = false, hardDone = false;
      Q.forEach(function (q, i) {
        var c = t.counts[i], n = sum(c), top = n ? c.indexOf(Math.max.apply(null, c)) : -1;
        var card = el("div", { class: "vp-card" });
        if (rates[i] !== null && rates[i] === best && !bestDone) { card.appendChild(el("span", { class: "vp-badge best", text: "лучше всего знают" })); bestDone = true; }
        else if (rates[i] !== null && rates[i] === hard && !hardDone) { card.appendChild(el("span", { class: "vp-badge hard", text: "сложнее всего" })); hardDone = true; }
        card.appendChild(el("div", { class: "n" }, [el("b", { text: String(i + 1) }), q.t]));
        card.appendChild(el("p", { class: "q", text: q.h || q.q }));
        (q.s || q.o).forEach(function (o, j) {
          var p = pct(c[j], n), cls = "vp-opt";
          if (q.r !== undefined && j === q.r) cls += " ok";
          else if (q.r === undefined && j === top) cls += " top";
          var bar = el("i");
          bar.style.width = p + "%";
          card.appendChild(el("div", { class: cls }, [
            el("div", { class: "l" }, [el("span", { text: (q.r === j ? "✓ " : "") + o }), el("b", { text: p + "%" })]),
            el("div", { class: "vp-bar" }, [bar])
          ]));
        });
        var foot = el("div", { class: "rate" });
        if (!n) foot.textContent = "Пока нет ответов";
        else if (q.r === undefined) foot.textContent = "Ответили " + n;
        else { foot.appendChild(document.createTextNode("Верно: ")); foot.appendChild(el("b", { text: rates[i] + "%" })); foot.appendChild(document.createTextNode(" из " + n)); }
        card.appendChild(foot);
        cards.appendChild(card);
      });
    }
    function draw() { var t = tally(); drawTiles(t); drawCards(t); }

    function setLink(ok) {
      linkOk = ok;
      var st = $("#vpStatus");
      st.classList.toggle("off", !ok);
      $("span", st).textContent = ok ? "Обновляется само, пока зал отвечает" : "Нет связи с опросом. Проверьте интернет или голосуйте руками.";
    }
    function pull() {
      if (busy || !online) return;
      busy = true;
      var ctl = window.AbortController ? new AbortController() : null;
      var stop = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
      var opts = { cache: "no-store" };
      if (ctl) opts.signal = ctl.signal;
      fetch(V.db.replace(/\/+$/, "") + "/v/" + sess.id + ".json", opts)
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (j) { data = j || {}; setLink(true); draw(); })
        .catch(function () { setLink(false); draw(); })
        .then(function () { clearTimeout(stop); busy = false; });
    }
    function run(on) {
      if (on && !timer && online) { pull(); timer = setInterval(pull, 2500); }
      if (!on && timer) { clearInterval(timer); timer = null; }
    }

    // Переключатель «Голосуем руками»
    var title = $("#pollTitle"), sub = $("#pollSub"), mode = $("#pollMode");
    var onTitle = title.textContent, onSub = sub.textContent;
    var hands = false;
    function setHands(h) {
      hands = h;
      $("#vpOnline").hidden = h; $("#pollHands").hidden = !h; $("#pollTabs").hidden = !h; $("#pollReset").hidden = !h;
      $("#vpNew").hidden = h || !online; $("#vpSess").hidden = h || !online;
      title.textContent = h ? "Опрос: поднимите руку" : onTitle;
      sub.textContent = h ? "Считаем руки кнопками «+». Метод быстрого опроса из курса социологии." : onSub;
      mode.textContent = h ? "Вернуться к QR-коду" : "Нет интернета? Голосуем руками";
    }
    mode.hidden = !online;
    mode.addEventListener("click", function () { setHands(!hands); });

    // «Начать опрос заново»: нужно нажать два раза, чтобы не сбросить случайно
    var newBtn = $("#vpNew"), newText = newBtn.textContent, armed = null;
    newBtn.addEventListener("click", function () {
      if (!armed) {
        newBtn.textContent = "Нажмите ещё раз: начать заново";
        armed = setTimeout(function () { newBtn.textContent = newText; armed = null; }, 4000);
        return;
      }
      clearTimeout(armed); armed = null; newBtn.textContent = newText;
      sess = { day: today(), id: today() + "-" + rnd(3) };
      store.set("vote-session", sess);
      data = null; drawQr(); draw(); pull();
    });

    drawQr();
    setHands(!online);
    draw();
    if (!online) $("#vpStatus").hidden = true;

    // В режиме прокрутки (телефон, узкий экран) обновляем, пока слайд виден
    var seenNow = {};
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        if (deckMode) return;
        es.forEach(function (e) { seenNow[e.target.id] = e.isIntersecting; });
        run(!!(seenNow.vote || seenNow["vote-live"]));
      }, { threshold: 0.2 });
      io.observe($("#vote")); io.observe($("#vote-live"));
    }
    window.addEventListener("deck-mode-change", function () { run(false); });
    return { enter: function (id) { run(id === "vote" || id === "vote-live"); } };
  })();

  /* ---------- Кнопки перехода к слайду ---------- */
  $$("[data-goto]").forEach(function (b) {
    b.addEventListener("click", function () {
      var i = slides.findIndex(function (s) { return s.id === b.dataset.goto; });
      if (i >= 0) navigate(i);
    });
  });

  /* ---------- Викторина ---------- */
  (function quiz() {
    var box = $("#quizBox");
    var i, right, list, full = false;
    function pick() {
      if (deckMode && !full && S.quizScreen && S.quizScreen.length) return S.quizScreen.map(function (k) { return S.quiz[k]; });
      return S.quiz;
    }
    function begin() { list = pick(); i = 0; right = 0; ask(); }
    window.addEventListener("deck-mode-change", function () { begin(); });
    function ask() {
      var q = list[i];
      box.innerHTML = "";
      box.appendChild(el("p", { class: "small muted", text: "Вопрос " + (i + 1) + " из " + list.length }));
      box.appendChild(el("p", { class: "poll-q", style: "font-size:1.4rem;margin-bottom:1rem", text: q.q }));
      var opts = el("div", { class: "qopts" });
      var exp = el("p", { class: "qexp", "aria-live": "polite" });
      var nextBtn = el("button", { type: "button", class: "btn primary small", text: i + 1 < list.length ? "Следующий вопрос" : "Результат" });
      nextBtn.hidden = true;
      var order = q.a.map(function (_, k) { return k; });
      for (var k = order.length - 1; k > 0; k--) { var r = Math.floor(Math.random() * (k + 1)); var t = order[k]; order[k] = order[r]; order[r] = t; }
      var rightBtn;
      order.forEach(function (j) {
        var b = el("button", { type: "button", text: q.a[j] });
        if (j === q.right) rightBtn = b;
        b.addEventListener("click", function () {
          $$("button", opts).forEach(function (x) { x.disabled = true; });
          rightBtn.classList.add("right");
          if (j === q.right) { right++; exp.textContent = "Верно. " + q.exp; }
          else { b.classList.add("wrong"); exp.textContent = "Неверно. " + q.exp; }
          nextBtn.hidden = false; nextBtn.focus();
        });
        opts.appendChild(b);
      });
      nextBtn.addEventListener("click", function () { i++; if (i < list.length) ask(); else finish(); });
      box.appendChild(opts); box.appendChild(exp); box.appendChild(nextBtn);
    }
    function finish() {
      var n = list.length;
      var share = right / n;
      var msg = share >= 0.9 ? "Отлично, вы хорошо разобрались в теме." : share >= 0.6 ? "Хороший результат." : "Стоит ещё раз посмотреть слайды.";
      box.innerHTML = "";
      box.appendChild(el("div", { class: "qresult", text: right + " из " + n }));
      box.appendChild(el("p", { text: msg }));
      var again = el("button", { type: "button", class: "btn primary small", text: "Пройти ещё раз" });
      again.addEventListener("click", begin);
      box.appendChild(again);
      if (list.length < S.quiz.length) {
        var all = el("button", { type: "button", class: "btn small", text: "Все " + S.quiz.length + " вопросов" });
        all.addEventListener("click", function () { full = true; begin(); });
        box.appendChild(all);
      }
    }
    begin();
  })();

  /* ---------- Заголовки по словам ---------- */
  $$(".slide h2.h-l, .slide h2.h-m, .opener h2").forEach(function (h) {
    if (h.children.length) return;
    var words = h.textContent.trim().split(/\s+/);
    h.textContent = "";
    words.forEach(function (w, i) {
      var inner = el("span", { text: w });
      var outer = el("span", { class: "w" }, [inner]);
      outer.style.setProperty("--wi", i);
      h.appendChild(outer);
      if (i < words.length - 1) h.appendChild(document.createTextNode(" "));
    });
    h.classList.remove("rv");
    h.classList.add("split");
  });

  /* ---------- Счётчики ---------- */
  function fmt(v, dec) {
    return v.toFixed(dec).replace(".", ",");
  }
  function countUp(node) {
    var target = parseFloat(node.getAttribute("data-count"));
    var dec = parseInt(node.getAttribute("data-dec") || "0", 10);
    if (reduced || isNaN(target)) { node.textContent = fmt(target, dec); return; }
    var t0 = null, dur = 1600, delay = 350;
    node.textContent = fmt(0, dec);
    if (node._raf) cancelAnimationFrame(node._raf);
    function step(t) {
      if (t0 === null) t0 = t + delay;
      var k = Math.max(0, Math.min(1, (t - t0) / dur));
      var e = 1 - Math.pow(2, -10 * k);
      node.textContent = fmt(target * (k === 1 ? 1 : e), dec);
      if (k < 1) node._raf = requestAnimationFrame(step);
    }
    node._raf = requestAnimationFrame(step);
  }

  /* ---------- Живая сеть частиц ---------- */
  var particles = (function () {
    var cv = document.createElement("canvas");
    cv.className = "particles";
    cv.setAttribute("aria-hidden", "true");
    var ctx = cv.getContext("2d");
    var P = [], W = 0, H = 0, running = false, mouse = { x: -9999, y: -9999 };
    var COLORS = ["165,184,255", "255,210,122", "99,230,190"];

    function size() {
      var r = cv.parentNode.getBoundingClientRect();
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function seed() {
      P = [];
      var n = Math.max(55, Math.min(115, Math.round(W * H / 14000)));
      for (var i = 0; i < n; i++) {
        P.push({
          x: Math.random() * W, y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4,
          r: 1 + Math.random() * 2.2, c: COLORS[i % 3 === 2 ? 2 : (Math.random() < 0.55 ? 0 : 1)]
        });
      }
    }
    function frame() {
      if (!running) return;
      ctx.clearRect(0, 0, W, H);
      var i, j, p, q, dx, dy, d;
      for (i = 0; i < P.length; i++) {
        p = P[i];
        p.x += p.vx; p.y += p.vy;
        if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20;
        if (p.y < -20) p.y = H + 20; else if (p.y > H + 20) p.y = -20;
        dx = p.x - mouse.x; dy = p.y - mouse.y; d = Math.sqrt(dx * dx + dy * dy);
        if (d < 150 && d > 0.1) { p.x += dx / d * 0.9; p.y += dy / d * 0.9; }
      }
      for (i = 0; i < P.length; i++) {
        p = P[i];
        var fade = 0.3 + 0.7 * (p.x / W);
        for (j = i + 1; j < P.length; j++) {
          q = P[j];
          dx = p.x - q.x; dy = p.y - q.y;
          if (dx > 130 || dx < -130 || dy > 130 || dy < -130) continue;
          d = Math.sqrt(dx * dx + dy * dy);
          if (d < 130) {
            ctx.strokeStyle = "rgba(" + p.c + "," + ((1 - d / 130) * 0.32 * fade).toFixed(3) + ")";
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
          }
        }
        dx = p.x - mouse.x; dy = p.y - mouse.y; d = Math.sqrt(dx * dx + dy * dy);
        if (d < 210) {
          ctx.strokeStyle = "rgba(255,255,255," + ((1 - d / 210) * 0.35).toFixed(3) + ")";
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
        }
        ctx.fillStyle = "rgba(" + p.c + "," + (0.55 + 0.45 * fade).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      requestAnimationFrame(frame);
    }
    document.addEventListener("mousemove", function (e) {
      if (!cv.parentNode) return;
      var r = cv.getBoundingClientRect();
      mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top;
    });
    document.addEventListener("mouseleave", function () { mouse.x = mouse.y = -9999; });
    window.addEventListener("resize", function () { if (running) { size(); seed(); } });
    return {
      attach: function (slide) {
        if (reduced) return;
        slide.insertBefore(cv, slide.firstChild);
        size(); seed();
        if (!running) { running = true; requestAnimationFrame(frame); }
      },
      stop: function () { running = false; if (cv.parentNode) cv.parentNode.removeChild(cv); }
    };
  })();
  if (!reduced) $$(".slide.dark").forEach(function (s) { s.classList.add("has-particles"); });

  /* ---------- Наклон карточек ---------- */
  if (!reduced && window.matchMedia("(hover: hover)").matches) {
    $$(".card, .branch, .stat, .step4, .obtn, .plan > div, .check, .mech > div, .agenda > div, .roles > div, .conclusion > div, .t321 > div").forEach(function (c) {
      c.classList.add("tilt");
      c.addEventListener("mousemove", function (e) {
        if (!deckMode) return;
        var r = c.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        c.style.transition = "transform 0.12s ease-out";
        c.style.transform = "perspective(900px) rotateX(" + (-py * 8).toFixed(2) + "deg) rotateY(" + (px * 10).toFixed(2) + "deg) translateY(-4px)";
      });
      c.addEventListener("mouseleave", function () {
        c.style.transition = "transform 0.7s cubic-bezier(0.16, 1, 0.3, 1)";
        c.style.transform = "";
        setTimeout(function () { if (!c.style.transform) c.style.transition = ""; }, 750);
      });
    });
  }

  /* ---------- Параллакс ---------- */
  [[".orbit", 16], [".op-art", 22], [".art", 12], [".bgnum", -18], [".blob.b1", 34], [".blob.b2", -26], [".hemi", 6]].forEach(function (pair) {
    $$(pair[0]).forEach(function (n) { n.setAttribute("data-depth", ""); n.style.setProperty("--d", pair[1]); });
  });
  document.addEventListener("mousemove", function (e) {
    if (!deckMode || reduced) return;
    var s = slides[current];
    s.style.setProperty("--mx", ((e.clientX / window.innerWidth - 0.5) * 2).toFixed(3));
    s.style.setProperty("--my", ((e.clientY / window.innerHeight - 0.5) * 2).toFixed(3));
  });

  /* ---------- Что происходит при входе на слайд ---------- */
  /* ---------- Обычная прокрутка: элементы появляются по мере листания ---------- */
  var refreshSeen = null;
  if ("IntersectionObserver" in window) {
    var seen = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting || deckMode) return;
        var t = en.target;
        t.classList.add("in");
        seen.unobserve(t);
        if (t.hasAttribute("data-count")) countUp(t);
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -2% 0px" });
    refreshSeen = function () {
      $$(".rv:not(.in), .split:not(.in), [data-count]").forEach(function (n) { seen.unobserve(n); seen.observe(n); });
    };
    refreshSeen();

    var darkSeen = new IntersectionObserver(function (entries) {
      if (deckMode) return;
      entries.forEach(function (en) {
        if (en.isIntersecting && en.intersectionRatio > 0.4) particles.attach(en.target);
      });
    }, { threshold: [0.4, 0.6] });
    $$(".slide.dark").forEach(function (n) { darkSeen.observe(n); });
  }

  var onEnter = function (s) {
    if (!deckMode) return;
    if (votePoll) votePoll.enter(s.id);
    $$("[data-count]", s).forEach(countUp);
    if (s.classList.contains("dark")) particles.attach(s); else particles.stop();
  };

  /* ---------- Окно докладчика (клавиша P) ---------- */
  var presenterWin = null, bc = null;
  try { bc = new BroadcastChannel("vlast-deck"); } catch (e) { bc = null; }
  function slideInfo() {
    return slides.map(function (s) {
      var n = $(".notes", s);
      return { id: s.id, title: s.dataset.title, part: s.dataset.part, speaker: s.dataset.speaker, notes: n ? n.innerHTML : "" };
    });
  }
  function post(msg) {
    if (embed) return;
    try { if (presenterWin && !presenterWin.closed) presenterWin.postMessage(msg, "*"); } catch (e) { /* окно закрыто */ }
    try { if (bc) bc.postMessage(msg); } catch (e) { /* канал недоступен */ }
  }
  var sendState = function () { post({ type: "deck-state", index: current }); };
  function sendInit() { post({ type: "deck-init", index: current, slides: slideInfo(), team: S.team }); }
  function openPresenter() {
    if (embed) return;
    presenterWin = window.open("presenter.html", "vlast-presenter", "width=1280,height=800");
    if (!presenterWin) alert("Разрешите всплывающие окна, чтобы открыть окно докладчика.");
  }
  $("#btnPresenter").addEventListener("click", openPresenter);
  var gotMsg = {};
  function onMessage(d) {
    if (!d || typeof d !== "object") return;
    if (d.uid && d.seq) {
      var key = d.uid + ":" + d.seq;
      if (gotMsg[key]) return;
      gotMsg[key] = true;
    }
    if (embed) {
      if (d.type === "embed-go") {
        var k = slides.findIndex(function (s) { return s.id === d.id; });
        if (k >= 0) go(k, true);
      }
      return;
    }
    if (d.type === "presenter-hello") sendInit();
    else if (d.type === "presenter-nav") {
      if (d.dir === 1) next();
      else if (d.dir === -1) prev();
      else if (typeof d.to === "number") navigate(d.to);
    }
  }
  window.addEventListener("message", function (e) {
    if (!embed && e.data && e.data.type === "presenter-hello" && e.source && e.source !== window) presenterWin = e.source;
    if (e.source && presenterWin && e.source !== presenterWin && e.source !== window.parent) return;
    onMessage(e.data);
  });
  if (bc) bc.onmessage = function (e) { onMessage(e.data); };

  setMode();
  window.addEventListener("hashchange", function () { if (deckMode) go(indexFromHash(), true); });
  function resetScroll() {
    if (!deckMode) return;
    var d = $("#deck"); d.scrollLeft = 0; d.scrollTop = 0;
    slides.forEach(function (s) { s.scrollLeft = 0; });
  }
  window.addEventListener("load", function () { resetScroll(); setTimeout(resetScroll, 300); });
})();
