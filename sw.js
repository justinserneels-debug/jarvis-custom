"use strict";

const CACHE_NAME = "jarvis-pwa-shell-v1";
const APP_SHELL = [
  "./app.html",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/pwa-icon-192.svg",
  "./assets/pwa-icon-512.svg",
  "./assets/google-jarvis-core-v14.css",
  "./assets/google-jarvis-engines-v14.js",
  "./assets/jarvis-retire-cache-v10.js",
  "./assets/reactor-motion-v13.js",
  "./assets/pwa-install.css",
  "./assets/pwa-install.js",
  "./assets/google-local-worker-v8.js",
  "./browser-guide.html",
  "./privacy.html"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith("jarvis-pwa-") && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        const cached = await caches.match(request);
        if (cached) return cached;
        const appUrl = new URL("./app.html", self.registration.scope).href;
        return (await caches.match(appUrl)) ||
          new Response("JARVIS is offline. Reconnect to the internet and try again.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch {
      return (await cache.match(request)) || Response.error();
    }
  })());
});
