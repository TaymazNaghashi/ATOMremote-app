/* Offline support: the app shell is cached; GitHub API calls always go to the network.
 * Web Push: ATOM on the laptop sends an encrypted notification when a command needs your OK or a
 * longer one finishes (atom_remote_push.py); tapping it opens the app. */
const VERSION = "remote-fad2ada48e";              // stamped by web/tools/publish.py (a hash of the build)
const SHELL = ["./", "index.html", "app.css", "app-features.css", "app.js", "manifest.webmanifest", "icon-192.png",
  "icon-512.png", "apple-touch-icon.png", "kit.css", "kit.js", "fonts/inter-latin-wght.woff2", "docsync.js", "voice.js", "signing.js", "direct.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function keep(req, res) {                     // only good answers replace the cached shell (never a 502 page)
  if (!res || !res.ok || res.type === "opaque") return;
  const copy = res.clone();
  caches.open(VERSION).then((c) => c.put(req, copy));
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.hostname === "api.github.com") return;   // never cache data
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then((res) => {   // ask the server, not the 10-minute HTTP cache
      if (res.ok) { keep(e.request, res); return res; }
      return caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || res);
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match("index.html"))));
  }
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : "" }; }
  const title = String(d.title || "ATOM").slice(0, 80);
  const sent = d.status === "send";                  // /phone on the laptop: text or a link, shown whole
  const url = sent && /^https?:\/\//i.test(String(d.url || "")) ? String(d.url) : "";
  e.waitUntil(self.registration.showNotification(title, {
    body: String(d.body || "").slice(0, sent ? 1000 : 180), tag: String(d.tag || "atom"),
    renotify: d.status === "confirm" || sent, icon: "icon-192.png", badge: "icon-192.png",
    data: { cid: d.cid || "", url },
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data || {}).url;
  if (url && /^https?:\/\//i.test(url)) {           // a link sent from the laptop opens itself
    e.waitUntil(self.clients.openWindow(url));
    return;
  }
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    for (const c of list) if ("focus" in c) return c.focus();
    return self.clients.openWindow("./");
  }));
});
