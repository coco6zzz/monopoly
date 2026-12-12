/**
 * =========================================================
 * PWA Service Worker (v15.10.2)
 * 策略：Network-First（HTML 強制 no-cache 繞過瀏覽器舊快取，離線再讀快取），確保 GitHub Pages 每次更新即時生效！
 * =========================================================
 */
const CACHE_NAME = 'monopoly-3d-shell-v15.10.2';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css?v=v15.10.2',
  './js/config.js?v=v15.10.2',
  './js/data.js?v=v15.10.2',
  './js/audio.js?v=v15.10.2',
  './js/board3d.js?v=v15.10.2',
  './js/network.js?v=v15.10.2',
  './js/deities.js?v=v15.10.2',
  './js/items.js?v=v15.10.2',
  './js/events.js?v=v15.10.2',
  './js/extras.js?v=v15.10.2',
  './js/game.js?v=v15.10.2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './icons/island-lord-yibi.jpg'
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
  if (url.origin !== self.location.origin) return;

  const isHtmlNav = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  const netFetch = isHtmlNav ? fetch(req, { cache: 'no-cache' }) : fetch(req);

  event.respondWith(
    netFetch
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
