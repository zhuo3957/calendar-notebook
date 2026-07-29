/* ============================================================
   sw.js — Service Worker（离线缓存）
   策略：关键资源 Cache-First，HTML Network-First
   ============================================================ */

const CACHE_NAME = 'calendar-notebook-v1';
const STATIC_ASSETS = [
  './',
  './index.html',
  './css/base.css',
  './css/layout.css',
  './css/components.css',
  './js/utils.js',
  './js/data.js',
  './js/lunar-helper.js',
  './js/calendar.js',
  './js/events.js',
  './js/stats.js',
  './js/app.js',
  './js/gestures.js',
  './lib/lunar.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// ========== 安装：预缓存所有静态资源 ==========
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Pre-cache failed (some files may not exist yet):', err.message);
      });
    }).then(() => self.skipWaiting())
  );
});

// ========== 激活：清理旧缓存 ==========
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
    }).then(() => self.clients.claim())
  );
});

// ========== 请求拦截 ==========
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 跳过非 GET 请求和 chrome-extension 请求
  if (request.method !== 'GET') return;
  if (url.protocol === 'chrome-extension:') return;

  // HTML：Network-First（总是尝试获取最新版本）
  if (request.destination === 'document' || url.pathname.endsWith('.html')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // 静态资源：Cache-First
  if (url.pathname.match(/\.(css|js|png|ico|json)$/) || url.pathname.startsWith('/lib/')) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // 其他请求：Network-First
  event.respondWith(networkFirst(request));
});

// ========== 缓存策略 ==========

/** Cache-First：优先从缓存取，缓存未命中才走网络并缓存 */
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (e) {
    return new Response('Offline', { status: 503 });
  }
}

/** Network-First：优先从网络取，网络失败才用缓存 */
async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (e) {
    const cached = await caches.match(request);
    return cached || new Response('Offline', { status: 503 });
  }
}
