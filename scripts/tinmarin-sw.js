// VERSION y FILES provienen de la compilación. Ninguna lista, consulta,
// imagen subida ni respuesta de otro origen se añade a esta caché.
const prefix = "tinmarin-web-";
const cacheName = prefix + VERSION;
const paths = new Set(FILES);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(FILES.map(path => new Request(path, { cache: "reload", credentials: "omit", referrerPolicy: "no-referrer" })))
  ));
});

// La versión nueva espera a que todas las pestañas de la anterior terminen
// su rifa. Así no cambia el código de la herramienta a mitad de un evento.
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // GitHub Pages redirige las rutas sin barra. También deben abrir sin señal.
  const path = paths.has(url.pathname) ? url.pathname : url.pathname + "/";
  if (!paths.has(path)) return;
  event.respondWith(caches.match(path, { cacheName }).then(response => response || fetch(event.request)));
});
