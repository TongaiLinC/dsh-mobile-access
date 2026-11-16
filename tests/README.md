# dsh-mobile-access E2E 测试

可重复的端到端测试：在隔离 `DSH_HOME` 上启动真实 `dsh web`，用 playwright-core 驱动系统 Chrome，验证 PC 面板注入、管理 API、网关门禁、设备注册/审批/放行，以及 v2 PWA / 远程访问可选断言。

## 文件

- `tests/harness.mjs` — `startInstance()` 启动/清理隔离实例；`waitForHttp` / `waitForPort` / `waitForPortClosed` / `findFreePort` 工具。
- `tests/e2e.mjs` — 测试主体，逐条输出 PASS/FAIL/SKIP，退出码 0（无 FAIL）/ 1（有 FAIL）/ 2（缺依赖）。
- `tests/artifacts/<时间戳>/` — 每次运行的 `summary.json`、`dsh-web.log`、失败截图（含时间戳，已 gitignore）。
- `.e2e/` — 仅测试用的 playwright-core 依赖（不写入插件 package.json）。

## 依赖安装（首次）

```bash
cd .e2e && npm install
```

需要 Node ≥20、`dsh` CLI 在 PATH、系统 Chrome（默认 `C:/Program Files/Google/Chrome/Application/chrome.exe`）。

## 运行

```bash
node tests/e2e.mjs                 # 基线断言（25 条 PASS/FAIL）
E2E_V2=1 node tests/e2e.mjs        # 追加 v2 可选断言（5 条；未实现则 SKIP 不判 FAIL）
```

环境变量：

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `E2E_MAIN_PORT` | 16001 | 主实例端口 |
| `E2E_GATEWAY_PORT` | 3081 | 网关代理端口（测试临时改 policy，结束时恢复） |
| `E2E_HOME` | `C:/Users/TongYiLinC/dsh-e2e-home` | 隔离 DSH_HOME |
| `E2E_V2` | 未设置 | `=1` 启用 v2 断言（PWA manifest/图标/offline/安装钩子/state.remote） |
| `E2E_HEADFUL` | 未设置 | `=1` 有头 Chrome（调试） |
| `E2E_KEEP` | 未设置 | `=1` 跳过清理并保留实例/端口（需手动清理） |
| `E2E_SKIP_SYNC` | 未设置 | `=1` 跳过启动前 `pnpm install` |
| `E2E_REMOTE_TS` | 未设置 | 预留：remote-start/stop 写操作验收，**尚未实现** |
| `CHROME_PATH` / `DSH_BIN` / `PNPM_BIN` | 系统默认 | 覆盖对应可执行文件路径 |

## 隔离实例与清理

测试 home 默认 `C:/Users/TongYiLinC/dsh-e2e-home`：`profiles/web/package.json` 的 `dsh.profile.bundles` 含 `@deepseek-ai/dsh-base`、`@deepseek-ai/dsh-web-app`、`dsh-mobile-access`，依赖写 `"dsh-mobile-access": "file:<仓库绝对路径>"`，并在该目录 `pnpm install`。

**重要**：pnpm 的 `file:` 依赖是**拷贝**而非软链，改插件源码后必须重跑 `pnpm install` 才生效；`startInstance()` 每次启动前会自动执行 `pnpm install --silent`（约 1s，可用 `E2E_SKIP_SYNC=1` 关闭）。

清理：测试结束自动 `proxy-stop` + `taskkill /F /T /PID <pid>` 并校验端口释放；中断后手动排查：`netstat -ano | findstr ":16001 :3081"` → `taskkill /F /T /PID <pid>`。

## 已知限制

- **`E2E_REMOTE_TS` 尚未实现**：会真实改写 `tailscale serve` 配置的 remote-start/stop 写操作验收未纳入自动化；v2 的 Tailscale 断言只做只读探测（`/state.remote`）。
- v2 断言按候选路径探测（`/dsh-mobile/manifest.webmanifest`、`/dsh-mobile/assets/*`、`/dsh-mobile/offline.html`、index/boot.js 安装钩子）；v2 契约变更时需同步候选列表。
- v2 断言默认 SKIP、不阻塞基线；仅 `E2E_V2=1` 时执行，实现但格式错误仍判 FAIL。
- 需独占端口 16001/3081，同一时间只能跑一个实例；失败截图仅在 FAIL 时生成。
