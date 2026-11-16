# Changelog

## [2.0.0] - 2026-11-16

PWA 安装式 App + Tailscale 一键远程访问（出差可用）：

- **PWA（安装式 App）**：新增 `lib/pwa.js` 与 `lib/assets/`——Web App Manifest（standalone、192/512 + maskable 图标）、Service Worker（`/dsh-mobile/sw.js`，scope `/`，仅离线导航兜底、不缓存前端 bundle）、离线页 `/dsh-mobile/offline.html`、iOS 启动图与 apple-touch 图标；`tapIndex` 注入 manifest / `theme-color` / `apple-mobile-web-app-*` / 启动图 / `viewport-fit=cover`；手机端新增安装引导（Android `beforeinstallprompt`、iOS「分享 → 添加到主屏幕」步骤弹层，7 天静默）
- **Tailscale 一键远程访问**：PC 面板新增「远程访问 · 手机 App」卡片——显示 Tailscale 连接状态（BackendState / 机器名 / 100.x 地址 / 登录链接），一键「开启远程访问」自动启动网关 + `tailscale serve --bg <proxyPort>`，生成 `https://<机器名>.ts.net/` 地址与二维码；「关闭远程访问」执行 `tailscale serve reset`；`autoRemote` 持久化，DSH 重启自动恢复；Tailscale 未启动时自动拉起客户端并轮询（解决 Windows 上 `tailscale up/login` 静默失败问题）
- **新增 API**：`GET /dsh-mobile/manifest.webmanifest`、`GET /dsh-mobile/sw.js`（带 `Service-Worker-Allowed: /`）、`GET /dsh-mobile/offline.html`、`GET /dsh-mobile/assets/<name>`（白名单，无路径穿越）；`GET /dsh-mobile/api/state` 新增 `remote.tailscale` / `remote.autoRemote`；管理接口新增 `remote-start` / `remote-stop` / `tailscale-start`（仍受本机 token 校验）
- **安装到主屏幕后会话保持**：设备 ID 以 cookie 兜底（iOS 主屏幕 App 与 Safari 共享 cookie，不会因 localStorage 隔离而重复审批）
- **文档**：README 新增「远程访问：出差不带电脑」「PWA 安装式 App」章节与桌面版（desktop profile）安装说明、更新/重装说明；新增 `tests/` E2E 测试（Playwright + 系统 Chrome + 隔离 DSH 实例，E2E_V2 / E2E_REMOTE_TS 开关）
- 动态版 `dsh-mobile-access.js` 仍保持 v1.0.5 功能（进程级临时使用，PWA / 远程访问依赖静态插件形态）

## [1.0.5] - 2026-08-23

安全加固（安全审计修复）：

- **管理 token 认证（治本）**：管理身份与设备类型解耦——首次运行生成 128 位随机 `adminToken` 并持久化，仅「PC 本机回环直连 + 非代理转发 + Host 指向 127.0.0.1/localhost」的 `/state` 响应携带；管理接口（批准/撤销/策略/网关）校验 token。旧版 `x-dshm-admin: 1` 公开头已废弃——它写在 boot.js 里、局域网任何设备都能伪造，曾使「PC 审批」形同虚设（攻击者可 curl 自注册自批准、撤销他人设备、停代理）
- **DNS rebinding 防护**：管理接口与 token 返回均校验 Host 头为回环，恶意域名解析到 127.0.0.1 的请求直接 403；autoApprove 同步加「非代理转发 + Host 回环」条件，封堵恶意网页自注册自批准链
- **代理来源标记**：网关给所有转发请求打 `x-dshm-proxied: 1`（仅回环对端可信），据此区分「本机直连（管理资格）」与「经代理（只读）」；平板「电脑模式」/UA 伪造即使显示面板也只能查看
- **防刷**：register 按来源 IP 限速（每分钟 5 次）+ 设备总数上限 200
- **公网策略服务端强制**：「禁止公网直连」开启时，公网来源的 register 在服务端直接 403（不再只靠客户端拦截，客户端「仍然继续」仅影响本机页面展示）

## [1.0.4] - 2026-08-18

修复：域名（Tailscale `.ts.net`）访问出现「空白页 + 徽标正常」而 IP 直连正常——DSH 主服务器对 `index.html` 无缓存头，iOS Safari 启发式缓存旧页面，其引用的旧 bundle 文件名在新构建后 404，React 应用空白；网关转发的 HTML 响应与 `tapIndex` 注入均强制 `no-store`，并从根上避免缓存残留。附带：域名直连主服务器（绕过网关）时 5 秒后显示诊断横幅，引导改用网关端口。

## [1.0.3] - 2026-08-17

修复：移动端「访问模式（权限）」等工具区下拉菜单被裁剪——手机端 CSS 将输入框工具区设为 `overflow-x:auto` 滚动容器（高仅一行 28px），权限菜单（absolute 定位，`side="top"` 向上弹出）完全超出容器边界被裁剪，手机上**看不到也点不到**（点击实际命中的是底下的输入卡片）。修复：菜单打开期间（工具区内存在 `[role="menu"]`）放开裁剪（`:has()` 规则），关闭后自动恢复滚动。

## [1.0.2] - 2026-08-17

修复：网关代理转发时透传原始 Host 与来源 IP（`x-dshm-forwarded-host` / `x-dshm-real-ip`）——主服务器据此识别真实访问方式：Tailscale 域名（`.ts.net`）→ VPN、局域网 IP → LAN。手机断开 Wi-Fi 走蜂窝 + Tailscale 域名时，模式徽章正确显示「VPN」而非「局域网」。

## [1.0.1] - 2026-08-17

修复：LAN / VPN 地址改为使用**网关代理端口**（默认 3081）——主服务器只绑 `127.0.0.1`，外部来源无法直连 3080，面板此前给出的地址（Tailscale IP、局域网 IP）指向 3080 导致手机无法访问；现统一走代理端口，扫码 / 直连 / 域名均可访问。

## [1.0.0] - 2026-08-16

首版发布。

- PC 审批门禁：手机设备首次访问须 PC 批准（批准/拒绝/撤销/恢复/删除/取消授权并删除）
- 局域网 / VPN / 公网自动识别与网络模式切换弹窗（Tailscale / ZeroTier 支持）
- 网关代理子进程（0.0.0.0:3081 → 127.0.0.1:3080），扫码访问、WebSocket 实时转发
- 设备与策略持久化（$DSH_HOME/dsh-mobile/state.json），与动态版共用
- 移动端 UI 适配：窄屏禁用第三方皮肤、设置模态全屏、输入行重排、模式徽章集成侧边栏、轨迹视图隐藏输入框
- dsh-balance-plugin 全套适配：弹窗层级/位置修复、渲染级校验、iOS 弹窗迁移、明细表格横向滚动
- 非安全上下文 crypto.randomUUID polyfill
- 中英双语 README
