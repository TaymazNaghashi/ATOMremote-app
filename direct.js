/* ATOM remote - the optional direct link to the laptop (atom_remote_direct.py).
 *
 * When the laptop's (signed) heartbeat advertises directUrl (a wss:// address, e.g. through Tailscale)
 * and this phone is paired, a WebSocket carries commands in well under a second and streams every
 * step live. remote.json on GitHub stays the source of truth and the fallback: every item is still
 * written there too, and results that only came over the socket are kept in a separate overlay.
 *
 * Both sides prove they hold the pairing secret: the laptop's challenge is answered with
 * HMAC("atom-direct|" + nonce), and the laptop answers ours with HMAC("atom-direct-server|" + cnonce).
 */
(function () {
  "use strict";

  function create({ onResult, onState }) {
    let ws = null, url = null, ready = false, retry = 0, timer = null;
    const state = (s) => { if (onState) onState(s); };

    function close() {
      clearTimeout(timer);
      ready = false;
      if (ws) { try { ws.close(); } catch (_) {} }
      ws = null;
    }
    function schedule() {
      clearTimeout(timer);
      if (!url) return;
      timer = setTimeout(open, Math.min(60000, 2000 * 2 ** retry++));
    }
    function open() {
      if (!url || !Signer.paired || document.hidden) return;
      close();
      let sock, cnonce = "";
      try { sock = new WebSocket(url); } catch (_) { schedule(); return; }
      ws = sock;
      state("connecting");
      sock.onmessage = async (e) => {
        let msg;
        try { msg = JSON.parse(e.data); } catch (_) { return; }
        if (msg.op === "challenge" && typeof msg.nonce === "string") {
          const b = new Uint8Array(16); crypto.getRandomValues(b);
          cnonce = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
          const sig = await Signer.hmacHex(`atom-direct|${msg.nonce}`);
          sock.send(JSON.stringify({ op: "auth", phone: "phone", sig, cnonce }));
        } else if (msg.op === "ready") {
          const want = await Signer.hmacHex(`atom-direct-server|${cnonce}`);
          if (!want || msg.proof !== want) { state("untrusted"); close(); return; }   // not our laptop
          ready = true; retry = 0; state("live");
        } else if (msg.op === "result" && ready && msg.item && typeof msg.item.cid === "string") {
          onResult(msg.item);
        }
      };
      sock.onclose = () => { if (ws === sock) { ready = false; ws = null; state("off"); schedule(); } };
      sock.onerror = () => { try { sock.close(); } catch (_) {} };
    }

    return {
      /* the heartbeat's directUrl (only wss://, only from a verified heartbeat) */
      setUrl(u) {
        const ok = typeof u === "string" && /^wss:\/\/[\w.-]+(:\d+)?(\/[\w./-]*)?$/.test(u) ? u : null;
        if (ok === url) return;
        url = ok; retry = 0;
        if (url) open(); else { close(); state("off"); }
      },
      send(item) {
        if (!ready || !ws) return false;
        try { ws.send(JSON.stringify({ op: "item", item })); return true; } catch (_) { return false; }
      },
      wake() { if (url && !ws) open(); },
      get live() { return ready; },
    };
  }

  window.Direct = { create };
})();
