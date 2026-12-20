const APP = "quiz-pediatria-app-v1";
const FONTS = "quiz-pediatria-fonts-v1";
const CORE = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== APP && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(req, ms) {
  return new Promise((resolve) => {
    let done = false;
    const fromCache = () =>
      caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("index.html"));
    const t = setTimeout(() => {
      fromCache().then((r) => { if (r && !done) { done = true; resolve(r); } });
    }, ms);
    fetch(req)
      .then((res) => {
        clearTimeout(t);
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(APP).then((c) => c.put(req, copy));
        }
        if (!done) { done = true; resolve(res); }
      })
      .catch(() => {
        clearTimeout(t);
        if (!done) fromCache().then((r) => { done = true; resolve(r || Response.error()); });
      });
  });
}

function cacheFirst(req) {
  return caches.open(FONTS).then((c) =>
    c.match(req).then((hit) => {
      const net = fetch(req)
        .then((res) => { if (res && (res.ok || res.type === "opaque")) c.put(req, res.clone()); return res; })
        .catch(() => hit);
      return hit || net;
    })
  );
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    e.respondWith(networkFirst(req, 3000));
  } else if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(cacheFirst(req));
  }
});
