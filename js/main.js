/* Shruti & Shounak — invitation behaviour */
(() => {
  "use strict";
  const L = window.LAYOUT || {}, C = window.SITE_CONFIG || {};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const IMG = "assets/img/layers/";
  const rnd = (a, b) => a + Math.random() * (b - a);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const place = (el, p) => { if (!el || !p) return; Object.assign(el.style, { left: p.x + "%", top: p.y + "%", width: p.w + "%", height: p.h + "%" }); };
  const img = (file, cls) => { const i = new Image(); i.src = IMG + file; i.alt = ""; i.decoding = "async"; i.draggable = false; if (cls) i.className = cls; return i; };

  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.scrollTo(0, 0);

  let opened = false;

  /* ---------------- layered scenes (door + names frame) ---------------- */
  function buildToran(box, cfg) {
    cfg.pieces.forEach(p => {
      const i = img(p.file, "sw"); place(i, p);
      i.style.setProperty("--ox", p.ox + "%"); i.style.setProperty("--oy", p.oy + "%");
      i.style.setProperty("--amp", (p.kind === "leaf" ? rnd(2.4, 3.8) : rnd(1.5, 2.5)).toFixed(2) + "deg");
      i.style.setProperty("--dur", rnd(2.8, 4.4).toFixed(2) + "s");
      i.style.setProperty("--del", (-rnd(0, 4.4)).toFixed(2) + "s");
      box.appendChild(i);
    });
    const g = img(cfg.garland.file); place(g, cfg.garland); box.appendChild(g);   // garland on top hides the joints
  }
  function buildLamps(box, lamps) {
    lamps.forEach(p => {
      const i = img(p.file); place(i, p);
      i.style.setProperty("--ox", p.ox + "%");
      i.style.setProperty("--dur", rnd(5, 6.6).toFixed(2) + "s");
      i.style.setProperty("--del", (-rnd(0, 6)).toFixed(2) + "s");
      box.appendChild(i);
    });
  }
  $$(".scene[data-scene]").forEach(sc => {
    const cfg = L[sc.dataset.scene]; if (!cfg) return;
    sc.style.setProperty("--ar", cfg.ar);
    const t = $(".toran", sc); if (t && cfg.pieces) buildToran(t, cfg);
    const lp = $(".lamps", sc); if (lp && cfg.lamps) buildLamps(lp, cfg.lamps);
    if (cfg.panels) { place($(".door-panel.left", sc), cfg.panels.left); place($(".door-panel.right", sc), cfg.panels.right); }
  });
  $$("[data-map]").forEach(a => { a.href = C.mapUrl || "#"; });

  /* ---------------- videos: load near the viewport, play while visible ---------------- */
  const loadV = v => { if (v && !v.getAttribute("src")) { v.src = v.dataset.src; v.load(); } };
  const playV = v => { if (!v) return; loadV(v); if (v.hasAttribute("data-once") && v.ended) v.currentTime = 0; const p = v.play(); if (p) p.catch(() => {}); };
  /* ---------------- the deck: one gesture = one scene ---------------- */
  const stage = $("#invite"), panels = $$(".panel"), dots = $(".dots");
  let cur = 0, busy = false, autoEl = 0;
  panels[0]._on = false;
  panels.forEach((p, i) => {
    const b = document.createElement("button"); b.type = "button";
    b.setAttribute("aria-label", p.getAttribute("aria-label") || "Section " + (i + 1));
    b.addEventListener("click", () => go(i)); dots.appendChild(b);
  });
  const markDots = () => $$("button", dots).forEach((b, i) => b.setAttribute("aria-current", i === cur ? "true" : "false"));
  const warm = i => [i - 1, i, i + 1, i + 2].forEach(k => { const p = panels[k]; const v = p && $("video", p); if (v) loadV(v); });
  function go(i) {
    if (!opened || busy || i === cur || i < 0 || i >= panels.length) return;
    busy = true;
    const from = panels[cur], to = panels[i];
    from.classList.remove("current"); from.classList.add("leaving");
    to.classList.remove("in"); to.classList.add("current", "entering"); to._on = true;
    const sc = $(".scroller", to); if (sc) sc.scrollTop = 0;
    const v = $("video", to); if (v) { loadV(v); if (v.hasAttribute("data-once")) v.currentTime = 0; const p = v.play(); if (p) p.catch(() => {}); }
    cur = i; autoEl = 0; markDots(); warm(i);
    setTimeout(() => to.classList.add("in"), reduce ? 0 : 950);
    setTimeout(() => {
      from.classList.remove("leaving", "in"); from._on = false;
      const fv = $("video", from); if (fv) fv.pause();
      to.classList.remove("entering"); busy = false;
    }, reduce ? 60 : 1600);
  }
  const step = d => go(cur + d);
  const scrollerOf = t => t && t.closest ? t.closest(".scroller") : null;
  const canScroll = (sc, d) => d > 0 ? sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1 : sc.scrollTop > 0;

  // mouse wheel / trackpad: the first movement of a gesture turns the page, the rest of that gesture is ignored
  let wAcc = 0, wLast = 0, wUsed = false;
  stage.addEventListener("wheel", e => {
    if (!opened) return;
    const now = performance.now(), d = Math.sign(e.deltaY);
    if (now - wLast > 240) { wAcc = 0; wUsed = false; }
    wLast = now;
    const sc = scrollerOf(e.target);
    if (sc && d && canScroll(sc, d)) { wUsed = true; return; }          // let the RSVP page scroll
    e.preventDefault();
    if (wUsed || busy || !d) { wUsed = wUsed || busy; return; }
    wAcc += e.deltaY;
    if (Math.abs(wAcc) > 12) { wUsed = true; step(wAcc > 0 ? 1 : -1); }
  }, { passive: false });

  // touch: any vertical swipe, light or strong, moves exactly one scene
  let tY = null, tX = 0, tSc = null, tTop = 0;
  stage.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || (e.target.closest && e.target.closest(".sc-card"))) { tY = null; return; }
    tY = e.touches[0].clientY; tX = e.touches[0].clientX; tSc = scrollerOf(e.target); tTop = tSc ? tSc.scrollTop : 0;
  }, { passive: true });
  stage.addEventListener("touchmove", e => { if (opened && !tSc) e.preventDefault(); }, { passive: false });
  stage.addEventListener("touchend", e => {
    if (tY === null || !opened) return;
    const t = e.changedTouches[0], dy = tY - t.clientY, dx = tX - t.clientX; tY = null;
    if (Math.abs(dy) < 26 || Math.abs(dy) < Math.abs(dx)) return;
    const d = dy > 0 ? 1 : -1;
    if (tSc) { if (d < 0 && tTop <= 0 && tSc.scrollTop <= 0) step(-1); else if (d > 0 && !canScroll(tSc, 1) && tSc.scrollHeight <= tSc.clientHeight + 1) step(1); return; }
    step(d);
  }, { passive: true });

  // keyboard
  addEventListener("keydown", e => {
    if (!opened || /INPUT|TEXTAREA|SELECT|BUTTON|A/.test((e.target.tagName || "")) && e.key === " ") return;
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName || "")) return;
    if (["ArrowDown", "PageDown", " "].includes(e.key)) { e.preventDefault(); step(1); }
    else if (["ArrowUp", "PageUp"].includes(e.key)) { e.preventDefault(); step(-1); }
    else if (e.key === "Home") go(0); else if (e.key === "End") go(panels.length - 1);
  });
  const hint = $(".scroll-hint");
  if (hint) { $("span", hint).textContent = matchMedia("(pointer: coarse)").matches ? "Swipe up" : "Scroll"; hint.addEventListener("click", () => step(1)); }

  // the base: a golden rangoli drawn once
  (() => {
    let g = "";
    for (let i = 0; i < 16; i++) g += `<ellipse cx="100" cy="52" rx="9" ry="30" transform="rotate(${i * 22.5} 100 100)"/>`;
    for (let i = 0; i < 8; i++) g += `<path d="M100 8 L108 30 L100 40 L92 30Z" transform="rotate(${i * 45 + 22.5} 100 100)"/>`;
    for (let i = 0; i < 32; i++) { const a = i * Math.PI / 16; g += `<circle cx="${(100 + 92 * Math.cos(a)).toFixed(1)}" cy="${(100 + 92 * Math.sin(a)).toFixed(1)}" r="1.6" fill="#e7b75b" stroke="none"/>`; }
    $(".base").insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 200 200" fill="none" stroke="#e7b75b" stroke-width=".7"><circle cx="100" cy="100" r="96"/><circle cx="100" cy="100" r="84"/><circle cx="100" cy="100" r="22"/><circle cx="100" cy="100" r="12"/>${g}</svg>`);
  })();

  /* ---------------- auto-play: next scene every 10 s; any touch, scroll or key restarts the count ---------------- */
  const AUTO_MS = 10000, ab = $("#auto"), ring = $(".ring", ab), RL = 131.95;
  let autoOn = true, lastT = 0;
  const autoReset = () => { autoEl = 0; };
  const setAuto = on => { autoOn = on; autoEl = 0; ab.setAttribute("aria-pressed", on ? "true" : "false"); ab.setAttribute("aria-label", on ? "Pause auto-play" : "Play auto-play"); };
  ab.addEventListener("click", () => setAuto(!autoOn));
  ["wheel", "touchstart", "keydown", "pointerdown"].forEach(ev => addEventListener(ev, e => { if (e.target !== ab && !ab.contains(e.target)) autoReset(); }, { passive: true }));
  (function tickAuto(t) {
    const dt = Math.min(100, t - lastT); lastT = t;
    const last = cur >= panels.length - 1;
    ab.hidden = !opened || last;
    if (opened && autoOn && !busy && !last && !document.hidden) {
      autoEl += dt;
      if (autoEl >= AUTO_MS) { autoEl = 0; step(1); }
    }
    ring.style.strokeDashoffset = (RL * (1 - Math.min(1, autoEl / AUTO_MS))).toFixed(1);
    requestAnimationFrame(tickAuto);
  })(0);

  /* ---------------- music ---------------- */
  const btn = $("#music"), au = $("#bgm");
  let musicOK = false, wantMusic = false;
  const setPressed = on => { btn.setAttribute("aria-pressed", on ? "true" : "false"); btn.setAttribute("aria-label", on ? "Pause music" : "Play music"); };
  if (C.music) {
    fetch(C.music, { method: "HEAD" }).then(r => { if (r.ok) { musicOK = true; au.src = C.music; au.preload = "auto"; btn.hidden = false; } }).catch(() => {});
  }
  // volume runs through Web Audio where possible, because iPhones ignore audio.volume
  const vol = $("#vol");
  let level = .6, actx = null, gain = null, volTimer = 0;
  const applyVol = () => { if (gain) gain.gain.value = level; else au.volume = level; vol.style.setProperty("--v", level); vol.setAttribute("aria-valuenow", Math.round(level * 100)); };
  function ensureCtx() {
    if (actx) { if (actx.state === "suspended") actx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { actx = new AC(); gain = actx.createGain(); actx.createMediaElementSource(au).connect(gain).connect(actx.destination); au.volume = 1; } catch (e) { actx = gain = null; }
  }
  const showVol = () => { vol.classList.add("show"); vol.setAttribute("aria-hidden", "false"); vol.tabIndex = 0; clearTimeout(volTimer); volTimer = setTimeout(hideVol, 3500); };
  const hideVol = () => { vol.classList.remove("show"); vol.setAttribute("aria-hidden", "true"); vol.tabIndex = -1; };
  function startMusic() {
    if (!musicOK) return;
    ensureCtx(); applyVol(); wantMusic = true;
    const p = au.play(); if (p) p.then(() => setPressed(true)).catch(() => setPressed(false));
  }
  btn.addEventListener("click", () => {
    if (au.paused) startMusic(); else { au.pause(); wantMusic = false; setPressed(false); }
    showVol();
  });
  const setFromY = y => { const r = $(".vol-track", vol).getBoundingClientRect(); level = Math.max(0, Math.min(1, (r.bottom - y) / r.height)); applyVol(); showVol(); };
  vol.addEventListener("pointerdown", e => { vol.setPointerCapture(e.pointerId); setFromY(e.clientY); e.stopPropagation(); });
  vol.addEventListener("pointermove", e => { if (vol.hasPointerCapture(e.pointerId)) setFromY(e.clientY); });
  vol.addEventListener("wheel", e => { e.preventDefault(); e.stopPropagation(); level = Math.max(0, Math.min(1, level - Math.sign(e.deltaY) * .05)); applyVol(); showVol(); }, { passive: false });
  vol.addEventListener("keydown", e => {
    const d = { ArrowUp: .05, ArrowRight: .05, ArrowDown: -.05, ArrowLeft: -.05 }[e.key]; if (d == null) return;
    e.preventDefault(); e.stopPropagation(); level = Math.max(0, Math.min(1, level + d)); applyVol(); showVol();
  });
  applyVol();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { if (!au.paused) au.pause(); }
    else if (wantMusic) au.play().catch(() => {});
  });

  /* ---------------- door ---------------- */
  const door = $("#door"), cover = $("#cover");
  let opening = false;
  function openDoor() {
    if (opening) return; opening = true;
    startMusic();                                   // inside the tap, so browsers allow sound
    const cv = $("video", cover); loadV(cv); const p = cv.play(); if (p) p.catch(() => {});
    door.classList.add("open");
    const t1 = reduce ? 30 : 1300, t2 = reduce ? 60 : 2900;
    setTimeout(() => door.classList.add("enter"), t1);
    setTimeout(() => { opened = true; cover.classList.add("in"); cover._on = true; dots.hidden = false; markDots(); warm(0); fx.refresh(); }, t1 + 500);
    setTimeout(() => { door.classList.add("gone"); document.body.classList.remove("locked"); door.setAttribute("aria-hidden", "true"); }, t2);
  }
  door.addEventListener("click", openDoor);
  door.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openDoor(); } });

  /* ---------------- canvas effects: petals + birds ---------------- */
  const DPR = Math.min(2, window.devicePixelRatio || 1);
  function Petals(cv) {
    const colors = (cv.dataset.colors || "#e8476a,#f49ab0").split(",");
    let W = 0, H = 0, P = [];
    const make = (anywhere) => ({
      x: rnd(0, W), y: anywhere ? rnd(-H * .1, H) : rnd(-H * .15, -10), s: rnd(.011, .02) * W,
      vy: rnd(.35, .75) * (H / 800), vx: rnd(-.2, .25), rot: rnd(0, 6.28), vr: rnd(-.03, .03),
      ph: rnd(0, 6.28), vph: rnd(.02, .05), c: colors[(Math.random() * colors.length) | 0], a: rnd(.75, 1)
    });
    return {
      resize() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; const n = Math.round(Math.min(26, W * H / 16000)); P = Array.from({ length: n }, () => make(true)); },
      step(ctx) {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
        for (const p of P) {
          p.ph += p.vph; p.y += p.vy; p.x += p.vx + Math.sin(p.ph) * .45; p.rot += p.vr;
          if (p.y > H + 20 || p.x < -30 || p.x > W + 30) Object.assign(p, make(false));
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, .45 + .55 * Math.abs(Math.sin(p.ph)));
          ctx.globalAlpha = p.a; ctx.fillStyle = p.c; const s = p.s;
          ctx.beginPath(); ctx.moveTo(0, -s); ctx.bezierCurveTo(s * .9, -s * .7, s * .8, s * .6, 0, s); ctx.bezierCurveTo(-s * .8, s * .6, -s * .9, -s * .7, 0, -s); ctx.fill();
          ctx.globalAlpha = p.a * .35; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(-s * .2, -s * .2, s * .18, s * .45, .3, 0, 6.28); ctx.fill();
          ctx.restore();
        }
      }
    };
  }
  function Birds(cv) {
    let W = 0, H = 0, flock = [], next = 0;
    const spawn = t => {
      const dir = Math.random() < .5 ? 1 : -1, y0 = rnd(.05, .2) * H, n = 3 + (Math.random() * 3 | 0), sp = rnd(.55, .9) * (W / 400);
      flock = Array.from({ length: n }, (_, i) => ({ x: dir > 0 ? -20 - i * rnd(14, 26) : W + 20 + i * rnd(14, 26), y: y0 + rnd(-.03, .03) * H, s: rnd(.018, .026) * W, ph: rnd(0, 6.28), vph: rnd(.16, .22), vx: dir * sp * rnd(.9, 1.1), vy: rnd(-.08, .02) }));
      next = t + rnd(7000, 11000);
    };
    return {
      resize() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; },
      step(ctx, t) {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
        if (!flock.length && t > next) spawn(t);
        ctx.strokeStyle = "rgba(25, 30, 50, .78)"; ctx.lineCap = "round";
        for (const b of flock) {
          b.x += b.vx; b.y += b.vy + Math.sin(b.ph) * .15; b.ph += b.vph; const w = Math.sin(b.ph) * b.s * .55;
          ctx.lineWidth = Math.max(1.2, b.s * .1);
          ctx.beginPath(); ctx.moveTo(b.x - b.s, b.y - w); ctx.quadraticCurveTo(b.x - b.s * .45, b.y - b.s * .15 - w * .3, b.x, b.y);
          ctx.quadraticCurveTo(b.x + b.s * .45, b.y - b.s * .15 - w * .3, b.x + b.s, b.y - w); ctx.stroke();
        }
        if (flock.length && flock.every(b => b.x < -60 || b.x > W + 60)) flock = [];
      }
    };
  }
  // the shower on the names page after the date is scratched: small petals and flowers, steady and evenly spread
  function Shower(cv) {
    const host = cv.closest(".panel"), sp = [];
    const sprite = (sz, draw) => { const c = document.createElement("canvas"); c.width = c.height = sz; const g = c.getContext("2d"); g.translate(sz / 2, sz / 2); draw(g, sz / 2 - 1); return c; };
    const petal = col => sprite(48, (g, s) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, -s); g.bezierCurveTo(s * .9, -s * .7, s * .8, s * .6, 0, s); g.bezierCurveTo(-s * .8, s * .6, -s * .9, -s * .7, 0, -s); g.fill();
      g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.ellipse(-s * .2, -s * .25, s * .16, s * .42, .3, 0, 6.28); g.fill(); });
    const flower = (n, col, edge, mid, round) => sprite(64, (g, s) => {
      for (let i = 0; i < n; i++) { g.save(); g.rotate(i * 6.283 / n); g.fillStyle = col; g.strokeStyle = edge; g.lineWidth = 1.2; g.beginPath();
        if (round) g.ellipse(0, -s * .55, s * .3, s * .45, 0, 0, 6.28); else { g.moveTo(0, 0); g.bezierCurveTo(s * .45, -s * .35, s * .25, -s, 0, -s); g.bezierCurveTo(-s * .25, -s, -s * .45, -s * .35, 0, 0); }
        g.fill(); g.stroke(); g.restore(); }
      g.fillStyle = mid; g.beginPath(); g.arc(0, 0, s * .22, 0, 6.28); g.fill(); });
    sp.push([petal("#e8476a"), 3], [petal("#f49ab0"), 3], [petal("#c81d4e"), 2], [petal("#f2a03d"), 2],
      [flower(12, "#f39a1e", "#d9730c", "#c4560a", true), 2], [flower(5, "#fffaf0", "#e8dcc4", "#f2c14e", false), 2], [flower(6, "#f7a8c0", "#e47a9b", "#f6d36b", false), 1]);
    const pool = sp.flatMap(([c, w]) => Array(w).fill(c));
    let W = 0, H = 0, P = [], N = 0, t0 = 0;
    const make = (i, y) => { const fl = Math.random() < .3; return { i, x: (i + .2 + Math.random() * .6) / N * W, y, img: pool[(Math.random() * pool.length) | 0],
      s: (fl ? rnd(.036, .048) : rnd(.028, .04)) * W, vy: rnd(.085, .105) * H, sw: rnd(.25, .5), ph: rnd(0, 6.28), vph: rnd(.015, .03), rot: rnd(0, 6.28), vr: rnd(-.025, .025), flip: !fl }; };
    return {
      resize() { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * DPR; cv.height = H * DPR; N = Math.round(Math.max(40, Math.min(72, W * H / 6000)));
        const order = Array.from({ length: N }, (_, k) => k).sort(() => Math.random() - .5);
        P = order.map((k, i) => make(i, H * .12 - (k / N) * H * 1.05)); t0 = 0; },
      step(ctx, t) {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.clearRect(0, 0, W, H);
        if (!host.querySelector(".scratch.revealed")) return;
        const dt = t0 ? Math.min(.05, (t - t0) / 1000) : 0; t0 = t;
        for (const p of P) {
          p.ph += p.vph; p.y += p.vy * dt; p.x += Math.sin(p.ph) * p.sw; p.rot += p.vr;
          if (p.y > H + 30) Object.assign(p, make(p.i, -30));
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); if (p.flip) ctx.scale(1, .5 + .5 * Math.abs(Math.sin(p.ph)));
          ctx.globalAlpha = .9; ctx.drawImage(p.img, -p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
        }
      }
    };
  }
  const fx = (() => {
    const items = $$("canvas.fx").map(cv => ({ cv, ctx: cv.getContext("2d"), eff: cv.dataset.fx === "birds" ? Birds(cv) : cv.dataset.fx === "shower" ? Shower(cv) : Petals(cv), panel: cv.closest(".panel") }));
    items.forEach(it => it.eff.resize());
    addEventListener("resize", () => items.forEach(it => it.eff.resize()));
    let last = 0;
    const loop = t => {
      if (t - last > 15 && opened && !reduce) { last = t; for (const it of items) if (it.panel._on) it.eff.step(it.ctx, t); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    return { refresh() { items.forEach(it => it.eff.resize()); } };
  })();

  /* ---------------- butterflies ---------------- */
  const BF = [["#f39c12", "#b85c00"], ["#3aa0d8", "#1b5f8c"], ["#e8607a", "#a2304a"]];
  const bflySVG = ([c1, c2]) => `<svg viewBox="-24 -18 48 36" aria-hidden="true">
    <g class="wl"><path d="M0 0C-6-14-22-16-22-6-22 2-12 4 0 2Z" fill="${c1}" stroke="${c2}" stroke-width="1.2"/><path d="M0 2C-10 4-18 10-14 15-10 19-3 12 0 4Z" fill="${c1}" stroke="${c2}" stroke-width="1.2"/><circle cx="-14" cy="-6" r="2.4" fill="#fff" opacity=".8"/></g>
    <g class="wr"><path d="M0 0C6-14 22-16 22-6 22 2 12 4 0 2Z" fill="${c1}" stroke="${c2}" stroke-width="1.2"/><path d="M0 2C10 4 18 10 14 15 10 19 3 12 0 4Z" fill="${c1}" stroke="${c2}" stroke-width="1.2"/><circle cx="14" cy="-6" r="2.4" fill="#fff" opacity=".8"/></g>
    <rect x="-1.3" y="-8" width="2.6" height="18" rx="1.3" fill="#3a2414"/></svg>`;
  $$(".butterflies").forEach(box => {
    const n = +box.dataset.count || 2, list = [];
    for (let i = 0; i < n; i++) {
      const el = document.createElement("div"); el.className = "bfly"; el.innerHTML = bflySVG(BF[i % BF.length]); box.appendChild(el);
      list.push({ el, x: rnd(.15, .85), y: rnd(.35, .8), a: rnd(0, 6.28), sp: rnd(.0009, .0014), turn: 0 });
      el.querySelectorAll(".wl,.wr").forEach(w => w.style.animationDelay = (-rnd(0, .3)).toFixed(2) + "s");
    }
    const host = box.closest(".panel");
    const tick = () => {
      if (host._on && !reduce) {
        const W = box.clientWidth, H = box.clientHeight;
        for (const b of list) {
          b.turn += rnd(-.012, .012); b.turn *= .96; b.a += b.turn;
          // steer back inside the area (x 8–92%, y 28–88%)
          const tx = b.x < .08 ? 1 : b.x > .92 ? -1 : 0, ty = b.y < .28 ? 1 : b.y > .88 ? -1 : 0;
          if (tx || ty) { const want = Math.atan2(ty, tx); b.a += Math.sin(want - b.a) * .05; }
          b.x += Math.cos(b.a) * b.sp; b.y += Math.sin(b.a) * b.sp * (W / H) + Math.sin(performance.now() / 260 + b.x * 9) * .0006;
          const deg = Math.cos(b.a) * 18;
          b.el.style.transform = `translate(${(b.x * W).toFixed(1)}px, ${(b.y * H).toFixed(1)}px) translate(-50%,-50%) rotate(${deg.toFixed(1)}deg)`;
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  /* ---------------- keep one-line names inside the column ---------------- */
  const fitAll = () => $$(".names, .person, .kicker, .ev-haldi .ev-title").forEach(el => {
    el.style.fontSize = "";
    let fs = parseFloat(getComputedStyle(el).fontSize), n = 0;
    while (el.scrollWidth > el.clientWidth + 1 && n++ < 40) { fs *= .96; el.style.fontSize = fs + "px"; }
  });
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(fitAll);
  addEventListener("resize", fitAll);

  /* ---------------- scratch-to-reveal date + countdown ---------------- */
  (() => {
    const box = $(".scratch"); if (!box) return;
    const cv = $(".sc-foil", box), card = $(".sc-card", box), ctx = cv.getContext("2d", { willReadFrequently: true });
    const cd = $(".countdown", box), TARGET = Date.parse("2027-02-10T11:34:00+05:30");   // Mangalashtak muhurat, India time
    let done = false, drawing = false, last = null, moves = 0;
    function paint() {
      if (done) return;
      const w = card.clientWidth, h = card.clientHeight, d = Math.min(2, devicePixelRatio || 1);
      if (!w || !h) return;
      cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#b8862e"); g.addColorStop(.25, "#f3d98b"); g.addColorStop(.5, "#c99a3d"); g.addColorStop(.75, "#f6e3a1"); g.addColorStop(1, "#a8741f");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,.35)";
      for (let i = 0; i < 70; i++) { ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, Math.random() * 1.4 + .3, 0, 6.28); ctx.fill(); }
      ctx.strokeStyle = "rgba(110,60,10,.35)"; ctx.lineWidth = 1; ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.fillStyle = "#6b3d0c"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.font = `600 ${Math.round(h * .26)}px "Cormorant Garamond", Georgia, serif`;
      ctx.fillText("✦  Scratch here  ✦", w / 2, h / 2);
    }
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    function scratch(p) {
      const r = Math.max(14, card.clientHeight * .22);
      ctx.globalCompositeOperation = "destination-out"; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.lineWidth = r * 2;
      ctx.beginPath(); ctx.moveTo((last || p).x, (last || p).y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.28); ctx.fill();
      last = p;
      if (++moves % 6 === 0) check();
    }
    function check() {
      const { width: W, height: H } = cv, data = ctx.getImageData(0, 0, W, H).data; let clear = 0, n = 0;
      for (let i = 3; i < data.length; i += 4 * 23) { n++; if (data[i] < 60) clear++; }
      if (clear / n > .5) reveal();
    }
    function reveal() {
      if (done) return; done = true; box.classList.add("revealed"); cd.hidden = false; const fv = $(".forever", box); if (fv) fv.hidden = false; tick(); setInterval(tick, 1000);
    }
    function tick() {
      let t = Math.max(0, TARGET - Date.now()) / 1000;
      const v = { d: Math.floor(t / 86400), h: Math.floor(t % 86400 / 3600), m: Math.floor(t % 3600 / 60), s: Math.floor(t % 60) };
      $$("[data-cd]", cd).forEach(b => { b.textContent = String(v[b.dataset.cd]).padStart(b.dataset.cd === "d" ? 1 : 2, "0"); });
    }
    cv.addEventListener("pointerdown", e => { if (done) return; drawing = true; last = null; cv.setPointerCapture(e.pointerId); scratch(pos(e)); e.preventDefault(); });
    cv.addEventListener("pointermove", e => { if (drawing) { scratch(pos(e)); e.preventDefault(); } });
    const end = () => { if (drawing) { drawing = false; last = null; check(); } };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    cv.addEventListener("wheel", e => e.stopPropagation(), { passive: true });
    paint(); addEventListener("resize", paint);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
  })();

  /* ---------------- RSVP ---------------- */
  const form = $("#rsvp");
  if (form) {
    const msg = $(".form-msg", form), guests = $(".guests", form), gi = $("input[name=guests]", form), send = $(".send", form);
    const say = (t, err) => { msg.textContent = t; msg.classList.toggle("err", !!err); };
    form.addEventListener("change", e => { if (e.target.name === "attending") guests.hidden = e.target.value !== "Yes"; });
    $$("[data-step]", form).forEach(b => b.addEventListener("click", () => { gi.value = Math.max(1, Math.min(15, (+gi.value || 1) + +b.dataset.step)); }));
    try {
      const prev = JSON.parse(localStorage.getItem("rsvp-sent") || "null");
      if (prev && prev.name) { form.classList.add("done"); say(`Thank you, ${prev.name}! Your RSVP is with us.`); }
    } catch (_) {}
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(form), name = (fd.get("name") || "").toString().trim(), attending = fd.get("attending");
      if (!name) { say("Please tell us your name.", true); $("input[name=name]", form).focus(); return; }
      if (!attending) { say("Please choose whether you can attend.", true); return; }
      const data = { name, attending, guests: attending === "Yes" ? (+gi.value || 1) : 0, message: (fd.get("message") || "").toString().trim(), page: location.href };
      if (!C.rsvpEndpoint) { say("RSVPs open very soon — please check back in a day or two.", true); return; }
      send.disabled = true; say("Sending…");
      const thank = () => {
        form.classList.add("done");
        say(attending === "Yes" ? `Thank you, ${name}! We can't wait to celebrate with you.` : `Thank you, ${name}. You'll be missed — thank you for your blessings.`);
        try { localStorage.setItem("rsvp-sent", JSON.stringify({ name, attending, at: Date.now() })); } catch (_) {}
      };
      try {
        const r = await fetch(C.rsvpEndpoint, { method: "POST", body: JSON.stringify(data) });   // text/plain: no CORS preflight
        const j = await r.json().catch(() => ({ ok: r.ok }));
        if (j.ok !== false) thank(); else throw new Error(j.error || "failed");
      } catch (err) {
        // Google's reply can be unreadable to the browser even when the row was saved: if we're online, count it as sent.
        if (navigator.onLine) thank();
        else { send.disabled = false; say("You seem to be offline — please check your connection and try again.", true); }
      }
    });
  }
})();
