/* ATOM kit - shared UI helpers for the To-do, Habits and Calendar apps: icons, dates, springs,
 * the sheet, the undo toast, swipe-to-delete rows, the large title and the keyboard inset.
 * Built into each app by web/tools/publish.py - it lives only here. */
(function () {
/* kit.js 1/2: icons dates sheets - one closure with the other parts in this folder (parts.json; built by web/tools/publish.py) */
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // the app as a card in ATOM's desktop island (?widget): no bars, as tall as its content (see "widget" in part 2)
  const widget = /[?&]widget\b/.test(location.search);

  // ---- icons (24 grid, drawn with one stroke weight) ------------------------------------------
  const P = {
    expand: "M4.5 6.5A1.5 1.5 0 0 1 6 5h12a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 18 19H6a1.5 1.5 0 0 1-1.5-1.5zM9.5 10h5v4h-5z",
    check: "M5 12.5l4.5 4.5L19 7.5", plus: "M12 5v14M5 12h14", minus: "M5 12h14", x: "M17 7L7 17M7 7l10 10",
    left: "M15 6l-6 6 6 6", right: "M9 6l6 6-6 6", down: "M6 9l6 6 6-6", up: "M6 15l6-6 6 6",
    inbox: "M4 13.5h4.2l1.3 2.5h5l1.3-2.5H20M5.8 5h12.4L20 13.5V18a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18v-4.5z",
    sun: "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 3v1.5M12 19.5V21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M3 12h1.5M19.5 12H21M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1",
    calendar: "M5 6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 17.5zM15.5 3v4M8.5 3v4M5 10h14",
    upcoming: "M5 6.5A1.5 1.5 0 0 1 6.5 5h11A1.5 1.5 0 0 1 19 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 17.5zM15.5 3v4M8.5 3v4M5 10h14M9 14h6M12 11.5L14.5 14 12 16.5",
    done: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8.5 12.2l2.4 2.4 4.6-4.8",
    settings: "M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4",
    flame: "M12 3.5c.8 3 4.5 4.7 4.5 9.2a4.5 4.5 0 0 1-9 0c0-1.9.9-3.1 1.9-4 .2 1.7 1 2.6 2 2.8-.3-2.9-.6-5.4.6-8z",
    repeat: "M4 11V9.5A3.5 3.5 0 0 1 7.5 6H19M16 3l3 3-3 3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H5M8 21l-3-3 3-3",
    clock: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2",
    timer: "M12 5.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM12 9.5V13l2 1.5M10 2.5h4M18.5 6l1.5-1.5",
    play: "M8 5.5v13l10.5-6.5z", pause: "M8.5 5.5v13M15.5 5.5v13",
    flag: "M5.5 21V4.5M5.5 4.5h11l-2.2 4 2.2 4h-11",
    hash: "M5 9h14M5 15h14M10.5 4 8.5 20M15.5 4l-2 16",
    at: "M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM15.5 12v1.3a2.4 2.4 0 0 0 4.8 0V12A8.3 8.3 0 1 0 17 18.6",
    folder: "M4 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2h7A1.5 1.5 0 0 1 20 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z",
    trash: "M4.5 7h15M10 11v5.5M14 11v5.5M6 7l.9 11.1A1.5 1.5 0 0 0 8.4 19.5h7.2a1.5 1.5 0 0 0 1.5-1.4L18 7M9 7V4.5h6V7",
    undo: "M9 14.5 4.5 10 9 5.5M4.5 10H15a4.5 4.5 0 0 1 0 9h-3",
    bell: "M10 5.2a2 2 0 0 1 4 0A6.5 6.5 0 0 1 18 11v3l1.8 2.8H4.2L6 14v-3a6.5 6.5 0 0 1 4-5.8M9.5 17v.5a2.5 2.5 0 0 0 5 0V17",
    snow: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.2 12 6l2.5-1.8M9.5 19.8 12 18l2.5 1.8",
    moon: "M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z",
    layers: "M12 4.5 20 8.5l-8 4-8-4zM4 12.5l8 4 8-4M4 16.5l8 4 8-4",
    eye: "M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z",
    month: "M4.5 5h15v14h-15zM4.5 9.5h15M4.5 14h15M9.5 9.5V19M14.5 9.5V19",
    week: "M4.5 5h15v14h-15zM9.5 5v14M14.5 5v14",
    day: "M4.5 5h15v14h-15zM4.5 9h15",
    three: "M4.5 5h15v14h-15zM9.5 5v14M14.5 5v14M4.5 9h15",
    agenda: "M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.5M4.5 12h.5M4.5 17.5h.5",
    select: "M5 5h14v14H5zM8.5 12l2.5 2.5L16 9.5",
    arrow: "M5 12h14M13 6l6 6-6 6",
    target: "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.5v1",
    chart: "M4 19.5h16M7 15.5l3.5-4 3 2.5L18 8",
    search: "M10.5 4.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 15l5 5",
    link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
    edit: "M4.5 19.5h4l10-10-4-4-10 10zM13 7l4 4",
    more: "M6 12h.01M12 12h.01M18 12h.01",
    grip: "M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01",
    list: "M4.5 6.5h15M4.5 12h15M4.5 17.5h9",
    sub: "M7 4.5V12a3 3 0 0 0 3 3h8M15 12l3 3-3 3",
    drop: "M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z",
    hourglass: "M7 3.5h10M7 20.5h10M8 3.5c0 4 8 5 8 8.5s-8 4.5-8 8.5M16 3.5c0 4-8 5-8 8.5s8 4.5 8 8.5",
    cloud: "M7 18.5a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17 9a4.8 4.8 0 0 1 .5 9.5z",
    skip: "M5 12h10M12 7l5 5-5 5M19 6v12",
    todo: "M5 6.5h1.5M5 12h1.5M5 17.5h1.5M10 6.5h9M10 12h9M10 17.5h9",
    download: "M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14", send: "M12 19V5.5M6 11.5l6-6 6 6", upload: "M12 15.5V4.5M7.5 9 12 4.5 16.5 9M5 19.5h14",
    // a habit: the loop you keep coming back to, with the day's check inside it
    habits: "M19.5 12a7.5 7.5 0 1 1-2.2-5.3M17.3 3.5v3.2h-3.2M8.8 12.2l2.2 2.2 4.2-4.4",
  };
  function icon(name, cls = "") {
    const d = P[name] || P.more;
    const extra = name === "more" || name === "grip" ? ' stroke-width="3"' : "";
    return `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"${name === "play" ? ' style="fill:currentColor;stroke:none"' : ""}${extra}><rect width="24" height="24" fill="none" stroke="none"/><path d="${d}"/></svg>`;
  }

  // habit icons (Tabler outlines) live in icons.json; loaded on demand, kept for the next start
  let HABIT_ICONS = null;
  try { HABIT_ICONS = JSON.parse(localStorage.getItem("hk.icons") || "null"); } catch (e) { /* */ }
  HABIT_ICONS = HABIT_ICONS && HABIT_ICONS.habit ? HABIT_ICONS : { habit: {}, ui: {} };
  const iconWaiters = [];
  function loadHabitIcons(url = "icons.json") {
    return fetch(url).then((r) => r.ok ? r.text() : Promise.reject()).then((text) => {
      const j = JSON.parse(text);
      if (JSON.stringify(j) !== JSON.stringify(HABIT_ICONS)) {
        HABIT_ICONS = j;
        try { localStorage.setItem("hk.icons", text); } catch (e) { /* */ }
        iconWaiters.forEach((f) => f());
      }
    }).catch(() => {});
  }
  const onHabitIcons = (f) => iconWaiters.push(f);
  const habitIconNames = () => Object.keys(HABIT_ICONS.habit);
  /* icon bodies come from icons.json / localStorage: only plain SVG shapes get into the page */
  const SAFE_SVG = /^(?:\s*<(path|circle|rect|line|polyline|polygon|ellipse)(?:\s+[a-zA-Z-]+="[^"<>]*")*\s*\/?>(?:\s*<\/(?:path|circle|rect|line|polyline|polygon|ellipse)>)?)*\s*$/;
  const safeBody = (b) => (typeof b === "string" && SAFE_SVG.test(b) && !/\son[a-z]+\s*=|javascript:|url\(/i.test(b) ? b : "");
  function habitIcon(name, cls = "") {
    const body = safeBody(HABIT_ICONS.habit[name]) || safeBody(HABIT_ICONS.habit.star);
    if (!body) return icon("target", cls);
    return `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" fill="none" stroke="none"/>${body}</svg>`;
  }

  // ---- colours: the five accents. Old habits keep any hex colour; it maps to the nearest accent.
  const COLORS = ["blue", "violet", "amber", "teal", "red"];
  const HEX = { blue: "#4D7CFF", violet: "#9D5CFF", amber: "#FFB82E", teal: "#2EE6B8", red: "#FF4D5E" };   // periwinkle, purple, gold, mint, coral
  function nearestColor(c) {
    if (!c) return "blue";
    if (COLORS.includes(c)) return c;
    const m = /^#?([0-9a-f]{6})$/i.exec(c);
    if (!m) return "blue";
    const v = parseInt(m[1], 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    if (max - min < 24) return "teal";
    let h = max === r ? ((g - b) / (max - min)) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4;
    h = (h * 60 + 360) % 360;
    if (h < 20 || h >= 335) return "red";
    if (h < 70) return "amber";
    if (h < 200) return "teal";
    if (h < 245) return "blue";
    return "violet";
  }

  // ---- dates (local time) --------------------------------------------------------------------
  const pad = (n) => String(n).padStart(2, "0");
  const dkey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const startOfWeek = (d, ws = 1) => addDays(d, -((d.getDay() - ws + 7) % 7));
  const daysBetween = (a, b) => Math.round((b - a) / 864e5);
  const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const WDL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const mins = (t) => { if (!t) return null; const [h, m] = t.split(":").map(Number); return h * 60 + (m || 0); };
  const hhmm = (m) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
  function clock(t) {                      // "17:30" -> "5:30 PM" in the user's locale style
    if (!t) return "";
    const [h, m] = t.split(":").map(Number);
    return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  function shortClock(t) {                 // compact: 5pm, 5:30pm, 12am (12 h locales) or 17:30
    const s = clock(t);
    return s.replace(/\s?([AP])\.?M\.?/i, (_, x) => x.toLowerCase() + "m").replace(":00", "");
  }
  function dayLabel(k, t = today()) {      // Today, Tomorrow, Fri, 3 Dec, Overdue-aware callers add colour
    const d = parseKey(k), n = daysBetween(t, d);
    if (n === 0) return "Today";
    if (n === 1) return "Tomorrow";
    if (n === -1) return "Yesterday";
    if (n > 1 && n < 7) return WD[d.getDay()];
    return `${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== t.getFullYear() ? " " + d.getFullYear() : ""}`;
  }
  const minsLabel = (m) => !m ? "" : m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h${m % 60}m` : `${m / 60}h`;

  // ---- springs (Apple's response / damping ratio), interruptible, velocity-aware ---------------
  function spring({ from, to, velocity = 0, response = 0.35, damping = 1, onUpdate, onDone }) {
    const k = Math.pow(2 * Math.PI / response, 2), c = 4 * Math.PI * damping / response;
    let x = from, v = velocity, raf = 0, last = performance.now(), stopped = false;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { onUpdate(to); if (onDone) onDone(); return { stop() {} }; }
    function tick(now) {
      if (stopped) return;
      let dt = Math.min(0.064, (now - last) / 1000); last = now;
      while (dt > 0) {
        const h = Math.min(dt, 1 / 240);
        const a = -k * (x - to) - c * v;
        v += a * h; x += v * h; dt -= h;
      }
      if (Math.abs(x - to) < 0.3 && Math.abs(v) < 4) { onUpdate(to); if (onDone) onDone(); return; }
      onUpdate(x);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);
    return { stop() { stopped = true; cancelAnimationFrame(raf); }, get value() { return x; }, get velocity() { return v; } };
  }
  const project = (v, rate = 0.998) => (v / 1000) * rate / (1 - rate);
  const rubber = (over, dim, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
  const haptic = (ms = 8) => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { /* */ } };

  // ---- sheet: springs up from the bottom (a centred dialog on wide screens), drag to dismiss ----
  let sheetState = null;                     // { y, h, anim, onClose }
  const wide = () => innerWidth >= 720;
  function ensureSheet() {
    if (!$("#sheet")) {
      document.body.insertAdjacentHTML("beforeend", `<div class="scrim" id="scrim"></div><div class="sheet" id="sheet" role="dialog" aria-modal="true" aria-hidden="true"></div>`);
      $("#scrim").addEventListener("click", () => closeSheet());
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && sheetState) closeSheet(); });
    }
    return $("#sheet");
  }
  function applySheet(p) {                   // p: 0 = shown, 1 = gone
    const s = $("#sheet");
    if (wide()) { s.style.transform = `translate(-50%, ${-50 + p * 4}%) scale(${1 - p * 0.03})`; s.style.opacity = String(1 - p); }
    else s.style.transform = `translateY(${p * (sheetState.h || innerHeight)}px)`;
    $("#scrim").style.opacity = String(1 - p);
  }
  function animateSheet(to, velocity = 0, done) {
    if (!sheetState) return;
    if (sheetState.anim) sheetState.anim.stop();
    sheetState.anim = spring({ from: sheetState.p, to, velocity, response: wide() ? 0.28 : 0.34, damping: 1,
      onUpdate: (p) => { sheetState.p = p; applySheet(p); }, onDone: done });
  }
  /* openSheet(title, html, mount, {onClose, actions}) - actions is html for the head's right side */
  function openSheet(title, html, mount, opts = {}) {
    if (widget) { toHost({ stage: true }); return; }      // a card is too small for a sheet: ATOM opens the big view
    const s = ensureSheet();
    const was = sheetState;
    s.innerHTML = `<div class="grabber"></div><div class="sheet-head"><h2>${esc(title)}</h2>${opts.actions || ""}
      <button class="icon-btn" data-close aria-label="Close">${icon("x")}</button></div><div class="sheet-body">${html}</div>`;
    s.style.visibility = "visible"; s.setAttribute("aria-hidden", "false");
    s.classList.remove("kit-open"); void s.offsetWidth; s.classList.add("kit-open");     // contents settle in behind the sheet
    clearTimeout(s._kitOpen); s._kitOpen = setTimeout(() => s.classList.remove("kit-open"), 760);
    $("#scrim").classList.add("on"); $("#scrim").style.opacity = "";
    sheetState = { p: was ? was.p : 1, h: s.offsetHeight, anim: was && was.anim, onClose: opts.onClose };
    if (was && was.onClose && was.onClose !== opts.onClose) was.onClose();
    applySheet(sheetState.p);
    animateSheet(0);
    $("[data-close]", s).onclick = () => closeSheet();
    dragSheet(s);
    if (mount) mount(s);
    const first = $("[autofocus]", s);
    if (first && matchMedia("(pointer: fine)").matches) setTimeout(() => first.focus(), 60);
    return s;
  }
  function closeSheet(velocity = 0) {
    if (!sheetState) return;
    const st = sheetState, cb = st.onClose; st.onClose = null;
    const s = $("#sheet");
    if (s.contains(document.activeElement)) document.activeElement.blur();
    $("#scrim").classList.remove("on");
    animateSheet(1, velocity, () => {
      if (sheetState !== st) return;
      s.style.visibility = "hidden"; s.setAttribute("aria-hidden", "true"); s.innerHTML = ""; sheetState = null;
    });
    if (cb) cb();
  }
  function dragSheet(s) {
    let y0 = 0, p0 = 0, hist = [], on = false;
    s.onpointerdown = (e) => {
      if (wide() || !e.target.closest(".grabber, .sheet-head") || e.target.closest("button") || !sheetState) return;
      on = true; s.setPointerCapture(e.pointerId);
      if (sheetState.anim) sheetState.anim.stop();
      sheetState.h = s.offsetHeight; y0 = e.clientY; p0 = sheetState.p; hist = [[e.timeStamp, e.clientY]];
    };
    s.onpointermove = (e) => {
      if (!on) return;
      let dy = e.clientY - y0 + p0 * sheetState.h;
      if (dy < 0) dy = rubber(dy, innerHeight);
      sheetState.p = dy / sheetState.h; applySheet(sheetState.p);
      hist.push([e.timeStamp, e.clientY]); if (hist.length > 6) hist.shift();
    };
    s.onpointerup = s.onpointercancel = (e) => {
      if (!on) return; on = false;
      const [t0, ya] = hist[0], dt = (e.timeStamp - t0) / 1000, v = dt > 0 ? (e.clientY - ya) / dt : 0;
      const landing = sheetState.p * sheetState.h + project(v);
      if (landing > sheetState.h * 0.4) closeSheet(v / sheetState.h); else animateSheet(0, v / sheetState.h);
    };
  }

  // ---- toast with an optional Undo ------------------------------------------------------------
  let toastTimer = null, toastUndo = null;
  function toast(text, undo, ms = 4500) {
    let t = $("#toast");
    if (!t) {
      document.body.insertAdjacentHTML("beforeend", `<div class="toast" id="toast" role="status" aria-live="polite"><span class="t"></span><button type="button" hidden>Undo</button></div>`);
      t = $("#toast");
      $("button", t).onclick = () => { const u = toastUndo; toastUndo = null; hideToast(); if (u) { u(); haptic(6); } };
    }
    $(".t", t).textContent = text;
    toastUndo = undo || null;
    $("button", t).hidden = !undo;
    t.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undo ? ms : Math.min(ms, 2400));
  }
  function hideToast() { const t = $("#toast"); if (t) t.classList.remove("on"); toastUndo = null; }

  // ---- swipe left to reveal actions (delete); a tap elsewhere closes it -------------------------
  // container: element that holds .swipe rows; onAction(id, action) when a revealed button is pressed
  // A button marked data-full (Delete) also runs on a full swipe: past half the row the tray arms (a tick, its
  // label jumps to the row's edge), and letting go - or flicking hard - slides the row out and closes the gap.
  let openSwipe = null;
  const COMMIT = 0.5;
  const trayOf = (s) => $(".under", s);
  const fullOf = (s) => $(".under [data-full]", s);
  function trayWidth(s) {                    // the tray's own width (its buttons), measured unstretched
    const u = trayOf(s);
    if (u._nat == null) { const was = u.style.width; u.style.width = ""; u._nat = u.offsetWidth; u.style.width = was; }
    return u._nat;
  }
  function bindSwipes(container, onAction) {
    let el = null, row = null, x0 = 0, y0 = 0, base = 0, mode = null, hist = [];
    const width = () => trayWidth(el);
    const set = (r, x) => {
      const s = r.parentNode;
      r.style.transform = x ? `translateX(${x}px)` : ""; r._x = x;
      s.classList.toggle("open", Math.abs(x) > 0.5);
      if (fullOf(s)) {                         // the red follows the finger all the way across
        const u = trayOf(s), nat = trayWidth(s), w = Math.max(nat, -x);
        u.style.width = -x > nat ? `${w}px` : "";
        u.style.setProperty("--tray", `${w}px`);
      }
    };
    const arm = (s, on, tick = true) => {
      if (s.classList.contains("commit") === on) return;
      s.classList.add("arming"); clearTimeout(s._arming); s._arming = setTimeout(() => s.classList.remove("arming"), 380);
      s.classList.toggle("commit", on);
      if (tick) haptic(on ? 10 : 4);
    };
    const settle = (r, to, v = 0, done) => {
      if (r._anim) r._anim.stop();
      r._anim = spring({ from: r._x || 0, to, velocity: v, response: 0.3, damping: Math.abs(v) > 600 ? 0.86 : 1, onUpdate: (x) => set(r, x), onDone: done });
    };
    /* the row slides out with the finger's speed, the gap closes, then the action runs (its toast has Undo) */
    const runFull = (s, r, v = 0) => {
      const b = fullOf(s);
      if (!b || s._going) return;
      s._going = true;
      if (openSwipe && openSwipe.el === s) openSwipe = null;
      arm(s, true, false);
      settle(r, -s.offsetWidth, Math.min(v, -900), () => {
        s.style.height = `${s.offsetHeight}px`; void s.offsetHeight;
        s.style.transition = "height .24s var(--spring-smooth), opacity .18s";
        s.style.height = "0px"; s.style.opacity = "0";
        setTimeout(() => onAction(s.dataset.id, b.dataset.act, s), 200);
      });
    };
    container.addEventListener("pointerdown", (e) => {
      const s = e.target.closest(".swipe");
      if (openSwipe && (!s || s !== openSwipe.el) && !e.target.closest(".under")) { settle(openSwipe.row, 0); openSwipe = null; }
      if (!s || e.pointerType === "mouse" || e.target.closest(".under")) return;
      el = s; row = $(".row", s); x0 = e.clientX; y0 = e.clientY; base = row._x || 0; mode = null; hist = [[e.timeStamp, e.clientX]];
      if (row._anim) row._anim.stop();
    });
    container.addEventListener("pointermove", (e) => {
      if (!el) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (!mode) {
        if (Math.hypot(dx, dy) < 10) return;
        mode = Math.abs(dx) > Math.abs(dy) * 1.2 ? "h" : "v";
        if (mode === "h") { try { el.setPointerCapture(e.pointerId); } catch (_) { /* */ } }
      }
      if (mode !== "h") return;
      let x = base + dx;
      const w = width(), W = el.offsetWidth;
      if (x > 0) x = rubber(x, 200, 0.3);
      else if (fullOf(el)) { if (x < -W) x = -W + rubber(x + W, 200, 0.3); arm(el, -x > W * COMMIT); }
      else if (x < -w) x = -w + rubber(x + w, 300);
      set(row, x);
      hist.push([e.timeStamp, e.clientX]); if (hist.length > 6) hist.shift();
    });
    const end = (e) => {
      if (!el) return;
      const s = el, r = row; el = null;
      if (mode !== "h") return;
      const [t0, xa] = hist[0], dt = (e.timeStamp - t0) / 1000, v = dt > 0 ? (e.clientX - xa) / dt : 0;
      const w = trayWidth(s), W = s.offsetWidth, x = r._x || 0, land = x + project(v, 0.99);
      s._swiped = Date.now();
      if (fullOf(s) && (-x > W * COMMIT || (land < -W * 0.9 && -x > w))) return runFull(s, r, v);
      arm(s, false, false);
      if (land < -w / 2) { settle(r, -w, v); openSwipe = { el: s, row: r }; } else { settle(r, 0, v); if (openSwipe && openSwipe.el === s) openSwipe = null; }
      s._swiped = Date.now();
    };
    container.addEventListener("pointerup", end);
    container.addEventListener("pointercancel", end);
    container.addEventListener("click", (e) => {
      const b = e.target.closest(".under button");
      if (b) {
        const s = b.closest(".swipe");
        e.stopPropagation();
        if (b.hasAttribute("data-full")) return runFull(s, $(".row", s));     // tapping Delete leaves the same way
        if (openSwipe && openSwipe.el === s) openSwipe = null;
        onAction(s.dataset.id, b.dataset.act, s);
        return;
      }
      const s = e.target.closest(".swipe");
      if (s && s._swiped && Date.now() - s._swiped < 300) e.stopPropagation();   // the end of a swipe isn't a tap
    }, true);
  }
  function closeSwipes() {
    if (!openSwipe) return;
    const { el, row } = openSwipe;
    row.style.transform = ""; row._x = 0; el.classList.remove("open", "commit");
    const u = trayOf(el); if (u) u.style.width = "";
    openSwipe = null;
  }

/* kit.js 2/2: chrome motion updates - one closure with the other parts in this folder (parts.json; built by web/tools/publish.py) */
  // ---- phone chrome: the large title folds into the bar; sheets and the dock ride on the keyboard ----
  function largeTitle() {
    const top = $(".top"), title = $(".large .h1");
    if (!top || !title || !window.IntersectionObserver) return;
    const io = new IntersectionObserver(([e]) => top.classList.toggle("scrolled", !e.isIntersecting && e.boundingClientRect.top < top.offsetHeight + 4),
      { rootMargin: `-${top.offsetHeight}px 0px 0px 0px`, threshold: 0 });
    io.observe(title);
    // the bar frosts as soon as anything slides under it (the small title waits for the big one to go)
    const raise = () => top.classList.toggle("raised", scrollY > 2);
    addEventListener("scroll", raise, { passive: true }); raise();
  }
  function trackKeyboard() {
    const vv = window.visualViewport, root = document.documentElement;
    const typing = () => { const a = document.activeElement; return !!a && a.matches('textarea, input:not([type=checkbox]):not([type=date]):not([type=time]):not([type=file])'); };
    const update = () => {
      // iOS keeps the layout viewport and slides the keyboard over it; Android (resizes-content) shrinks the page itself
      const kb = vv ? Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) : 0;
      root.style.setProperty("--kb", (kb > 60 ? kb : 0) + "px");
      document.body.classList.toggle("kb-open", kb > 60 || (typing() && matchMedia("(pointer: coarse)").matches));
    };
    if (vv) { vv.addEventListener("resize", update); vv.addEventListener("scroll", update); }
    addEventListener("focusin", () => setTimeout(update, 60));
    addEventListener("focusout", () => setTimeout(update, 60));
  }
  /* Layout numbers, opened from Settings: where iOS has put the window, the page and the bars right now.
     It stays on top (updating) until it is tapped. */
  let layoutPanel = null, layoutTick = null;
  function showLayout() {
    if (layoutPanel) return;
    const insets = () => {
      const p = document.createElement("div");
      p.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)";
      document.body.appendChild(p);
      const cs = getComputedStyle(p), r = [parseFloat(cs.paddingTop), parseFloat(cs.paddingBottom)];
      p.remove();
      return r;
    };
    const read = () => {
      const vv = window.visualViewport || { height: 0, offsetTop: 0, pageTop: 0 }, bar = $(".tabbar, .rdock");
      const b = bar ? bar.getBoundingClientRect() : { top: 0, bottom: 0 }, body = document.body.getBoundingClientRect(), [st, sb] = insets();
      return [`${appVersion()}   tap to close`,
        `screen ${screen.width}x${screen.height}  window ${innerWidth}x${innerHeight}  outer ${outerHeight}`,
        `visual h ${vv.height.toFixed(1)}  offsetTop ${vv.offsetTop.toFixed(1)}  pageTop ${(vv.pageTop || 0).toFixed(1)}`,
        `scrollY ${scrollY.toFixed(1)}  doc ${document.scrollingElement.scrollHeight}  client ${document.documentElement.clientHeight}`,
        `body top ${body.top.toFixed(1)} bottom ${body.bottom.toFixed(1)}`,
        `bottom bar top ${b.top.toFixed(1)} bottom ${b.bottom.toFixed(1)}  safe ${st}/${sb}`,
        `standalone ${navigator.standalone === true || matchMedia("(display-mode: standalone)").matches}  ${new Date().toLocaleTimeString()}`].join("\n");
    };
    layoutPanel = document.createElement("pre");
    layoutPanel.style.cssText = "position:fixed;left:8px;right:8px;top:calc(var(--safe-t) + 60px);z-index:99;margin:0;padding:10px 12px;border-radius:12px;" +
      "background:#000000;border:1px solid rgba(255,255,255,.26);color:#FFFFFF;font:11px/1.5 ui-monospace,Menlo,monospace;white-space:pre-wrap";
    layoutPanel.onclick = () => { layoutPanel.remove(); layoutPanel = null; clearInterval(layoutTick); };
    document.body.appendChild(layoutPanel);
    const draw = () => { if (layoutPanel) layoutPanel.textContent = read(); };
    draw(); layoutTick = setInterval(draw, 250);
  }
  /* Measured on the iPhone (Layout numbers): an installed app launches with a window 47pt short of the
     screen (innerHeight 797 of 844, a black strip below). After some taps iOS grows the window to 844,
     but the page keeps the 797 it measured at launch and slides down 47pt (black strip on top).
     1. The page is always at least as tall as the real screen (outerHeight), so it can't slide.
     2. At launch, a 1px scroll there and back - what the tapping did - so iOS corrects the window. */
  function fitScreen() {
    const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
    if (!standalone) return;                  // in a browser, outerHeight includes its toolbars: leave pages alone
    // only when the app really draws behind the status bar (iOS reports a top inset). With an opaque
    // status bar the window is rightly shorter than the screen. Decided from what iOS does, not from
    // the meta tag: iOS keeps the mode an app was added to the home screen with.
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;padding-top:env(safe-area-inset-top)";
    document.body.appendChild(probe);
    const behindStatusBar = parseFloat(getComputedStyle(probe).paddingTop) > 0;
    probe.remove();
    if (!behindStatusBar) return;
    const root = document.documentElement;
    const set = () => root.style.setProperty("--app-h", Math.max(outerHeight || 0, innerHeight) + "px");
    set();
    addEventListener("resize", set);
    if (window.visualViewport) visualViewport.addEventListener("resize", set);
    const nudge = () => {
      if (innerHeight >= (outerHeight || innerHeight)) return;     // already the full screen
      requestAnimationFrame(() => { scrollTo(0, 1); requestAnimationFrame(() => scrollTo(0, 0)); });
    };
    setTimeout(nudge, 60);
    setTimeout(nudge, 400);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(nudge, 120); });
  }
  // ---- continuous corners: Apple's squircle on every surface (presentation only) ----
  // Figma's corner smoothing (60%, iOS-like): the edge eases into the arc instead of meeting it at a kink.
  // radii: [top-left, top-right, bottom-right, bottom-left]
  function squirclePath(w, h, radii, smoothing = 0.6, x = 0, y = 0) {     // x, y: where its top-left corner goes
    const max = Math.min(w, h) / 2, f = (n) => +n.toFixed(2), rad = (d) => d * Math.PI / 180;
    const corner = (r0) => {
      const r = Math.min(r0, max);
      if (!(r > 0)) return null;
      let s = smoothing, p = (1 + s) * r;
      if (p > max) { s = Math.max(Math.min(max / r - 1, s), 0); p = Math.min(p, max); }
      const arcMeasure = 90 * (1 - s), arc = Math.sin(rad(arcMeasure / 2)) * r * Math.SQRT2;
      const p34 = r * Math.tan(rad((90 - arcMeasure) / 4)), beta = rad(45 * s);
      const c = p34 * Math.cos(beta), d = c * Math.tan(beta), b = (p - arc - c - d) / 3, a = 2 * b;
      return { r: f(r), p, a: f(a), d: f(d), c: f(c), arc: f(arc), ab: f(a + b), bc: f(b + c), abc: f(a + b + c) };
    };
    const [tl, tr, br, bl] = radii.map(corner), P = (q) => (q ? q.p : 0);
    let s = `M${f(x + w - P(tr))} ${f(y)}`;
    if (tr) s += `c${tr.a} 0 ${tr.ab} 0 ${tr.abc} ${tr.d}a${tr.r} ${tr.r} 0 0 1 ${tr.arc} ${tr.arc}c${tr.d} ${tr.c} ${tr.d} ${tr.bc} ${tr.d} ${tr.abc}`;
    s += `L${f(x + w)} ${f(y + h - P(br))}`;
    if (br) s += `c0 ${br.a} 0 ${br.ab} ${-br.d} ${br.abc}a${br.r} ${br.r} 0 0 1 ${-br.arc} ${br.arc}c${-br.c} ${br.d} ${-br.bc} ${br.d} ${-br.abc} ${br.d}`;
    s += `L${f(x + P(bl))} ${f(y + h)}`;
    if (bl) s += `c${-bl.a} 0 ${-bl.ab} 0 ${-bl.abc} ${-bl.d}a${bl.r} ${bl.r} 0 0 1 ${-bl.arc} ${-bl.arc}c${-bl.d} ${-bl.c} ${-bl.d} ${-bl.bc} ${-bl.d} ${-bl.abc}`;
    s += `L${f(x)} ${f(y + P(tl))}`;
    if (tl) s += `c0 ${-tl.a} 0 ${-tl.ab} ${tl.d} ${-tl.abc}a${tl.r} ${tl.r} 0 0 1 ${tl.arc} ${-tl.arc}c${tl.c} ${-tl.d} ${tl.bc} ${-tl.d} ${tl.abc} ${-tl.d}`;
    return s + "Z";
  }
  // Each surface is clipped to its squircle, and its 1px hairline is redrawn as a ring that follows the
  // same curve (a mask on ::after, coloured by the element's --sq-stroke so hover and focus still recolour it).
  const SQ_SEL = ".card, .list, .stats, .sheet, .toast, .select-bar, .composer, .month, .nudge, .seg, .btn, .icon-btn.boxed, " +
    ".daypill, .reply, .me, .rcomposer, .rchips button, [data-squircle]";
  function squircles() {
    if (squircles.on || !window.ResizeObserver || !window.MutationObserver) return;
    squircles.on = true;
    document.documentElement.classList.add("sq-js");
    const px = (v, w, h) => { const x = String(v).split(" ")[0]; return x.endsWith("%") ? parseFloat(x) / 100 * Math.min(w, h) : parseFloat(x) || 0; };
    /* The hairline is a 1px squircle ring cut out with clip-path (even-odd: the outer curve minus the one
       1px inside it). It is pure geometry, so it paints in the same frame as the box. (It used to be an SVG
       image used as a mask; iPhone Safari loads those after the first paint, so every re-rendered box showed
       no border - black - for a moment after each tap.) Shapes are kept per size: re-renders reuse them. */
    const shapes = new Map();
    const shapeOf = (key, w, h, r, bw) => {
      let s = shapes.get(key);
      if (s) return s;
      // the ring sits just inside the padding box (so overflow:hidden can't clip it); a side drawn without a
      // border (the sheet's bottom) pushes its stroke out of view
      const [bt, brw, bb, blw] = bw, iw = w - blw - brw, ih = h - bt - bb, any = bt || brw || bb || blw;
      const [et, er, eb, el2] = bw.map((b) => (any && !b ? 2 : 0)), inset = Math.max(bt, blw);
      const ow = iw + el2 + er, oh = ih + et + eb, ro = r.map((x) => Math.max(0, x - inset));
      const outer = squirclePath(ow, oh, ro, 0.6, -el2, -et);
      const inner = squirclePath(ow - 2, oh - 2, ro.map((x) => Math.max(0, x - 1)), 0.6, 1 - el2, 1 - et);
      s = { clip: `path("${squirclePath(w, h, r)}")`, ring: `path(evenodd, "${outer} ${inner}")` };
      if (shapes.size > 400) shapes.delete(shapes.keys().next().value);    // rotating the phone makes new sizes
      shapes.set(key, s);
      return s;
    };
    const draw = (el) => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h) return;
      const cs = getComputedStyle(el);
      const r = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius].map((v) => px(v, w, h));
      const bw = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].map((v) => parseFloat(v) || 0);
      const key = `${w},${h},${r},${bw}`;
      if (el._sq === key) return;
      el._sq = key;
      if (cs.position === "static") el.style.position = "relative";
      const s = shapeOf(key, w, h, r, bw);
      el.style.clipPath = s.clip;
      el.style.setProperty("--sq-ring", s.ring);
      el.classList.add("sq-on");
    };
    const ro = new ResizeObserver((entries) => entries.forEach((e) => draw(e.target)));
    const each = (n, fn) => { if (n.nodeType !== 1) return; if (n.matches(SQ_SEL)) fn(n); n.querySelectorAll(SQ_SEL).forEach(fn); };
    const watch = (n) => each(n, (x) => ro.observe(x)), unwatch = (n) => each(n, (x) => ro.unobserve(x));
    watch(document.body);
    // new boxes are shaped right away (before the next paint), not a frame later when the ResizeObserver runs
    new MutationObserver((ms) => ms.forEach((m) => { m.removedNodes.forEach(unwatch); m.addedNodes.forEach((n) => { watch(n); each(n, draw); }); }))
      .observe(document.body, { childList: true, subtree: true });
    // a class change can change the corner (sizes, states) without a resize: redraw on the next tap's frame
    document.addEventListener("click", () => requestAnimationFrame(() => document.querySelectorAll(".sq-on").forEach(draw)), true);
  }

  // ---- patch: re-render by updating the page in place ---------------------------------------------
  /* patch(el, html) makes el's contents match html while keeping every element that is still there.
     Replacing innerHTML made every box new, and on the iPhone a new box's squircle outline missed a frame
     (it flashed black; plain CSS lines never did). Kept elements keep their outline, and their CSS
     transitions play. Elements are reused only for the same kind of thing (same tag and first class),
     matched by a key (data-id, data-detail, data-habit + data-day, data-day) or else in order. What the kit
     adds itself stays: sq-on and kit-* classes, the clip-path, --sq-ring. */
  const KEEP_CLASS = /^(sq-on|kit-[\w-]+)$/;
  const kindOf = (n) => (n.nodeType === 1 ? `${n.nodeName}.${(n.getAttribute("class") || "").trim().split(/\s+/)[0]}` : n.nodeName);
  const keyOf = (n) => (n.nodeType === 1 && (n.getAttribute("data-id") || n.getAttribute("data-detail") ||
    (n.hasAttribute("data-habit") ? `h:${n.getAttribute("data-habit")}:${n.getAttribute("data-day") || ""}` : null) ||
    (n.hasAttribute("data-day") ? `d:${n.getAttribute("data-day")}` : null))) || null;
  function patchAttrs(a, b) {
    for (const { name, value } of [...b.attributes]) if (name !== "class" && name !== "style" && a.getAttribute(name) !== value) a.setAttribute(name, value);
    for (const { name } of [...a.attributes]) if (name !== "class" && name !== "style" && !b.hasAttribute(name)) a.removeAttribute(name);
    const kept = [...a.classList].filter((c) => KEEP_CLASS.test(c));
    const cls = [...new Set([...(b.getAttribute("class") || "").split(/\s+/).filter(Boolean), ...kept])].join(" ");
    if ((a.getAttribute("class") || "") !== cls) { if (cls) a.setAttribute("class", cls); else a.removeAttribute("class"); }
    const st = b.getAttribute("style") || "";
    if (a._appStyle !== st) {
      const clip = a.style.clipPath, ring = a.style.getPropertyValue("--sq-ring"), pos = a.classList.contains("sq-on") && a.style.position;
      if (st) a.setAttribute("style", st); else a.removeAttribute("style");
      if (clip) a.style.clipPath = clip;
      if (ring) a.style.setProperty("--sq-ring", ring);
      if (pos && !a.style.position) a.style.position = pos;
      a._appStyle = st;
    }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(a.nodeName) && a !== document.activeElement) {
      if (a.value !== b.value) a.value = b.value;
      if (a.checked !== b.checked) a.checked = b.checked;
    }
  }
  function patchChildren(a, b) {
    const olds = [...a.childNodes], keyed = new Map(), used = new Set();
    for (const n of olds) { const k = keyOf(n) && `${kindOf(n)}|${keyOf(n)}`; if (k && !keyed.has(k)) keyed.set(k, n); }
    let i = 0;
    [...b.childNodes].forEach((nb, at) => {
      let na = null;
      const k = keyOf(nb);
      if (k) { const c = keyed.get(`${kindOf(nb)}|${k}`); if (c && !used.has(c)) na = c; }
      else {
        while (i < olds.length && (used.has(olds[i]) || keyOf(olds[i]))) i++;
        if (olds[i] && kindOf(olds[i]) === kindOf(nb)) na = olds[i++];
      }
      if (na) {
        used.add(na);
        if (na.nodeType !== 1) { if (na.nodeValue !== nb.nodeValue) na.nodeValue = nb.nodeValue; }
        else { patchAttrs(na, nb); patchChildren(na, nb); }
      } else na = document.importNode(nb, true);
      if (a.childNodes[at] !== na) a.insertBefore(na, a.childNodes[at] || null);
    });
    for (const n of olds) if (!used.has(n) && n.parentNode === a) a.removeChild(n);
  }
  function patch(el, html) {
    const t = document.createElement("template");
    t.innerHTML = html;
    patchChildren(el, t.content);
  }

  // ---- motion: the tactile layer (presentation only - it never touches app state) ----------------
  // Classes go on at the moment of the tap, so an ordinary re-render (which rebuilds the page) never replays them.
  let flashView = null;
  /* an app moving to another page without a tab tap (opening a project, going back) plays the same entrance */
  const enterView = () => { if (flashView) flashView(); };
  function motion() {
    if (motion.on) return;
    motion.on = true;
    const body = document.body;
    document.addEventListener("touchstart", () => {}, { passive: true });    // iOS shows :active presses only with a touch listener
    let calm = performance.now() + 1500;            // until then, new items appear without an entrance (a whole view is drawing)
    const timers = {};
    let flashed = 0;
    const flash = (cls, ms) => {
      if (cls === "kit-enter" && body.classList.contains(cls) && performance.now() - flashed < 80) return;   // the tab tap already started it
      flashed = performance.now();
      ["kit-enter", "kit-next", "kit-prev"].forEach((c) => body.classList.remove(c));
      void body.offsetWidth; body.classList.add(cls);
      calm = performance.now() + ms;
      clearTimeout(timers.view); timers.view = setTimeout(() => body.classList.remove(cls), ms);
    };
    const pop = (el) => {
      if (!el) return;
      el.classList.remove("kit-pop"); void el.offsetWidth; el.classList.add("kit-pop");
      clearTimeout(el._kitPop); el._kitPop = setTimeout(() => el.classList.remove("kit-pop"), 700);
    };
    flashView = () => flash("kit-enter", 420);
    const later = (fn) => requestAnimationFrame(() => requestAnimationFrame(fn));     // after the app has re-rendered
    const q = (v) => (window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, "\\$&"));
    document.addEventListener("click", (e) => {
      const t = e.target.closest && e.target.closest("button");
      if (!t) return;
      if (t.closest(".tabbar")) {
        if (!t.classList.contains("on")) { flash("kit-enter", 420); later(() => pop($(".tabbar button.on"))); }
        return;
      }
      if (t.id === "btn-next" || t.id === "btn-prev") { flash(t.id === "btn-next" ? "kit-next" : "kit-prev", 480); return; }
      const chk = t.closest(".check, .mini-check");
      if (chk) {
        // the app may rebuild the row: find the same check again by what identifies it
        const host = chk.closest("[data-id]");
        const sel = chk.dataset.habit ? `.check[data-habit="${q(chk.dataset.habit)}"][data-day="${q(chk.dataset.day || "")}"]`
          : chk.dataset.tcheck ? `[data-tcheck="${q(chk.dataset.tcheck)}"]`
          : host ? `[data-id="${q(host.dataset.id)}"] .check` : null;
        later(() => pop((sel && $(sel)) || (chk.isConnected ? chk : null)));
      }
    }, true);
    // something just made (a task, a habit, a command) springs in; a whole new view does not
    const ITEM = ".main [data-id], .main .hcard[data-detail], .feed [data-id]";
    const idOf = (n) => n.dataset.id || n.dataset.detail;
    const seen = new Set($$(ITEM).map(idOf));
    new MutationObserver((ms) => {
      const fresh = [];
      for (const m of ms) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        const found = n.matches(ITEM) ? [n, ...n.querySelectorAll(ITEM)] : [...n.querySelectorAll(ITEM)];
        for (const x of found) { const id = idOf(x); if (id && !seen.has(id)) { seen.add(id); fresh.push(x); } }
      }
      if (!fresh.length || fresh.length > 3 || performance.now() < calm) return;
      fresh.forEach((x) => x.classList.add("kit-new"));
    }).observe(body, { childList: true, subtree: true });
  }

  // the sheet and its scrim exist from the start (hidden), as they do after the first pop-up: on the
  // phone, To-do kept a faded top until a pop-up had been opened once
  const boot = () => { ensureSheet(); fitScreen(); largeTitle(); trackKeyboard(); squircles(); motion(); };
  addEventListener("DOMContentLoaded", boot);
  if (document.readyState !== "loading") setTimeout(boot, 0);

  // ---- widget (?widget): the app as a card beside ATOM's desktop island ----------------------------
  /* ATOM shows each app's Today in a 336px window beside its island: this same page with no bars, exactly as
     tall as its content. The page talks to ATOM through console messages ("atom:" + JSON) - ATOM reads only
     those, and only from this site: {height} after every change, {stage} to open the app big in the middle,
     {command} to start a typed command in the island ("add todo "). A tap on [data-host='{...}'] sends that. */
  function toHost(msg) { if (widget) console.info("atom:" + JSON.stringify(msg)); }
  function widgetHead(title, sub, buttons = "") {
    return `<div class="w-head"><span class="w-title">${esc(title)}</span>${sub ? `<span class="w-sub">${esc(sub)}</span>` : ""}<span class="grow"></span>${buttons}</div>`;
  }
  const widgetButton = (msg, name, label) => `<button class="icon-btn w-btn" data-host='${esc(JSON.stringify(msg))}' aria-label="${esc(label)}">${icon(name)}</button>`;
  if (widget) {
    document.documentElement.classList.add("widget");
    let last = -1;
    const report = () => {
      const m = $(".main"), h = Math.ceil(m ? m.getBoundingClientRect().height : document.body.scrollHeight);
      if (h !== last) { last = h; toHost({ height: h }); }
      edges();
    };
    // a card shorter than its page scrolls: fade the edge that has more beyond it (kit.css html.widget::after)
    const edges = () => {
      const el = document.scrollingElement || document.documentElement, y = el.scrollTop;
      document.documentElement.classList.toggle("w-above", y > 1);
      document.documentElement.classList.toggle("w-below", y + innerHeight < el.scrollHeight - 1);
    };
    addEventListener("scroll", edges, { passive: true });
    addEventListener("resize", edges);
    const watch = () => { const m = $(".main"); if (m && window.ResizeObserver) new ResizeObserver(report).observe(m); report(); };
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", watch); else watch();
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-host]");
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      const r = b.getBoundingClientRect();
      toHost(Object.assign(JSON.parse(b.dataset.host), { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }));
    }, true);
  }

  // ---- updates: the app checks for a new version each time it opens and moves to it by itself ----
  function appVersion() {
    const l = document.querySelector('link[href*="kit.css"]');
    const v = l ? (l.getAttribute("href").split("v=")[1] || "?") : "?";
    return `${document.title} version ${v}`;
  }
  function registerSW() {
    if (!("serviceWorker" in navigator) || location.protocol !== "https:") return;
    const had = !!navigator.serviceWorker.controller;
    // updateViaCache "none": the browser always asks the server for sw.js, never its HTTP cache
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then((reg) => {
      reg.update();
      // a phone app resumed from the background never reloads: check for a new version each time it comes back
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); });
    }).catch(() => {});
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!had || reloaded) return;                      // a new version took over: show it now, once
      reloaded = true;
      location.reload();
    });
  }
  /* Settings → Reload app: forget everything stored offline and load the newest version */
  async function hardReload() {
    try {
      if ("serviceWorker" in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
    } catch (e) { /* */ }
    location.replace(location.pathname + (widget ? "?widget&" : "?") + "fresh=" + Date.now());
  }
  function exportJSON(doc, name) {
    const blob = new Blob([JSON.stringify(doc, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `${name}-${dkey(new Date())}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  window.Kit = { $, $$, esc, clamp, icon, habitIcon, loadHabitIcons, onHabitIcons, habitIconNames, COLORS, HEX, nearestColor,
    pad, dkey, parseKey, addDays, today, startOfWeek, daysBetween, WD, WDL, MON, MONTHS, mins, hhmm, clock, shortClock, dayLabel, minsLabel,
    spring, project, rubber, haptic, enterView, patch, openSheet, closeSheet, toast, hideToast, bindSwipes, closeSwipes,
    registerSW, hardReload, appVersion, showLayout, exportJSON, widget, toHost, widgetHead, widgetButton,
    get sheetOpen() { return !!sheetState; } };
})();
