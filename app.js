/* A.T.O.M. remote - send commands to A.T.O.M. on the laptop. Talks to atom_remote.py through remote.json on
 * the private ATOMremote repo's data branch (and the optional direct link, direct.js). Keys are
 * single-writer: the phone writes c<id> (command), a:<cid> (allow / deny), x:<cid> (stop),
 * u:<cid> (undo), p:<id> (ping), push:<phone> (notifications) and settings.macros; A.T.O.M. writes
 * r:<cid> (result) and hb / hb:<laptop> (heartbeat). Once paired, phone items are signed (signing.js). */
(function () {
/* app.js 1/3: atom and status - one closure with the other parts in this folder (parts.json; built by web/tools/publish.py) */
  "use strict";
  const { icon, $, $$, esc } = Kit;
  const flash = (text) => Kit.toast(text);

  const DEMO = new URLSearchParams(location.search).has("demo");
  const KEEP_MS = 7 * 24 * 3600 * 1000;
  const TTL_MS = 5 * 60 * 1000;
  const UNDO_MS = 30 * 60 * 1000;
  const FAR_UP_PX = 280;
  const SEND_SVG = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 18.5V5.5M6.5 11L12 5.5L17.5 11"/></svg>`;
  const MIC_SVG = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;

  const audioStore = Signer.idb("audio");
  const sync = new DocSync.Syncer({
    storageKey: DEMO ? "remote-demo" : "remote", file: "remote.json", collection: "items", device: "phone",
    onChange: () => { render(); notifyChanges(); },
    onStatus: (s) => { lastStatus = s; renderIsland(); },
    persist: persistDoc,
    onStorageError: (e) => {
      if (storageWarned) return;
      storageWarned = true;
      flash(e && e.name === "QuotaExceededError" ? "Phone storage is full - commands still send, but aren't kept offline"
                                                 : "This browser won't keep data offline (private mode?)");
    },
  });
  let lastStatus = { state: "idle", text: "" }, storageWarned = false;
  let autoOverride = null;                                    // optimistic Auto mode flip until next heartbeat
  const live = new Map();
  const direct = Direct.create({
    onResult: (item) => {
      const cur = live.get(item.cid);
      if (!cur || (item.updatedAt || 0) >= (cur.updatedAt || 0) || item.live) live.set(item.cid, item);
      render();
    },
    onState: () => renderIsland(),
  });
  const beat = { verified: null, sig: null };

  const SUGGEST = ["Plan my day", "Lock my laptop", "Mute the volume", "Open Spotify", "What's on my screen?", "Brief me on my day", "Wrap up", "Add todo buy milk"];
  const SLASH = ["/screen", "/plan", "/wrapup", "/status", "/usage", "/automode 1", "/automode 0", "/in 30m ", "/at ", "/tv ", "/model ", "/effort ", "/agents ", "/autotype ", "/ignorelimit 1", "/ignorelimit 0"];
  const TV = ["/tv youtube ", "/tv netflix ", "/tv prime ", "/tv pause", "/tv play", "/tv volume up",
    "/tv volume down", "/tv next episode", "/tv what's playing", "/tv home"];
  const FALLBACK_MODELS = ["Auto", "Haiku", "Sonnet", "Opus", "Fable", "Hydrogen", "Argon", "Neon", "Gemini", "Qwen3 8B"];
  const FALLBACK_EFFORTS = ["auto", "low", "medium", "high"];
  const KNOWN = new Set(["scheduled", "queued", "running", "confirm", "done", "error", "denied", "expired", "off", "stopped"]);
  const FINAL = new Set(["done", "error", "denied", "expired", "off", "stopped"]);
  const status = (r) => (r && KNOWN.has(r.status) ? r.status : "error");

  // ---- 3D Bohr Atom (ported from Windows atom_island.pyw) + viewport edge glow -----------------
  const GLOW_STOPS = [[188, 130, 243], [245, 185, 234], [141, 159, 255], [255, 103, 120], [255, 186, 113], [198, 134, 255], [188, 130, 243]];
  const RAINBOW_LUT = Array.from({ length: 360 }, (_, deg) => {
    const f = (deg / 360) * (GLOW_STOPS.length - 1), i = Math.floor(f), u = f - i;
    const a = GLOW_STOPS[i], b = GLOW_STOPS[i + 1];
    return [Math.round(a[0] + (b[0] - a[0]) * u), Math.round(a[1] + (b[1] - a[1]) * u), Math.round(a[2] + (b[2] - a[2]) * u)];
  });
  const rainbowAt = (x, y, startDeg) => {
    const idx = ((Math.round(Math.atan2(-y, x) * 180 / Math.PI - startDeg) % 360) + 360) % 360;
    return RAINBOW_LUT[idx];
  };
  const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`;
  const scaleRgb = (rgb, f) => [Math.min(255, Math.round(rgb[0] * f)), Math.min(255, Math.round(rgb[1] * f)), Math.min(255, Math.round(rgb[2] * f))];

  const visual = { working: false, clock: 0, spin: 0, drift: 0, speed: 1, edgeAlpha: 0, safeT: 0, safeB: 0 };
  function measureSafeInsets() {
    const p = document.createElement("div");
    p.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)";
    document.body.appendChild(p);
    const cs = getComputedStyle(p);
    visual.safeT = parseFloat(cs.paddingTop) || 0;
    visual.safeB = parseFloat(cs.paddingBottom) || 0;
    p.remove();
  }
  function paintAtomOrb(canvas) {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3), css = 34;
    const want = Math.round(css * dpr);
    if (canvas.width !== want || canvas.height !== want) { canvas.width = want; canvas.height = want; }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, (css / 2) * dpr, (css / 2) * dpr);
    ctx.clearRect(-css / 2, -css / 2, css, css);

    const R = 13.5, flat = 0.36, ORB_E = 3, LOOP = 6.0;
    const step = (2 * Math.PI) / ORB_E / LOOP;
    const spd = 1.0 + 0.3 * (visual.speed - 1.0);
    const electrons = [];

    // 3 tilted rainbow orbits
    for (let i = 0; i < 3; i++) {
      const ang = ((visual.drift + i * 60) * Math.PI) / 180;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, R, R * flat, 0, 0, Math.PI * 2);
      if (ctx.createConicGradient) {
        const g = ctx.createConicGradient((-visual.spin * Math.PI) / 180, 0, 0);
        GLOW_STOPS.forEach((c, k) => g.addColorStop(k / (GLOW_STOPS.length - 1), rgba(c, 0.58)));
        ctx.strokeStyle = g;
      } else {
        ctx.strokeStyle = rgba(RAINBOW_LUT[(i * 120 + Math.round(visual.spin)) % 360], 0.58);
      }
      ctx.lineWidth = 1.05;
      ctx.stroke();
      ctx.restore();

      const ca = Math.cos(ang), sa = Math.sin(ang);
      for (let k = 0; k < ORB_E; k++) {
        const th = visual.clock * (6 + i) * step * spd + i * 2.1 + (k * 2 * Math.PI) / ORB_E;
        const ex = R * Math.cos(th), ey = R * flat * Math.sin(th);
        electrons.push([Math.sin(th), ex * ca - ey * sa, ex * sa + ey * ca]);
      }
    }

    const drawElectron = (z, x, y) => {
      const depth = 0.55 + 0.45 * z;
      const col = rainbowAt(x, y, -visual.spin);
      const r = 0.85 + 0.52 * depth;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = rgba(col, 0.18 * depth);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = rgba(scaleRgb(col, 1.18), 0.38 + 0.62 * depth);
      ctx.fill();
    };

    for (const e of electrons) if (e[0] < 0) drawElectron(e[0], e[1], e[2]);

    // 7-sphere shaded nucleus
    const nSpin = (visual.clock * 2 * ((2 * Math.PI) / 3)) / LOOP;
    const balls = [[0, 0, 0]];
    for (let j = 0; j < 6; j++) {
      const a = nSpin + (j * Math.PI) / 3;
      balls.push([2.15 * Math.cos(a), 2.15 * Math.sin(a) * 0.75, Math.sin(a) * (j % 2 ? 1 : -1)]);
    }
    balls.sort((a, b) => a[2] - b[2]);
    for (const [bx, by, bz] of balls) {
      const col = rainbowAt(bx, by - 0.01, -visual.spin * 1.5 + bz * 40);
      const br = 1.65 + 0.18 * bz;
      const g = ctx.createRadialGradient(bx - br * 0.4, by - br * 0.4, 0, bx - br * 0.2, by - br * 0.2, br * 1.65);
      g.addColorStop(0, rgba(scaleRgb(col, 1.25), 1));
      g.addColorStop(1, rgba(scaleRgb(col, 0.45), 1));
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
    }

    for (const e of electrons) if (e[0] >= 0) drawElectron(e[0], e[1], e[2]);
  }

  function roundedViewportPath(ctx, x, y, w, h, rt, rb) {
    ctx.beginPath();
    ctx.moveTo(x + rt, y);
    ctx.lineTo(x + w - rt, y);
    if (rt > 0) ctx.arcTo(x + w, y, x + w, y + rt, rt); else ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h - rb);
    if (rb > 0) ctx.arcTo(x + w, y + h, x + w - rb, y + h, rb); else ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + rb, y + h);
    if (rb > 0) ctx.arcTo(x, y + h, x, y + h - rb, rb); else ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + rt);
    if (rt > 0) ctx.arcTo(x, y, x + rt, y, rt); else ctx.lineTo(x, y);
    ctx.closePath();
  }

  function openBottomViewportPath(ctx, x, y, w, h, rt) {
    ctx.beginPath();
    ctx.moveTo(x, y + h + 24);
    ctx.lineTo(x, y + rt);
    if (rt > 0) ctx.arcTo(x, y, x + rt, y, rt); else ctx.lineTo(x, y);
    ctx.lineTo(x + w - rt, y);
    if (rt > 0) ctx.arcTo(x + w, y, x + w, y + rt, rt); else ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h + 24);
  }

  function syncEdgeCanvas(canvas) {
    if (!canvas) return null;
    const vv = window.visualViewport;
    const w = Math.round(vv ? vv.width : window.innerWidth);
    const h = Math.round(vv ? vv.height : window.innerHeight);
    const top = Math.round(vv ? vv.offsetTop : 0);
    const left = Math.round(vv ? vv.offsetLeft : 0);
    canvas.style.top = top + "px";
    canvas.style.left = left + "px";
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    const kbOpen = document.body.classList.contains("kb-open") || document.activeElement === $("#input");
    return { w, h, dpr, kbOpen };
  }

  function paintEdgeGlow(canvas) {
    if (!canvas) return;
    const dims = syncEdgeCanvas(canvas);
    if (!dims) return;
    const { w, h, dpr, kbOpen } = dims;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (visual.edgeAlpha <= 0.01) return;

    const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
    const rt = standalone ? 44 : 0;
    const rb = standalone && visual.safeB > 10 ? 60 : 0;

    let strokeStyle;
    if (ctx.createConicGradient) {
      const g = ctx.createConicGradient((visual.spin * Math.PI) / 180, w / 2, h / 2);
      GLOW_STOPS.forEach((c, k) => g.addColorStop(k / (GLOW_STOPS.length - 1), rgba(c, 1)));
      strokeStyle = g;
    } else {
      strokeStyle = rgba(GLOW_STOPS[0], 1);
    }
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.strokeStyle = strokeStyle;
    // Smooth exponential falloff (11 concentric strokes -> silky haze, no blocky steps)
    const layers = [[36, 0.018], [30, 0.024], [24, 0.032], [19, 0.042], [15, 0.055],
                    [11.5, 0.072], [8.5, 0.095], [6, 0.13], [4, 0.20], [2.4, 0.42], [1.4, 0.72]];
    const ins = 1.5;
    if (kbOpen) openBottomViewportPath(ctx, ins, ins, w - ins * 2, h - ins * 2, Math.max(0, rt - ins));
    else roundedViewportPath(ctx, ins, ins, w - ins * 2, h - ins * 2, Math.max(0, rt - ins), Math.max(0, rb - ins));
    for (const [lw, al] of layers) {
      ctx.globalAlpha = al * visual.edgeAlpha;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function startVisualLoop() {
    const orbEl = $("#atom-orb"), edgeEl = $("#edge-glow");
    measureSafeInsets();
    let last = performance.now();
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    function frame(now) {
      const dt = Math.min(0.064, (now - last) / 1000);
      last = now;
      if (!document.hidden) {
        const targetSpd = visual.working ? 3.2 : 1.0;
        visual.speed += (targetSpd - visual.speed) * Math.min(1, dt * 5);
        const targetEdge = visual.working ? 1 : 0;
        visual.edgeAlpha += (targetEdge - visual.edgeAlpha) * Math.min(1, dt * 6);
        if (!reduce.matches) {
          visual.clock += dt;
          visual.spin = (visual.spin + dt * (visual.working ? 95 : 28)) % 360;
          if (visual.working) visual.drift = (visual.drift + dt * 26) % 360;
        }
        paintAtomOrb(orbEl);
        if (visual.edgeAlpha > 0.01 || edgeEl.classList.contains("on")) paintEdgeGlow(edgeEl);
      }
      requestAnimationFrame(frame);
    }
    paintAtomOrb(orbEl);
    syncEdgeCanvas(edgeEl);
    requestAnimationFrame(frame);
    addEventListener("resize", () => { measureSafeInsets(); syncEdgeCanvas(edgeEl); paintEdgeGlow(edgeEl); });
    if (window.visualViewport) {
      visualViewport.addEventListener("resize", () => { syncEdgeCanvas(edgeEl); paintEdgeGlow(edgeEl); });
      visualViewport.addEventListener("scroll", () => { syncEdgeCanvas(edgeEl); paintEdgeGlow(edgeEl); });
    }
  }

  // ---- chips: live from the laptop's heartbeat -------------------------------------------------
  function chipsFor(v) {
    const t = v.trimStart().toLowerCase(), hb = heartbeatItem();
    if (/^\/model\s/.test(t)) return ((hb && hb.models && hb.models.map((m) => m.label)) || FALLBACK_MODELS).map((m) => `/model ${m}`);
    if (/^\/effort\s/.test(t)) return ((hb && hb.efforts && hb.efforts.length ? hb.efforts : FALLBACK_EFFORTS)).map((e) => `/effort ${e}`);
    if (/^\/agents\s/.test(t)) return Array.from({ length: (hb && hb.maxAgents) || 4 }, (_, i) => `/agents ${i + 1}`);
    if (/^\/automode\s/.test(t)) return ["/automode 1", "/automode 0"];
    if (/^\/tv\s/.test(t)) return TV.filter((c) => t.trim() === "/tv" || c.startsWith(t));
    if (/^\/in\s/.test(t)) return ["/in 5m ", "/in 15m ", "/in 30m ", "/in 1h ", "/in 2h "];
    if (t.startsWith("/")) return SLASH.filter((c) => c.startsWith(t.split(/\s/)[0]) || t === "/");
    return [...SUGGEST, ...SLASH.slice(0, 3)];
  }
  let chipKey = "";
  function renderChips(v) {
    const macros = (v || "").trim() ? [] : macroList();
    const list = chipsFor(v || ""), key = macros.map((m) => m.name).join("|") + "#" + list.join("|");
    if (key === chipKey) return;
    chipKey = key;
    Kit.patch($("#chips"), macros.map((m, i) => `<button type="button" class="macro" data-macro="${i}">${icon("play", "sm")} ${esc(m.name)}</button>`).join("")
      + list.map((c) => `<button type="button" data-chip="${esc(c)}">${esc(c.trim())}</button>`).join(""));
    $("#chips").scrollLeft = 0;
  }

  // ---- model --------------------------------------------------------------------------------
  const items = () => sync.items;
  const commands = () => items().filter((i) => i.type === "command" && Date.now() - (i.createdAt || 0) < KEEP_MS)
    .sort((a, b) => a.createdAt - b.createdAt).slice(-40);
  function result(cid) {
    const r = sync.get(`r:${cid}`), l = live.get(cid);
    if (!l) return r;
    if (!r) return l;
    if (FINAL.has(r.status) || (r.updatedAt || 0) > (l.updatedAt || 0)) return r;
    return l;
  }
  function active() {
    let running = null;
    for (const c of commands().reverse()) {
      const r = result(c.id), s = r && status(r);
      if (r && FINAL.has(s)) continue;
      if (!r && Date.now() - c.createdAt > TTL_MS) continue;
      if (s === "confirm") return { c, r };
      if (s === "scheduled") continue;
      if (!running) running = { c, r };
    }
    return running;
  }

  // ---- laptops & ROG Zephyrus status ---------------------------------------------------------
  function laptops() {
    const out = items().filter((i) => i.type === "heartbeat" && /^hb:/.test(i.id));
    if (!out.length) { const hb = sync.get("hb"); if (hb) out.push(hb); }
    return out.sort((a, b) => (b.at || 0) - (a.at || 0));
  }
  const targetId = () => { try { return localStorage.getItem("remote.target") || ""; } catch (_) { return ""; } };
  function heartbeatItem() {
    const all = laptops(), t = targetId();
    return (t && all.find((h) => h.device === t)) || all[0] || null;
  }
  function currentSafety() {
    if (autoOverride !== null) return autoOverride ? "auto" : "standard";
    const hb = heartbeatItem();
    return (hb && hb.safety) || "standard";
  }
  function heartbeat() {
    const hb = heartbeatItem();
    const bat = hb && typeof hb.battery === "number" ? ` · ${hb.battery}%` : "";
    if (!hb || beat.verified === false) return { online: false, text: "ROG Zephyrus offline" };
    if (hb.enabled === false) return { online: "off", text: `ROG Zephyrus offline${bat}` };
    if (Date.now() - hb.at < 7 * 60 * 1000) return { online: "yes", text: `ROG Zephyrus online${bat}` };
    return { online: false, text: "ROG Zephyrus offline" };
  }
  async function checkBeat() {
    const hb = heartbeatItem();
    if (hb && autoOverride !== null && ((autoOverride && hb.safety === "auto") || (!autoOverride && hb.safety !== "auto"))) {
      autoOverride = null;
    }
    const sig = hb ? hb.sig || "none" : null;
    if (sig === beat.sig) return;
    beat.sig = sig;
    beat.verified = hb ? await Signer.verifyBeat(hb) : null;
    direct.setUrl(beat.verified ? hb.directUrl : null);
    renderIsland();
  }
  const clock = (t) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  // ---- scrolling & Discord-style "scrolled far up" banner ------------------------------------
  let stickToBottom = true, scrollAnim = 0;
  function scrollEl() { return document.scrollingElement || document.documentElement; }
  function distFromBottom() {
    const el = scrollEl();
    return Math.max(0, el.scrollHeight - window.scrollY - window.innerHeight);
  }
  function updateJumpBar() {
    const bar = $("#jump-bar");
    if (!bar) return;
    const far = commands().length > 0 && distFromBottom() > FAR_UP_PX;
    if (bar.hidden === !far) return;
    bar.hidden = !far;
    measureDock();
  }
  function scrollToEnd(fast) {
    cancelAnimationFrame(scrollAnim);
    requestAnimationFrame(() => {
      const el = scrollEl();
      const target = Math.max(0, el.scrollHeight - window.innerHeight);
      if (!fast) { window.scrollTo(0, target); stickToBottom = true; updateJumpBar(); return; }
      const start = window.scrollY, delta = target - start;
      if (Math.abs(delta) < 4) { stickToBottom = true; updateJumpBar(); return; }
      const t0 = performance.now(), dur = 130;
      const step = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - p, 3);
        const curTarget = Math.max(0, el.scrollHeight - window.innerHeight);
        window.scrollTo(0, start + (curTarget - start) * ease);
        if (p < 1) scrollAnim = requestAnimationFrame(step);
        else { stickToBottom = true; updateJumpBar(); }
      };
      scrollAnim = requestAnimationFrame(step);
    });
  }

/* app.js 2/3: commands and feed - one closure with the other parts in this folder (parts.json; built by web/tools/publish.py) */
  // ---- writing (always signed once paired) -----------------------------------------------------
  async function write(item, message) {
    await Signer.sign(item);
    sync.put(item, message);
    direct.send(item);
    clearTimeout(sync.timer); sync.sync();
  }
  function schedule(text) {
    let m = text.match(/^\/in\s+(\d+(?:\.\d+)?)\s*(s|sec|m|min|h|hr|hours?|minutes?)?\s+(.+)$/i);
    if (m) {
      const n = parseFloat(m[1]), u = (m[2] || "m").toLowerCase();
      const ms = n * (u.startsWith("h") ? 3600000 : u.startsWith("s") ? 1000 : 60000);
      return { runAt: Date.now() + Math.round(ms), text: m[3] };
    }
    m = text.match(/^\/at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s+(.+)$/i);
    if (m) {
      let h = parseInt(m[1], 10) % 24; const min = parseInt(m[2] || "0", 10);
      if (m[3]) { h = h % 12 + (m[3].toLowerCase() === "pm" ? 12 : 0); }
      const d = new Date(); d.setHours(h, min, 0, 0);
      if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
      return { runAt: d.getTime(), text: m[4] };
    }
    return null;
  }
  function targetFrom(text) {
    const m = text.match(/^@(\S+)\s+(.+)$/);
    if (m) {
      const h = laptops().find((x) => (x.name || "").toLowerCase().replace(/\s+/g, "").startsWith(m[1].toLowerCase()) || x.device === m[1]);
      if (h) return { target: h.device, text: m[2] };
    }
    return { target: laptops().length > 1 ? (heartbeatItem() || {}).device : undefined, text };
  }
  async function send(text, extra) {
    text = (text || "").trim();
    if (!text && !(extra && extra.audio)) return;
    const item = Object.assign({ id: DocSync.uid("c"), type: "command", createdAt: Date.now(), device: "phone" }, extra || {});
    const tg = targetFrom(text);
    text = tg.text;
    if (tg.target) item.target = tg.target;
    const sch = schedule(text);
    if (sch) { item.runAt = sch.runAt; text = sch.text; }
    if (/^\/(screen|screenshot)\b/i.test(text)) text = "/screen";
    item.text = text.slice(0, 2000);
    if (item.audio) {
      try { await audioStore.set(item.id, item.audio.data); } catch (_) { /* */ }
    }
    stickToBottom = true;
    await write(item, text ? `Command: ${text.slice(0, 40)}` : "Voice command");
    render();
    scrollToEnd(true);
    poll(true);
    if (sch) flash(`Runs at ${clock(sch.runAt)}`);
  }
  async function answer(cid, allow) {
    const r = result(cid), conf = (r && r.confirm) || {};
    const payload = conf.payload !== undefined ? conf.payload : conf.command || "";
    const item = { id: `a:${cid}`, type: "answer", cid, allow, commandHash: await Signer.commandHash(cid, payload) };
    stickToBottom = true;
    await write(item, allow ? "Allow" : "Deny");
    render(); scrollToEnd(true); poll(true);
  }
  async function stop(cid) { await write({ id: `x:${cid}`, type: "cancel", cid }, "Stop"); flash("Stopping…"); }
  async function undo(cid) { await write({ id: `u:${cid}`, type: "undo", cid }, "Undo"); flash("Undoing…"); poll(true); }
  let lastPing = 0;
  async function ping() {
    if (Date.now() - lastPing < 60000 || !sync.connected) return;
    lastPing = Date.now();
    await write({ id: DocSync.uid("p:"), type: "ping" }, "Ping");
  }

  function said(c) {
    if (c.text) return c.text;
    const r = result(c.id);
    return r && r.heard ? r.heard : "";
  }

  // ---- voice clips ---------------------------------------------------------------------------
  function persistDoc(doc) {
    const itemsOut = {};
    for (const [k, v] of Object.entries(doc.items || {})) {
      itemsOut[k] = v && v.audio && v.audio.data ? Object.assign({}, v, { audio: { mime: v.audio.mime, idb: true } }) : v;
    }
    return Object.assign({}, doc, { items: itemsOut });
  }
  async function rehydrate() {
    for (const [k, v] of Object.entries(sync.doc.items)) {
      if (!v || !v.audio || v.audio.data || !v.audio.idb) continue;
      let data = null;
      try { data = await audioStore.get(k); } catch (_) { /* */ }
      if (data) sync.doc.items[k] = Object.assign({}, v, { audio: { mime: v.audio.mime, data } });
      else sync.doc.items[k] = Object.assign({}, v, { audio: undefined, audioLost: true, updatedAt: 1 });
    }
  }
  function stripAudio() {
    const done = [];
    for (const c of commands()) {
      if (!c.audio) continue;
      const r = result(c.id);
      if (!r || (r.heard === undefined && !FINAL.has(r.status))) continue;
      const copy = Object.assign({}, c, { text: (r.heard || "").slice(0, 2000), updatedAt: Date.now() });
      delete copy.audio;
      done.push(copy);
    }
    if (!done.length) return;
    sync.change((d) => { for (const c of done) d.items[c.id] = c; }, "Voice transcribed");
    for (const c of done) audioStore.del(c.id).catch(() => {});
  }

  // ---- notifications ---------------------------------------------------------------------------
  const seenStatus = new Map();
  function notifyChanges() {
    for (const c of commands()) {
      const r = result(c.id); if (!r) continue;
      const s = status(r), was = seenStatus.get(c.id);
      seenStatus.set(c.id, s);
      if (!was || was === s || !document.hidden || pushOn()) continue;
      if (!["confirm", "done", "error"].includes(s) || !("Notification" in window) || Notification.permission !== "granted") continue;
      navigator.serviceWorker && navigator.serviceWorker.ready.then((reg) => reg.showNotification(
        s === "confirm" ? "A.T.O.M. needs your OK" : s === "done" ? "Done" : "Didn't work",
        { body: (r.confirm && r.confirm.summary) || r.message || said(c), tag: c.id, icon: "icon-192.png" })).catch(() => {});
    }
  }
  const pushOn = () => { try { return localStorage.getItem("remote.push") === "1"; } catch (_) { return false; } };
  function phoneId() {
    let id = null;
    try { id = localStorage.getItem("remote.phone"); if (!id) { id = DocSync.uid("ph"); localStorage.setItem("remote.phone", id); } } catch (_) { id = "phone"; }
    return id;
  }
  async function enablePush() {
    const hb = heartbeatItem();
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      flash("Add A.T.O.M. to your Home Screen first - notifications need the installed app"); return false;
    }
    if (!hb || !hb.vapid || beat.verified === false) { flash("Waiting for your laptop's notification key"); return false; }
    if (await Notification.requestPermission() !== "granted") { flash("Notifications are off for A.T.O.M. in Settings"); return false; }
    try {
      const reg = await navigator.serviceWorker.ready;
      const key = Uint8Array.from(atob(hb.vapid.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((hb.vapid.length + 3) % 4)), (ch) => ch.charCodeAt(0));
      let subn = await reg.pushManager.getSubscription();
      if (subn) await subn.unsubscribe();
      subn = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const j = subn.toJSON();
      sync.put({ id: `push:${phoneId()}`, type: "push", endpoint: j.endpoint, keys: j.keys, createdAt: Date.now() }, "Notifications on");
      localStorage.setItem("remote.push", "1");
      return true;
    } catch (e) { flash("Couldn't turn notifications on"); return false; }
  }
  async function disablePush() {
    try { const reg = await navigator.serviceWorker.ready; const s = await reg.pushManager.getSubscription(); if (s) await s.unsubscribe(); } catch (_) {}
    sync.remove(`push:${phoneId()}`, "Notifications off");
    try { localStorage.removeItem("remote.push"); } catch (_) {}
  }

  // ---- macros (settings.macros: [{name, prompt}], written only by phones) -------------------------
  function macroList() {
    const m = sync.doc.settings && sync.doc.settings.macros;
    if (!Array.isArray(m)) return [];
    return m.map((x) => {
      if (!x || !x.name) return null;
      const prompt = typeof x.prompt === "string" ? x.prompt.trim()
                   : Array.isArray(x.steps) ? x.steps.map((s) => String(s || "").trim()).filter(Boolean).join("\n") : "";
      return prompt ? { name: String(x.name).slice(0, 40), prompt: prompt.slice(0, 2000) } : null;
    }).filter(Boolean).slice(0, 12);
  }
  function saveMacros(list) { sync.setSetting("macros", list); clearTimeout(sync.timer); sync.sync(); chipKey = ""; renderChips($("#input").value); }
  function runMacro(i) {
    const m = macroList()[i]; if (!m) return;
    if (!sync.connected && !DEMO) return openSettings();
    send(m.prompt);
  }

  // ---- island (Dynamic Island physics spring morph via Kit.spring) -------------------------
  let islandExpireTimer = null;
  const islandSpr = { w: null, h: null, curW: 0, curH: 0, targetW: 0, targetH: 0, active: false };
  function morphIslandTo(el, w0, h0, w1, h1) {
    if (Math.abs(w1 - w0) < 1 && Math.abs(h1 - h0) < 1) return;
    const vx = islandSpr.w ? islandSpr.w.velocity : 0;
    const vy = islandSpr.h ? islandSpr.h.velocity : 0;
    if (islandSpr.w) islandSpr.w.stop();
    if (islandSpr.h) islandSpr.h.stop();
    islandSpr.active = true;
    islandSpr.curW = w0; islandSpr.curH = h0;
    islandSpr.targetW = w1; islandSpr.targetH = h1;
    el.style.maxWidth = "100%";
    el.style.overflow = "hidden";
    el.style.width = w0.toFixed(1) + "px";
    el.style.height = h0.toFixed(1) + "px";
    let doneCount = 0;
    const finish = () => {
      if (++doneCount < 2) return;
      islandSpr.active = false;
      islandSpr.w = islandSpr.h = null;
      el.style.width = "";
      el.style.height = "";
      el.style.maxWidth = "";
      el.style.overflow = "";
    };
    islandSpr.w = Kit.spring({
      from: w0, to: w1, velocity: vx, response: 0.44, damping: 0.85,
      onUpdate: (v) => { islandSpr.curW = v; el.style.width = Math.max(48, v).toFixed(1) + "px"; },
      onDone: finish,
    });
    islandSpr.h = Kit.spring({
      from: h0, to: h1, velocity: vy, response: 0.44, damping: 0.88,
      onUpdate: (v) => { islandSpr.curH = v; el.style.height = Math.max(44, v).toFixed(1) + "px"; },
      onDone: finish,
    });
  }

  function renderIsland() {
    const el = $("#island"), a = active(), hb = heartbeat();
    const cs = commands(), last = cs[cs.length - 1], lr = last && result(last.id);
    const DONE_TTL = 4500;
    let state = "idle", title = "A.T.O.M.", sub = hb.text, steps = "";
    clearTimeout(islandExpireTimer);
    if (a) {
      const s = a.r ? status(a.r) : "";
      state = s === "confirm" ? "confirm" : "working";
      title = said(a.c) || "Voice command";
      steps = !a.r ? (hb.online === "yes" ? "Sending to ROG Zephyrus…" : "Waiting for ROG Zephyrus…")
            : s === "confirm" ? "Needs your OK" : s === "queued" ? "Waiting its turn" : (a.r.message || "Working");
    } else if (lr && FINAL.has(status(lr))) {
      const age = Date.now() - (lr.finishedAt || lr.updatedAt || 0);
      if (age < DONE_TTL) {
        state = status(lr) === "done" ? "done" : "error";
        title = lr.message || (state === "done" ? "Done" : "Didn't work");
        sub = said(last) || "Voice command";
        islandExpireTimer = setTimeout(renderIsland, Math.max(60, DONE_TTL - age + 30));
      }
    }

    const prevState = el.dataset.state || "";
    const stateChanged = prevState !== "" && prevState !== state;
    const textChanged = $("#island-title").textContent !== title || $("#island-sub").textContent !== sub || $("#island-steps").textContent !== steps;

    // Capture current rendered size (or current mid-flight spring position) BEFORE changing DOM
    const canMorph = el.offsetWidth > 0 && (stateChanged || textChanged);
    const w0 = islandSpr.active ? islandSpr.curW : el.getBoundingClientRect().width;
    const h0 = islandSpr.active ? islandSpr.curH : el.getBoundingClientRect().height;

    el.dataset.state = state;
    el.dataset.online = hb.online === true ? "yes" : hb.online || "no";
    $("#island-title").textContent = title;
    $("#island-sub").textContent = sub;
    $("#island-steps").textContent = steps;
    $("#island-mark").innerHTML = state === "done" ? icon("check") : state === "error" ? icon("x") : state === "confirm" ? icon("bell") : "";

    if (canMorph) {
      // Temporarily release inline locks to measure the natural target size for the new state/text
      el.style.width = "";
      el.style.height = "";
      el.style.maxWidth = "";
      el.style.overflow = "";
      const r1 = el.getBoundingClientRect();
      const w1 = r1.width, h1 = r1.height;

      if (islandSpr.active && Math.abs(w1 - islandSpr.targetW) < 1 && Math.abs(h1 - islandSpr.targetH) < 1) {
        // Already springing to this exact target: restore in-flight size and let it keep running smoothly
        el.style.maxWidth = "100%";
        el.style.overflow = "hidden";
        el.style.width = islandSpr.curW.toFixed(1) + "px";
        el.style.height = islandSpr.curH.toFixed(1) + "px";
      } else if (Math.abs(w1 - w0) > 1.5 || Math.abs(h1 - h0) > 1.5) {
        if (stateChanged) {
          el.classList.add("morph-fade");
          requestAnimationFrame(() => el.classList.remove("morph-fade"));
        }
        morphIslandTo(el, w0, h0, w1, h1);
      }
    }

    const working = state === "working" || state === "confirm";
    visual.working = working;
    $("#edge-glow").classList.toggle("on", working);
  }

  // ---- feed -------------------------------------------------------------------------------
  const LABEL = { scheduled: "Scheduled", queued: "Waiting", running: "Working", confirm: "Needs your OK", done: "Done",
                  error: "Didn't work", denied: "Cancelled", expired: "Expired", off: "Remote is off", stopped: "Stopped" };
  const B64 = /^[A-Za-z0-9+/=]+$/;
  function imageHTML(r) {
    const im = r.image;
    if (!im || !/^image\/(jpeg|png|webp)$/.test(im.mime || "") || typeof im.data !== "string" || !B64.test(im.data)) {
      return r.imageExpired ? `<div class="note">Screenshot removed after 15 minutes</div>` : "";
    }
    return `<img class="shot" alt="Your laptop's screen" role="button" tabindex="0" aria-label="Enlarge the screenshot" src="data:${esc(im.mime)};base64,${esc(im.data)}">`;
  }

  // ---- a screenshot, big: it grows out of its place in the feed; a tap on it zooms to its real pixels
  // (drag or scroll to look around), a tap beside it, the X or Escape puts it back -----------------------
  let shotView = null;
  function openShot(img) {
    if (shotView) return;
    Kit.haptic(6);
    const box = document.createElement("div");
    box.className = "shot-view";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Screenshot");
    box.innerHTML = `<div class="shot-pan"><img alt="Your laptop's screen"></div>
      <button class="shot-close" type="button" aria-label="Close">${icon("x")}</button>`;
    const big = $("img", box), pan = $(".shot-pan", box);
    big.src = img.src;
    document.body.appendChild(box);
    shotView = { box, big, img };
    const from = img.getBoundingClientRect(), to = big.getBoundingClientRect();
    if (to.width) {                                  // FLIP: start on the thumbnail, then let go
      big.style.transformOrigin = "0 0";
      big.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`;
    }
    big.getBoundingClientRect();
    requestAnimationFrame(() => { box.classList.add("open"); big.style.transform = ""; });
    $(".shot-close", box).onclick = closeShot;
    box.onclick = (e) => {
      if (e.target.closest(".shot-close")) return;
      if (e.target !== big) { if (!box.classList.contains("zoomed")) closeShot(); return; }
      zoomShot(e);
    };
    $(".shot-close", box).focus({ preventScroll: true });
    function zoomShot(e) {
      Kit.haptic(4);
      const r = big.getBoundingClientRect();
      const fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      const zoomed = box.classList.toggle("zoomed");
      if (zoomed) {                                  // keep the tapped spot under the finger
        pan.scrollLeft = fx * big.offsetWidth - e.clientX;
        pan.scrollTop = fy * big.offsetHeight - e.clientY;
      }
    }
  }
  function closeShot() {
    if (!shotView) return;
    const { box, big, img } = shotView;
    shotView = null;
    box.classList.remove("zoomed");
    // back at the bottom of the feed, where you were: jump there first, so the picture shrinks into its
    // place at the bottom (the feed used to be left higher up after a screenshot was closed)
    window.scrollTo(0, Math.max(0, scrollEl().scrollHeight - window.innerHeight));
    stickToBottom = true;
    updateJumpBar();
    const from = big.getBoundingClientRect(), to = img.getBoundingClientRect();
    if (from.width && to.width && to.bottom > 0 && to.top < innerHeight) {   // back into its place in the feed
      big.style.transformOrigin = "0 0";
      big.style.transform = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`;
    }
    box.classList.remove("open");
    box.classList.add("closing");
    setTimeout(() => { box.remove(); scrollToEnd(); }, 300);   // and still there once it has landed
    img.focus({ preventScroll: true });
  }
  function replyHTML(c) {
    const id = esc(c.id), r = result(c.id);
    if (!r) {
      const stale = Date.now() - c.createdAt > TTL_MS;
      return `<div class="reply ${stale ? "expired" : "running"}"><div class="head"><span class="dot"></span>${stale ? "Never reached the laptop" : c.audio ? "Sending your voice" : "Sending"}</div></div>`;
    }
    const s = status(r);
    const steps = s === "running" && (r.steps || []).length
      ? `<ul class="steps">${r.steps.slice(-4).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "";
    let body = `<div class="msg">${esc(r.message || LABEL[s])}</div>${steps}`;
    if (s === "confirm") {
      const answered = sync.get(`a:${c.id}`), conf = r.confirm || {};
      const fresh = answered && (answered.updatedAt || 0) > (r.updatedAt || 0) - 1000 && !r.answerError;
      body = `<div class="msg">${esc(conf.summary || r.message || "")}</div>
        ${conf.command ? `<code>${esc(conf.command)}</code>` : ""}
        ${r.answerError ? `<div class="note err">${esc(r.answerError)}</div>` : ""}
        ${fresh ? `<div class="note">${answered.allow ? "Allowed, running" : "Cancelling"}</div>`
          : `<div class="actions"><button class="btn ghost" data-deny="${id}">Don't allow</button><button class="btn" data-allow="${id}">Allow</button></div>`}`;
    }
    if (s === "scheduled" && r.runAt) body = `<div class="msg">Runs at ${esc(clock(r.runAt))}</div>`;
    if (s === "running" || s === "queued") body += `<div class="actions"><button class="btn danger stop" data-stop="${id}">${icon("x", "sm")} Stop</button></div>`;
    if (s === "scheduled") body += `<div class="actions"><button class="btn ghost stop" data-stop="${id}">${icon("x", "sm")} Unschedule</button></div>`;
    body += imageHTML(r);
    if (r.undone) body += `<div class="note">${esc(r.undoMessage || "Undone")}</div>`;
    else if (r.undoError) body += `<div class="note err">${esc(r.undoError)}</div>`;
    else if (s === "done" && Array.isArray(r.undo) && r.undo.length && Date.now() - (r.finishedAt || 0) < UNDO_MS) {
      const pending = sync.get(`u:${c.id}`);
      body += pending ? `<div class="note">Undoing…</div>`
        : `<div class="actions"><button class="btn ghost stop" data-undo="${id}">${icon("undo", "sm")} Undo</button></div>`;
    }
    const when = r.finishedAt ? ` · ${esc(clock(r.finishedAt))}` : "";
    return `<div class="reply ${s}"><div class="head"><span class="dot"></span>${esc(LABEL[s])}${when}</div>${body}</div>`;
  }
  function meHTML(c) {
    const t = said(c);
    const tags = c.runAt ? `<span class="tag">${icon("clock", "sm")} ${esc(clock(c.runAt))}</span>` : "";
    if (!c.voice) return `<div class="me">${esc(t)}${tags}</div>`;
    return t ? `<div class="me voice"><span class="vmark">${MIC_SVG}</span>${esc(t)}${tags}</div>`
             : `<div class="me voice pending"><span class="vmark">${MIC_SVG}</span><span class="vbars"><i></i><i></i><i></i><i></i><i></i></span>Voice</div>`;
  }
  let feedHTML = "";
  function render() {
    const cs = commands();
    const feed = $("#feed");
    const wasNearBottom = stickToBottom || distFromBottom() <= FAR_UP_PX;
    let changed = false;
    if (!cs.length) {
      if (feedHTML !== "__empty__") {
        feedHTML = "__empty__";
        Kit.patch(feed, `<div class="welcome"><h1>What should A.T.O.M. do on your laptop?</h1>
          <p>${sync.connected || DEMO ? "Type or say a command. A.T.O.M. runs it on your ROG Zephyrus and answers here. Type / for the model, effort, auto mode, the TV, a screenshot or a timer."
            : "Connect your ATOMremote repo once, then type or say commands for your laptop."}</p>
          ${sync.connected || DEMO ? "" : `<button class="btn" id="connect">Connect</button>`}</div>`);
        changed = true;
      }
    } else {
      const html = cs.map((c) => `<div class="ex" data-id="${esc(c.id)}">${meHTML(c)}${replyHTML(c)}</div>`).join("");
      // in place: the bubbles already on screen keep their outlines (a rebuild flashed them on the iPhone)
      if (html !== feedHTML) { Kit.patch(feed, html); feedHTML = html; changed = true; }
    }
    renderIsland();
    renderChips($("#input").value);
    if (changed && wasNearBottom) scrollToEnd(true);
    else updateJumpBar();
  }
  function measureDock() {
    const h = $("#dock").offsetHeight;
    document.documentElement.style.setProperty("--rdock", h + "px");
    document.documentElement.style.setProperty("--dock", (h - 6) + "px");
  }

  // ---- polling -----------------------------------------------------------------------------
  let pollTimer = null, pollGen = 0;
  function poll(now) {
    clearTimeout(pollTimer);
    const gen = ++pollGen;
    const next = () => { if (gen === pollGen) pollTimer = setTimeout(run, active() ? (direct.live ? 4000 : 1500) : 12000); };
    const run = async () => {
      if (gen !== pollGen) return;
      if (!document.hidden && (sync.connected || DEMO)) {
        await sync.sync();
        if (gen !== pollGen) return;
        stripAudio();
        await checkBeat();
        render();
      }
      next();
    };
    if (now) run(); else next();
  }

  // ---- wiring -----------------------------------------------------------------------------
  let voice = null;
  function bind() {
    $("#btn-settings").innerHTML = icon("settings");
    $("#settings-close").innerHTML = icon("x");
    $("#send").innerHTML = SEND_SVG;
    $("#jump-btn").innerHTML = `Jump to bottom ${icon("down", "sm")}`;
    renderChips("");
    measureDock();
    if (window.ResizeObserver) new ResizeObserver(measureDock).observe($("#dock"));

    addEventListener("scroll", () => {
      stickToBottom = distFromBottom() <= FAR_UP_PX;
      updateJumpBar();
    }, { passive: true });
    addEventListener("touchstart", () => cancelAnimationFrame(scrollAnim), { passive: true });
    $("#jump-btn").onclick = () => { Kit.haptic(6); scrollToEnd(true); };
    $("#jump-bar").onclick = (e) => { if (e.target.id !== "jump-btn") { Kit.haptic(6); scrollToEnd(true); } };

    const input = $("#input"), btn = $("#send");
    const grow = () => { input.style.height = "auto"; input.style.height = Math.min(132, input.scrollHeight) + "px";
                         btn.disabled = !input.value.trim(); renderChips(input.value); };
    input.addEventListener("input", grow);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#composer").requestSubmit(); } });
    $("#composer").onsubmit = (e) => {
      e.preventDefault();
      if (voice && voice.active && voice.active()) return voice.sendNow();
      if (!sync.connected && !DEMO) return openSettings();
      const t = input.value; input.value = ""; grow(); send(t);
    };
    $("#chips").onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.macro !== undefined) { Kit.haptic(6); return runMacro(+b.dataset.macro); }
      input.value = b.dataset.chip || b.textContent; grow(); input.focus(); Kit.haptic(4);
    };
    voice = Voice.init({
      mic: $("#mic"), cancel: $("#vcancel"), bar: $("#voicebar"), canvas: $("#wave"), timer: $("#vtimer"),
      input, composer: $("#composer"), send: $("#send"), grow, toast: flash,
      canSend: () => { if (!sync.connected && !DEMO) { openSettings(); return false; } return true; },
      onText: (t) => { input.value = ""; grow(); send(t, { voice: true }); },
      onAudio: (audio) => send("", { voice: true, audio }),
    });
    $("#mic").innerHTML = MIC_SVG;
    $("#vcancel").innerHTML = icon("x");
    $("#feed").addEventListener("click", (e) => {
      const shot = e.target.closest("img.shot"); if (shot) return openShot(shot);
      const t = e.target.closest("[data-allow],[data-deny],[data-stop],[data-undo],#connect"); if (!t) return;
      if (t.id === "connect") return openSettings();
      if (t.dataset.allow) answer(t.dataset.allow, true);
      else if (t.dataset.deny) answer(t.dataset.deny, false);
      else if (t.dataset.stop) stop(t.dataset.stop);
      else if (t.dataset.undo) undo(t.dataset.undo);
    });
    $("#island").onclick = () => { if (!sync.connected && !DEMO) openSettings(); else { ping(); poll(true); scrollToEnd(true); } };
    $("#btn-settings").onclick = openSettings;
    $("#settings-close").onclick = closeSettings;
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && shotView) return closeShot();
      if (e.key === "Escape" && !$("#settings-page").hidden) closeSettings();
      if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("img.shot")) { e.preventDefault(); openShot(e.target); }
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { direct.wake(); poll(true); } });
    setInterval(renderIsland, 5000);
  }

/* app.js 3/3: settings - one closure with the other parts in this folder (parts.json; built by web/tools/publish.py) */
  // ---- full-screen Settings page -----------------------------------------------------------
  function voiceNow() {
    const e = voice && voice.engine();
    return e === "laptop" ? "Recorded here and transcribed on your laptop: the most accurate, and works everywhere"
         : e === "phone" ? "This phone's own speech recognition: words appear as you talk" : "Voice isn't available in this browser";
  }
  function laptopHTML() {
    const hb = heartbeatItem();
    const autoOn = currentSafety() === "auto";
    const row = (k, v) => v === undefined || v === null || v === "" ? "" : `<div class="kv"><span>${esc(k)}</span><span class="v">${esc(String(v))}</span></div>`;
    const all = laptops();
    const safetyLabel = {
      auto: "Auto - runs everything without asking",
      standard: "Standard - risky things ask first",
      strict: "Strict - more things ask first",
      read_only: "Read-only - looks, never changes",
    }[currentSafety()];
    return `<div><div class="section-label">Permissions</div>
      <div class="list">
        <div class="auto-row" id="s-automode" role="switch" aria-checked="${autoOn}">
          <div class="auto-info">
            <span class="auto-title">Auto mode</span>
            <span class="auto-sub">Do everything immediately without permission prompts</span>
          </div>
          <button type="button" class="toggle ${autoOn ? "on" : ""}" tabindex="-1"><i></i></button>
        </div>
      </div></div>
      ${hb ? `<div><div class="section-label">ROG Zephyrus</div>
        ${all.length > 1 ? `<div class="seg full" id="target-seg">${all.map((h) => `<button type="button" data-t="${esc(h.device || "")}" class="${h === hb ? "on" : ""}">${esc(h.name || "Laptop")}</button>`).join("")}</div>` : ""}
        <div class="list">${row("Status", heartbeat().text)}
          ${row("Battery", typeof hb.battery === "number" ? `${hb.battery}%${hb.charging ? " · charging" : ""}` : "")}
          ${row("Volume", hb.muted ? "Muted" : typeof hb.volume === "number" ? `${hb.volume}%` : "")}
          ${row("Brightness", typeof hb.brightness === "number" ? `${hb.brightness}%` : "")}
          ${row("In front", hb.activeWindow)}${row("Model", hb.modelLabel)}${row("Effort", hb.effort)}
          ${row("Safety", safetyLabel)}
          ${row("Signed link", hb.paired ? (beat.verified ? "Paired and verified" : "Laptop is paired - pair this phone") : "Not paired")}</div></div>` : ""}`;
  }
  function macrosHTML() {
    const ms = macroList();
    const oneLine = (p) => p.replace(/\s+/g, " ").trim();
    return `<div><div class="section-label">Macros</div>
      ${ms.length ? `<div class="list">${ms.map((m, i) => `<div class="macro-row">
        <span class="macro-badge">${icon("play", "sm")}</span>
        <div class="macro-info" data-edit-macro="${i}">
          <span class="macro-name">${esc(m.name)}</span>
          <span class="macro-preview">${esc(oneLine(m.prompt))}</span>
        </div>
        <button type="button" class="macro-del" data-del-macro="${i}" aria-label="Delete ${esc(m.name)}">${icon("trash", "sm")}</button>
      </div>`).join("")}</div>` : ""}
      <label class="field" style="margin-top:${ms.length ? "12px" : "0"}"><span>Macro name</span><input class="input" id="m-name" placeholder="Wake Claude" maxlength="40"></label>
      <label class="field" style="margin-top:10px"><span>Prompt</span><textarea class="input" id="m-prompt" rows="3" placeholder="Open Windows PowerShell, run claude on Haiku 5.5 low effort, and say hi"></textarea></label>
      <button class="btn ghost block" id="m-save" type="button" style="margin-top:10px">${icon("plus", "sm")} Save macro</button>
      <div class="help" style="margin-top:8px">Macros show as chips above the box: one tap sends the prompt straight to A.T.O.M. Tap a saved macro above to edit it.</div></div>`;
  }
  function closeSettings() {
    const page = $("#settings-page");
    if (page.hidden) return;
    if (page.contains(document.activeElement)) document.activeElement.blur();
    page.hidden = true;
    document.body.classList.remove("settings-open");
  }
  function openSettings() {
    const page = $("#settings-page"), el = $("#settings-body");
    const c = sync.config, st = sync.status;
    const p = voice && voice.pref ? voice.pref() : "auto", av = (voice && voice.available) || {};
    const vb = (v, label, ok) => `<button type="button" data-v="${v}" class="${p === v ? "on" : ""}" ${ok ? "" : "disabled"}>${label}</button>`;
    const state = DEMO ? "Demo data" : !sync.connected ? "Not connected" : st.state === "ok" ? "Up to date" : st.text || "Idle";
    const paired = Signer.paired, lap = Signer.laptop;
    el.innerHTML = `<div class="stack">
      ${laptopHTML()}
      ${macrosHTML()}
      <div><div class="section-label">Connection</div>
        <div class="list"><div class="kv"><span>Status</span><span class="v">${esc(state)}</span></div>
          <div class="kv"><span>Last synced</span><span class="v">${sync.lastSync ? esc(new Date(sync.lastSync).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })) : "Never"}</span></div>
          <div class="kv"><span>Direct link</span><span class="v">${direct.live ? "Live" : "Off (GitHub)"}</span></div></div></div>
      ${DEMO ? "" : `<label class="field"><span>Repo</span><input class="input mono" id="s-repo" value="${esc(c.repo || "TaymazNaghashi/ATOMremote")}" autocapitalize="off" spellcheck="false"></label>
      <label class="field"><span>Token</span><input class="input mono" id="s-token" type="password" placeholder="${sync.connected ? "Saved on this device" : "github_pat_…"}" autocapitalize="off" spellcheck="false"></label>
      <div class="help">A fine-grained GitHub token with <b>Contents: read and write</b> on ATOMremote. It stays on this device.</div>
      <div class="err" id="s-err"></div>
      <div class="row-actions"><button class="btn grow" id="s-connect">${sync.connected ? "Save" : "Connect"}</button>
        ${sync.connected ? `<button class="btn ghost" id="s-sync">${icon("repeat", "sm")} Sync now</button>` : ""}</div>`}
      <div><div class="section-label">Pairing</div>
        <div class="list"><div class="kv"><span>This phone</span><span class="v">${paired ? `Paired with ${esc((lap && lap.name) || "ROG Zephyrus")}` : "Not paired"}</span></div></div>
        <div class="help">${paired ? "Every command is signed with a key only this phone and your laptop have, so a leaked token can't control the laptop."
          : "On the laptop, type <b>/pair</b> in A.T.O.M.'s island and scan the QR code with this phone's camera."}</div>
        ${paired ? `<button class="btn ghost block" id="s-unpair">Forget pairing</button>` : ""}</div>
      ${DEMO ? "" : `<div><div class="section-label">Notifications</div>
        <button class="btn ghost block" id="s-push">${icon("bell", "sm")} ${pushOn() ? "Turn notifications off" : "Notify me when A.T.O.M. needs me"}</button>
        <div class="help">A buzz when a command needs your OK or a longer one finishes, even with the phone locked.</div></div>`}
      ${voice && voice.pref ? `<div><div class="section-label">Voice</div>
        <div class="seg full" id="voice-seg">${vb("auto", "Automatic", true)}${vb("laptop", "Laptop", av.laptop)}${vb("phone", "Phone", av.phone)}</div>
        <div class="help" id="voice-now">${voiceNow()}</div></div>` : ""}
      ${sync.connected && !DEMO ? `<button class="btn danger block" id="s-disc">Disconnect this device</button>` : ""}
      <div class="row-actions"><button class="btn ghost sm grow" id="s-reload">${icon("repeat", "sm")} Reload app</button>
        <button class="btn ghost sm grow" id="s-layout">Layout numbers</button></div>
      <div class="help center">${esc(Kit.appVersion())}</div>
    </div>`;

    page.hidden = false;
    document.body.classList.add("settings-open");

    $("#s-reload", el).onclick = () => Kit.hardReload();
    $("#s-layout", el).onclick = () => { closeSettings(); setTimeout(Kit.showLayout, 200); };

    const autoBtn = $("#s-automode", el);
    if (autoBtn) autoBtn.onclick = () => {
      if (!sync.connected && !DEMO) { flash("Connect your repo below first"); return; }
      const next = currentSafety() !== "auto";
      autoOverride = next;
      Kit.haptic(8);
      if (!DEMO) send(next ? "/automode 1" : "/automode 0");
      flash(next ? "Auto mode on" : "Auto mode off");
      openSettings();
    };

    const seg = $("#voice-seg", el);
    if (seg) seg.onclick = (e) => {
      const b = e.target.closest("button[data-v]"); if (!b || b.disabled) return;
      voice.set(b.dataset.v);
      $$("button", seg).forEach((x) => x.classList.toggle("on", x === b));
      $("#voice-now", el).textContent = voiceNow();
    };
    const tseg = $("#target-seg", el);
    if (tseg) tseg.onclick = (e) => {
      const b = e.target.closest("button[data-t]"); if (!b) return;
      try { localStorage.setItem("remote.target", b.dataset.t); } catch (_) {}
      beat.sig = null; checkBeat(); closeSettings(); render(); flash(`Sending to ${b.textContent}`);
    };
    const un = $("#s-unpair", el);
    if (un) un.onclick = async () => { await Signer.forget(); openSettings(); flash("Pairing forgotten"); beat.sig = null; checkBeat(); };
    const pb = $("#s-push", el);
    if (pb) pb.onclick = async () => { if (pushOn()) { await disablePush(); flash("Notifications off"); } else if (await enablePush()) flash("Notifications on"); openSettings(); };
    const ms = $("#m-save", el);
    if (ms) ms.onclick = () => {
      const name = $("#m-name", el).value.trim(), prompt = $("#m-prompt", el).value.trim();
      if (!name || !prompt) { flash("Give the macro a name and a prompt"); return; }
      saveMacros([...macroList().filter((m) => m.name !== name), { name: name.slice(0, 40), prompt: prompt.slice(0, 2000) }]);
      openSettings(); flash(`Saved ${name}`);
    };
    el.onclick = (e) => {
      const ed = e.target.closest("[data-edit-macro]");
      if (ed) {
        const m = macroList()[+ed.dataset.editMacro];
        if (m) { $("#m-name", el).value = m.name; $("#m-prompt", el).value = m.prompt; $("#m-prompt", el).focus(); Kit.haptic(4); }
        return;
      }
      const d = e.target.closest("[data-del-macro]");
      if (!d) return;
      const list = macroList(); list.splice(+d.dataset.delMacro, 1); saveMacros(list); openSettings(); flash("Macro deleted");
    };
    const sb = $("#s-sync", el);
    if (sb) sb.onclick = async () => { sb.disabled = true; await sync.sync(); openSettings(); render(); flash("Synced"); };
    const db = $("#s-disc", el);
    if (db) db.onclick = () => { sync.config = { repo: "", token: "" }; closeSettings(); render(); flash("Disconnected"); };
    const cb = $("#s-connect", el);
    if (cb) cb.onclick = async () => {
      const repo = $("#s-repo", el).value.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\.git$/, "");
      const token = $("#s-token", el).value.trim() || c.token, err = $("#s-err", el);
      if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) { err.textContent = "The repo looks like owner/name"; return; }
      if (!token) { err.textContent = "Paste a token to connect"; return; }
      err.textContent = ""; cb.disabled = true; cb.textContent = "Connecting";
      const prev = sync.config;
      sync.config = { repo, token };
      await sync.sync();
      if (sync.status.state === "error") { sync.config = prev; err.textContent = sync.status.text; cb.disabled = false; cb.textContent = "Connect"; return; }
      closeSettings(); render(); poll(true); flash("Connected");
    };
  }

  function demo() {
    const now = Date.now(), m = 60000;
    const put = (o) => { sync.doc.items[o.id] = Object.assign({ updatedAt: now }, o); };
    put({ id: "hb", type: "heartbeat", at: now - 20000, enabled: true, battery: 82, charging: false, volume: 40, muted: false,
          name: "ROG Zephyrus", models: [{ id: "auto", label: "Auto" }, { id: "agy-hydrogen", label: "Hydrogen" }], efforts: ["auto", "low", "medium", "high"], safety: "standard" });
    sync.doc.settings = { macros: [{ name: "Wake Claude", prompt: "Open Windows PowerShell\nType Claude\nSet it to Haiku 5.5 low effort\nType hi" }] };
    put({ id: "c1", type: "command", text: "Mute the volume", createdAt: now - 9 * m });
    put({ id: "r:c1", type: "result", cid: "c1", status: "done", message: "Muted", finishedAt: now - 9 * m + 4000,
          undo: [{ kind: "volume", level: 40, muted: false }] });
    put({ id: "c2", type: "command", text: "Clear my Downloads folder", createdAt: now - 3 * m });
    put({ id: "r:c2", type: "result", cid: "c2", status: "confirm", message: "Delete 38 files in Downloads",
          confirm: { summary: "Delete 38 files in Downloads", command: "Remove-Item \"$env:USERPROFILE\\Downloads\\*\" -Recurse", payload: "Remove-Item \"$env:USERPROFILE\\Downloads\\*\" -Recurse" } });
    put({ id: "c4", type: "command", text: "Sleep the laptop", createdAt: now - m, runAt: now + 45 * m });
    put({ id: "r:c4", type: "result", cid: "c4", status: "scheduled", message: "Runs later", runAt: now + 45 * m });
    put({ id: "c3", type: "command", text: "Open Spotify and play my liked songs", createdAt: now - 20000 });
    put({ id: "r:c3", type: "result", cid: "c3", status: "running", message: "Clicking Liked Songs", steps: ["Opening Spotify", "Waiting for the window", "Clicking Liked Songs"] });
  }

  async function start() {
    bind();
    startVisualLoop();
    try {
      const name = await Signer.takePairingLink();
      if (name) flash(`Paired with ${name}`);
    } catch (e) { flash(e.message || "Pairing failed"); }
    await Signer.load();
    if (DEMO) demo(); else await rehydrate();
    render();
    Kit.registerSW();
    if (!DEMO) poll(true);
    scrollToEnd(false);
  }
  start();
})();
