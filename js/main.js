// ========== WdskyHomePage v2.1 — 原生 JS ==========
// 全部逻辑包裹在 IIFE 中，避免污染全局作用域；任何单个模块出错都不会影响其他模块。
(function () {
    'use strict';

    // ======================= 配置 =======================
    var CONFIG = {
        videoUrls: [
            'https://cdn.wdsky.top/doyoulikerain.mp4',
            'https://cdn.wdsky.top/BV1QWPqedE89-heaven-dungeon.mp4',
            'https://cdn.wdsky.top/BV1SMQUYpEjT-superhatred.mp4',
            'https://cdn.wdsky.top/av95473051.mp4',
            'https://cdn.wdsky.top/BV1is411w7fb.mp4',
            'https://cdn.wdsky.top/BV14X4y1m7CQ-YourName.mp4'
        ],
        imgApi: 'https://api.kuroko.cn/rand/ecy-img/pe.php',
        fallbackBg: 'img/bg.webp',
        blogUrl: 'https://blog.wdsky.top',
        postsApi: 'https://blog.wdsky.top/wp-json/wp/v2/posts?per_page=10&page=1&_fields=date,title,link',
        hitokotoApi: 'https://v1.hitokoto.cn/?max_length=50',
        hitokotoMaxLen: 60,
        hitokotoRetries: 3,
        // 建站时间：2020-11-25 09:00 (UTC+8) == 2020-11-25 01:00 UTC
        siteStart: Date.UTC(2020, 10, 25, 1, 0, 0),
        fetchTimeout: 8000,
        maxVideoRetries: 2,
        volumeKey: 'bgVideoVolume',
        defaultVolume: 0.3
    };

    var isHttp = /^https?:$/.test(location.protocol);

    // ======================= 工具函数 =======================
    function byId(id) { return document.getElementById(id); }

    function onReady(fn) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', fn);
        } else {
            fn();
        }
    }

    // 隔离执行，单个模块抛错不会中断后续初始化
    function safeRun(name, fn) {
        try { fn(); } catch (e) {
            if (window.console) console.error('[' + name + ']', e);
        }
    }

    function clamp01(v) { return Math.max(0, Math.min(1, v)); }

    function pickRandom(list, exclude) {
        if (!list.length) return null;
        if (list.length === 1) return list[0];
        var item;
        do { item = list[Math.floor(Math.random() * list.length)]; } while (item === exclude);
        return item;
    }

    // 只允许指定协议的 URL，防止 javascript: 等注入
    function safeUrl(url, protocols) {
        if (typeof url !== 'string' || !url) return null;
        protocols = protocols || ['http:', 'https:'];
        try {
            var u = new URL(url, location.href);
            return protocols.indexOf(u.protocol) !== -1 ? u.href : null;
        } catch (e) {
            return null;
        }
    }

    // 只允许合法的 Font Awesome 类名
    function faClass(name, fallback) {
        return (typeof name === 'string' && /^fa-[a-z0-9-]+$/.test(name)) ? name : (fallback || 'fa-link');
    }

    function str(v) { return v == null ? '' : String(v); }

    // 轻量 DOM 构造器：所有文本都通过 textContent 写入，天然防 XSS
    function h(tag, attrs, children) {
        var node = document.createElement(tag);
        if (attrs) {
            Object.keys(attrs).forEach(function (k) {
                var v = attrs[k];
                if (v == null || v === false) return;
                if (k === 'text') node.textContent = v;
                else if (k === 'className') node.className = v;
                else node.setAttribute(k, v);
            });
        }
        (children || []).forEach(function (c) {
            if (c == null) return;
            node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
        });
        return node;
    }

    function icon(cls, extra) {
        return h('i', { className: 'fa ' + cls + (extra ? ' ' + extra : ''), 'aria-hidden': 'true' });
    }

    function replaceChildren(parent, nodes) {
        while (parent.firstChild) parent.removeChild(parent.firstChild);
        nodes.forEach(function (n) { parent.appendChild(n); });
    }

    // 将 HTML 片段（如 WP 标题中的 &#8211;）解码为纯文本，不执行任何脚本
    function htmlToText(html) {
        try {
            return new DOMParser().parseFromString(str(html), 'text/html').body.textContent || '';
        } catch (e) {
            return str(html).replace(/<[^>]*>/g, '');
        }
    }

    // 带超时和状态码校验的 fetch JSON
    function fetchJSON(url, timeout) {
        if (!window.fetch) return Promise.reject(new Error('fetch not supported'));
        var ctrl = window.AbortController ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeout || CONFIG.fetchTimeout);
        return fetch(url, ctrl ? { signal: ctrl.signal } : undefined)
            .then(function (r) {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.json();
            })
            .then(function (data) { clearTimeout(timer); return data; },
                  function (err) { clearTimeout(timer); throw err; });
    }

    var store = {
        get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
        set: function (k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { /* 隐私模式等 */ } }
    };

    // 让 role="button" 的元素支持键盘 Enter / Space 触发
    function bindActivate(el, handler) {
        if (!el) return;
        el.addEventListener('click', handler);
        el.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
                e.preventDefault();
                handler.call(this, e);
            }
        });
    }

    // ======================= 背景（视频 / 图片） =======================
    var videoEl = byId('background_video');
    var volumeEl = byId('volume');
    var volSlider = byId('volume-slider');
    var volIcon = volumeEl ? volumeEl.querySelector('i') : null;

    function canUseVideo() {
        if (!videoEl || typeof window.Bideo !== 'function') return false;
        if (!videoEl.canPlayType || !videoEl.canPlayType('video/mp4')) return false;
        // 移动端竖屏：禁用视频，节省流量
        if (window.matchMedia && window.matchMedia('(pointer: coarse) and (orientation: portrait)').matches) return false;
        // 用户开启了省流模式
        var conn = navigator.connection;
        if (conn && conn.saveData) return false;
        return true;
    }

    var useVideo = canUseVideo();
    var bv = null;
    var currentVideo = null;
    var videoFailures = 0;

    function setBodyBg(url) {
        document.body.style.backgroundImage = 'url("' + url.replace(/"/g, '%22') + '")';
        document.body.style.backgroundSize = 'cover';
        document.body.style.backgroundPosition = 'center';
    }

    // 预加载图片，成功后再替换背景，失败时回退到本地图片
    function setRandomBg() {
        var url = CONFIG.imgApi + '?_t=' + Date.now();
        var img = new Image();
        img.onload = function () { setBodyBg(url); };
        img.onerror = function () { setBodyBg(CONFIG.fallbackBg); };
        img.src = url;
    }

    function switchToImageMode() {
        useVideo = false;
        if (videoEl) {
            try { videoEl.pause(); } catch (e) { /* ignore */ }
            videoEl.style.display = 'none';
        }
        if (volumeEl) volumeEl.style.display = 'none';
        setRandomBg();
    }

    function loadVideo(url) {
        currentVideo = url;
        while (videoEl.firstChild) videoEl.removeChild(videoEl.firstChild);
        videoEl.appendChild(h('source', { src: url, type: 'video/mp4' }));
        if (bv) bv.onLoadCalled = false;
        videoEl.load();
        // 播放由 canplay 事件统一处理，避免重复 play() 引发未捕获的 Promise 拒绝
    }

    // 视频加载失败：换一个视频重试，多次失败后降级为图片背景
    function onVideoError() {
        if (!useVideo) return;
        videoFailures++;
        if (videoFailures > CONFIG.maxVideoRetries) {
            switchToImageMode();
        } else {
            loadVideo(pickRandom(CONFIG.videoUrls, currentVideo));
        }
    }

    function initBackground() {
        if (!useVideo) {
            switchToImageMode();
            return;
        }
        // 视频加载前先显示本地静态背景
        var pre = new Image();
        pre.onload = function () {
            if (!document.body.style.backgroundImage) setBodyBg(CONFIG.fallbackBg);
        };
        pre.src = CONFIG.fallbackBg;

        // <source> 的 error 不会冒泡，需在捕获阶段监听
        videoEl.addEventListener('error', onVideoError, true);
        videoEl.addEventListener('playing', function () { videoFailures = 0; });

        currentVideo = pickRandom(CONFIG.videoUrls);
        bv = new window.Bideo();
        bv.init({
            videoEl: videoEl,
            container: document.body,
            resize: true,
            autoplay: false,
            src: [{ src: currentVideo, type: 'video/mp4' }],
            onLoad: function () {
                var cover = byId('video_cover');
                if (cover) cover.style.display = 'none';
            }
        });
    }

    // ======================= 音量控制 =======================
    var savedVol = 0;          // 持久化的音量（含 0 = 静音）
    var lastNonZeroVol = CONFIG.defaultVolume;
    var userInteracted = false;

    (function readSavedVolume() {
        var s = store.get(CONFIG.volumeKey);
        if (s !== null) {
            var v = parseFloat(s);
            if (!isNaN(v)) savedVol = clamp01(v);
        }
        if (savedVol > 0) lastNonZeroVol = savedVol;
    })();

    function updateVolumeIcon(vol) {
        if (!volIcon) return;
        volIcon.classList.remove('fa-volume-off', 'fa-volume-down', 'fa-volume-up');
        if (vol === 0) volIcon.classList.add('fa-volume-off');
        else if (vol <= 0.3) volIcon.classList.add('fa-volume-down');
        else volIcon.classList.add('fa-volume-up');
        if (volumeEl) volumeEl.setAttribute('aria-label', vol === 0 ? '已静音，点击取消静音' : '音量 ' + Math.round(vol * 100) + '%');
    }

    function playVideo() {
        var p = videoEl.play();
        if (p && p.catch) return p;
        return Promise.resolve();
    }

    function setVolume(val) {
        if (!useVideo) return;
        val = clamp01(val);
        videoEl.volume = val;
        videoEl.muted = (val === 0);
        if (volSlider) volSlider.value = Math.round(val * 100);
        updateVolumeIcon(val);
        savedVol = val;
        if (val > 0) lastNonZeroVol = val;
        store.set(CONFIG.volumeKey, val);
        if (val > 0 && videoEl.paused) playVideo().catch(function () { /* ignore */ });
    }

    function initVolume() {
        if (volSlider) volSlider.value = Math.round(savedVol * 100);
        if (!useVideo) { updateVolumeIcon(0); return; }

        videoEl.volume = savedVol || lastNonZeroVol;
        videoEl.muted = (savedVol === 0);
        updateVolumeIcon(savedVol);

        // 自动播放策略：有声播放被拦截时降级为静音播放，首次用户交互后恢复音量
        videoEl.addEventListener('canplay', function () {
            if (!useVideo || !videoEl.paused) return;
            playVideo().catch(function () {
                if (videoEl.muted) return; // 静音也无法播放，放弃
                videoEl.muted = true;
                updateVolumeIcon(0);
                playVideo().catch(function () { /* ignore */ });
            });
        });

        var unlockEvents = ['click', 'keydown', 'touchstart'];
        var unlockSound = function (e) {
            // 直接操作音量控件时交给控件自身处理，避免"先解锁再被切换回静音"
            if (volumeEl && e && e.target && volumeEl.contains(e.target)) return;
            unlockEvents.forEach(function (ev) { document.removeEventListener(ev, unlockSound, true); });
            if (userInteracted || !useVideo) return;
            userInteracted = true;
            if (savedVol > 0 && videoEl.muted) {
                videoEl.muted = false;
                videoEl.volume = savedVol;
                updateVolumeIcon(savedVol);
                playVideo().catch(function () { /* ignore */ });
            }
        };
        unlockEvents.forEach(function (ev) { document.addEventListener(ev, unlockSound, true); });

        if (volSlider) {
            volSlider.addEventListener('input', function () {
                userInteracted = true;
                setVolume(this.value / 100);
            });
            volSlider.addEventListener('click', function (e) { e.stopPropagation(); });
        }

        bindActivate(volumeEl, function (e) {
            if (e.target === volSlider) return;
            userInteracted = true;
            setVolume(videoEl.muted || videoEl.volume === 0 ? lastNonZeroVol : 0);
        });

        // 悬停显示滑块
        if (volumeEl && volSlider) {
            var sliderTimer;
            var show = function () { clearTimeout(sliderTimer); volSlider.style.display = 'block'; };
            var hide = function () {
                clearTimeout(sliderTimer);
                sliderTimer = setTimeout(function () { volSlider.style.display = 'none'; }, 200);
            };
            volumeEl.addEventListener('mouseenter', show);
            volumeEl.addEventListener('mouseleave', hide);
            volumeEl.addEventListener('focusin', show);
            volumeEl.addEventListener('focusout', hide);
        }
    }

    // ======================= 折叠 / 换背景 =======================
    function initControls() {
        bindActivate(byId('fold'), function () {
            var folded = document.body.classList.toggle('folded');
            var i = this.querySelector('i');
            if (i) {
                i.classList.toggle('fa-compress', !folded);
                i.classList.toggle('fa-expand', folded);
            }
            this.setAttribute('title', folded ? '展开内容' : '折叠内容');
            this.setAttribute('aria-pressed', folded ? 'true' : 'false');
        });

        bindActivate(byId('shuffle'), function () {
            if (useVideo) {
                videoFailures = 0;
                loadVideo(pickRandom(CONFIG.videoUrls, currentVideo));
            } else {
                setRandomBg();
            }
        });
    }

    // ======================= 菜单切换（支持 URL hash） =======================
    var menuLinks = [];

    function switchTo(id) {
        var section = id && document.querySelector('.right section#' + CSS_escape(id));
        if (!section) return false;
        menuLinks.forEach(function (a) {
            var active = a.getAttribute('data-target') === id;
            a.classList.toggle('active', active);
            if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
        });
        document.querySelectorAll('.right section').forEach(function (s) {
            s.classList.toggle('active', s === section);
        });
        return true;
    }

    function CSS_escape(s) {
        return (window.CSS && CSS.escape) ? CSS.escape(s) : String(s).replace(/[^a-zA-Z0-9_-]/g, '\\$&');
    }

    function initMenu() {
        menuLinks = Array.prototype.slice.call(document.querySelectorAll('.menu a[data-target]'));
        menuLinks.forEach(function (link) {
            link.addEventListener('click', function (e) {
                e.preventDefault();
                var id = this.getAttribute('data-target');
                if (switchTo(id) && history.replaceState) {
                    try { history.replaceState(null, '', '#' + id); } catch (err) { /* file:// 等环境 */ }
                }
            });
        });
        var fromHash = function () {
            var id = decodeURIComponent(location.hash.replace(/^#/, ''));
            if (id) switchTo(id);
        };
        window.addEventListener('hashchange', fromHash);
        fromHash();
    }

    // ======================= 导航卡片 =======================
    function renderNavigation(data) {
        var grid = byId('nav-grid');
        if (!grid) return;
        var cats = data && Array.isArray(data.categories) ? data.categories : [];
        if (!cats.length) {
            replaceChildren(grid, [h('p', { className: 'nav-loading', text: '导航数据加载失败，请刷新页面' })]);
            return;
        }
        var nodes = cats.map(function (cat) {
            var items = Array.isArray(cat.items) ? cat.items : [];
            var cards = items.map(function (item) {
                var url = safeUrl(item.url);
                if (!url) return null;
                var nameChildren = [str(item.name)];
                if (item['cdn-icon']) {
                    var cdn = icon(faClass(item['cdn-icon']), 'nav-card-cdn');
                    if (item['cdn-title']) cdn.setAttribute('title', str(item['cdn-title']));
                    nameChildren.push(cdn);
                }
                return h('a', {
                    href: url, target: '_blank', rel: 'noopener noreferrer',
                    className: 'nav-card', title: str(item.desc) || null
                }, [
                    h('div', { className: 'nav-card-icon' }, [icon(faClass(item.icon))]),
                    h('div', { className: 'nav-card-info' }, [
                        h('span', { className: 'nav-card-name' }, nameChildren),
                        h('span', { className: 'nav-card-desc', text: str(item.desc) })
                    ]),
                    icon('fa-arrow-right', 'nav-card-arrow')
                ]);
            });
            return h('div', { className: 'nav-category' }, [
                h('h3', { className: 'nav-cat-title' }, [icon(faClass(cat.icon, 'fa-folder')), ' ' + str(cat.name)]),
                h('div', { className: 'nav-cards' }, cards)
            ]);
        });
        replaceChildren(grid, nodes);
    }

    // 先用内嵌数据立即渲染（支持 file://），HTTP 环境下再以 JSON 文件为准刷新
    function loadDataWithFallback(inline, jsonUrl, render) {
        render(inline);
        if (!isHttp) return;
        fetchJSON(jsonUrl).then(function (data) {
            if (JSON.stringify(data) !== JSON.stringify(inline)) render(data);
        }).catch(function () { /* 已使用内嵌数据，静默 */ });
    }

    // ======================= 博客文章 =======================
    function blogFallback(msg) {
        return h('li', null, [h('a', { href: CONFIG.blogUrl, target: '_blank', rel: 'noopener', text: msg })]);
    }

    function loadArchives() {
        var list = byId('archive-list');
        if (!list) return;
        fetchJSON(CONFIG.postsApi)
            .then(function (posts) {
                if (!Array.isArray(posts)) throw new Error('bad payload');
                var items = posts.map(function (post) {
                    var url = post && safeUrl(post.link);
                    if (!url) return null;
                    var title = htmlToText(post.title && post.title.rendered) || '(无标题)';
                    var m = /^(\d{4}-\d{2}-\d{2})/.exec(str(post.date));
                    return h('li', null, [
                        h('a', { href: url, target: '_blank', rel: 'noopener' }, [
                            title + ' ',
                            m ? h('span', { className: 'meta', text: '/ ' + m[1] }) : null
                        ])
                    ]);
                }).filter(Boolean);
                replaceChildren(list, items.length ? items : [blogFallback('暂无文章，点此前往博客')]);
            })
            .catch(function () {
                replaceChildren(list, [blogFallback('文章加载失败，请点此前往博客')]);
            });
    }

    // ======================= 一言 =======================
    function loadHitokoto(attempt) {
        var el = byId('hitokoto-footer');
        if (!el) return;
        attempt = attempt || 1;
        fetchJSON(CONFIG.hitokotoApi)
            .then(function (data) {
                if (!data || !data.hitokoto) throw new Error('bad payload');
                var text = str(data.hitokoto) + (data.from ? ' —— ' + str(data.from) : '');
                if (text.length < CONFIG.hitokotoMaxLen) {
                    el.textContent = text;
                } else if (attempt < CONFIG.hitokotoRetries) {
                    loadHitokoto(attempt + 1);
                } else {
                    el.textContent = '';
                }
            })
            .catch(function () { el.textContent = ''; });
    }

    // ======================= 运行时间 =======================
    function formatDuration(totalSec) {
        totalSec = Math.max(0, Math.floor(totalSec));
        var Y = 365 * 86400;
        var y = Math.floor(totalSec / Y); totalSec %= Y;
        var d = Math.floor(totalSec / 86400); totalSec %= 86400;
        var hh = Math.floor(totalSec / 3600); totalSec %= 3600;
        var mm = Math.floor(totalSec / 60);
        var ss = totalSec % 60;
        return y + '年' + d + '天' + hh + '时' + mm + '分' + ss + '秒';
    }

    function initRuntime() {
        var el = byId('htmer_time_footer');
        if (!el) return;
        var tick = function () { el.textContent = formatDuration((Date.now() - CONFIG.siteStart) / 1000); };
        tick();
        setInterval(tick, 1000);
    }

    // ======================= 友情链接 =======================
    function renderFriendLinks(data) {
        var container = byId('friend-links');
        if (!container) return;
        var links = data && Array.isArray(data.links) ? data.links : [];
        var cards = links.map(function (link) {
            var url = link && safeUrl(link.url);
            if (!url) return null;
            var avatarUrl = safeUrl(link.avatar);
            var avatar = h('span', { className: 'friend-avatar' });
            if (avatarUrl) {
                var img = h('img', { src: avatarUrl, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' });
                img.addEventListener('error', function () {
                    replaceChildren(avatar, [icon('fa-link')]);
                });
                avatar.appendChild(img);
            } else {
                avatar.appendChild(icon('fa-link'));
            }
            return h('a', { href: url, target: '_blank', rel: 'noopener', className: 'friend-card' }, [
                avatar,
                h('span', { className: 'friend-info' }, [
                    h('span', { className: 'friend-name', text: str(link.name) || url }),
                    link.desc ? h('span', { className: 'friend-desc', text: str(link.desc) }) : null
                ])
            ]);
        }).filter(Boolean);
        replaceChildren(container, cards.length ? cards
            : [h('p', { className: 'placeholder', text: '友链招募中，欢迎交换链接~' })]);
    }

    // ======================= 捐赠二维码 =======================
    function initQrCodes() {
        document.querySelectorAll('.qr-wrap img').forEach(function (img) {
            var wrap = img.parentElement;
            var done = function () { wrap.classList.add('loaded'); };
            var fail = function () {
                wrap.classList.add('failed');
                wrap.setAttribute('data-msg', '二维码加载失败');
            };
            if (img.complete && img.naturalWidth) done();
            else if (img.complete && img.getAttribute('src')) fail();
            img.addEventListener('load', done);
            img.addEventListener('error', fail);
        });
    }

    // ======================= Service Worker =======================
    function registerSW() {
        if (!isHttp || !('serviceWorker' in navigator)) return;
        window.addEventListener('load', function () {
            navigator.serviceWorker.register('/sw.js').catch(function () { /* 静默忽略 */ });
        });
    }

    // ======================= 初始化 =======================
    safeRun('background', initBackground);
    safeRun('volume', initVolume);
    safeRun('controls', initControls);
    safeRun('qr', initQrCodes);
    safeRun('sw', registerSW);

    onReady(function () {
        safeRun('menu', initMenu);
        safeRun('nav', function () { loadDataWithFallback(window.NAV_DATA, 'nav.json', renderNavigation); });
        safeRun('friends', function () { loadDataWithFallback(window.FRIEND_DATA, 'friend-links.json', renderFriendLinks); });
        safeRun('archives', loadArchives);
        safeRun('hitokoto', loadHitokoto);
        safeRun('runtime', initRuntime);
    });
})();
