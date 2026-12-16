<div align="center">

# 📱 dsh-mobile-access

**DeepSeek Harness 移动端访问插件 · v2.11.0**

让手机 / 平板通过局域网、VPN **或 Tailscale 加密隧道**访问 DeepSeek Harness Web GUI，并可**添加到主屏幕当作独立 App 全屏使用**（PWA），桌面端 App 内还内置了**左侧栏「手机远程访问」面板（在「插件」下方）与设置页入口**；内置 **PC 端审批门禁**、**LAN / VPN / 公网自动识别** 与 **网络模式切换**。

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![dsh-plugin](https://img.shields.io/badge/topic-dsh--plugin-brightgreen)](https://github.com/topics/dsh-plugin)
[![GitHub repo size](https://img.shields.io/github/repo-size/TongaiLinC/dsh-mobile-access)](https://github.com/TongaiLinC/dsh-mobile-access)
[![中文](https://img.shields.io/badge/%E4%B8%AD%E6%96%87-README-blue.svg)](README.md)
[![English](https://img.shields.io/badge/English-README--en-blue.svg)](README.en.md)

**🌐 语言 / Language：[中文](README.md) · [English](README.en.md)**

</div>

---

DeepSeek Harness 的 Web 服务器出于安全设计只绑定 `127.0.0.1`，且官方禁止 `--host 0.0.0.0`。本插件通过插件运行时（`webServer` + `subprocess`）实现：PC 端一键启动**网关代理**（监听 `0.0.0.0:<端口>`），手机扫码即可访问；首次访问必须由 PC 端批准，防止未授权设备接入。

## 📑 目录

- [✦ 功能特性](#功能特性)
- [✦ 开始使用（安装）](#开始使用安装)
- [✦ 快速上手](#快速上手)
- [✦ 远程访问：出差不带电脑（Tailscale + PWA App）](#远程访问出差不带电脑tailscale--pwa-app)
- [✦ PWA 安装式 App（技术说明）](#pwa-安装式-app技术说明)
- [✦ 工作原理](#工作原理)
- [✦ 常见问题](#常见问题)
- [✦ 三方插件适配](#三方插件适配)
- [✦ 文档](#文档)
- [✦ License](#license)

---

## 功能特性

- ✅ **PC 端审批门禁**：手机设备首次访问必须由 PC 端批准后才能使用；支持批准 / 拒绝 / 撤销 / 恢复 / 删除 / **取消授权并删除**（撤销 + 清记录一步到位）
- ✅ **桌面端内置面板（v2.1 / v2.2）**：DSH 0.2.x 桌面 App 的窗口不再加载 HTTP index（改用 `dsh-app://` 内置前端），v2.1 新增 `dsh.client` 客户端模块，v2.2 起入口为**左侧栏「手机远程访问」**（位于「插件」下方，点击在右侧主区域打开完整页面），另保留 **设置 → 手机远程访问**；状态、二维码、开启/关闭远程访问、启动 Tailscale、**设备审批**（含待审批数量角标）都在 App 里点；v2.2 已移除原来的右下角 📱 悬浮窗。浏览器 Web 界面仍由 boot.js 面板提供，两者不会重复
- ✅ **PWA 安装式 App（v2.0）**：手机 / 平板「添加到主屏幕」后全屏无地址栏，专属图标 + iOS 启动图 + 离线兜底页；无需上架应用商店，iPhone / iPad / 安卓通用
- ✅ **Tailscale 一键远程访问（v2.0）**：PC 面板点「开启远程访问」自动启动网关并执行 `tailscale serve`，生成 `https://<机器名>.ts.net/` 地址与二维码；手机装 Tailscale 登录同一账号即可在任意网络（出差 / 4G / 酒店 Wi-Fi）访问，不向公网暴露端口，HTTPS 证书自动签发
- ✅ **局域网 / VPN / 公网自动识别**：按访问来源自动分类（LAN / VPN / 公网直连），网络环境变化时手机端弹窗询问是否切换
- ✅ **外网安全访问**：公网直连会提示改用 Tailscale / ZeroTier；可开启「禁止公网直连」策略强制走 VPN
- ✅ **手机扫码直达**：PC 面板内嵌二维码（纯 JS 生成的 QR，无任何外部依赖），扫码即访问
- ✅ **实时状态同步**：PC 端「当前会话」自动同步到手机端，两边打开同一个工作区
- ✅ **WebSocket 实时转发**：网关代理完整转发 `/api/events.mux`、`/api/events.host` 两条 WebSocket 通道，消息实时到达，无需手动刷新
- ✅ **主题自适应**：全部颜色走 DSH 主题 token（`--dsw-alias-*`），自动适配浅色 / 深色主题与第三方皮肤（如 dsh-deep-whale）
- ✅ **移动端 UI 适配**：输入栏工具区与操作区自动分行、设置模态全屏化、皮肤角色层避让、字体按手机屏幕优化；**手机设置页标签栏保持单行横向滚动**（不换行，左右滑动可达全部设置页）；**iOS 主屏幕 App 下设置页自动避让刘海/状态栏与 Home 指示条**（v2.2.2）
- ✅ **状态持久化**：设备、策略、模式选择保存到 `$DSH_HOME/dsh-mobile/state.json`，重启后不丢失

---

## 开始使用（安装）

> 本插件是**静态 cordis 插件包**，随 DSH 启动自动加载，与官方插件（如 dsh-balance-plugin）相同的安装方式。

### 方式一：`dsh plugin` 命令

```bash
# 本地目录安装（开发）
dsh plugin --profile web add dsh-mobile-access

# 或从 GitHub 安装（锁定发布版本）
dsh plugin --profile web add dsh-mobile-access@github:TongaiLinC/dsh-mobile-access#v2.11.0
```

> **桌面版（DeepSeek Harness Desktop）**：profile 名为 `desktop`，安装后**重启桌面端**生效：
>
> ```bash
> dsh plugin --profile desktop add dsh-mobile-access
> # 本地开发：dsh plugin --profile desktop add "file:D:/path/to/dsh-mobile-access"
> ```
>
> 更新源目录代码后：若只改文件未改版本号，pnpm 可能复用旧拷贝——请重新执行一次 `dsh plugin --profile <name> add "file:<路径>"`（或先 `remove` 再 `add`）；发布新版本号时在 profile 目录 `pnpm install` 即可刷新。（pnpm 对 `file:` 依赖采用拷贝布局，不会自动跟随源目录改动）

### 方式二：手动编辑 profile（与现有插件一致）

编辑 `$DSH_HOME/profiles/web/package.json`：

```jsonc
{
  "dsh": { "profile": { "bundles": [ /* ... 已有 bundle ... */ "dsh-mobile-access" ] } },
  "dependencies": {
    // 本地开发：link 到仓库目录；正式安装用 GitHub 地址
    "dsh-mobile-access": "github:TongaiLinC/dsh-mobile-access"
  }
}
```

然后在 profile 目录执行 `pnpm install`（或 `npm install`），**重启 DSH**。启动后 PC 页面右下角出现蓝色「📱」悬浮按钮即生效。

> ✅ 正式安装后**无需每次重启重新部署**（与动态版不同）；设备与策略数据仍保存在 `$DSH_HOME/dsh-mobile/state.json`，与动态版共用，不会丢失。

### 方式三：动态版（开发 / 临时使用）

把 `dsh-mobile-access.js` 的内容作为 `code.host` 在 Web GUI 会话中用 `cordis_define` + `cordis_run` 运行。动态版是**进程级**的，DSH 重启后需重新部署；适合快速迭代调试，正式使用建议用方式一 / 二。

### 环境要求

- DeepSeek Harness（Web GUI 版 / Desktop 版），使用 Cordis 插件体系
- 运行 DSH 的 PC 与本机网络环境（Windows / macOS / Linux 均可，地址枚举自动适配）
- 手机与 PC 处于同一局域网（局域网访问），或两端安装 Tailscale / ZeroTier（VPN 访问）；出差远程访问推荐 Tailscale（v2.0 支持一键 `tailscale serve`）
- Windows 用户：防火墙需放行网关端口（默认 `3081`，TCP 入站；仅局域网访问需要，Tailscale 远程访问走本机回环转发）

### 开发环境

本插件使用 DeepSeek Harness 的**创造模式**开发：

- 主要模型：`deepseek-v4-flash`（Max 模式）
- 辅助模型：`deepseek-v4-pro`（Max 模式）

移动端适配均通过 Playwright 真实浏览器（iPhone / 安卓视口）断言验证。v2.0 起仓库内置可重复 E2E：

```bash
# 需要 Node 20+、system Chrome；首次会自动安装 playwright-core 到 .e2e/
node tests/e2e.mjs                 # 基线：PC/手机视口、门禁、代理、注入
E2E_V2=1 node tests/e2e.mjs        # 追加 PWA / 远程访问只读断言
E2E_V2=1 E2E_REMOTE_TS=1 node tests/e2e.mjs   # 追加 tailscale serve 真实开关链路（会临时改动并恢复本机 serve 配置）
```

---

## 快速上手

### 1. PC 端：启动网关

点击右下角「📱」打开「移动端访问」面板：

1. 点击 **「启动网关」**（监听 `0.0.0.0:3081`，可改端口）；
2. 面板会生成**二维码**（局域网地址）；
3. Windows 首次使用时防火墙会弹窗，请允许 node 在专用网络入站。

### 2. 手机端：扫码访问

- 手机连接同一 Wi-Fi，用相机 / 微信扫二维码即可打开 GUI；
- 或手动在浏览器输入 `http://<PC局域网IP>:3081`（面板中可复制）。

### 3. 首次访问审批

- 手机首次访问会进入**门禁页**（等待批准），或加载后全屏门禁遮罩；
- 给设备起名后提交申请；
- PC 面板「设备审批」区出现待审批设备 → 点击 **「批准」**；
- 手机端约 3 秒内自动放行进入 GUI。

### 4. 网络模式切换

- 手机端顶部状态栏居中显示**模式徽章**：`局域网` / `VPN` / `公网直连`，点击可查看提示；
- 检测到访问方式变化（如从 Wi-Fi 切到流量）时自动弹窗询问是否切换；
- 公网直连时建议连接 Tailscale / ZeroTier 后切换到 VPN 地址（面板「VPN 地址」区可复制）。

### 5. 设备管理（PC 面板）

| 状态 | 可执行操作 |
|---|---|
| 待审批 | 批准 / 拒绝 |
| 已批准 | 撤销（保留记录）/ 取消授权并删除（撤销 + 删除记录，需确认） |
| 已拒绝 / 已撤销 | 恢复 / 删除记录 |

### 6. 安全策略（PC 面板）

- **禁止公网直连**：开启后，公网来源的设备一律拦截，必须经 VPN 访问；
- **网关端口**：修改后点「保存策略」生效。

### 7. 桌面端 App 内的入口（DSH 0.2.x）

> v2.1 新增、v2.2 改为侧边栏入口。DSH 0.2.x 桌面 App 的窗口改用 `dsh-app://` 加载内置前端，不再经过插件的 index 注入，所以旧版只在浏览器里出现的 📱 面板在桌面窗口里看不到。v2.1 增加了插件自带的 Client 模块，桌面 App 内直接可用：

- **入口（推荐）**：左侧栏 **「手机远程访问」** —— 位于「插件」下方，点击后右侧主区域打开完整页面：Tailscale 状态、远程地址与二维码、开启/关闭远程访问、启动 Tailscale、复制链接，以及 **设备审批**（待审批设备列表 + 批准/拒绝、已授权设备的撤销/删除）。有设备待审批时左侧菜单条目显示红色数量角标；
- **备用入口**：**设置 → 手机远程访问** —— 同一块面板（v2.1 起的入口保留）；
- v2.2 已移除右下角 📱 悬浮窗（按侧边栏菜单统一入口）；
- 装好后需要**重启一次 DSH 桌面端**（Client 模块在启动时加载）；
- 浏览器 Web 界面（`http://127.0.0.1:<port>`）仍显示原来的 📱 面板，两者逻辑一致、不会重复出现。

---

## 远程访问：出差不带电脑（Tailscale + PWA App）

> v2.0 新增。原理：手机和 PC 都登录同一个 Tailscale 账号（WireGuard 加密隧道），PC 端执行 `tailscale serve --bg <网关端口>` 把本机网关代理发布成 `https://<机器名>.<tailnet>.ts.net/`——只有你账号内的设备能访问，不向公网暴露端口，TLS 证书自动签发。

### 1. 一次性准备（PC + 手机各装一次）

1. PC 安装 [Tailscale](https://tailscale.com/download) 并登录（Windows 托盘图标显示「已连接」即正常）；
2. 手机 / 平板安装 Tailscale（App Store / 应用商店搜索 Tailscale），登录**同一账号**；
3. PC 端面板「远程访问」卡片显示 **Tailscale 已连接**（含机器名与 `100.x` 地址）。

### 2. PC 端：一键开启远程访问

打开左侧栏「手机远程访问」（或 **设置 → 手机远程访问**）：

1. 点 **「开启远程访问」**——自动启动网关 + `tailscale serve`，成功后显示 `https://<机器名>.ts.net/` 与二维码；
2. 状态持久化（`autoRemote`），DSH 下次启动自动恢复；
3. 点 **「关闭远程访问」** 执行 `tailscale serve reset`，远程入口立即失效。

> 未登录 / 未启动 Tailscale 时，面板会显示「启动 Tailscale」按钮，点击后自动拉起客户端并轮询状态（Windows 上托盘程序未运行时 `tailscale up/login` 会静默失败，插件已处理）。

### 3. 手机 / 平板：打开并安装成 App

1. 手机浏览器打开面板上的 `https://…ts.net/` 地址（或扫码）；
2. 首次访问走门禁：PC 面板「设备审批」点 **「批准」**（约 3 秒内放行）；
3. **安装到主屏幕**：
   - **iPhone / iPad（Safari）**：底部分享按钮 → 下滑选择「添加到主屏幕」→「添加」；
   - **安卓（Chrome / Edge）**：右上角菜单 →「安装应用」/「添加到主屏幕」；
4. 桌面出现 **DSH** 图标，点开即全屏使用（独立窗口、无地址栏、专属启动图），直接进入**专属移动端界面** `/dsh-mobile/app`。

### 4. 出差时怎么用

- 手机 4G / 5G、酒店 Wi-Fi 均可（Tailscale 走加密隧道，**不需要公网 IP / 端口映射 / DDNS**）；
- PC 保持开机 + DSH 运行 + Tailscale 已连接即可；手机断网重连后自动恢复；
- 电脑未开机 / Tailscale 断开时，PWA 显示**离线页**（列出检查项），不会白屏。

### 5. 卸载 / 换设备

- 主屏幕图标长按删除即可（不影响桌面端插件）；
- 换手机后旧设备仍在「设备审批」列表：点「撤销」或「取消授权并删除」；
- 关闭远程访问：PC 面板「关闭远程访问」，或命令行 `tailscale serve reset`。

---

## 📱 专属移动端界面（v2.3.0 新增）

手机 / 平板不再加载整页桌面 UI，而是进入**独立设计的移动端 App 页面** `/dsh-mobile/app`（原生移动交互，不是桌面版的缩放）：

- **自动进入**：iPhone / Android 手机访问网关根地址时由网关 302 到 `/dsh-mobile/app`；iPad / 安卓平板由页面注入脚本检测触屏设备后同步跳转（不闪桌面 UI）。地址后加 `?desktop=1` 或移动端底部「切换到完整桌面版 ↗」可随时回到完整桌面版。
- **会话列表**：支持三种分类方式（按日期：今天 / 昨天 / 7 天内 / 更早；按使用次数：常用 · 5 轮及以上 / 偶尔使用 · 1–4 轮 / 尚未使用 / 尚未统计，显示每个会话「对话 N 轮」；按工作区：电脑端样式按工作目录分组、可折叠）；显示标题（`session/projections` 异步取，缓存到本地）、最近活动时间、工作目录、运行中标记；每 4 秒自动刷新会话与运行状态（返回列表或回到前台时立即刷新，无需手动点刷新），支持实时搜索（会话标题 + 消息全文 `session/search`）和「全部 / 运行中」筛选。
- **对话页**：`session/follow` WebSocket 实时流式输出（文本打字机、思考过程折叠、工具调用卡片含参数/结果/耗时态），历史消息按需分页「加载更早的消息」，Markdown 渲染（标题/列表/表格/代码块一键复制），消息来源过滤（只显示用户真正输入的消息，过滤系统注入提示词）。
- **输入与操作**：移动端原生输入框（自动增高、Enter 发送、Shift+Enter 换行）、发送 / 运行中「停止」（`session/cancel`）、运行中发送自动排队、重命名、复制会话 ID、重新连接、切回桌面版；新建会话弹层选择最近工作目录或输入自定义目录（`session/create`）。
- **体验**：浅色 / 深色 / 跟随系统三态主题；iOS 刘海与 Home 条安全区适配；手机单栏（列表 ↔ 对话），平板 / 宽屏（≥900px）双栏；PWA manifest 的 `start_url` 指向 `/dsh-mobile/app`，安装后主屏幕图标直接打开移动端界面。
- **兼容 DSH 0.3.0**：修复 0.3.0 起 webServer 路由默认 `auth: 'required'` 导致的 401：插件两条路由显式 `auth: 'anonymous'` 并继续由自身设备审批/管理令牌门禁保护；代理的 host 认证 cookie 通过 `webserver/entry-url` 事件取得 launch token 换取。
- **实现位置**：`lib/app/app.html`、`lib/app/app.css`、`lib/app/app.js`（纯原生 ES 模块，无构建步骤）；`lib/index.js` 提供 `/dsh-mobile/app`、`app.css`、`app.js` 静态服务与 UA 分流。
- **v2.4.0 新增对话能力**：
  - **上传附件 / 图片**：输入框左侧回形针按钮，选择任意文件或图片（可多选）；上传走 DSH 原生 `POST /api/session/uploadFileBinary`，输入框上方显示附件条（缩略图 / 文件名 / 大小 / 状态 / 移除），发送时以 receipt 随 `session/prompt` 提交。
  - **语音输入**：点击麦克风开始录音（计时、可取消 / 完成），结束后转 16kHz 单声道 PCM16 WAV 调 `speech/transcribe`（需电脑端装有语音输入插件 / 已登录）转写为文本填入输入框，确认后作为普通消息发送。
  - **模型选择**：参数条「模型」chip 打开底部面板，列出 `models/catalog` 模型及推理强度（如低 / 中 / 高），通过 `session/selectModel` 切换。
  - **文件权限**：参数条「权限」chip 打开面板，列出 `permissionPresets/catalog`（只读模式 / 工作区可写 / 完全权限及说明），通过 `permissionPresets/set` 切换。
  - **对话参数与统计**：输入框上方三个 chip（模型 · 权限 · 上下文百分比），下方统计条（轮次 · 步骤 · 速度 · 总 tokens · 缓存命中）；点击统计条打开「会话信息与统计」抽屉：环境、上下文占用条与系统/工具/消息图例、按轮次增量柱状图、统计网格、子智能体列表。
- **v2.5.0 新增：界面优化 + 设置与插件管理**：
  - **分段导航**：列表顶部新增「会话 / 插件 / 设置」分段导航；会话列表升级为卡片流（图标、标题、时间、来源目录、运行中标记、分组标题），视觉更轻、层级更清晰，浅色 / 深色主题同步适配。
  - **设置页**（由移动端直接读写电脑端 DSH 设置，通过 `settings/describe` 与 `settings/update`，修改即时保存在电脑端并生效）：外观（主题三态、界面字号 / 代码字号 / 终端字号步进器）、对话（工作步骤展示密度、折叠时机、折叠后显示、性能用量、链接打开方式、忙碌时回车、并发上传数）、默认模型（选择 provider/model/推理强度，写入 `agent-default-model`）、默认文件权限预设（`permission`）、默认 Agent 预设、语音识别服务与语言（`speech-to-text`）、子智能体深度与并发数、单轮并行工具数、最近工作区数量、允许桌面控制（CUA）等布尔开关、账号与用量（登录状态 + 查询用量 / 前往充值外链）、设置文件是否可写提示。高级设置折叠展示。
  - **插件页**（通过 `pluginManager/listBundles` 读取真实插件状态）：搜索（按名称 / 标题 / 描述 / 模块名）、筛选（全部 / 已启用 / 已停用）、分组（已安装插件 / 随附模块 / 内置组件 / 可安装）、统计「x / y 个已启用」；卡片显示标题、版本、官方标签、描述、模块数，开关直接调用 `pluginManager/setBundleEnabled`（已安装插件与随附可选模块都可开关，返回 applied / restart-required 时给出对应提示）；卡片点击打开详情抽屉（描述、状态、版本、安装位置、来源、包含模块与说明、官方文档），支持刷新与错误重试。
  - **正确的写操作语义**：随附（optional）模块即使 `installed:false` 也允许启用 / 停用；「可安装」项提示需在电脑端安装新包；设置写入带 revision 冲突检查。
- **v2.6.0 新增：体验修复 + 插件能力接入**：
  - **iOS 输入框高度修复**：以 `visualViewport.height` / `innerHeight` 同步真实可视高度到 `--app-h`，解决 iOS 26 standalone PWA 下 `100dvh` 不含底部安全区导致输入框悬空；键盘弹出时同步收缩。
  - **标题清晰**：对话顶栏去掉 iOS 会模糊子元素的 `backdrop-filter`，改用实色背景。
  - **流式输出增量渲染**：思考过程与工具调用卡片只建一次 DOM，后续仅更新文字/参数/状态；流式期间不再重建 `<details>`，用户收起的折叠不会被重新展开，也不会每帧重放动画。
  - **设计台预览**：会话「更多」菜单 →「设计台预览」，读取本会话设计稿屏幕列表与自包含 HTML，在沙盒 iframe 内查看，支持多屏切换、刷新与错误提示。
  - **插件扩展设置**：设置页按 schema 渲染第三方插件自己的设置分组（开关 / 数字 / 文本 / 下拉 / 多行列表等），保存即写入电脑端并保持展开；自动排除内置命名空间与凭据引用字段，避免误改核心配置。
- **v2.7.0 新增：会话列表分类与模型协作设置**：
  - **自动刷新**：会话列表每 4 秒自动拉取最新状态（运行中计数与卡片徽标实时变化），从对话返回列表、切回前台时立即刷新，仍保留手动刷新按钮。
  - **三种分类方式**：列表筛选行新增分类按钮并记住选择——按日期、按使用次数（按累计对话轮次分桶：常用 · 5 轮及以上 / 偶尔使用 · 1–4 轮 / 尚未使用 / 尚未统计，行内显示「对话 N 轮」）、按工作区（电脑端样式，按工作目录分组，可折叠，头部显示目录 / 运行数 / 会话数）。
  - **模型与推理等级**：点模型芯片后先选模型、再在下一步选择思考程度（关闭思考 / 低 / 中 / 高 / 很高 / 最高 / 默认，按电脑端规则对 DeepSeek 账号与官方路由隐藏「关闭思考」）；参数条芯片同时显示当前模型与等级，应用后调用 `session/selectModel` 从下一条消息生效。
  - **智能体团队协作**：模型面板底部新增「智能体团队协作」开关（`agentTeams/setEnabled`）；已使用过模型的会话关闭团队时弹出二次确认（提示可能影响缓存复用与 token 开销），子智能体会话自动隐藏该开关。
- **v2.8.0 新增：工具整轮折叠、键盘布局、模型面板简化与插件适配**：
  - **工具步骤整轮折叠**：每个已结束的回答轮次折叠为一行（「已完成，用时 X」/「处理失败」/「已停止」及工具调用数量），展开后查看本轮全部工具调用与结果、思考过程与中间回复；运行中实时显示「正在思考… / 正在调用工具（已调用 N 个）」；手动展开 / 收起状态在重绘与历史加载后保持，运行中插话按轮次正确切分。
  - **输入框键盘布局**：手机键盘弹出时隐藏统计条与快捷键提示，只保留输入框并贴住可视区域底部；键盘收起后恢复；iPad / 横屏保持原布局。
  - **模型面板简化**：点模型即切换（不再两步向导）；思考强度改为一行药丸按钮一键切换；修复多语言角标显示错误；「智能体团队协作」开关移入会话「更多」菜单。
  - **用量与洞察卡片**：设置页顶部实时展示「OpenCode Go 用量」（5 小时 / 每周 / 每月窗口与重置倒计时、月度额度、Zen 计费提示、当前会话消耗、刷新按钮与升级 / 控制台入口）和「上下文洞察」（会话数、总 Token、轮次、预估成本、缓存命中率、计费会话，8 类上下文构成堆叠条与图例、统计窗口说明、刷新按钮）。
  - **官方与插件配置**：按电脑端 schema 将外观、对话、模型与权限、语音输入、高级设置以及官方配置（web、web-deepseek-api、会话日志、子智能体模型选择、系统提示词、PowerShell 沙箱、MCP 连接器只读列表）和插件设置（OpenCode 补丁、Fast 模式、上下文洞察、Timeline 任务树等）渲染为中文卡片；第三方插件设置动态渲染开关 / 数字 / 文本 / 多行 / 下拉 / 数字列表并翻译英文选项；保存后保持展开，高级字段默认折叠。
- **v2.9.0 新增：思考翻译适配（官方「思考翻译」实验插件）**：
  - **思考过程译文**：移动端接管思考块的渲染，通过电脑端同源的 `cotTranslation/limits` / `cotTranslation/translate` 把思考内容按段落逐段翻译并替换显示；未展开的思考块不请求、不翻译，展开即译；译文按「服务 + 目标语言 + 原文」缓存复用。
  - **查看原文**：每个已翻译的思考块底部提供「查看原文 / 查看译文」切换，切换只走本地缓存不重复请求；实时流的思考块随输出增量翻译，未完成的段落等换行后再译，避免切碎单词。
  - **失败降级**：服务限流或不可用时保留原文并提示「翻译暂不可用，已显示原文」，提供「重试」按钮；不可用的服务给出明确提示。
  - **设置卡片**：设置页「插件设置」内渲染「思考翻译」卡片（翻译服务下拉、目标语言），服务选项本地化并标注当前可用 / 付费说明；保存调用 `settings/update` 即时生效并刷新可用服务，目标语言在本地校验为 `auto` 或语言代码。
- **v2.10.0 新增：排队消息列表（回复运行中排队的消息）**：
  - **队列展示**：回复运行中时输入区上方显示「排队消息」卡片（计数 + 每条文本 / 图片缩略图 / 文件名称与大小），多条可折叠 / 展开，折叠时提示等待当前回复结束；编辑或操作进行中锁定折叠。
  - **队列操作**：纯文本消息可「编辑」（内联文本框，保存 / 取消，Ctrl+Enter 保存、Esc 取消）、「删除」、「插话发送」（仅运行中可用）；含图片或文件的消息不可编辑并说明原因；子智能体会话按电脑端规则隐藏操作。
  - **发送回显与失败处理**：排队发送后立即出现「发送中…」行，进入 `inbox` 后切换为真实排队行不重复；已开始发送的条目操作失败时给出对应提示，未保存的编辑内容自动放回输入框。
- **v2.11.0 新增：品牌标识「月轮海窗」（鲸鱼娘 PWA 图标与启动图）**：
  - **新图标与启动图**：深海蓝渐变底 + 月白圆窗托出鲸鱼娘，保留右上三弧信号与左上奶油星芒；`lib/assets/generate.py` 重写为 3× 超采样生成器，一次产出 6 个图标、6 张 iOS 启动图与总览图，`--check` 校验齐全；应用内启动页、顶栏、欢迎页自动改用新图标。
  - **小尺寸与自适应**：maskable 图标主体缩小到 0.74 倍并落在 80% 安全圆内；favicon 16–32px 另绘透明圆角方块 + 简化白鲸剪影；应用图标统一 23% 圆角。
  - **展示板与授权**：新增 `design/logo/logo.html` 品牌展示板（概念、多尺寸浅/深底、遮罩预览、favicon 模拟、品牌组合、启动图样机与色板）；角色素材来自 `fornarwhal/deepseek-whale-girl-icon`，图像及改编图标 / 启动图按 CC BY-NC-SA 4.0（署名、非商用、相同方式共享）发布，详见 `lib/assets/NOTICE-whale-girl.md`；代码仍为 MIT。

---

## PWA 安装式 App（技术说明）

- `GET /dsh-mobile/manifest.webmanifest`：Web App Manifest（`display: standalone`，192/512 + maskable 图标）；
- `GET /dsh-mobile/sw.js`：Service Worker（scope `/`），预缓存移动端应用壳（`/dsh-mobile/app`、`app.css`、`app.js`）与离线页/图标；不缓存 DSH 桌面 bundle 与会话数据，离线导航时回退到缓存的移动端壳或离线页；
- `GET /dsh-mobile/offline.html`：断网 / 电脑未开机时的离线页；
- `GET /dsh-mobile/assets/*`：图标与 iOS 启动图（白名单读取 `lib/assets/`，无路径穿越）；
- `tapIndex` 注入 manifest、`theme-color`、`apple-mobile-web-app-*`、iOS 启动图与 `viewport-fit=cover`（全屏模式安全区）；
- 安装引导横幅：Android 用 `beforeinstallprompt` 原生安装，iOS 用「分享 → 添加到主屏幕」步骤弹层；选择「以后再说」后 7 天内不再打扰。

---

### 仓库结构

```
dsh-mobile-access/                  # 本仓库即一个可安装的 DSH 插件包（npm 包结构）
├── package.json                    # 包清单：dsh.bundle.patch 指向 cordis.patch.yml
├── cordis.patch.yml                # 组合补丁：向 profile 插入插件行
├── lib/index.js                    # Host 插件本体（静态 cordis 插件，ESM）
├── lib/client.js                   # Client 模块（v2.1 起；v2.2 改为侧边栏页面）：桌面/Web 壳内的「手机远程访问」面板
├── lib/pwa.js                      # PWA 资源（manifest / Service Worker / 离线页 / <head> 注入 / 安装引导样式）
├── lib/app/                        # v2.3.0 专属移动端界面（app.html / app.css / app.js，原生 ES 模块）
├── lib/assets/                     # PWA 图标与 iOS 启动图（「月轮海窗」鲸鱼娘品牌标识 v3；PNG + generate.py 可复现 + NOTICE 署名与授权）
├── dsh-mobile-access.js            # 动态版源码（code.host 函数体；仍为 v1.0.5 功能）
├── tests/                          # E2E 测试（Playwright + 系统 Chrome + 隔离 DSH 实例）
├── README.md / README.en.md        # 中英双语说明
└── CHANGELOG.md                    # 版本更新记录
```

---

## 工作原理

```
手机 / 平板 ──┬─> http://<LAN-IP>:3081（局域网网关代理, 0.0.0.0）
              └─> https://<机器名>.ts.net/（Tailscale serve, 443，仅同 tailnet 可达）
                        │  gate 裁决（x-dshm-real-ip / x-dshm-forwarded-host 仅信任回环来源）
                        │  未批准设备 → 302 门禁页；已批准设备 → 转发
                        ▼
                  127.0.0.1:3081 网关代理 ──> 127.0.0.1:3080 主服务器（Host 改写为 127.0.0.1 通过 /api 信任围栏）
                        │  注入 boot.js（PC 面板 / 手机门禁 / 安装引导 / 模式弹窗 / 徽章 / QR）
                        │  /dsh-mobile/{manifest.webmanifest,sw.js,offline.html,assets/*} 提供 PWA
                        ▼
                  状态持久化 $DSH_HOME/dsh-mobile/state.json
```

关键机制：

- `webServer.tapIndex` 向每个 GUI 页面注入 `/dsh-mobile/api/boot.js`（PC 面板、手机门禁、模式弹窗、二维码、PWA 安装引导），并在 `<head>` 注入 `crypto.randomUUID` 补丁（手机经 `http://<IP>` 访问属非安全上下文，产品多处 UI 依赖该 API，缺失会崩溃）与 PWA `<head>`（manifest / 图标 / 启动图 / 主题色 / `viewport-fit=cover`）；
- `webServer.register` 提供 `/dsh-mobile/api/*` 接口、`/dsh-mobile/gate.html` 门禁页与 PWA 静态资源；
- `subprocess` 派生 node 网关代理进程，转发 HTTP 与 WebSocket（含 101 升级握手）；同时调用 `tailscale status/serve` CLI 实现一键远程访问；
- 设备审批、策略、模式选择、远程访问开关（`autoRemote`）通过 `fs` 持久化。

---

## 安全模型（v2.0）

管理权限与设备类型**彻底解耦**——设备判定只影响界面展示，**权限由 token 决定**。

### 管理身份：token 认证（PC 本机唯一）
- 首次运行生成 128 位随机 `adminToken`（存 `state.json`）；
- `adminToken` **仅在「本机回环直连 + 非代理转发 + Host 指向 127.0.0.1/localhost」** 的 `/state` 响应中返回——**只有 PC 本机浏览器拿得到**；
- 管理接口（批准/撤销/策略/网关）校验 `x-dshm-admin-token` + Host 回环；
- 旧版公开 `x-dshm-admin: 1` 头已废弃（任何局域网设备都能伪造它，曾使审批门禁形同虚设）。

### 边界防护
- **DNS rebinding**：管理接口/Token 返回均校验 Host 必须为回环，恶意域名解析到 `127.0.0.1` 的请求直接 403；autoApprove 同步加「非代理转发 + Host 回环」条件，封堵恶意网页自注册自批准；
- **代理来源标记**：网关给所有转发请求打 `x-dshm-proxied: 1`（仅回环对端可信），据此区分「本机直连（管理资格）」与「经代理（只读）」；
- **平板「电脑模式」降级只读**：即使经代理显示管理面板，也拿不到 token，只能查看（管理按钮隐藏）。

### 防刷与策略
- `register` 按来源 IP 限速（5 次/分钟）+ 设备总数上限 200；
- 「禁止公网直连」开启时为**服务端强制**（公网来源注册直接 403），客户端「仍然继续」仅影响本机页面展示。

### rc.6 浏览器认证适配
- DSH `0.1.0-rc.6` 起对 index 请求做 `?token` 换 cookie 认证。网关代理自动用 `connection.authenticatedUrl()` 取当前进程 token、预取认证 cookie 并在转发时携带——**手机扫码（无 token）可直接进入 GUI**，无需知道 token。

### 远程访问（v2.0）边界
- `tailscale serve` 只在你的 tailnet 内发布（受 Tailscale ACL 约束），**不监听公网、无入站端口**；TLS 证书由 Tailscale 自动签发；
- 远程入口为 HTTPS 安全上下文，PWA / Service Worker / 启动图 / 安全区均可正常使用；
- 远程访问开关与策略仍走**本机 token 管理接口**（`adminAllowed`：token + Host 回环 + 非 wan），手机 / 平板即使已批准也无法自行开启、关闭或改端口；
- `/dsh-mobile/*` 下的 PWA 静态资源不设门禁（图标、manifest、离线页不含敏感信息；门禁页本身也可「添加到主屏幕」），**DSH 本体与 `/api/*` 仍需设备审批**；
- `autoRemote` 只保存布尔开关，不保存任何密钥；Tailscale 认证由 Tailscale 客户端负责。

### 已知风险与建议
- **HTTP 明文**：网关链路无 TLS，cookie（`dshm_dev`）与对话内容可被局域网嗅探——**强烈建议通过 Tailscale / ZeroTier（WireGuard 层加密）访问**；
- **产品回环信任泛化**：代理把所有经门禁的请求伪装成回环，产品 `/api` 对回环的任何信任被泛化到已批准设备——这是架构固有属性，新增敏感接口时需评估；
- 设备审批记录 `state.json` 为明文 JSON，请勿放入敏感信息。

---

## 常见问题

**Q：手机打不开 `http://<IP>:3081`？**
检查：PC 与手机是否同一局域网；网关是否在运行（面板可见）；Windows 防火墙是否放行端口（可在「Windows 安全中心 → 防火墙 → 允许应用」中放行 node.exe 的专用网络入站）。

**Q：DSH 重启后插件不见了？**
动态插件为进程级，重启后需按「安装」章节重新部署；设备与策略数据保留在 `$DSH_HOME/dsh-mobile/state.json`。

**Q：手机端部分页面白屏 / 报错？**
确认页面已强制刷新（拉取最新 boot.js）。若仍异常，多为非安全上下文缺少 `crypto.randomUUID`——插件已内置补丁，如仍出现请把 PC 面板底部「boot 版本」反馈给作者。

**Q：公网能直连吗？**
能，但强烈建议用 VPN（Tailscale / ZeroTier）加密访问；可在 PC 面板开启「禁止公网直连」强制拦截公网来源。

**Q：改了网关端口后手机连不上？**
保存策略后需重新**启动网关**（先停止再启动），并确认防火墙放行新端口。

**Q：出差时手机打不开 `https://…ts.net/`？**
依次检查：PC 端面板「远程访问」是否显示 **Tailscale 已连接**（未连接就点「启动 Tailscale」）；手机 Tailscale 是否已连接且与 PC **同一账号**；远程访问是否已开启（显示 HTTPS 地址与二维码）；PC 是否开机、DSH 是否运行。若显示离线页，按页面检查清单逐项排查。

**Q：PWA 安装后打开是旧版 / 空白？**
Service Worker 只做离线兜底、不缓存前端资源，正常始终最新。若异常：删除主屏幕图标 → 用浏览器重新打开远程地址并强制刷新 → 再「添加到主屏幕」。微信内置浏览器不支持 PWA 安装，请用 Safari / Chrome / Edge。

**Q：开启远程访问会不会把电脑暴露到公网？**
不会。`tailscale serve` 只在你的 tailnet 内发布（受 Tailscale ACL 约束），不监听公网、无入站端口；链路 TLS 加密，外部无法直接连接。

**Q：怎么彻底关掉远程访问？**
PC 面板点「关闭远程访问」（执行 `tailscale serve reset` 并清除 `autoRemote`）；也可手动运行 `tailscale serve reset`。

---

## 三方插件适配

[dsh-balance-plugin](https://github.com/Francis-Xavier-code/dsh-balance-plugin)（DeepSeek 余额监控与用量统计：余额监控 · 官方充值入口 · Miyu 风格用量统计 · 三方插件管理）的弹窗内联渲染在输入栏内，移动端存在弹窗被截断/被侧边栏顶栏覆盖、明细表格溢出等问题——本插件已内置全套适配（弹窗层级与位置修复、渲染级校验、iOS 弹窗迁移、表格横向滚动），安装后无需额外配置。详见文档站「DSH 指南 → 第十七章」8.4 节。

---

## 文档

完整开发与使用文档见文档站《DSH 指南 → 第十七章 移动端访问插件实战》：[https://docs.tongai.vip/docs/dsh/zhinandaodu.html](https://docs.tongai.vip/docs/dsh/zhinandaodu.html)（共 17 章：安装部署、PC 面板、手机端流程、网络识别算法、网关代理、API 参考、持久化、移动端 UI 适配等）。

---

## License

MIT
