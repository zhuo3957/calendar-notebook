/* ============================================================
   sw.js — Service Worker（离线缓存 + 节假日数据自动更新）
   策略：关键资源 Cache-First，HTML Network-First
         lunar.js 优先使用 CDN 缓存版本，本地文件兜底
   ============================================================ */

const CACHE_NAME = 'calendar-notebook-v1';
const LUNAR_CDN_KEY = '/__lunar_cdn__/lunar.js'; // 虚拟路径，存放 CDN 拉取的最新 lunar.js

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
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
  // 注意：本地 lib/lunar.js 不预缓存，让 SW 运行时决定用 CDN 缓存还是本地文件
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

  // ===== lunar.js 特殊处理：CDN 缓存优先，本地兜底 =====
  if (url.pathname.endsWith('/lib/lunar.js')) {
    event.respondWith(serveLunarJs(request));
    return;
  }

  // HTML：Network-First（总是尝试获取最新版本）
  if (request.destination === 'document' || url.pathname.endsWith('.html')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // 静态资源：Cache-First
  if (url.pathname.match(/\.(css|js|png|ico|json)$/)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // 其他请求：Network-First
  event.respondWith(networkFirst(request));
});

// ========== lunar.js 专用策略：CDN缓存 > 本地文件 > 离线兜底 ==========

/**
 * 为 /lib/lunar.js 请求服务：
 * 1. 如果有 CDN 缓存 → 直接返回
 * 2. 否则 → 尝试从网络取本地文件
 * 3. 离线时 → 如果有任何缓存就返回
 */
async function serveLunarJs(request) {
  const cache = await caches.open(CACHE_NAME);

  // 1. 优先检查是否有 CDN 缓存版本
  const cdnCached = await cache.match(LUNAR_CDN_KEY);
  if (cdnCached) {
    // 后台尝试更新 CDN 缓存（stale-while-revalidate）
    tryRevalidateCDN(cache);
    return cdnCached;
  }

  // 2. 检查是否有本地文件的缓存
  const localCached = await cache.match(request);
  if (localCached) return localCached;

  // 3. 从网络取本地文件
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (e) {
    // 4. 完全离线且没有缓存 → 返回空
    return new Response('', {
      status: 200,
      headers: { 'Content-Type': 'application/javascript' }
    });
  }
}

/**
 * 后台尝试从 CDN 拉取最新 lunar.js，更新缓存
 */
async function tryRevalidateCDN(cache) {
  try {
    const response = await fetch('https://cdn.jsdelivr.net/npm/lunar-javascript/lunar.js');
    if (response.ok) {
      const text = await response.text();
      if (text.indexOf('Solar') > 0) {
        // 是有效的 lunar.js 文件
        const resp = new Response(text, {
          headers: { 'Content-Type': 'application/javascript' }
        });
        await cache.put(LUNAR_CDN_KEY, resp);
        console.log('[SW] lunar.js CDN cache updated');
      }
    }
  } catch (e) {
    // 静默失败，下次再试
  }
}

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
