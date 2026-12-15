/* ATOM web apps - one JSON document per app, merged and synced through a private GitHub repo.
 *
 * The document lives on the `data` branch of the app's private repo and is read and written
 * through the GitHub contents API with a fine-grained token pasted into Settings on each device.
 * The token is kept only in this device's storage - it is never part of the app's code.
 *
 * Document:  { v: 1, <collection>: { <id>: { id, ..., updatedAt, deleted? } }, settings: { updatedAt, ... } }
 *
 * Merging two copies never loses a change: each item keeps the copy with the newer updatedAt
 * (ties broken by comparing JSON text, so every device ends up identical). Deleting writes a
 * { id, deleted: true, updatedAt } tombstone so the delete beats older copies elsewhere.
 * atom_sync.py on ATOM merges exactly the same way.
 */
(function () {
  "use strict";

  const BRANCH = "data";

  // The last copy of each file this page read, as text (the app may change the objects it was parsed
  // into). Re-reads send its ETag: an unchanged file comes back as a 304 with no body, which GitHub
  // doesn't count against the rate limit, instead of the whole document every poll.
  const lastRead = new Map();

  function canon(v) {
    if (Array.isArray(v)) return v.map(canon);
    if (v && typeof v === "object") {
      const o = {};
      for (const k of Object.keys(v).sort()) o[k] = canon(v[k]);
      return o;
    }
    return v;
  }

  function newer(a, b, stamp) {
    if (!a) return b;
    if (!b) return a;
    const ta = stamp(a), tb = stamp(b);
    if (ta !== tb) return ta > tb ? a : b;
    return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
  }

  function b64decode(s) {
    const bin = atob(s.replace(/\s/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function b64encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  // SYNC-3: `v` is the document's format. An app knows formats up to its SCHEMA: an older document is
  // migrated when read (MIGRATE[v] turns format v into v + 1), and one saved by a newer app is never
  // written back by this one - it would drop what it doesn't understand. Python: atom.suite.sync.
  const SCHEMA = 1;
  const MIGRATE = {};
  function version(d) { const v = Math.floor(Number(d && d.v)); return v >= 1 ? v : 1; }
  function migrated(d, schema, steps) {
    for (let v = version(d); v < schema && steps[v]; v++) d = Object.assign(steps[v](d), { v: v + 1 });
    return d;
  }

  class SyncError extends Error {
    constructor(message, kind) { super(message); this.kind = kind; }   // auth | missing | network | conflict | other
  }

  function makeDoc(collection, settingsDefaults) {
    const emptyDoc = () => ({ v: SCHEMA, [collection]: {}, settings: Object.assign({ updatedAt: 0 }, settingsDefaults) });
    const normalize = (doc) => {
      let d = doc && typeof doc === "object" ? doc : {};
      const v = Math.max(version(d), SCHEMA);
      d = migrated(d, SCHEMA, MIGRATE);
      const items = d[collection] && typeof d[collection] === "object" ? d[collection] : {};
      return { v, [collection]: items, settings: Object.assign({ updatedAt: 0 }, settingsDefaults, d.settings || {}) };
    };
    const merge = (a, b) => {
      a = normalize(a); b = normalize(b);
      const out = emptyDoc();
      for (const id of new Set([...Object.keys(a[collection]), ...Object.keys(b[collection])])) {
        out[collection][id] = newer(a[collection][id], b[collection][id], (x) => x.updatedAt || 0);
      }
      out.settings = newer(a.settings, b.settings, (s) => s.updatedAt || 0);
      out.v = Math.max(a.v, b.v);
      return out;
    };
    return { emptyDoc, normalize, merge };
  }

  class GitHubFile {
    constructor(repo, token, file, normalize) { Object.assign(this, { repo, token, file, normalize }); }

    async _req(method, body, etag) {
      const url = `https://api.github.com/repos/${this.repo}/contents/${this.file}` +
        (method === "GET" ? `?ref=${BRANCH}` : "");
      let res;
      try {
        res = await fetch(url, {
          method, cache: "no-store",
          headers: { Authorization: `Bearer ${this.token}`, Accept: "application/vnd.github+json",
                     "X-GitHub-Api-Version": "2022-11-28", ...(body ? { "Content-Type": "application/json" } : {}),
                     ...(etag ? { "If-None-Match": etag } : {}) },
          body: body ? JSON.stringify(body) : undefined,
        });
      } catch (e) {
        throw new SyncError("Offline - saved on this device", "network");
      }
      if (res.status === 401) throw new SyncError("Token rejected - paste a new one", "auth");
      if (res.status === 403) {
        const t = await res.text();
        if (/rate limit/i.test(t)) throw new SyncError("GitHub rate limit - retrying", "network");
        throw new SyncError("Token can't access the repo (needs Contents: read & write)", "auth");
      }
      if (res.status === 404) throw new SyncError("Repo or data branch not found", "missing");
      if (res.status === 409 || res.status === 422) throw new SyncError("conflict", "conflict");
      if (res.status === 304) return res;
      if (!res.ok) throw new SyncError(`GitHub error ${res.status}`, "other");
      return res;
    }

    /* -> { doc, sha, text }: text is the doc's canonical JSON, worked out once per version of the file */
    async load() {
      const key = `${this.repo}/${this.file}`;
      let last = lastRead.get(key);
      const res = await this._req("GET", null, last && last.etag);
      if (res.status !== 304 || !last) {
        const r = await res.json();
        let text = "{}";
        if (r.content) text = b64decode(r.content);
        else if (r.git_url) {                       // files over 1 MB come without inline content
          const raw = await fetch(r.git_url, { cache: "no-store", headers: {
            Authorization: `Bearer ${this.token}`, Accept: "application/vnd.github.raw+json" } });
          if (!raw.ok) throw new SyncError(`GitHub error ${raw.status}`, "other");
          text = await raw.text();
        }
        last = { etag: res.headers.get("ETag"), raw: text, sha: r.sha, text: null };
        lastRead.set(key, last);
      }
      const doc = this.normalize(JSON.parse(last.raw || "{}"));
      if (last.text === null) last.text = JSON.stringify(canon(doc));
      return { doc, sha: last.sha, text: last.text };
    }

    async save(doc, sha, message) {
      let res;
      try {
        res = await this._req("PUT", { message, branch: BRANCH, sha,
          content: b64encode(JSON.stringify(canon(doc), null, 1) + "\n") });
      } catch (e) {
        if (e.kind === "conflict") lastRead.delete(`${this.repo}/${this.file}`);   // re-read it in full
        throw e;
      }
      return (await res.json()).content.sha;
    }
  }

  /* Local copy (works offline) + background push/pull. onChange(doc) fires when a pull changed things. */
  class Syncer {
    /* persist(doc) -> the copy to keep in localStorage (ATOM remote leaves voice clips out of it);
     * onStorageError(e) hears about a full or blocked localStorage instead of losing edits silently */
    constructor({ storageKey, file, collection, settings, onChange, onStatus, device, persist, onStorageError }) {
      Object.assign(this, makeDoc(collection, settings || {}));
      Object.assign(this, { key: storageKey, file, collection, onChange, onStatus, device, persist, onStorageError });
      const saved = this._read("doc");
      this.doc = saved ? this.normalize(saved) : this.emptyDoc();
      this.dirty = !!this._read("dirty");
      this.lastSync = this._read("lastSync") || 0;
      this.busy = null; this.again = false; this.timer = null; this.msgs = []; this.rev = 0;
      this.status = { state: "idle", text: "" };
    }

    _read(k) { try { return JSON.parse(localStorage.getItem(`${this.key}.${k}`)); } catch (e) { return null; } }
    _write(k, v) {
      try {
        localStorage.setItem(`${this.key}.${k}`, JSON.stringify(k === "doc" && this.persist ? this.persist(v) : v));
        this.storageError = null;
      } catch (e) {                                       // full (QuotaExceededError) or private mode
        this.storageError = e;
        if (this.onStorageError) this.onStorageError(e);
      }
    }

    get config() { return this._read("config") || { repo: "", token: "" }; }
    set config(c) { this._write("config", c); }
    get connected() { const c = this.config; return !!(c.repo && c.token); }

    _status(state, text) { this.status = { state, text }; if (this.onStatus) this.onStatus(this.status); }

    /* this.doc as canonical JSON, kept until the next local edit (every edit bumps rev) */
    _text() {
      if (!this.canonText || this.canonText.rev !== this.rev) this.canonText = { rev: this.rev, text: JSON.stringify(canon(this.doc)) };
      return this.canonText.text;
    }

    get items() { return Object.values(this.doc[this.collection]).filter((x) => x && !x.deleted); }
    get(id) { const x = this.doc[this.collection][id]; return x && !x.deleted ? x : null; }

    change(mutate, message) {
      mutate(this.doc);
      this.rev++;
      this.dirty = true;
      this._write("doc", this.doc);
      this._write("dirty", true);
      if (message) this.msgs.push(message);
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.sync(), 600);
    }
    put(item, message) {
      item.updatedAt = Date.now();
      this.change((d) => { d[this.collection][item.id] = item; }, message);
    }
    remove(id, message) {
      this.change((d) => { d[this.collection][id] = { id, deleted: true, updatedAt: Date.now() }; }, message);
    }
    setSetting(key, value) {
      this.change((d) => { d.settings[key] = value; d.settings.updatedAt = Date.now(); }, "Settings");
    }
    replaceAll(doc) {
      this.doc = this.merge(this.doc, doc);
      this.rev++; this.dirty = true;
      this._write("doc", this.doc); this._write("dirty", true);
      return this.sync();
    }

    sync() {
      if (!this.connected) { this._status("local", "On this device only"); return Promise.resolve(); }
      if (this.busy) { this.again = true; return this.busy; }
      this.busy = this._sync().finally(() => {
        this.busy = null;
        if (this.again) { this.again = false; this.sync(); }
      });
      return this.busy;
    }

    async _sync() {
      const { repo, token } = this.config;
      const gh = new GitHubFile(repo, token, this.file, this.normalize);
      this._status("syncing", "Syncing");
      try {
        for (let attempt = 0; attempt < 5; attempt++) {
          const remote = await gh.load();
          if (remote.doc.v > SCHEMA) throw new SyncError("Saved by a newer version of ATOM Remote - reload it to update", "newer");
          const rev = this.rev;
          const before = this._text();
          const merged = this.merge(remote.doc, this.doc);
          const mergedText = JSON.stringify(canon(merged));
          if (mergedText !== remote.text) {
            const msgs = this.msgs.splice(0);
            const msg = (msgs.length ? msgs.slice(0, 3).join(", ") + (msgs.length > 3 ? "…" : "") : "Sync") + ` · ${this.device}`;
            try {
              await gh.save(merged, remote.sha, msg);
            } catch (e) {
              this.msgs.unshift(...msgs);
              if (e.kind === "conflict") continue;
              throw e;
            }
          }
          const meanwhile = this.rev !== rev;
          // with no edits in between, merged already is this.doc merged with the remote copy
          this.doc = meanwhile ? this.merge(this.doc, merged) : merged;
          if (!meanwhile) this.canonText = { rev: this.rev, text: mergedText };
          const changed = before !== this._text();
          this.dirty = meanwhile;
          if (changed || meanwhile) this._write("doc", this.doc);
          this._write("dirty", this.dirty);
          this.lastSync = Date.now(); this._write("lastSync", this.lastSync);
          if (changed && this.onChange) this.onChange(this.doc);
          this._status("ok", "Synced");
          if (meanwhile) this.again = true;
          return;
        }
        throw new SyncError("Kept colliding with another device", "network");
      } catch (e) {
        this._status(["auth", "missing", "newer"].includes(e.kind) ? "error" : "offline", e.message);
      }
    }
  }

  function uid(prefix) {
    return prefix + Date.now().toString(36) + Math.floor(Math.random() * 36 ** 5).toString(36).padStart(5, "0");
  }

  window.DocSync = { Syncer, SyncError, makeDoc, canon, uid };
})();
