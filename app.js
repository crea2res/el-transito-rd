/* EL TRÁNSITO RD · Omar Amador García
   Animaciones: fondo fijo con marca de agua, tarjetas 3D, video al hacer clic,
   y al terminar cada video la imagen vuela a la columna derecha en orden. */
(function () {
  "use strict";
  var V = window.VIDEOS || {};
  var REDUCE = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var T = REDUCE ? 1 : 900;                       // mismo ritmo para todo
  var EASE = "cubic-bezier(.2,.8,.2,1)";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
  function fileId(u) { var m = String(u || "").match(/[-\w]{25,}/); return m ? m[0] : ""; }

  var scenes = $$(".scene"), cards = $$(".card"), slots = $$(".slot");
  var TOTAL = scenes.length, done = {}, doneCount = 0, auto = false, current = 0, busy = false;
  function cardOf(n) { return $('.card[data-n="' + n + '"]'); }
  function slotOf(n) { return $('.slot[data-n="' + n + '"]'); }
  function sceneOf(n) { return document.getElementById("v" + n); }
  function info(n) {
    var c = cardOf(n);
    return { img: $("img", c).getAttribute("src"), title: $("h2", c).textContent, tag: $(".tag", c).textContent };
  }

  /* ---------- 1. Fondo fijo, marca de agua y distorsión con el scroll ---------- */
  var layers = $$("#bg .ly"), bgMove = $("#bgmove"), bgFlip = 0, bgNow = "";
  function setBg(src) {
    if (!src || src === bgNow) return;
    bgNow = src; bgFlip = 1 - bgFlip;
    layers[bgFlip].style.backgroundImage = "url(" + src + ")";
    layers[bgFlip].classList.add("on");
    layers[1 - bgFlip].classList.remove("on");
  }
  setBg(info(1).img);
  var lastY = window.scrollY, vel = 0, sm = 0;
  function bgLoop() {
    var y = window.scrollY;
    vel = y - lastY; lastY = y;
    sm += (vel - sm) * 0.12;                         // suaviza la velocidad
    var a = Math.min(Math.abs(sm), 60);
    var skew = Math.max(-5, Math.min(5, sm * 0.12));
    var sc = 1 + a * 0.003;
    if (!REDUCE) {
      bgMove.style.transform = "translate3d(0," + (-y * 0.04) + "px,0) scale(" + sc + ") skewY(" + skew + "deg) rotate(" + (skew * 0.3) + "deg)";
      bgMove.style.filter = "blur(" + (14 + a * 0.35) + "px) hue-rotate(" + (sm * 0.4) + "deg)";
    }
    requestAnimationFrame(bgLoop);
  }
  if (!REDUCE) requestAnimationFrame(bgLoop); else bgMove.style.filter = "blur(16px)";

  /* ---------- 2. Aparición de cada escena con el mismo movimiento ---------- */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var w = $(".why", e.target);
      if (!e.isIntersecting) { if (w && e.target.id !== "final") w.classList.remove("on"); return; }
      if (w) w.classList.add("on");               // ANTES, DESPUÉS, POR QUÉ y VENTAJA aparecen despacio
      var c = $(".card", e.target);
      if (c) { c.classList.add("in"); setBg(info(c.dataset.n).img); current = +c.dataset.n; }
      if (e.target.id === "final") e.target.classList.add("in");
    });
  }, { threshold: 0.3 });
  scenes.forEach(function (s) { io.observe(s); });
  var ioF = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); $(".vision .why").classList.add("on"); } });
  }, { threshold: 0.05 });
  ioF.observe($("#final"));
  var team = $("#equipo");
  if (team) { var ioT = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) e.target.classList.add("in"); }); }, { threshold: 0.15 }); ioT.observe(team); }

  /* ---------- 3. Tarjeta en 3D que sigue al ratón; si se queda quieto, se centra ---------- */
  cards.forEach(function (card) {
    var tilt = $(".tilt", card), media = $(".media", card), timer = 0;
    card.addEventListener("pointermove", function (e) {
      if (REDUCE || e.pointerType === "touch") return;
      var r = card.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      card.classList.remove("still"); card.classList.add("live");
      tilt.style.transform = "rotateY(" + ((px - 0.5) * 18) + "deg) rotateX(" + ((0.5 - py) * 14) + "deg) translateZ(24px)";
      media.style.setProperty("--gx", (px * 100) + "%");
      media.style.setProperty("--gy", (py * 100) + "%");
      clearTimeout(timer);
      timer = setTimeout(function () {            // ratón quieto: se queda en medio
        card.classList.remove("live"); card.classList.add("still"); tilt.style.transform = "";
      }, 650);
    });
    card.addEventListener("pointerleave", function () {
      clearTimeout(timer); card.classList.remove("live", "still"); tilt.style.transform = "";
    });
    card.addEventListener("click", function () { auto = false; openPlayer(+card.dataset.n); });
    card.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); auto = false; openPlayer(+card.dataset.n); }
    });
  });

  /* ---------- 4. Reproductor: la imagen crece hasta el centro y carga el video ---------- */
  var player = $("#player"), box = $(".pmain", player), screen = $(".screen", player), pwhy = $(".pwhy", player);
  var openN = 0, failTimer = 0;
  function rectAnim(el, from, to, opts) {
    var dx = from.left - to.left, dy = from.top - to.top, sx = from.width / to.width, sy = from.height / to.height;
    return el.animate([
      { transform: "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")", transformOrigin: "0 0" },
      { transform: "none", transformOrigin: "0 0" }
    ], Object.assign({ duration: T, easing: EASE }, opts || {}));
  }
  function openPlayer(n) {
    if (busy || !n) return;
    openN = n;
    var d = info(n);
    $("#pnum").textContent = "Escena " + n + " de " + TOTAL + " · " + d.tag;
    $("#ptitle").textContent = d.title;
    screen.innerHTML = '<img src="' + d.img + '" alt="">';
    var w = $(".why", sceneOf(n));
    pwhy.innerHTML = w ? w.outerHTML : ""; pwhy.scrollTop = 0;
    var pw = $(".why", pwhy); if (pw) pw.classList.remove("on");
    setTimeout(function () { if (openN === n && pw) pw.classList.add("on"); }, T);
    $("#pnext").classList.remove("glow");
    player.classList.add("open");
    var from = $("img", cardOf(n)).getBoundingClientRect();
    requestAnimationFrame(function () {
      player.classList.add("vis");
      rectAnim(box, from, box.getBoundingClientRect());
      setTimeout(function () { loadVideo(n); }, T * 0.7);
    });
    $("#pnext").focus({ preventScroll: true });
  }
  function msg(html) {
    var m = document.createElement("div"); m.className = "msg"; m.innerHTML = html; screen.appendChild(m); return m;
  }
  function localPicker(m) {
    var inp = $("input", m); if (!inp) return;
    inp.addEventListener("change", function () {
      var f = inp.files[0]; if (!f) return;
      var v = document.createElement("video");
      v.controls = true; v.autoplay = true; v.playsInline = true; v.src = URL.createObjectURL(f);
      v.addEventListener("ended", function () { finish(openN); });
      screen.innerHTML = ""; screen.appendChild(v);
    });
  }
  var LOCAL = '<label class="btn sm ghost">Elegir video del equipo<input type="file" accept="video/*" hidden></label>';
  function loadVideo(n) {
    if (openN !== n) return;
    var id = fileId(V[n]);
    if (!id) {                                     // escena sin video todavía
      localPicker(msg("<p>Esta escena todavía no tiene video enlazado.</p><div class='row'>" + LOCAL + "</div>"));
      $("#pnext").classList.add("glow");
      if (auto) setTimeout(function () { if (openN === n && auto) finish(n); }, 9000);
      return;
    }
    /* Primero se intenta el video directo: así la página sabe cuándo termina. */
    var v = document.createElement("video");
    v.controls = true; v.playsInline = true; v.preload = "auto";
    v.src = "https://drive.usercontent.google.com/download?id=" + id + "&export=download&confirm=t";
    var ld = document.createElement("div"); ld.className = "load"; ld.textContent = "Cargando video…";
    screen.appendChild(ld);
    var ok = false;
    v.addEventListener("loadeddata", function () {
      if (openN !== n) return;
      ok = true; clearTimeout(failTimer);
      screen.innerHTML = ""; screen.appendChild(v);
      var p = v.play(); if (p && p.catch) p.catch(function () {});
    });
    v.addEventListener("ended", function () { if (openN === n) finish(n); });
    v.addEventListener("error", function () { if (!ok) fallback(n, id); });
    clearTimeout(failTimer);
    failTimer = setTimeout(function () { if (!ok) { v.removeAttribute("src"); v.load(); fallback(n, id); } }, 9000);
  }
  /* Si Drive no deja el video directo, se usa su reproductor normal. */
  function fallback(n, id) {
    if (openN !== n || $("iframe", screen)) return;
    clearTimeout(failTimer);
    screen.innerHTML = '<iframe src="https://drive.google.com/file/d/' + id + '/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>';
    $("#pnext").classList.add("glow");
  }
  function closePlayer() {
    clearTimeout(failTimer);
    player.classList.remove("vis");
    return wait(400).then(function () { player.classList.remove("open"); screen.innerHTML = ""; pwhy.innerHTML = ""; openN = 0; });
  }

  /* ---------- 5. Al terminar: la imagen se distorsiona y vuela a su casilla ---------- */
  function finish(n) {
    if (busy || !n) return Promise.resolve();
    busy = true;
    clearTimeout(failTimer);
    var d = info(n), slot = slotOf(n), th = $(".th", slot);
    var from = screen.getBoundingClientRect();
    var vids = $$("video", screen); vids.forEach(function (v) { v.pause(); });
    slot.scrollIntoView({ block: "nearest", inline: "nearest", behavior: REDUCE ? "auto" : "smooth" });
    var fly = document.createElement("img");
    fly.src = d.img; fly.className = "fly";
    fly.style.left = from.left + "px"; fly.style.top = from.top + "px";
    fly.style.width = from.width + "px"; fly.style.height = from.height + "px";
    document.body.appendChild(fly);
    screen.innerHTML = ""; pwhy.innerHTML = "";
    player.classList.remove("vis");
    return wait(REDUCE ? 0 : 250).then(function () {
      var to = th.getBoundingClientRect();
      var sx = to.width / from.width, sy = to.height / from.height;
      var dx = to.left - from.left, dy = to.top - from.top;
      var a = fly.animate([
        { transform: "none", filter: "none", borderRadius: "10px" },
        { transform: "translate(" + dx * 0.45 + "px," + (dy * 0.45 - 60) + "px) scale(" + (0.55) + ") rotate(-9deg) skewX(12deg)", filter: "blur(1.5px) saturate(1.7) contrast(1.2)", borderRadius: "30px", offset: 0.45 },
        { transform: "translate(" + dx + "px," + dy + "px) scale(" + sx + "," + sy + ")", filter: "none", borderRadius: "40px" }
      ], { duration: T * 1.3, easing: EASE, fill: "forwards" });
      return a.finished;
    }).then(function () {
      fly.remove();
      player.classList.remove("open"); openN = 0;
      th.style.backgroundImage = "url(" + d.img + ")";
      slot.classList.add("filled", "land"); slot.disabled = false;
      setTimeout(function () { slot.classList.remove("land"); }, 800);
      if (!done[n]) { done[n] = 1; doneCount++; }
      cardOf(n).classList.add("done");
      var row = $('.frow[data-n="' + n + '"]'); if (row) row.classList.remove("pending");
      $("#count").textContent = doneCount + " de " + TOTAL;
      busy = false;
      return next(n);
    });
  }

  /* ---------- 6. Pasa a la siguiente escena en orden cronológico ---------- */
  function next(n) {
    var k = 0;
    for (var i = n + 1; i <= TOTAL; i++) if (!done[i]) { k = i; break; }
    if (!k) for (var j = 1; j <= TOTAL; j++) if (!done[j]) { k = j; break; }
    if (!k) return finale();
    sceneOf(k).scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "start" });
    if (auto) return wait(T * 1.4).then(function () { if (auto) openPlayer(k); });
    return wait(T * 1.2).then(function () {
      var c = cardOf(k); c.classList.add("still");
      setTimeout(function () { c.classList.remove("still"); }, 2200);
    });
  }

  /* ---------- 7. Final: todo junto, uno debajo del otro y animado ---------- */
  function finale() {
    auto = false;
    var f = $("#final");
    f.classList.remove("in");
    f.scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "start" });
    slots.forEach(function (s, i) {
      s.classList.remove("wave"); void s.offsetWidth;
      s.style.animationDelay = (i * 0.12) + "s"; s.classList.add("wave");
    });
    var vw = $(".vision .why"); vw.classList.remove("on");
    return wait(T).then(function () { f.classList.add("in"); vw.classList.add("on"); });
  }

  /* ---------- Botones ---------- */
  $("#pnext").addEventListener("click", function () { if (openN) finish(openN); });
  $("#pclose").addEventListener("click", function () { auto = false; closePlayer(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && player.classList.contains("open") && !busy) { auto = false; closePlayer(); }
  });
  player.addEventListener("click", function (e) { if (e.target === player && !busy) { auto = false; closePlayer(); } });
  slots.forEach(function (s) { s.addEventListener("click", function () { if (!s.disabled) { auto = false; openPlayer(+s.dataset.n); } }); });
  $$(".frow").forEach(function (r) { r.addEventListener("click", function () { auto = false; openPlayer(+r.dataset.n); }); });
  $("#startAuto").addEventListener("click", function () {
    auto = true;
    var k = 1; while (k <= TOTAL && done[k]) k++;
    if (k > TOTAL) return finale();
    sceneOf(k).scrollIntoView({ behavior: REDUCE ? "auto" : "smooth", block: "start" });
    wait(T * 1.4).then(function () { if (auto) openPlayer(k); });
  });
  $("#startManual").addEventListener("click", function () { auto = false; sceneOf(1).scrollIntoView({ behavior: "smooth", block: "start" }); });
  $("#resumen").addEventListener("click", function () { auto = false; finale(); });
  $("#restart").addEventListener("click", function () {
    auto = false; done = {}; doneCount = 0; $("#count").textContent = "0 de " + TOTAL;
    slots.forEach(function (s) { s.classList.remove("filled", "wave"); s.disabled = true; $(".th", s).style.backgroundImage = ""; });
    cards.forEach(function (c) { c.classList.remove("done"); });
    $$(".frow").forEach(function (r) { r.classList.add("pending"); });
    $("#final").classList.remove("in");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
})();
