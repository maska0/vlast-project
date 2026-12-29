/* Страница опроса для телефона: 10 вопросов по одному, ответы уходят в базу из SITE.vote.db.
   Номер сессии приходит в ссылке из QR-кода (?s=...). Имён и личных данных не собираем:
   телефон получает случайный номер, он хранится только в этом браузере. */
(function () {
  "use strict";
  var V = (window.SITE && window.SITE.vote) || {}, Q = V.questions || [];
  var app = document.getElementById("app");
  var okId = /^[a-z0-9-]{4,24}$/;

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return n;
  }
  function msg(t) { app.innerHTML = ""; app.appendChild(el("p", { class: "msg", text: t })); }

  var mem = {};
  var store = {
    get: function (k, f) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch (e) { return k in mem ? mem[k] : f; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { mem[k] = v; } }
  };
  function rnd(n) {
    var abc = "abcdefghijklmnopqrstuvwxyz0123456789", s = "", buf = null;
    try { buf = new Uint8Array(n); window.crypto.getRandomValues(buf); } catch (e) { buf = null; }
    for (var i = 0; i < n; i++) s += abc.charAt((buf ? buf[i] : Math.floor(Math.random() * 256)) % abc.length);
    return s;
  }

  var m = /[?&]s=([^&#]+)/.exec(location.search);
  var sid = m ? decodeURIComponent(m[1]) : "";
  if (!Q.length) return msg("Опрос не найден.");
  if (!V.db) return msg("Опрос ещё не подключён. Спросите у выступающих.");
  if (!okId.test(sid)) return msg("Откройте опрос по QR-коду со слайда.");

  var dev = store.get("vp-dev", "");
  if (!/^[a-z0-9]{12}$/.test(dev)) { dev = rnd(12); store.set("vp-dev", dev); }
  var key = "vp-" + sid;
  var state = store.get(key, null);
  if (!state || typeof state.a !== "object" || state.a === null) state = { a: {} };
  var base = V.db.replace(/\/+$/, "") + "/v/" + sid;

  function put(path, value) {
    var ctl = window.AbortController ? new AbortController() : null;
    var stop = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
    var opts = { method: "PUT", body: JSON.stringify(value), cache: "no-store" };
    if (ctl) opts.signal = ctl.signal;
    return fetch(base + path + ".json", opts).then(function (r) {
      clearTimeout(stop);
      // 401 значит, что ответ на этот вопрос с этого телефона уже записан: идём дальше
      if (r.ok || r.status === 401) return true;
      throw new Error("HTTP " + r.status);
    }, function (e) { clearTimeout(stop); throw e; });
  }
  put("/s/" + dev, 1).catch(function () { /* отметка «подключился» не обязательна */ });

  function next() {
    for (var i = 0; i < Q.length; i++) if (typeof state.a[i] !== "number") return i;
    return -1;
  }

  function ask(i) {
    var q = Q[i], pick = -1;
    app.innerHTML = "";
    var bar = el("i"); bar.style.width = (i / Q.length * 100) + "%";
    app.appendChild(el("div", { class: "top" }, [el("span", { text: "Вопрос " + (i + 1) + " из " + Q.length }), el("span", { text: "Без имени" })]));
    app.appendChild(el("div", { class: "prog", "aria-hidden": "true" }, [bar]));
    app.appendChild(el("p", { class: "kind", text: q.t === "знание" ? "Вопрос на знание" : "Вопрос на мнение" }));
    var h = el("h1", { id: "qh", text: q.q });
    app.appendChild(h);
    var group = el("div", { class: "opts", role: "radiogroup", "aria-labelledby": "qh" });
    var btns = q.o.map(function (o, j) {
      var b = el("button", { type: "button", class: "opt", role: "radio", "aria-checked": "false", text: o });
      b.addEventListener("click", function () {
        pick = j;
        btns.forEach(function (x, k) { x.setAttribute("aria-checked", k === j ? "true" : "false"); });
        go.disabled = false;
      });
      group.appendChild(b);
      return b;
    });
    app.appendChild(group);
    var go = el("button", { type: "button", class: "btn", text: i + 1 < Q.length ? "Дальше" : "Готово" });
    go.disabled = true;
    var err = el("p", { class: "err", role: "alert" }); err.hidden = true;
    go.addEventListener("click", function () {
      if (pick < 0) return;
      go.disabled = true; err.hidden = true;
      var label = go.textContent; go.textContent = "Отправляем…";
      put("/a/" + dev + "/q" + i, pick).then(function () {
        state.a[i] = pick; store.set(key, state);
        var n = next();
        if (n < 0) finish(); else ask(n);
        window.scrollTo(0, 0);
      }, function () {
        go.textContent = label; go.disabled = false;
        err.textContent = "Не получилось отправить. Проверьте интернет и нажмите ещё раз.";
        err.hidden = false;
      });
    });
    app.appendChild(el("div", { class: "bottom" }, [go, err, el("p", { class: "note", text: "Ответ уходит сразу, вернуться назад нельзя" })]));
    btns[0].focus({ preventScroll: true });
  }

  function finish() {
    var right = 0, total = 0;
    Q.forEach(function (q, i) { if (q.r !== undefined) { total++; if (state.a[i] === q.r) right++; } });
    app.innerHTML = "";
    var svg = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    var check = el("div", { class: "check" }); check.innerHTML = svg;
    app.appendChild(el("div", { class: "done" }, [
      check,
      el("h1", { text: "Готово!" }),
      el("p", { class: "muted", text: "Вы ответили на все " + Q.length + " вопросов." }),
      el("p", { class: "score", text: right + " из " + total }),
      el("p", { class: "muted", text: "верных ответов на вопросы на знание. Этот результат видите только вы." }),
      el("p", { class: "muted", text: "Общая статистика зала — на экране." })
    ]));
  }

  var start = next();
  if (start < 0) finish(); else ask(start);
})();
