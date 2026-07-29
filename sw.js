// Service Worker — WdskyHomePage PWA
var CACHE = 'wdsky-v1';
var ASSETS = [
    '/',
    '/index.html',
    '/nav.json',
    '/friend-links.json',
    '/css/main.css',
    '/css/font-awesome.css',
    '/js/main.js',
    '/js/bideo.js',
    '/img/bg.webp'
];

// Install: 预缓存核心静态资源
self.addEventListener('install', function (e) {
    e.waitUntil(
        caches.open(CACHE).then(function (cache) {
            return cache.addAll(ASSETS).catch(function () {
                // 单个资源失败不阻塞安装
            });
        })
    );
    self.skipWaiting();
});

// Activate: 清理旧版本缓存
self.addEventListener('activate', function (e) {
    e.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(
                keys.filter(function (k) { return k !== CACHE; })
                    .map(function (k) { return caches.delete(k); })
            );
        })
    );
    self.clients.claim();
});

// Fetch: 缓存优先，网络回退
self.addEventListener('fetch', function (e) {
    // 跳过非 GET 请求和外部 API 请求
    if (e.request.method !== 'GET') return;
    var url = new URL(e.request.url);
    if (url.origin !== location.origin) return;

    e.respondWith(
        caches.match(e.request).then(function (cached) {
            var fetched = fetch(e.request).then(function (response) {
                if (response && response.status === 200) {
                    var clone = response.clone();
                    caches.open(CACHE).then(function (cache) {
                        cache.put(e.request, clone);
                    });
                }
                return response;
            });
            return cached || fetched;
        })
    );
});
