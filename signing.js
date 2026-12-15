/* ATOM remote - pairing and signed commands.
 *
 * Pairing: `/pair` on the laptop shows a QR code of <this app>#pair=<secret>&d=<laptop id>&n=<name>.
 * The phone's camera opens it; the secret is imported as a NON-extractable WebCrypto HMAC key and
 * kept in IndexedDB (never in localStorage, never readable as bytes again), and the address bar is
 * cleared. The part after # never reaches any server.
 *
 * Every phone item ATOM acts on (command, answer, cancel, undo) then carries
 *   sig = HMAC-SHA256(secret, canonical(item))
 * canonical() = the item's signed fields as sorted, compact JSON - exactly atom_remote_security.canonical
 * on the laptop. A voice clip is covered by the SHA-256 of its base64 text (audioHash).
 * The laptop signs its heartbeat the same way, so a forged "laptop online" is ignored once paired.
 */
(function () {
  "use strict";

  const FIELDS = {
    command: ["id", "type", "text", "createdAt", "runAt", "target", "steps", "voice", "screenshot", "audioHash", "nonce"],
    answer: ["id", "type", "cid", "allow", "commandHash", "createdAt", "nonce"],
    cancel: ["id", "type", "cid", "createdAt", "nonce"],
    undo: ["id", "type", "cid", "createdAt", "nonce"],
    ping: ["id", "type", "createdAt", "nonce"],
  };
  const HB_SKIP = new Set(["id", "sig", "updatedAt"]);
  const subtle = (window.crypto && crypto.subtle) || null;

  // ---- tiny IndexedDB key-value store ----------------------------------------------------------
  function idb(store) {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((res, rej) => {
      const r = indexedDB.open("atom-remote", 2);
      r.onupgradeneeded = () => { for (const s of ["keys", "audio"]) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const tx = (mode, fn) => open().then((db) => new Promise((res, rej) => {
      const t = db.transaction(store, mode), req = fn(t.objectStore(store));
      t.oncomplete = () => res(req && req.result);
      t.onerror = t.onabort = () => rej(t.error);
    }));
    return {
      get: (k) => tx("readonly", (s) => s.get(k)),
      set: (k, v) => tx("readwrite", (s) => s.put(v, k)),
      del: (k) => tx("readwrite", (s) => s.delete(k)),
      keys: () => tx("readonly", (s) => s.getAllKeys()),
    };
  }
  const keys = idb("keys");

  // ---- canonical JSON (same as the laptop) -----------------------------------------------------
  function canon(v) {
    if (Array.isArray(v)) return v.map(canon);
    if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v).sort()) o[k] = canon(v[k]); return o; }
    return v;
  }
  const enc = (s) => new TextEncoder().encode(s);
  const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
  async function sha256(text) { return hex(await subtle.digest("SHA-256", enc(text))); }

  async function canonical(item) {
    const fields = FIELDS[item.type];
    if (!fields) return null;
    const sub = {};
    for (const k of fields) {
      if (k === "audioHash") { if (item.audio && item.audio.data) sub.audioHash = await sha256(String(item.audio.data)); continue; }
      if (item[k] !== undefined && item[k] !== null) sub[k] = item[k];
    }
    return JSON.stringify(canon(sub));
  }

  // ---- the key ---------------------------------------------------------------------------------
  let state = { key: null, laptop: null, loaded: false };
  async function load() {
    if (state.loaded) return state;
    try {
      const rec = await keys.get("pair");
      if (rec && rec.key) state = { key: rec.key, laptop: rec.laptop || null, loaded: true };
      else state.loaded = true;
    } catch (e) { state.loaded = true; }
    return state;
  }
  function b64urlToBytes(s) {
    const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
    return Uint8Array.from(b, (c) => c.charCodeAt(0));
  }
  /* #pair=... in the address bar (opened from the laptop's QR code) -> stored key. -> laptop name or null */
  async function takePairingLink() {
    const h = new URLSearchParams(location.hash.slice(1));
    const raw = h.get("pair");
    if (!raw) return null;
    history.replaceState(null, "", location.pathname + location.search);   // the secret leaves the address bar at once
    if (!subtle) throw new Error("This browser can't do the crypto pairing needs");
    const bytes = b64urlToBytes(raw);
    if (bytes.length !== 32) throw new Error("That pairing code is damaged - make a new one with /pair");
    const key = await subtle.importKey("raw", bytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
    bytes.fill(0);
    const laptop = { id: h.get("d") || "", name: h.get("n") || "Laptop" };
    await keys.set("pair", { key, laptop, at: Date.now() });
    state = { key, laptop, loaded: true };
    return laptop.name;
  }
  async function forget() { await keys.del("pair"); state = { key: null, laptop: null, loaded: true }; }

  function nonce() {
    const b = new Uint8Array(12); crypto.getRandomValues(b); return hex(b.buffer);
  }
  /* adds createdAt / nonce / sig to a phone item (sig only once paired) */
  async function sign(item) {
    item.createdAt = item.createdAt || Date.now();
    item.nonce = item.nonce || nonce();
    await load();
    if (!state.key) return item;
    const text = await canonical(item);
    if (text !== null) item.sig = hex(await subtle.sign("HMAC", state.key, enc(text)));
    return item;
  }
  async function hmacHex(text) {
    await load();
    return state.key ? hex(await subtle.sign("HMAC", state.key, enc(text))) : null;
  }
  /* the laptop's heartbeat: true = signed by the paired laptop, false = forged, null = can't tell (not paired) */
  async function verifyBeat(hb) {
    await load();
    if (!state.key || !hb) return null;
    if (typeof hb.sig !== "string" || !/^[0-9a-f]{64}$/.test(hb.sig)) return false;
    const sub = {};
    for (const [k, v] of Object.entries(hb)) if (!HB_SKIP.has(k)) sub[k] = v;
    const want = await hmacHex(JSON.stringify(canon(sub)));
    return want === hb.sig;
  }

  window.Signer = {
    load, takePairingLink, forget, sign, hmacHex, verifyBeat, sha256, canonical, idb,
    get paired() { return !!state.key; }, get laptop() { return state.laptop; }, get available() { return !!subtle; },
    commandHash: (cid, payload) => sha256(`${cid}:${payload}`),
  };
})();
