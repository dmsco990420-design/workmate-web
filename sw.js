// 오프라인에서도 열리게: 앱 파일은 저장해 두고, 급식(나이스)은 항상 인터넷에서
const CACHE = "workmate-web-v1";
const FILES = ["./", "index.html", "style.css", "app.js", "wage.js", "web.js", "characters/characters.js", "manifest.webmanifest"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;     // 나이스 급식은 그대로 인터넷으로
  e.respondWith(fetch(e.request).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, cp)); return r; })
    .catch(() => caches.match(e.request).then((r) => r || caches.match("index.html"))));
});
