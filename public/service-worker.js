self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open("bayul-v18").then((cache) =>
      cache.addAll([
        "./index.html",
        "./login.html",
        "./signup.html",
        "./dashboard.html",
        "./app/index.html",
        "./app/css/app.css",
        "./app/js/app.js",
        "./app/js/firebase-config.js",
        "./manifest.webmanifest",
        "./favicon.png?v=2",
        "./icons/icon-192.png",
        "./icons/icon-512.png",
        "./icons/icon.svg",
        "./Img.jpeg",
        "./logo.jpg",
        "./css/style.css",
        "./css/login.css",
        "./css/signup.css",
        "./css/responsive.css",
        "./css/dashboard.css",
        "./js/main.js",
        "./js/login.js",
        "./js/signup.js",
        "./js/dashboard.js",
        "./js/install.js"
      ])
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("bayul-") && key !== "bayul-v18").map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) =>
      cached || fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open("bayul-v18").then((cache) => cache.put(event.request, copy));
        }
        return response;
      }).catch((error) => {
        if (event.request.mode === "navigate") {
          return caches.match("./index.html").then((fallback) => fallback || Promise.reject(error));
        }
        throw error;
      })
    )
  );
});
