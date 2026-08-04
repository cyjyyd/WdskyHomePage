# WdskyHomePage — 万毒不侵个人主页兼导航站

Demo: [wdsky.top](https://wdsky.top)

---

## 功能

### 6 标签页架构

| 标签 | 内容 |
|---|---|
| 🏠 首页 | 个人名片 / 一言 / 站点运行时间 |
| 🧭 全站导航 | 9 个子服务卡片入口，JSON 数据驱动 |
| 📝 动态 | WordPress REST API 拉取最新 10 篇文章 |
| 📬 关于 | QQ / GitHub / Telegram / Facebook / Blog 联系方式 |
| 💰 捐赠 | BTC / ETH / KAS 加密币二维码（骨架屏加载动画） |
| 🔗 发现 | 站点地图 / 服务器状态 / RSS / 友情链接（JSON 驱动） |

### 导航子服务

- **博客** — WordPress 博客 (blog.wdsky.top)
- **Myriad** — Astro 6 SPA 个人动态聚合 (myriad.wdsky.top)
- **Beat Saber** — 节奏光剑教程镜像站 (bs.wdsky.top)
- **Chat** — LibreChat AI 对话 (chat.wdsky.top)
- **网盘** — OpenList 个人网盘 (openlist.wdsky.top)
- **服务器状态** — Komari 面板 (stats.wdsky.top)
- **Knode** — Kaspa 节点健康监测 (knode.wdsky.top)
- **GitHub** — 开源项目
- **Telegram** — 联系方式

### 特色功能

- 🎬 **随机视频背景** — 6 个视频随机切换
- 📱 **移动端自适应** — 触屏竖屏自动换随机图片背景（节省流量）
- 💾 **PWA 支持** — Service Worker 离线缓存，可安装到桌面
- ⚡ **零依赖** — 纯原生 JS，去除了 jQuery 87KB
- 📦 **数据驱动** — 导航和友链编辑 JSON 文件即可更新

---

## 相比初版 (Fly3949 模板) 的变更

### 新增
- 5 个标签页（导航 / 动态 / 关于 / 捐赠 / 发现）
- 9 个子服务导航卡片（nav.json 数据驱动）
- 加密货币捐赠页（BTC/ETH/KAS 二维码）
- 友情链接系统（friend-links.json 数据驱动）
- PWA Service Worker 离线缓存
- 移动端竖屏检测 → 随机图替代视频
- 新版毛玻璃卡片居中布局
- QR 骨架屏加载动画

### 改进
- jQuery → 原生 JS（减少 87KB 依赖）
- 4 标签 → 6 标签架构
- 固定卡片 → 弹性响应式卡片
- 硬编码导航 → JSON 数据驱动
- 缺少移动适配 → 3 断点全面响应式
- FA6 图标缺失 → FA4.7 全兼容

### 删除
- APlayer 播放器（未使用）
- 旧版 #donate #contact #archives 分散布局

---

## 项目结构

```
├── index.html          # 主页面 (263行)
├── nav.json            # 导航数据 (3分类9项)
├── friend-links.json   # 友链数据
├── manifest.json       # PWA 清单
├── sw.js               # Service Worker
├── css/
│   ├── main.css        # 主样式 (165行)
│   └── font-awesome.*  # FA 4.7 图标库
├── js/
│   ├── main.js         # 核心逻辑 (337行, 原生JS)
│   └── bideo.js        # 视频背景播放器
├── img/                # 图片素材
├── fonts/              # 字体文件
├── webfonts/           # Web 字体
└── 404.html            # 自定义404页
```

## About

从 [Fly3949](https://fly.moe/) 的首页模板修改而来，经 WD 大幅扩展为个人主页兼全站导航中枢。
