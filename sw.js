/**
 * =========================================================
 * PWA Service Worker (v14.0.1)
 * 策略：Network-First（網路優先、離線讀取快取），確保 GitHub Pages 更新即時生效不卡舊版！
 * =========================================================
 */
const CACHE_NAME = 'monopoly-3d-shell-v14.0.1';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css?v=v14.0.1',
  './js/config.js?v=v14.0.1',
  './js/data.js?v=v14.0.1',
  './js/audio.js?v=v14.0.1',
  './js/board3d.js?v=v14.0.1',
  './js/network.js?v=v14.0.1',
  './js/deities.js?v=v14.0.1',
  './js/items.js?v=v14.0.1',
  './js/events.js?v=v14.0.1',
  './js/extras.js?v=v14.0.1',
  './js/game.js?v=v14.0.1',
  './icons/icon-192.svg',
  './icons/icon-512.svg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 僅針對同源靜態資源套用 Network-First，絕不攔截 Firebase 或第三方 API
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
