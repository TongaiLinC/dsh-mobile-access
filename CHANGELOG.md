# Changelog

## [2.5.0] - 2026-12-15

移动端界面优化 + 设置与插件管理：

- **界面优化**：列表顶部新增「会话 / 插件 / 设置」分段导航；会话列表改为卡片式（图标、标题、时间、目录、运行中标记）；设置页与插件页改用独立全屏页面（带返回按钮），适配浅色 / 深色主题与 iPhone 安全区；详情 / 选择面板继续使用底部抽屉。
- **设置页**（读写电脑端 DSH 设置，修改即时保存并生效）：外观（主题三态、界面 / 代码 / 终端字号）、对话偏好（步骤展示密度、折叠时机、折叠后显示、性能用量、链接打开方式、忙碌时回车、并发上传数）、默认模型（provider / model / 推理强度）、默认文件权限预设、默认 Agent 预设、语音识别服务与语言、子智能体深度与并发数、并行工具数、最近工作区数量、桌面控制（CUA）开关、账号与用量（登录状态、查询用量 / 充值外链）、高级设置折叠区。
- **插件页**（读取真实插件列表）：搜索、全部 / 已启用 / 已停用筛选、分组（已安装插件 / 随附模块 / 内置组件 / 可安装）、启用数量统计；卡片开关调用 `pluginManager/setBundleEnabled`（已安装与随附可选模块均可启用 / 停用，applied 即时生效，restart-required 提示重启），卡片点击打开详情抽屉（元数据、包含模块、官方文档）；显示刷新与错误重试。
- 修复：随附可选模块 installed=false 时开关误判为不可操作；单页路由切到设置 / 插件后刷新会跳回列表的问题；深色主题下各设置卡片、插件卡片、开关与分段导航配色。

## [2.4.0] - 2026-12-15

移动端对话能力补齐，对齐电脑端对话面板：

- **文件与图片上传**：输入框左侧回形针按钮，调用 DSH 原生 `POST /api/session/uploadFileBinary` 上传（文件按 receipt 引用，图片生成附件引用）；输入框上方显示附件条（缩略图 / 文件名 / 大小 / 就绪 / 上传中 / 失败重试，可单个移除），发送后以 `{ type: 'file', receiptId }` 随 `session/prompt` 提交；也支持一次性发送多张图片 / 多个文件。
- **语音输入**：麦克风按钮开始录音（计时 + 取消 / 完成），结束后重采样为 16kHz 单声道 PCM16 WAV，调用 `speech/transcribe` 转写为文字填入输入框，由用户确认后作为普通消息发送；不保存音频，无可用语音插件时优雅提示。
- **模型选择**：输入框参数条「模型」chip → 底部面板列出 `models/catalog` 的分组与模型（名称 / 描述 / 推理强度），支持 deepseek-reasoner 等推理强度步骤（低 / 中 / 高）；选择后调用 `session/selectModel`，从下一轮请求生效；无法选型时（未登录 / 无可用模型）给出明确提示。
- **文件权限**：参数条「权限」chip → 列出 `permissionPresets/catalog` 的预设（只读模式 / 工作区可写 / 完全权限及描述、默认标记），选中调用 `permissionPresets/set` 并实时刷新；保留 `permissions` 投影驱动的显示。
- **对话参数条**：输入框上方显示模型（含推理强度）/ 权限 / 上下文占用百分比（圆环，≥85% 变红）三个 chip，点击分别打开对应面板；输入框下方统计条展示轮次、步骤、速度、总 tokens、缓存命中率。
- **会话信息与统计**（点击统计条打开）：环境（工作目录、Agent 预设、模型）、上下文（已用 / 窗口 / 百分比进度条 + 系统 / 工具 / 消息占比图例）、增量（按轮次显示每轮上下文增长柱状图）、统计网格（轮次、步骤、速度、总 tokens、缓存命中、上下文占用）、子智能体列表（`subagentCatalog`）。
- **历史消息附件展示**：用户消息中的图片显示为真实缩略图（`session/attachment` 按需加载，点击查看大图），文件显示为文件名 + 大小卡片。
- **交互细节**：移动端安全区适配、长按 / 悬停提示、键盘回车发送、录音中禁用发送；设置 / 信息面板为底部抽屉可滚动。

## [2.3.0] - 2026-12-15

全新 **专属移动端界面**（不再把桌面 UI 缩小到手机上）+ DSH 0.3.0 兼容修复：

- **独立移动端 App 页面** `/dsh-mobile/app`：原生 ES 模块实现（`lib/app/app.html / app.css / app.js`，无构建步骤）。
  - 会话列表：今天 / 昨天 / 7 天内 / 更早分组，标题（`session/projections` 异步获取并本地缓存）、时间、工作目录、运行中标记，「全部 / 运行中」筛选，实时搜索（`session/search`），下拉刷新。
  - 对话页：`session/follow` WebSocket 流式输出（文本增量、思考过程折叠、工具调用卡片参数/结果、运行中状态），历史分页「加载更早的消息」，Markdown 渲染与代码块复制，过滤系统注入消息。
  - 发送 / 停止（`session/cancel`）/ 运行中发送自动排队 / 重命名 / 复制会话 ID / 重新连接；新建会话弹层选择最近目录或自定义目录（`session/create`）。
  - 浅色 / 深色 / 跟随系统主题；iOS 安全区适配；手机单栏、平板（≥900px）双栏。
  - 错误结束时显示具体原因（如模型未配置 API Key）。
- **自动分流**：网关对 iPhone / Android 手机根路径 302 到 `/dsh-mobile/app`；`tapIndex` 注入脚本对 iPad / 安卓平板 / 触屏 Mac 同步跳转；`?desktop=1` 或「切换到完整桌面版 ↗」保留桌面版入口。UA 判定加入 iPad。
- **PWA**：manifest `id`/`start_url` 指向 `/dsh-mobile/app`；Service Worker 升级为 v2 缓存（预缓存移动端壳与离线页，离线导航回退到壳）。
- **DSH 0.3.0 兼容**：插件路由显式 `auth: 'anonymous'`（自身设备门禁与管理令牌仍生效）；代理 host 认证 cookie 的 launch token 改由 `webserver/entry-url` 事件获取；门禁页待审批提示改为桌面左侧栏「手机远程访问」。

## [2.2.3] - 2026-11-17

按使用反馈调整移动端设置标签栏：

- 撤销 v2.2.1 的「标签栏自动换行」，恢复为**单行横向滚动**（左右滑动查看「内置插件 / Agent 预设 / 手机远程访问 / Super Code 模式」等全部设置页），保持原有布局习惯。
- 保留 v2.2.2 的 iOS 安全区修复：主屏幕 App 下设置页仍为 fixed + 100dvh，顶部避让状态栏/刘海、底部避让 Home 指示条。
- 已在 390px 视口验证：标签栏单行可滚动（内容宽 967px，超出可左右滑），加模拟 59/34px 安全区后标题、标签栏、内容区均在可视范围内。

## [2.2.2] - 2026-11-17

修复 iPhone「添加到主屏幕」后设置页顶部被状态栏/刘海遮住：

- 现象：iOS standalone PWA 里打开「设置」，顶部「设置」标题与第一行标签（账号与余额 / 通用设置 / 模型）被状态栏盖住，看起来像设置页缺了一截；底部也会露出聊天状态条。
- 原因：设置弹窗是 `position:absolute; inset:0`，相对视口顶部定位，未考虑 `viewport-fit=cover` 下的 `safe-area-inset-top`；且页面滚动位移会把弹窗整体顶出可视区。
- 修复：standalone（主屏幕 App）且 ≤720px 时，设置面板改为 `position:fixed` + `100dvh`，上下用 `env(safe-area-inset-top/bottom)` 留出安全区，内部改为 48px + 标签栏 + 可滚动内容三行；同时固定定位不再受页面滚动影响。
- 已在 390px iPhone 视口 + 模拟 59px/34px 安全区验证：标题、全部 8 个设置标签、内容区均在可视范围内，无横向溢出、无 console 错误。
- 升级方式同前：替换 profile 拷贝后完整退出并重启 DSH 桌面端。

## [2.2.1] - 2026-11-17

修复移动端设置页标签栏被横向裁掉（后面的设置页看不见/点不到）：

- 手机（≤720px）打开「设置」时，顶部设置标签栏原本是单行横向滚动条（`overflow-x:auto`），「内置插件 / Agent 预设 / 手机远程访问 / Super Code 模式」等标签默认在屏幕外，且没有滚动提示，看起来像设置项丢失。
- 现在窄屏下标签栏自动换行（2–3 行，全部标签可见可点），设置弹窗网格行高自适应、内容区仍可滚动；在 390px 宽度 iPhone 视口实测 7 个标签全部落在屏幕内、无横向溢出。
- 修复样式随插件注入（`PWA_STYLE` 与客户端模块 CSS 双份），桌面窗口收窄到 ≤720px 时同样生效；不改动 DSH 核心文件。
- 升级方式同前：替换 profile 拷贝后完整退出并重启 DSH 桌面端。

## [2.2.0] - 2026-11-17

桌面入口移到左侧栏「手机远程访问」菜单，并移除悬浮窗：

- 新增 **左侧栏「手机远程访问」** 菜单项（位于「插件」下方、参与侧边栏面板排序），点击后在右侧主区域打开完整面板；面板内「设备审批」标题旁显示待审批数量红色角标。
- 移除 v2.1 的右下角 📱 悬浮窗（`shell.overlay` 注册），避免遮挡聊天区；**设置 → 手机远程访问** 页保留。
- 左侧栏菜单是 0.2.2-rc.3 客户端插件的 `sidebar.panellist` + `main` 面板注册机制；桌面 App 窗口仍走 `dsh-app://` 内置前端，由内置 boot 加载插件客户端 bundle。
- 修复/注意：客户端 bundle 在**宿主启动时构建并缓存在内存**，替换 profile 拷贝后必须完整退出并重启桌面端才会生效（刷新页面不够）。
- 文档：README 入口说明（v2.2 侧边栏为主入口，设置页为备用，悬浮窗已移除）。

## [2.1.1] - 2026-11-17

桌面面板补上「设备审批」（v2.1.0 只能开关远程，手机端请求无处批准）：

- **设置 → 手机远程访问** 新增「设备审批」区块：待审批设备列表（名称 / 网络类型 / IP）+「批准」「拒绝」按钮；已授权设备折叠列表（全部 / 最多 20 条）+「撤销」「取消授权并删除」。
- 面板读取状态时带上 `x-dshm-admin-token`（本机回环直连时 /state 才会返回设备列表），批准后自动刷新，手机端约 3 秒内自动进入。
- 右下角 📱 悬浮按钮新增**待审批数量红色角标**（无需打开面板就知道有设备在等批准）。
- 文档：README 更新桌面入口说明（含设备审批与角标）。
- 升级：替换 profile 拷贝后**再重启一次 DSH 桌面端**（客户端 bundle 在启动时构建并缓存在内存中，不能靠刷新页面更新）。

## [2.1.0] - 2026-11-17

桌面端 App 内置「手机远程访问」入口（适配 DSH 0.2.x 桌面壳）：

- **问题**：DSH 0.2.x 桌面 App 的主窗口改为加载 `dsh-app://app/` 内置前端（来自 app.asar 内的 dsh-web-frontend/dist），不再请求 HTTP 首页，因此旧版靠 `tapIndex` 注入的 📱 面板在桌面窗口里不出现（浏览器 Web 界面仍正常）。
- **修复**：新增插件自带的 **Client 模块** `lib/client.js`（`package.json` 增加 `dsh.client` 与 `exports["./client"]`）：
  - **设置 → 手机远程访问**（`settings.section`）：完整面板，显示 Tailscale 状态 / 本机域名 / 100.x 地址 / 远程地址与二维码，一键开启、关闭远程访问，启动 Tailscale，复制链接；
  - **右下角 📱 悬浮按钮**（`shell.overlay`，仅桌面壳显示）：点击弹出同一个面板；
  - 面板直接调用既有 `/dsh-mobile/api/state` 与 `/dsh-mobile/api/admin`（沿用本机 token 校验），无需新 API；
  - 浏览器 Web 界面由 boot.js 接管，boot.js 会设置 `__dshmBootPanel`，客户端模块据此隐藏悬浮按钮，避免出现两个 📱。
  - 重启 DSH 后服务（`tailscale serve`）已配置但网关进程未启动时，面板显示「已就绪，网关未运行」并提供「启动远程访问」按钮一键恢复（v2.0 重启后的常见场景）。
- **兼容性**：Host 侧 API、PWA、Tailscale 远程访问、设备审批逻辑均不变；旧版 DSH（0.1.x / rc.6）仍走 boot.js 注入，不受影响。
- **升级**：插件版本号变为 2.1.0，desktop profile 需要重新安装/刷新拷贝（`dsh plugin --profile desktop remove dsh-mobile-access` + `add "file:<仓库路径>"`，或用 `plugin_manager`），然后**重启 DSH 桌面端**。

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
