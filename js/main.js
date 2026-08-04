// ========== WdskyHomePage v2 — 原生 JS ==========

// --- 移动端竖屏检测：禁用视频，使用随机图片背景 ---
var isMobilePortrait = window.matchMedia('(pointer: coarse) and (orientation: portrait)').matches;
var useVideo = !isMobilePortrait;
var bv = null;
var IMG_API = 'https://api.kuroko.cn/rand/ecy-img/pe.php';

function setRandomBg() {
    document.body.style.backgroundImage = 'url(' + IMG_API + '?_t=' + Date.now() + ')';
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
}

if (useVideo) {
    var videoUrls = [
        'https://cdn.wdsky.top/doyoulikerain.mp4',
        'https://cdn.wdsky.top/BV1QWPqedE89-heaven-dungeon.mp4',
        'https://cdn.wdsky.top/BV1SMQUYpEjT-superhatred.mp4',
        'https://cdn.wdsky.top/av95473051.mp4',
        'https://cdn.wdsky.top/BV1is411w7fb.mp4',
        'https://cdn.wdsky.top/BV14X4y1m7CQ-YourName.mp4'
    ];
    var videoUrl = videoUrls[Math.floor(Math.random() * videoUrls.length)];
    bv = new Bideo();
    bv.init({
        videoEl: document.querySelector('#background_video'),
        container: document.querySelector('body'),
        resize: true,
        autoplay: false,
        src: [{ src: videoUrl, type: 'video/mp4' }],
        onLoad: function () {
            document.querySelector('#video_cover').style.display = 'none';
        }
    });
} else {
    document.getElementById('background_video').style.display = 'none';
    document.getElementById('volume').style.display = 'none';
    setRandomBg();
}

// --- Fold ---
document.getElementById('fold').addEventListener('click', function () {
    document.body.classList.toggle('folded');
    var i = this.querySelector('i');
    if (document.body.classList.contains('folded')) {
        i.classList.remove('fa-compress');
        i.classList.add('fa-expand');
    } else {
        i.classList.remove('fa-expand');
        i.classList.add('fa-compress');
    }
});

// --- Volume Control ---
var savedVol = 0;
var userEnabledSound = false;
try {
    var s = localStorage.getItem('bgVideoVolume');
    if (s !== null) {
        var v = parseFloat(s);
        if (!isNaN(v)) savedVol = Math.max(0, Math.min(1, v));
    }
} catch (e) {}

function updateVolumeIcon(vol) {
    var i = document.querySelector('#volume i');
    i.classList.remove('fa-volume-off', 'fa-volume-down', 'fa-volume-up');
    if (vol === 0) i.classList.add('fa-volume-off');
    else if (vol <= 0.3) i.classList.add('fa-volume-down');
    else i.classList.add('fa-volume-up');
}

function setVolume(val) {
    if (!useVideo) return;
    val = Math.max(0, Math.min(1, val));
    bv.videoEl.volume = val;
    bv.videoEl.muted = (val === 0);
    document.getElementById('volume-slider').value = Math.round(val * 100);
    updateVolumeIcon(val);
    if (val > 0) {
        userEnabledSound = true;
        savedVol = val;
        try { localStorage.setItem('bgVideoVolume', val); } catch (e) {}
    }
}

if (useVideo) {
    bv.videoEl.volume = savedVol;
    bv.videoEl.muted = (savedVol === 0);
}
document.getElementById('volume-slider').value = Math.round(savedVol * 100);
updateVolumeIcon(savedVol);

if (useVideo) {
    // 浏览器自动播放策略处理：
    // 有声自动播放被拦截时降级为静音播放，首次用户交互后恢复已保存的音量。
    bv.videoEl.addEventListener('canplay', function () {
        var p = bv.videoEl.play();
        if (p && p.catch) {
            p.catch(function () {
                if (!userEnabledSound && savedVol > 0) {
                    bv.videoEl.muted = true;
                    var p2 = bv.videoEl.play();
                    if (p2 && p2.catch) p2.catch(function () {});
                    updateVolumeIcon(0);
                }
            });
        }
    });
    var enableSavedSound = function () {
        if (savedVol > 0 && bv.videoEl.muted) {
            userEnabledSound = true;
            bv.videoEl.muted = false;
            var p = bv.videoEl.play();
            if (p && p.catch) p.catch(function () {});
            updateVolumeIcon(savedVol);
        }
        document.removeEventListener('click', enableSavedSound);
        document.removeEventListener('keydown', enableSavedSound);
        document.removeEventListener('touchstart', enableSavedSound);
    };
    document.addEventListener('click', enableSavedSound);
    document.addEventListener('keydown', enableSavedSound);
    document.addEventListener('touchstart', enableSavedSound);
}

document.getElementById('volume-slider').addEventListener('input', function () {
    if (useVideo) setVolume(this.value / 100);
});

document.querySelector('#volume i').addEventListener('click', function (e) {
    e.stopPropagation();
    if (!useVideo) return;
    if (bv.videoEl.muted) {
        var restore = bv.videoEl.volume > 0 ? bv.videoEl.volume : (savedVol > 0 ? savedVol : 0.3);
        setVolume(restore);
    } else {
        setVolume(0);
    }
});

var sliderTimer;
var volEl = document.getElementById('volume');
var volSlider = document.getElementById('volume-slider');
volEl.addEventListener('mouseenter', function () {
    clearTimeout(sliderTimer);
    volSlider.style.display = 'block';
});
volEl.addEventListener('mouseleave', function () {
    sliderTimer = setTimeout(function () { volSlider.style.display = 'none'; }, 200);
});
volSlider.addEventListener('mouseenter', function () { clearTimeout(sliderTimer); });
volSlider.addEventListener('mouseleave', function () {
    sliderTimer = setTimeout(function () { volSlider.style.display = 'none'; }, 200);
});

// --- Shuffle ---
document.getElementById('shuffle').addEventListener('click', function () {
    if (useVideo) {
        var url = videoUrls[Math.floor(Math.random() * videoUrls.length)];
        var video = bv.videoEl;
        while (video.firstChild) video.removeChild(video.firstChild);
        var source = document.createElement('source');
        source.src = url;
        source.type = 'video/mp4';
        video.appendChild(source);
        bv.onLoadCalled = false;
        video.load();
        video.play();
    } else {
        setRandomBg();
    }
});

// --- Menu Switching ---
document.querySelectorAll('.menu a').forEach(function (link) {
    link.addEventListener('click', function () {
        var target = this.getAttribute('goto');
        switchTo(target);
    });
});

function switchTo(target) {
    document.querySelectorAll('.menu a').forEach(function (a) { a.classList.remove('active'); });
    document.querySelector('.menu a[goto="' + target + '"]').classList.add('active');
    document.querySelectorAll('.right section').forEach(function (s) { s.classList.remove('active'); });
    document.querySelector(target).classList.add('active');
}

// --- Render Navigation (uses inline NAV_DATA) ---
function loadNavigation() {
    var data = window.NAV_DATA;
    if (!data) {
        document.getElementById('nav-grid').innerHTML = '<p style="color:#fff;text-align:center;">导航数据加载失败，请刷新页面</p>';
        return;
    }
    var grid = document.getElementById('nav-grid');
    var html = '';
    data.categories.forEach(function (cat) {
        html += '<div class="nav-category">';
        html += '<h3 class="nav-cat-title"><i class="fa ' + cat.icon + '"></i> ' + cat.name + '</h3>';
        html += '<div class="nav-cards">';
        cat.items.forEach(function (item) {
            html += '<a href="' + item.url + '" target="_blank" class="nav-card" title="' + item.desc + '">';
            html += '<div class="nav-card-icon"><i class="fa ' + item.icon + '"></i></div>';
            html += '<div class="nav-card-info">';
            html += '<span class="nav-card-name">' + item.name;
            if (item['cdn-icon']) {
                html += '<i class="fa ' + item['cdn-icon'] + ' nav-card-cdn" title="' + (item['cdn-title'] || '') + '"></i>';
            }
            html += '</span>';
            html += '<span class="nav-card-desc">' + item.desc + '</span>';
            html += '</div>';
            html += '<i class="fa fa-arrow-right nav-card-arrow"></i>';
            html += '</a>';
        });
        html += '</div></div>';
    });
    grid.innerHTML = html;
}

// --- Blog Posts from WP REST API ---
function loadArchives() {
    fetch('https://blog.wdsky.top/wp-json/wp/v2/posts?per_page=10&page=1&_fields=date,title,link')
        .then(function (r) { return r.json(); })
        .then(function (posts) {
            var list = document.getElementById('archive-list');
            var html = '';
            posts.forEach(function (post) {
                var d = new Date(post.date);
                var dateStr = d.getFullYear() + '-' +
                    String(d.getMonth() + 1).padStart(2, '0') + '-' +
                    String(d.getDate()).padStart(2, '0');
                html += '<li><a href="' + post.link + '" target="_blank">' +
                    post.title.rendered +
                    ' <span class="meta">/ ' + dateStr + '</span></a></li>';
            });
            if (html) {
                list.innerHTML = html;
            } else {
                list.innerHTML = '<li><a href="https://blog.wdsky.top">如果文章长时间不加载，请点此前往博客</a></li>';
            }
        })
        .catch(function () {
            document.getElementById('archive-list').innerHTML =
                '<li><a href="https://blog.wdsky.top">文章加载失败，请点此前往博客</a></li>';
        });
}

// --- Hitokoto (仅 footer) ---
function loadHitokoto() {
    fetch('https://v1.hitokoto.cn/')
        .then(function (r) { return r.json(); })
        .then(function (data) {
            var text = data.hitokoto + ' —— ' + data.from;
            if (text.length < 60) {
                document.getElementById('hitokoto-footer').textContent = text;
            } else {
                loadHitokoto();
            }
        })
        .catch(function () {
            document.getElementById('hitokoto-footer').textContent = '';
        });
}

// --- Site Runtime (仅 footer) ---
function secondToDate(second) {
    if (!second) return [0, 0, 0, 0, 0];
    var time = [0, 0, 0, 0, 0];
    if (second >= 365 * 24 * 3600) {
        time[0] = Math.floor(second / (365 * 24 * 3600));
        second %= 365 * 24 * 3600;
    }
    if (second >= 24 * 3600) {
        time[1] = Math.floor(second / (24 * 3600));
        second %= 24 * 3600;
    }
    if (second >= 3600) {
        time[2] = Math.floor(second / 3600);
        second %= 3600;
    }
    if (second >= 60) {
        time[3] = Math.floor(second / 60);
        second %= 60;
    }
    if (second > 0) time[4] = second;
    return time;
}

function updateRuntime() {
    var createTime = Math.round(new Date(Date.UTC(2020, 10, 25, 9, 0, 0)).getTime() / 1000);
    var now = Math.round((Date.now() + 8 * 60 * 60 * 1000) / 1000);
    var currentTime = secondToDate(now - createTime);
    var timeStr = currentTime[0] + '年' + currentTime[1] + '天' +
        currentTime[2] + '时' + currentTime[3] + '分' + currentTime[4] + '秒';
    var elF = document.getElementById('htmer_time_footer');
    if (elF) elF.textContent = timeStr;
}

// --- Friend Links ---
function loadFriendLinks() {
    var container = document.getElementById('friend-links');
    if (!container) return;

    function render(data) {
        if (!data || !data.links || !data.links.length) {
            container.innerHTML = '<p class="placeholder">友链招募中，欢迎交换链接~</p>';
            return;
        }
        var html = '';
        data.links.forEach(function (link) {
            html += '<a href="' + link.url + '" target="_blank" rel="noopener" class="friend-card">';
            html += '<span class="friend-avatar">';
            if (link.avatar) {
                html += '<img src="' + link.avatar + '" alt="" loading="lazy">';
            } else {
                html += '<i class="fa fa-link"></i>';
            }
            html += '</span>';
            html += '<span class="friend-info">';
            html += '<span class="friend-name">' + link.name + '</span>';
            if (link.desc) {
                html += '<span class="friend-desc">' + link.desc + '</span>';
            }
            html += '</span>';
            html += '</a>';
        });
        container.innerHTML = html;
    }

    // 优先内嵌数据，回退 fetch
    if (window.FRIEND_DATA) {
        render(window.FRIEND_DATA);
    } else {
        fetch('friend-links.json')
            .then(function (r) { return r.json(); })
            .then(render)
            .catch(function () {
                container.innerHTML = '<p class="placeholder">友链招募中，欢迎交换链接~</p>';
            });
    }
}

// --- Register Service Worker (PWA) ---
function registerSW() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('/sw.js').catch(function () {
            // SW 注册失败静默忽略
        });
    }
}

// --- Init ---
document.addEventListener('DOMContentLoaded', function () {
    loadNavigation();
    loadArchives();
    loadHitokoto();
    loadFriendLinks();
    updateRuntime();
    setInterval(updateRuntime, 1000);
    registerSW();
});

// --- Async background image fallback (desktop only) ---
if (useVideo) {
    (function () {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', 'img/bg.webp', true);
        xhr.responseType = 'blob';
        xhr.onload = function () {
            if (this.status === 200) {
                var reader = new FileReader();
                reader.onload = function (e) {
                    document.body.style.backgroundImage = "url('" + e.target.result + "')";
                };
                reader.readAsDataURL(this.response);
            }
        };
        xhr.send();
    })();
}
