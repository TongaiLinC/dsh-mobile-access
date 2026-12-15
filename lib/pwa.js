// dsh-mobile-access v2.0 —— PWA（安装式 App）资源定义
//
// 由 lib/index.js 引用：
//   - PWA_MANIFEST    → GET /dsh-mobile/manifest.webmanifest
//   - PWA_HEAD        → webServer.tapIndex 注入 <head>（manifest / 图标 / 启动图 / 主题色 / 安装引导样式）
//   - SW_JS           → GET /dsh-mobile/sw.js（Service Worker，离线兜底，需 Service-Worker-Allowed: /）
//   - OFFLINE_HTML    → GET /dsh-mobile/offline.html（断网/电脑未开机时的离线页）
//   - PWA_ASSETS      → GET /dsh-mobile/assets/<name>（lib/assets/ 下的 PNG 图标与 iOS 启动图）
//
// 设计目标：手机/平板浏览器「添加到主屏幕」后，全屏无地址栏使用 DSH，图标、
// 启动图、主题色、离线提示与桌面 App 观感一致；无需上架应用商店。

/* ────────────────────────── Web App Manifest ────────────────────────── */

export const PWA_MANIFEST = {
  id: '/dsh-mobile/app',
  name: 'DSH 移动端',
  short_name: 'DSH',
  description: '在手机与平板上远程使用 DeepSeek Harness（DeepSeek Harness 移动端访问）',
  lang: 'zh-CN',
  dir: 'ltr',
  start_url: '/dsh-mobile/app',
  scope: '/',
  display: 'standalone',
  display_override: ['standalone', 'minimal-ui'],
  orientation: 'any',
  background_color: '#0B1220',
  theme_color: '#0B1220',
  categories: ['developer', 'productivity', 'utilities'],
  icons: [
    { src: '/dsh-mobile/assets/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
    { src: '/dsh-mobile/assets/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
    { src: '/dsh-mobile/assets/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: '/dsh-mobile/assets/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}

/* ────────────────────────── 图标 / 启动图 ────────────────────────── */

// 与 lib/assets/ 下由 generate.py 生成的文件一一对应（只读允许清单）
export const PWA_ASSETS = [
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-192.png',
  'icon-maskable-512.png',
  'apple-touch-icon-180.png',
  'favicon-32.png',
  'splash-1170x2532.png',
  'splash-1179x2556.png',
  'splash-1284x2778.png',
  'splash-1290x2796.png',
  'splash-1668x2388.png',
  'splash-2048x2732.png',
]

// iOS 启动图（apple-touch-startup-image）媒体查询：设备逻辑宽/高 + 像素比
const SPLASH = [
  { file: 'splash-1170x2532.png', media: '(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3)' },
  { file: 'splash-1179x2556.png', media: '(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3)' },
  { file: 'splash-1284x2778.png', media: '(device-width: 428px) and (device-height: 926px) and (-webkit-device-pixel-ratio: 3)' },
  { file: 'splash-1290x2796.png', media: '(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3)' },
  { file: 'splash-1668x2388.png', media: '(device-width: 834px) and (device-height: 1194px) and (-webkit-device-pixel-ratio: 2)' },
  { file: 'splash-2048x2732.png', media: '(device-width: 1024px) and (device-height: 1366px) and (-webkit-device-pixel-ratio: 2)' },
]

/* ────────────────────────── <head> 注入 ────────────────────────── */

export const PWA_STYLE = `
/* ════════ dsh-mobile v2.0：PWA / 安装引导 ════════ */
/* 全屏模式（添加到主屏幕后）给状态栏/Home 条留出安全区；刘海机型不遮挡顶部栏 */
body.dshm-standalone{padding-top:env(safe-area-inset-top,0px)}
body.dshm-standalone .dshm-fab{bottom:calc(16px + env(safe-area-inset-bottom,0px))}

/* 手机端「安装到主屏幕」悬浮条 */
.dshm-install{position:fixed;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:2147483000;box-sizing:border-box;background:linear-gradient(135deg,#0b1220 0%,#132a5e 55%,#1d4ed8 100%);color:#f8fafc;border:1px solid rgba(122,162,255,.35);border-radius:16px;padding:14px 14px 12px;box-shadow:0 18px 50px rgba(2,8,23,.55);font-size:13px;line-height:1.5;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
.dshm-install h4{margin:0 0 4px;font-size:15px;font-weight:600;color:#fff;letter-spacing:.2px}
.dshm-install p{margin:0 0 10px;color:#c7d6f5}
.dshm-install .dshm-install-row{display:flex;gap:8px;align-items:center}
.dshm-install .dshm-install-btn{flex:1;-webkit-appearance:none;appearance:none;border:0;border-radius:10px;padding:10px 12px;font-size:14px;font-weight:600;color:#fff;background:linear-gradient(135deg,#2563eb,#3b82f6);box-shadow:0 6px 18px rgba(37,99,235,.45);cursor:pointer}
.dshm-install .dshm-install-btn:active{transform:translateY(1px)}
.dshm-install .dshm-install-close{-webkit-appearance:none;appearance:none;border:1px solid rgba(199,214,245,.28);background:transparent;color:#c7d6f5;border-radius:10px;padding:10px 12px;font-size:14px;cursor:pointer}
/* iOS 添加到主屏幕步骤弹层 */
.dshm-a2hs{position:fixed;inset:0;z-index:2147483001;background:rgba(2,8,23,.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
.dshm-a2hs .dshm-a2hs-card{width:100%;max-width:520px;box-sizing:border-box;background:#0f172a;color:#e2e8f0;border:1px solid rgba(122,162,255,.22);border-bottom:0;border-radius:20px 20px 0 0;padding:20px 18px calc(20px + env(safe-area-inset-bottom,0px));box-shadow:0 -18px 50px rgba(2,8,23,.6)}
.dshm-a2hs h4{margin:0 0 12px;font-size:16px;color:#fff}
.dshm-a2hs ol{margin:0 0 16px;padding-left:20px;font-size:14px;line-height:1.9;color:#cbd5e1}
.dshm-a2hs ol b{color:#fff}
.dshm-a2hs .dshm-a2hs-foot{display:flex;gap:8px}
.dshm-a2hs .dshm-a2hs-foot .dshm-install-btn{flex:1}
.dshm-a2hs .dshm-install-close{flex:0 0 96px}

/* PC 面板：远程访问卡片 */
.dshm-remote{margin-top:4px}
.dshm-remote .dshm-remote-state{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.dshm-remote .dshm-remote-url{font-size:13px}
.dshm-remote .dshm-qrbox{margin-top:8px}
.dshm-remote .dshm-install-hint{color:#94a3b8;font-size:12px;line-height:1.6;margin:8px 0 0}

/* ── iOS 主屏幕 App（standalone）：全屏设置页避让刘海/状态栏与 Home 指示条（v2.2.2） ── */
@media (max-width: 720px) {
  body.dshm-standalone [role="dialog"]:has(nav [class*="_navList"]){position:fixed !important;inset:0 !important;width:100vw !important;height:100dvh !important;box-sizing:border-box !important;padding-top:env(safe-area-inset-top,0px) !important;padding-bottom:env(safe-area-inset-bottom,0px) !important;display:grid !important;grid-template-rows:48px auto minmax(0,1fr) !important;overflow:hidden !important;z-index:2147483647 !important}
  body.dshm-standalone [role="dialog"]:has(nav [class*="_navList"]) > nav{grid-row:2 !important}
  body.dshm-standalone [role="dialog"]:has(nav [class*="_navList"]) > *:last-child{grid-row:3 !important;min-height:0 !important;overflow:auto !important}
}
`

function splashTags() {
  return SPLASH.map(s =>
    `<link rel="apple-touch-startup-image" media="${s.media}" href="/dsh-mobile/assets/${s.file}">`,
  ).join('')
}

export const PWA_HEAD = [
  '<meta name="theme-color" content="#0B1220">',
  '<meta name="color-scheme" content="dark light">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="apple-mobile-web-app-title" content="DSH">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="application-name" content="DSH 移动端">',
  '<meta name="format-detection" content="telephone=no">',
  '<link rel="manifest" href="/dsh-mobile/manifest.webmanifest">',
  '<link rel="apple-touch-icon" sizes="180x180" href="/dsh-mobile/assets/apple-touch-icon-180.png">',
  '<link rel="icon" type="image/png" sizes="32x32" href="/dsh-mobile/assets/favicon-32.png">',
  '<link rel="icon" type="image/png" sizes="192x192" href="/dsh-mobile/assets/icon-192.png">',
  splashTags(),
  '<style id="dshm-pwa-style">' + PWA_STYLE + '</style>',
].join('')

/* ────────────────────────── Service Worker ────────────────────────── */

// 极简 SW：预缓存移动端应用壳（/dsh-mobile/app + css/js）与离线页；不缓存 DSH
// 桌面前端资源与任何会话数据（登录态经 cookie 认证，数据全程走网络）。
export const SW_JS = `/* dsh-mobile-access v3.0 service worker */
'use strict'
var CACHE = 'dshm-pwa-v2'
var OFFLINE = '/dsh-mobile/offline.html'
var APP = '/dsh-mobile/app'
var PRECACHE = [APP, '/dsh-mobile/app.css', '/dsh-mobile/app.js', OFFLINE, '/dsh-mobile/assets/icon-192.png', '/dsh-mobile/assets/icon-512.png']
self.addEventListener('install', function (e) {
  self.skipWaiting()
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(PRECACHE.map(function (u) {
      return fetch(u, { cache: 'no-store' }).then(function (r) { if (r && r.ok) return c.put(u, r) }).catch(function () {})
    }))
  }).catch(function () {}))
})
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { if (k !== CACHE && k.indexOf('dshm-pwa-') === 0) return caches.delete(k) }))
  }).then(function () { return self.clients.claim() }))
})
self.addEventListener('fetch', function (e) {
  var req = e.request
  if (req.method !== 'GET') return
  var url
  try { url = new URL(req.url) } catch (err) { return }
  if (url.origin !== self.location.origin) return
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(function () {
      var shell = url.pathname === APP ? caches.match(APP) : Promise.resolve(null)
      return shell.then(function (r) { return r || caches.match(OFFLINE) }).then(function (r) {
        return r || new Response('离线：无法连接电脑上的 DSH', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8' } })
      })
    }))
    return
  }
  if (url.pathname === '/dsh-mobile/app.css' || url.pathname === '/dsh-mobile/app.js') {
    e.respondWith(fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone()
        caches.open(CACHE).then(function (c) { c.put(url.pathname, copy) }).catch(function () {})
      }
      return res
    }).catch(function () { return caches.match(url.pathname).then(function (r) { return r || Promise.reject(new Error('offline')) }) }))
  }
})
`

/* ────────────────────────── 离线页 ────────────────────────── */

export const OFFLINE_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0B1220">
<title>DSH 移动端 · 离线</title>
<style>
  html,body{margin:0;min-height:100%;background:#0B1220}
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;box-sizing:border-box;background:radial-gradient(120% 90% at 50% 0%,#16306b 0%,#0b1220 60%,#070d1a 100%)}
  .card{max-width:420px;width:100%;text-align:center}
  .logo{width:88px;height:88px;margin:0 auto 18px;border-radius:22px;background:linear-gradient(135deg,#1d4ed8,#3b82f6);display:flex;align-items:center;justify-content:center;box-shadow:0 18px 50px rgba(29,78,216,.45)}
  .logo svg{width:52px;height:52px}
  h1{font-size:20px;margin:0 0 10px;color:#fff;font-weight:600}
  p{font-size:14px;line-height:1.7;color:#a9b8d6;margin:0 0 18px}
  ul{text-align:left;margin:0 0 22px;padding:0 0 0 4px;list-style:none}
  li{font-size:13px;line-height:1.9;color:#c7d6f5;padding-left:20px;position:relative}
  li::before{content:"•";position:absolute;left:4px;color:#3b82f6}
  .btn{display:inline-block;border:0;border-radius:12px;padding:12px 26px;font-size:15px;font-weight:600;color:#fff;background:linear-gradient(135deg,#2563eb,#3b82f6);text-decoration:none;box-shadow:0 8px 24px rgba(37,99,235,.4)}
  .foot{margin-top:22px;font-size:12px;color:#5b6b8c}
</style>
</head>
<body>
  <div class="card">
    <div class="logo"><svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="13" y="6" width="22" height="36" rx="5" stroke="#fff" stroke-width="3"/><path d="M18 19l4 4-4 4" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 27h6" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg></div>
    <h1>暂时连不上电脑</h1>
    <p>离线模式：手机无法访问正在运行 DSH 的电脑。请检查：</p>
    <ul>
      <li>电脑已开机，DeepSeek Harness 正在运行</li>
      <li>电脑与手机上的 Tailscale 均已连接、登录同一账号</li>
      <li>电脑端左侧栏「手机远程访问」里的远程访问已开启</li>
      <li>手机网络正常（Wi-Fi / 蜂窝数据）</li>
    </ul>
    <a class="btn" href="/" onclick="location.reload();return false">重新连接</a>
    <div class="foot">DSH 移动端 · 离线页</div>
  </div>
</body>
</html>
`
