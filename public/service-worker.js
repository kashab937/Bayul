const CACHE_NAME = "bayul-v8";
const APP_SHELL = [
  "./index.html",
  "./app.html",
  "./signup.html",
  "./offline.html",
  "./manifest.webmanifest",
  "./favicon.png?v=2",
  "./Img.jpeg",
  "./logo.jpg",
  "./css/style.css",
  "./css/app.css",
  "./css/signup.css",
  "./css/responsive.css",
  "./js/main.js",
  "./js/app.js",
  "./js/products.js",
  "./js/signup.js",
  "./js/install.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  event.respondWith(
    caches.match(event.request).then((cached) =>
      cached ||
      fetch(event.request).then((response) => {
        if (response.ok && new URL(event.request.url).origin === self.location.origin) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => {
        if (event.request.mode === "navigate") return caches.match("./offline.html");
        throw new Error("The requested resource is unavailable while offline.");
      })
    )
  );
});
