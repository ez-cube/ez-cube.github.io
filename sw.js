// EZ Cube offline helper: the app opens even without internet.
// Pages: try the internet first (so updates arrive), fall back to the saved copy.
// Firebase library files: saved copy first (they never change for a version).
const CACHE = "ezcube-v3";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./privacy.html"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url);
  const save = (res) => { if (res && res.ok) { const cp = res.clone(); caches.open(CACHE).then((c) => c.put(r, cp)); } return res; };
  if (u.origin === location.origin && u.pathname.includes("/voice/")) return;   // voice clips: the browser's normal cache is enough (thousands of small files must not fill the offline store)
  if (u.origin === location.origin) {
    const old = () => caches.match(r, { ignoreSearch: true }).then((m) => m || (r.mode === "navigate" ? caches.match("./index.html") : undefined));
    const net = fetch(r).then(save);
    // no internet, a broken server (5xx), or nothing after 4 seconds: open the saved copy (the new one is still saved for next time)
    const slow = new Promise((ok) => setTimeout(ok, 4000)).then(old).then((m) => m || net);
    e.respondWith(Promise.race([net.then((x) => (x.status >= 500 ? old().then((m) => m || x) : x)).catch(() => old().then((m) => m || Response.error())), slow]));
  } else if (u.hostname === "www.gstatic.com" && u.pathname.startsWith("/firebasejs/")) {
    e.respondWith(caches.match(r).then((m) => m || fetch(r).then(save)));
  }
});
