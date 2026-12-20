// Service worker: funciona offline. Atualizar VERSAO a cada alteração.
const VERSAO = "doses-v7";
const FICHEIROS = [
  "./", "index.html", "css/styles.css", "js/data.js", "js/emergencia.js", "js/app.js", "manifest.webmanifest",
  "icons/icon.svg", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png",
];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(FICHEIROS.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
// Rede primeiro (para receber atualizações), cache se offline
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    // no-cache: pede sempre ao servidor a versão mais recente (evita a cache de 10 min do GitHub Pages)
    fetch(e.request, { cache: "no-cache" }).then((res) => {
      const copia = res.clone();
      caches.open(VERSAO).then((c) => c.put(e.request, copia));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
