// Service Worker — WdskyHomePage PWA
// 修改静态资源后请递增版本号，以便清理旧缓存
var CACHE = 'wdsky-v2';
var ASSETS = [
    '/',
    '/index.html',
    '/nav.json',
    '/friend-links.json',
    '/manifest.json',
    '/css/main.css',
    '/css/font-awesome.css',
    '/js/main.js',
    '/js/bideo.js',
    '/img/bg.webp',
    '/fonts/fontawesome-webfont.woff2?v=4.7.0'
];

// Install: 逐个预缓存，单个资源失败不影响其他资源（cache.addAll 是原子操作，一个失败全部失败）
self.addEventListener('install', function (e) {
    e.waitUntil(
        caches.open(CACHE).then(function (cache) {
            return Promise.all(ASSETS.map(function (url) {
                return cache.add(new Request(url, { cache: 'reload' })).catch(function () {});
            }));
        }).then(function () { return self.skipWaiting(); })
    );
});

// Activate: 清理旧版本缓存并接管页面
self.addEventListener('activate', function (e) {
    e.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(
                keys.filter(function (k) { return k !== CACHE; })
                    .map(function (k) { return caches.delete(k); })
            );
        }).then(function () { return self.clients.claim(); })
    );
});

function isCacheable(response) {
    return response && response.status === 200 && response.type === 'basic';
}

function putInCache(request, response) {
    var clone = response.clone();
    return caches.open(CACHE).then(function (cache) {
        return cache.put(request, clone);
    }).catch(function () {});
}

// 网络优先：适用于 HTML 和 JSON 数据，保证内容及时更新，离线时回退缓存
function networkFirst(e, fallbackUrl) {
    return fetch(e.request).then(function (response) {
        if (isCacheable(response)) e.waitUntil(putInCache(e.request, response));
        return response;
    }).catch(function () {
        return caches.match(e.request).then(function (cached) {
            if (cached) return cached;
            if (!fallbackUrl) return Response.error();
            return caches.match(fallbackUrl).then(function (fb) { return fb || Response.error(); });
        });
    });
}

// 缓存优先 + 后台更新（stale-while-revalidate）：适用于 CSS/JS/图片/字体
function staleWhileRevalidate(e) {
    return caches.match(e.request).then(function (cached) {
        var fetched = fetch(e.request).then(function (response) {
            if (isCacheable(response)) return putInCache(e.request, response).then(function () { return response; });
            return response;
        });
        if (cached) {
            e.waitUntil(fetched.catch(function () {}));
            return cached;
        }
        return fetched.catch(function () { return Response.error(); });
    });
}

self.addEventListener('fetch', function (e) {
    var req = e.request;
    // 跳过非 GET、跨域、Range（视频分段）请求
    if (req.method !== 'GET' || req.headers.has('range')) return;
    var url = new URL(req.url);
    if (url.origin !== location.origin) return;

    if (req.mode === 'navigate') {
        e.respondWith(networkFirst(e, '/index.html'));
    } else if (/\.json$/i.test(url.pathname)) {
        e.respondWith(networkFirst(e));
    } else {
        e.respondWith(staleWhileRevalidate(e));
    }
});
