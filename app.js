/* ATOM remote - send commands to ATOM on the laptop. Talks to atom_remote.py through remote.json on
 * the private ATOMremote repo's data branch. Keys are single-writer: the phone writes c<id> (command),
 * a:<cid> (allow / deny) and x:<cid> (stop); ATOM writes r:<cid> (result) and hb (heartbeat). */
(function () {
  "use strict";
  const { icon, $, $$, esc, openSheet, closeSheet } = Kit;
  const flash = (text) => Kit.toast(text);                    // the kit's toast, above the dock

  const DEMO = new URLSearchParams(location.search).has("demo");
  const KEEP_MS = 7 * 24 * 3600 * 1000;
  const sync = new DocSync.Syncer({
    storageKey: DEMO ? "remote-demo" : "remote", file: "remote.json", collection: "items", device: "phone",
    onChange: render, onStatus: (s) => { lastStatus = s; renderIsland(); },
  });
  let lastStatus = { state: "idle", text: "" };
  const SUGGEST = ["Lock my laptop", "Mute the volume", "Open Spotify", "What's on my screen?", "Set brightness to 40%", "Add todo buy milk"];
  // slash commands ATOM's brain handles itself (same as the island): /model, /effort, /ignorelimit, /tv
  const SLASH = ["/tv ", "/model ", "/effort ", "/ignorelimit 1", "/ignorelimit 0"];
  // "/tv ..." runs on the living-room TV: YouTube, Netflix, Prime Video, remote keys
  const TV = ["/tv youtube ", "/tv netflix ", "/tv prime ", "/tv pause", "/tv play", "/tv volume up",
    "/tv volume down", "/tv next episode", "/tv what's playing", "/tv home"];
  const MODEL_NAMES = ["Auto", "Haiku", "Sonnet", "Opus", "Fable", "Hydrogen", "Argon", "Neon", "Gemini", "Qwen3 8B", "Qwen3 4B", "Qwen3 30B"];
  const EFFORTS = ["auto", "low", "medium", "high", "xhigh", "max"];
  function chipsFor(v) {
    const t = v.trimStart().toLowerCase();
    if (/^\/model\s/.test(t)) return MODEL_NAMES.map((m) => `/model ${m}`);
    if (/^\/effort\s/.test(t)) return EFFORTS.map((e) => `/effort ${e}`);
    if (/^\/tv\s/.test(t)) return TV.filter((c) => t.trim() === "/tv" || c.startsWith(t));
    if (t.startsWith("/")) return SLASH.filter((c) => c.startsWith(t.split(/\s/)[0]) || t === "/");
    return [...SUGGEST, ...SLASH.slice(0, 3)];
  }
  let chipKey = "";
  function renderChips(v) {
    const list = chipsFor(v || ""), key = list.join("|");
    if (key === chipKey) return;
    chipKey = key;
    $("#chips").innerHTML = list.map((c) => `<button type="button" data-chip="${esc(c)}">${esc(c.trim())}</button>`).join("");
    $("#chips").scrollLeft = 0;
  }
  const FINAL = new Set(["done", "error", "denied", "expired", "off", "stopped"]);

  // ---- model --------------------------------------------------------------------------------
  const items = () => sync.items;
  const commands = () => items().filter((i) => i.type === "command").sort((a, b) => a.createdAt - b.createdAt).slice(-40);
  const result = (cid) => sync.get(`r:${cid}`);
  function active() {                                         // newest command still in flight
    const cs = commands(), c = cs[cs.length - 1];
    if (!c) return null;
    const r = result(c.id);
    if (r && FINAL.has(r.status)) return null;
    if (!r && Date.now() - c.createdAt > 5 * 60 * 1000) return null;
    return { c, r };
  }
  function heartbeat() {
    const hb = sync.get("hb");
    if (!hb) return { online: false, text: sync.connected ? "Waiting for your laptop" : "Not connected" };
    const ago = Date.now() - hb.at;
    if (hb.enabled === false) return { online: "off", text: "Phone remote is off on the laptop" };
    if (ago < 7 * 60 * 1000) return { online: "yes", text: "Laptop online" };
    return { online: false, text: `Laptop last seen ${since(hb.at)}` };
  }
  function since(t) {
    const s = Math.round((Date.now() - t) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    return new Date(t).toLocaleDateString([], { day: "numeric", month: "short" });
  }
  const clock = (t) => new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

  function send(text, extra) {
    text = text.trim();
    if (!text && !(extra && extra.audio)) return;
    const now = Date.now();
    sync.put(Object.assign({ id: DocSync.uid("c"), type: "command", text: text.slice(0, 500), createdAt: now, device: "phone" }, extra || {}),
             text ? `Command: ${text.slice(0, 40)}` : "Voice command");
    clearTimeout(sync.timer); sync.sync();                    // don't wait for the debounce
    render(); scrollToEnd(true); poll(true);
  }
  function answer(cid, allow) {
    sync.put({ id: `a:${cid}`, type: "answer", cid, allow }, allow ? "Allow" : "Deny");
    clearTimeout(sync.timer); sync.sync(); render(); poll(true);
  }
  function stop(cid) {
    sync.put({ id: `x:${cid}`, type: "cancel", cid }, "Stop");
    clearTimeout(sync.timer); sync.sync(); flash("Stopping…");
  }

  function said(c) {                                          // what to show for a command (voice: what ATOM heard)
    if (c.text) return c.text;
    const r = result(c.id);
    return r && r.heard ? r.heard : "";
  }
  function stripAudio() {                                     // the clip isn't needed once ATOM has it
    const done = [];
    for (const c of commands()) {
      if (!c.audio) continue;
      const r = result(c.id);
      if (!r || (r.heard === undefined && !FINAL.has(r.status))) continue;
      const copy = Object.assign({}, c, { text: (r.heard || "").slice(0, 500), updatedAt: Date.now() });
      delete copy.audio;
      done.push(copy);
    }
    // one edit (one commit) for all of them: render() runs inside sync's onChange, and a put per
    // clip used to queue a commit each
    if (done.length) sync.change((d) => { for (const c of done) d.items[c.id] = c; }, "Voice transcribed");
  }

  // ---- island -----------------------------------------------------------------------------
  function renderIsland() {
    const el = $("#island"), a = active(), hb = heartbeat();
    const cs = commands(), last = cs[cs.length - 1], lr = last && result(last.id);
    let state = "idle", title = "ATOM", sub = hb.text, steps = "";
    if (!sync.connected && !DEMO) { sub = "Tap to connect"; }
    else if (lastStatus.state === "error") { sub = lastStatus.text; }
    if (a) {
      state = a.r && a.r.status === "confirm" ? "confirm" : "working";
      title = said(a.c) || "Voice command";
      steps = !a.r ? (hb.online === "yes" ? "Sending to your laptop…" : "Waiting for your laptop…")
            : a.r.status === "confirm" ? "Needs your OK" : (a.r.message || "Working");
    } else if (lr && FINAL.has(lr.status) && Date.now() - (lr.finishedAt || lr.updatedAt) < 6000) {
      state = lr.status === "done" ? "done" : "error";
      title = lr.message || (state === "done" ? "Done" : "Didn't work");
      sub = said(last) || "Voice command";
    }
    el.dataset.state = state;
    el.dataset.online = hb.online === true ? "yes" : hb.online || "no";
    $("#island-title").textContent = title;
    $("#island-sub").textContent = sub;
    $("#island-steps").textContent = steps;
    $("#island-mark").innerHTML = state === "done" ? icon("check") : state === "error" ? icon("x") : state === "confirm" ? icon("bell") : "";
    $("#edge-glow").classList.toggle("on", state === "working" || state === "confirm");
  }

  // ---- feed -------------------------------------------------------------------------------
  const LABEL = { running: "Working", confirm: "Needs your OK", done: "Done", error: "Didn't work", denied: "Cancelled",
                  expired: "Expired", off: "Remote is off", stopped: "Stopped" };
  function replyHTML(c) {
    const r = result(c.id);
    if (!r) {
      const stale = Date.now() - c.createdAt > 5 * 60 * 1000;
      return `<div class="reply ${stale ? "expired" : "running"}"><div class="head"><span class="dot"></span>${stale ? "Never reached the laptop" : c.audio ? "Sending your voice" : "Sending"}</div></div>`;
    }
    const steps = r.status === "running" && (r.steps || []).length
      ? `<ul class="steps">${r.steps.slice(-4).map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : "";
    let body = `<div class="msg">${esc(r.message || LABEL[r.status] || "")}</div>${steps}`;
    if (r.status === "confirm") {
      const answered = sync.get(`a:${c.id}`);
      body = `<div class="msg">${esc((r.confirm && r.confirm.summary) || r.message)}</div>
        ${r.confirm && r.confirm.command ? `<code>${esc(r.confirm.command)}</code>` : ""}
        ${answered ? `<div class="note">${answered.allow ? "Allowed, running" : "Cancelling"}</div>`
          : `<div class="actions"><button class="btn ghost" data-deny="${c.id}">Don't allow</button><button class="btn" data-allow="${c.id}">Allow</button></div>`}`;
    }
    if (r.status === "running") body += `<div class="actions"><button class="btn danger stop" data-stop="${c.id}">${icon("x", "sm")} Stop</button></div>`;
    return `<div class="reply ${r.status}"><div class="head"><span class="dot"></span>${LABEL[r.status] || r.status}${r.finishedAt ? ` · ${clock(r.finishedAt)}` : ""}</div>${body}</div>`;
  }
  const MIC_SVG = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`;
  function meHTML(c) {
    const t = said(c);
    if (!c.voice) return `<div class="me">${esc(t)}</div>`;
    return t ? `<div class="me voice"><span class="vmark">${MIC_SVG}</span>${esc(t)}</div>`
             : `<div class="me voice pending"><span class="vmark">${MIC_SVG}</span><span class="vbars"><i></i><i></i><i></i><i></i><i></i></span>Voice</div>`;
  }
  let feedHTML = "";
  function render() {
    stripAudio();
    const cs = commands();
    const feed = $("#feed");
    const nearEnd = innerHeight + scrollY > document.body.scrollHeight - 140;
    if (!cs.length) {
      feedHTML = "";
      feed.innerHTML = `<div class="welcome"><h1>What should ATOM do on your laptop?</h1>
        <p>${sync.connected || DEMO ? "Type or say a command. ATOM runs it on the laptop and answers here. Type / for the model, effort and the TV"
          : "Connect your ATOMremote repo once, then type or say commands for your laptop"}</p>
        ${sync.connected || DEMO ? "" : `<button class="btn" id="connect">Connect</button>`}</div>`;
    } else {
      const html = cs.map((c) => `<div class="ex" data-id="${c.id}">${meHTML(c)}${replyHTML(c)}</div>`).join("");
      if (html !== feedHTML) { feed.innerHTML = html; feedHTML = html; }   // most polls change nothing
    }
    renderIsland();
    if (nearEnd) scrollToEnd();
  }
  function measureDock() {
    const h = $("#dock").offsetHeight;
    document.documentElement.style.setProperty("--rdock", h + "px");
    document.documentElement.style.setProperty("--dock", (h - 6) + "px");
  }
  function scrollToEnd(smooth) { requestAnimationFrame(() => scrollTo({ top: document.body.scrollHeight, behavior: smooth ? "smooth" : "auto" })); }

  // ---- polling: fast while a command is in flight, relaxed otherwise --------------------------
  let pollTimer = null;
  function poll(now) {
    clearTimeout(pollTimer);
    const run = async () => {
      if (!document.hidden && (sync.connected || DEMO)) { await sync.sync(); render(); }
      pollTimer = setTimeout(run, active() ? 1500 : 12000);
    };
    if (now) run(); else pollTimer = setTimeout(run, active() ? 1500 : 12000);
  }

  // ---- wiring -----------------------------------------------------------------------------
  function prune() {                                          // same 7-day rule as ATOM
    const cutoff = Date.now() - KEEP_MS;
    for (const [k, v] of Object.entries(sync.doc.items)) if (!v || (v.updatedAt || 0) < cutoff) delete sync.doc.items[k];
  }
  let voice = null;
  function bind() {
    $("#btn-settings").innerHTML = icon("settings");
    $("#send").innerHTML = icon("send");
    renderChips("");
    measureDock();
    if (window.ResizeObserver) new ResizeObserver(measureDock).observe($("#dock"));
    const input = $("#input"), btn = $("#send");
    const grow = () => { input.style.height = "auto"; input.style.height = Math.min(132, input.scrollHeight) + "px";
                         btn.disabled = !input.value.trim(); renderChips(input.value); };
    input.addEventListener("input", grow);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); $("#composer").requestSubmit(); } });
    $("#composer").onsubmit = (e) => {
      e.preventDefault();
      if (voice && voice.active && voice.active()) return voice.sendNow();   // listening: send what was said
      if (!sync.connected && !DEMO) return openSettings();
      const t = input.value; input.value = ""; grow(); send(t);
    };
    $("#chips").onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return;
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
      const t = e.target.closest("[data-allow],[data-deny],[data-stop],#connect"); if (!t) return;
      if (t.id === "connect") return openSettings();
      if (t.dataset.allow) answer(t.dataset.allow, true);
      else if (t.dataset.deny) answer(t.dataset.deny, false);
      else if (t.dataset.stop) stop(t.dataset.stop);
    });
    $("#island").onclick = () => { if (!sync.connected && !DEMO) openSettings(); else { poll(true); scrollToEnd(true); } };
    $("#btn-settings").onclick = openSettings;
    document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(true); });
    setInterval(renderIsland, 5000);                          // "last seen" and the result flash age out
  }
  function voiceNow() {
    const e = voice && voice.engine();
    return e === "laptop" ? "Recorded here and transcribed on your laptop: the most accurate, and works everywhere"
         : e === "phone" ? "This phone's own speech recognition: words appear as you talk" : "Voice isn't available in this browser";
  }
  function openSettings() {
    const c = sync.config, st = sync.status;
    const p = voice && voice.pref ? voice.pref() : "auto", av = (voice && voice.available) || {};
    const vb = (v, label, ok) => `<button type="button" data-v="${v}" class="${p === v ? "on" : ""}" ${ok ? "" : "disabled"}>${label}</button>`;
    const state = DEMO ? "Demo data" : !sync.connected ? "Not connected" : st.state === "ok" ? "Up to date" : st.text || "Idle";
    openSheet("Settings", `<div class="stack">
      <div><div class="section-label" style="margin-top:4px">Connection</div>
        <div class="list"><div class="kv"><span>Status</span><span class="v">${esc(state)}</span></div>
          <div class="kv"><span>Last synced</span><span class="v">${sync.lastSync ? esc(new Date(sync.lastSync).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })) : "Never"}</span></div></div></div>
      ${DEMO ? "" : `<label class="field"><span>Repo</span><input class="input mono" id="s-repo" value="${esc(c.repo || "TaymazNaghashi/ATOMremote")}" autocapitalize="off" spellcheck="false"></label>
      <label class="field"><span>Token</span><input class="input mono" id="s-token" type="password" placeholder="${sync.connected ? "Saved on this device" : "github_pat_…"}" autocapitalize="off" spellcheck="false"></label>
      <div class="help">A fine-grained GitHub token with <b>Contents: read and write</b> on ATOMremote. It stays on this device.</div>
      <div class="err" id="s-err"></div>
      <div style="display:flex;gap:8px"><button class="btn" id="s-connect" style="flex:1">${sync.connected ? "Save" : "Connect"}</button>
        ${sync.connected ? `<button class="btn ghost" id="s-sync">${icon("repeat", "sm")} Sync now</button>` : ""}</div>`}
      ${voice && voice.pref ? `<div><div class="section-label">Voice</div>
        <div class="seg full" id="voice-seg">${vb("auto", "Automatic", true)}${vb("laptop", "Laptop", av.laptop)}${vb("phone", "Phone", av.phone)}</div>
        <div class="help" id="voice-now" style="margin:10px 2px 0">${voiceNow()}</div>
        <div class="help" style="margin:6px 2px 0">Tap the mic and talk; it sends when you stop. Hold it to talk and let go to send. Start with “model hydrogen, effort medium” to switch the model too</div></div>` : ""}
      <div><div class="section-label">How it works</div>
        <div class="help">Commands go through your private ATOMremote repo. ATOM on the laptop checks it every few seconds, runs the command and replies here. Anything risky asks for your OK first, the laptop's island shows every remote command, and the <b>Phone remote</b> switch in ATOM's extended view turns it off.</div></div>
      ${sync.connected && !DEMO ? `<button class="btn danger block" id="s-disc">Disconnect this device</button>` : ""}
      <div style="display:flex;gap:8px"><button class="btn ghost sm" id="s-reload" style="flex:1">${icon("repeat", "sm")} Reload app</button>
        <button class="btn ghost sm" id="s-layout" style="flex:1">Layout numbers</button></div>
      <div class="help" style="text-align:center">${esc(Kit.appVersion())}</div>
    </div>`, (el) => {
      $("#s-reload", el).onclick = () => Kit.hardReload();
      $("#s-layout", el).onclick = () => { closeSheet(); setTimeout(Kit.showLayout, 350); };
      const seg = $("#voice-seg", el);
      if (seg) seg.onclick = (e) => {
        const b = e.target.closest("button[data-v]"); if (!b || b.disabled) return;
        voice.set(b.dataset.v);
        $$("button", seg).forEach((x) => x.classList.toggle("on", x === b));
        $("#voice-now", el).textContent = voiceNow();
      };
      const sb = $("#s-sync", el);
      if (sb) sb.onclick = async () => { sb.disabled = true; await sync.sync(); closeSheet(); render(); flash("Synced"); };
      const db = $("#s-disc", el);
      if (db) db.onclick = () => { sync.config = { repo: "", token: "" }; closeSheet(); render(); flash("Disconnected"); };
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
        closeSheet(); render(); poll(true); flash("Connected");
      };
    });
  }

  function demo() {
    const now = Date.now(), m = 60000;
    const put = (o) => { sync.doc.items[o.id] = Object.assign({ updatedAt: now }, o); };
    put({ id: "hb", type: "heartbeat", at: now - 20000, enabled: true });
    put({ id: "c1", type: "command", text: "Mute the volume", createdAt: now - 9 * m });
    put({ id: "r:c1", type: "result", cid: "c1", status: "done", message: "Muted", finishedAt: now - 9 * m + 4000 });
    put({ id: "c2", type: "command", text: "Clear my Downloads folder", createdAt: now - 3 * m });
    put({ id: "r:c2", type: "result", cid: "c2", status: "confirm", message: "Delete 38 files in Downloads",
          confirm: { summary: "Delete 38 files in Downloads", command: "Remove-Item \"$env:USERPROFILE\\Downloads\\*\" -Recurse" } });
    put({ id: "c3", type: "command", text: "Open Spotify and play my liked songs", createdAt: now - 20000 });
    put({ id: "r:c3", type: "result", cid: "c3", status: "running", message: "Clicking Liked Songs", steps: ["Opening Spotify", "Waiting for the window", "Clicking Liked Songs"] });
  }

  bind();
  prune();
  if (DEMO) demo();
  render();
  Kit.registerSW();
  if (!DEMO) poll(true);
  scrollToEnd();
})();
