<div align="center">

# 📱 dsh-mobile-access

**Mobile access plugin for DeepSeek Harness · v2.11.0**

Let phones and tablets reach the DeepSeek Harness Web GUI over LAN, VPN, **or a Tailscale encrypted tunnel** — and **add it to the home screen as a fullscreen standalone app** (PWA); built-in **PC-side approval gate**, automatic **LAN / VPN / WAN detection**, and **network-mode switching**.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![dsh-plugin](https://img.shields.io/badge/topic-dsh--plugin-brightgreen)](https://github.com/topics/dsh-plugin)
[![GitHub repo size](https://img.shields.io/github/repo-size/TongaiLinC/dsh-mobile-access)](https://github.com/TongaiLinC/dsh-mobile-access)
[![English](https://img.shields.io/badge/English-README--en-blue.svg)](README.en.md)
[![中文](https://img.shields.io/badge/%E4%B8%AD%E6%96%87-README-blue.svg)](README.md)

**🌐 Language / 语言：[English](README.en.md) · [中文](README.md)**

</div>

---

For security, the DeepSeek Harness web server binds `127.0.0.1` only, and `--host 0.0.0.0` is intentionally disallowed. This plugin works through the plugin runtime (`webServer` + `subprocess`): the PC starts a **gateway proxy** (`0.0.0.0:<port>`) with one click, phones scan a QR code to connect, and first access must be approved on the PC — keeping unauthorized devices out.

## 📑 Table of contents

- [✦ Features](#features)
- [✦ Installation](#installation)
- [✦ Quick start](#quick-start)
- [✦ Remote access: work trips without the PC (Tailscale + PWA App)](#remote-access-work-trips-without-the-pc-tailscale--pwa-app)
- [✦ PWA installable app (technical notes)](#pwa-installable-app-technical-notes)
- [✦ How it works](#how-it-works)
- [✦ Security model (v1.0.5 hardening)](#security-model-v105-hardening)
- [✦ FAQ](#faq)
- [✦ Third-party adaptation](#third-party-adaptation)
- [✦ Documentation](#documentation)
- [✦ License](#license)

---

## Features

- ✅ **PC-side approval gate**: a phone's first access requires PC approval; approve / reject / revoke / restore / delete / **revoke & forget** (revoke plus record removal in one step)
- ✅ **PWA installable app (v2.0)**: after "Add to Home Screen" on a phone or tablet it runs fullscreen with no address bar, a dedicated icon, iOS splash screens, and an offline fallback page; no app store required, works on iPhone / iPad / Android
- ✅ **One-click Tailscale remote access (v2.0)**: click "Enable remote access" in the PC panel and the plugin starts the gateway and runs `tailscale serve`, producing an `https://<machine>.<tailnet>.ts.net/` URL and QR code; with Tailscale signed in to the same account, the phone works on any network (work trips, 4G, hotel Wi-Fi) — no ports exposed to the public internet, HTTPS certificates issued automatically
- ✅ **LAN / VPN / WAN auto-detection**: access sources are classified automatically (LAN / VPN / direct WAN), and the phone asks whether to switch when the network environment changes
- ✅ **Secure WAN access**: direct WAN connections are advised to switch to Tailscale / ZeroTier; a "block direct WAN" policy can force VPN-only access
- ✅ **QR-code access**: the PC panel embeds a QR code (pure-JS generator, zero external dependencies) — scan to connect
- ✅ **Live workspace sync**: the PC's "current session" is synced to the phone, so both sides open the same workspace
- ✅ **WebSocket realtime forwarding**: the gateway proxy fully forwards the `/api/events.mux` and `/api/events.host` WebSocket channels — messages arrive live, no manual refresh
- ✅ **Theme adaptive**: all colors use DSH theme tokens (`--dsw-alias-*`), adapting to light / dark themes and third-party skins (e.g. dsh-deep-whale)
- ✅ **Mobile UI adaptation**: input-bar tool/action rows auto-wrap, settings modal goes fullscreen, skin character layers avoid overlaps, font sizes tuned for phone screens
- ✅ **State persistence**: devices, policy, and mode selections are stored in `$DSH_HOME/dsh-mobile/state.json` and survive restarts

---

## Installation

> This is a **static cordis plugin package** that loads automatically when DSH starts — the same installation model as official plugins (e.g. dsh-balance-plugin).

### Option 1: the `dsh plugin` command

```bash
# local directory install (development)
dsh plugin --profile web add dsh-mobile-access

# or install from GitHub (pinned to release v2.11.0)
dsh plugin --profile web add dsh-mobile-access@github:TongaiLinC/dsh-mobile-access#v2.11.0
```

> **Desktop build (DeepSeek Harness Desktop)**: the profile is named `desktop`; **restart the desktop app** after installing:
>
> ```bash
> dsh plugin --profile desktop add dsh-mobile-access
> # local development: dsh plugin --profile desktop add "file:D:/path/to/dsh-mobile-access"
> ```
>
> After changing the source directory: if no version bump, pnpm may keep using the old copy — re-run `dsh plugin --profile <name> add "file:<path>"` (or `remove` then `add`); if you published a new version, `pnpm install` inside the profile directory refreshes it. (pnpm copies `file:` dependencies; it does not follow source-directory changes automatically.)

### Option 2: edit the profile manually (same as existing plugins)

Edit `$DSH_HOME/profiles/web/package.json`:

```jsonc
{
  "dsh": { "profile": { "bundles": [ /* ... existing bundles ... */ "dsh-mobile-access" ] } },
  "dependencies": {
    // local development: link to the repo dir; production: use the GitHub address
    "dsh-mobile-access": "github:TongaiLinC/dsh-mobile-access"
  }
}
```

Then run `pnpm install` (or `npm install`) inside the profile directory and **restart DSH**. The plugin is active when the blue 「📱」 floating button appears at the bottom-right of the PC page.

> ✅ After a production install there is **no need to redeploy on every restart** (unlike the dynamic build); device and policy data stay in `$DSH_HOME/dsh-mobile/state.json` and are shared with the dynamic build.

### Option 3: dynamic build (development / temporary use)

Run the content of `dsh-mobile-access.js` as `code.host` in a Web GUI session via `cordis_define` + `cordis_run`. The dynamic build is **process-scoped** and must be redeployed after each DSH restart; it suits fast iteration, while production use should prefer options 1/2.

### Requirements

- DeepSeek Harness (Web GUI build / Desktop build) with the Cordis plugin system
- A PC running DSH with normal network access (Windows / macOS / Linux — address enumeration auto-adapts)
- Phone and PC on the same LAN (for LAN access), or Tailscale / ZeroTier installed on both (for VPN access); Tailscale is recommended for remote access on trips (v2.0 supports one-click `tailscale serve`)
- Windows users: allow the gateway port (default `3081`, TCP inbound) through the firewall — only needed for LAN access; Tailscale remote access goes through loopback forwarding on the same machine

### Development environment

This plugin is developed with DeepSeek Harness in **Create mode**:

- Primary model: `deepseek-v4-flash` (Max mode)
- Secondary model: `deepseek-v4-pro` (Max mode)

Mobile adaptations are verified with Playwright in real browsers (iPhone / Android viewports). Since v2.0 the repo ships repeatable E2E tests:

```bash
# requires Node 20+ and system Chrome; first run installs playwright-core into .e2e/
node tests/e2e.mjs                 # baseline: PC/phone viewports, gate, proxy, injection
E2E_V2=1 node tests/e2e.mjs        # adds read-only PWA / remote-access assertions
E2E_V2=1 E2E_REMOTE_TS=1 node tests/e2e.mjs   # adds the real tailscale serve on/off path (temporarily changes and restores the local serve config)
```

---

## Quick start

### 1. PC: start the gateway

Click the bottom-right 「📱」 button to open the "Mobile Access" panel:

1. Click **「Start gateway」** (listens on `0.0.0.0:3081`; the port is configurable);
2. The panel renders a **QR code** (the LAN address);
3. On first use, Windows may show a firewall prompt — allow node.exe for private-network inbound.

### 2. Phone: scan to connect

- Connect the phone to the same Wi-Fi and scan the QR code with the camera / WeChat to open the GUI;
- or type `http://<PC-LAN-IP>:3081` in the browser (copyable from the panel).

### 3. First-access approval

- The phone's first visit lands on a **gate page** (waiting for approval) or a fullscreen gate overlay;
- Name the device and submit the request;
- The pending device appears under "Device approval" in the PC panel → click **「Approve」**;
- The phone is admitted automatically within about 3 seconds.

### 4. Network-mode switching

- The phone shows a **mode badge** at the top of the screen: `LAN` / `VPN` / `direct WAN`; tap it for a hint;
- When the access method changes (e.g. Wi-Fi → cellular), a popup asks whether to switch;
- On direct WAN it recommends connecting Tailscale / ZeroTier and switching to the VPN address (copyable from the "VPN addresses" section of the panel).

### 5. Device management (PC panel)

| Status | Available actions |
|---|---|
| Pending | Approve / Reject |
| Approved | Revoke (keep record) / Revoke & forget (revoke + delete record, with confirmation) |
| Rejected / Revoked | Restore / Delete record |

### 6. Security policy (PC panel)

- **Block direct WAN**: when enabled, devices from WAN sources are blocked and must connect via VPN;
- **Gateway port**: change it and click "Save policy".

### Repository layout

```
dsh-mobile-access/                  # this repo IS an installable DSH plugin package (npm layout)
├── package.json                    # package manifest: dsh.bundle.patch points at cordis.patch.yml
├── cordis.patch.yml                # composition patch: inserts the plugin row into the profile
├── lib/index.js                    # Host plugin body (static cordis plugin, ESM)
├── lib/pwa.js                      # PWA assets (manifest / Service Worker / offline page / <head> injection / install-guidance styles)
├── lib/assets/                     # PWA icons and iOS splash screens ("Moonlit Porthole" whale-girl brand v3; PNG + reproducible generate.py + NOTICE attribution/license)
├── dsh-mobile-access.js            # dynamic source (code.host function body; still v1.0.5 features)
├── tests/                          # E2E tests (Playwright + system Chrome + isolated DSH instance)
├── README.md / README.en.md        # bilingual readmes
└── CHANGELOG.md                    # version changelog
```

---

## Remote access: work trips without the PC (Tailscale + PWA App)

> New in v2.0. How it works: phone and PC sign in to the same Tailscale account (WireGuard encrypted tunnel), and the PC runs `tailscale serve --bg <gateway-port>` to publish the local gateway proxy at `https://<machine>.<tailnet>.ts.net/` — reachable only from devices in your account, no ports exposed to the public internet, TLS certificates issued automatically.

### 1. One-time setup (once on the PC, once on the phone)

1. Install [Tailscale](https://tailscale.com/download) on the PC and sign in (a Windows tray icon showing "Connected" is expected);
2. Install Tailscale on the phone / tablet (search "Tailscale" in the App Store / Play Store) and sign in to the **same account**;
3. The "Remote access" card in the PC panel shows **Tailscale connected** (with the machine name and `100.x` address).

### 2. PC: enable remote access with one click

Open 「📱」 → "Remote access · Phone app":

1. Click **「Enable remote access」** — it starts the gateway and `tailscale serve`, then shows the `https://<machine>.ts.net/` address and a QR code;
2. The state is persisted (`autoRemote`), so the next DSH start restores it automatically;
3. Click **「Disable remote access」** to run `tailscale serve reset`; the remote entry point stops working immediately.

> If Tailscale isn't signed in / running, the panel shows a "Start Tailscale" button that launches the client and polls its state (the plugin already handles `tailscale up/login` failing silently on Windows when the tray app isn't running).

### 3. Phone / tablet: open it and install the app

1. Open the `https://…ts.net/` address from the panel in the phone browser (or scan the QR code);
2. The first visit goes through the gate: click **「Approve」** under "Device approval" in the PC panel (admitted within ~3 seconds);
3. **Add to Home Screen**:
   - **iPhone / iPad (Safari)**: Share button → scroll down to "Add to Home Screen" → "Add";
   - **Android (Chrome / Edge)**: top-right menu → "Install app" / "Add to Home Screen";
4. A **DSH** icon appears on the home screen; tapping it opens fullscreen (standalone window, no address bar, dedicated splash screen).

### 4. Using it on a trip

- 4G / 5G on the phone and hotel Wi-Fi both work (Tailscale carries traffic over its encrypted tunnel — **no public IP / port forwarding / DDNS needed**);
- The PC only needs to stay powered on with DSH running and Tailscale connected; the phone reconnects automatically after a network drop;
- If the PC is off or Tailscale is disconnected, the PWA shows the **offline page** (with a checklist) instead of a blank screen.

### 5. Uninstalling / switching devices

- Long-press the home-screen icon to delete it (this doesn't affect the desktop plugin);
- After switching phones the old device is still in "Device approval": click "Revoke" or "Revoke & forget";
- To turn off remote access: "Disable remote access" in the PC panel, or run `tailscale serve reset` in a terminal.

---

## PWA installable app (technical notes)

- `GET /dsh-mobile/manifest.webmanifest`: Web App Manifest (`display: standalone`, 192/512 + maskable icons);
- `GET /dsh-mobile/sw.js`: Service Worker (scope `/`) that only provides an **offline navigation fallback** — it does not cache the DSH frontend bundle (avoiding stale auth state / hashed assets); it pre-caches the offline page and icons;
- `GET /dsh-mobile/offline.html`: the offline page shown when the network is down / the PC is off;
- `GET /dsh-mobile/assets/*`: icons and iOS splash screens (whitelisted reads from `lib/assets/`, no path traversal);
- `tapIndex` injects the manifest, `theme-color`, `apple-mobile-web-app-*`, iOS splash screens, and `viewport-fit=cover` (safe areas in fullscreen mode);
- Install-guidance banner: Android uses the native `beforeinstallprompt` flow, iOS gets a step-by-step "Share → Add to Home Screen" sheet; choosing "Later" suppresses it for 7 days.

---

## Dedicated mobile app (v2.3+ summary)

Besides the desktop PWA, phones load a purpose-built mobile SPA at `/dsh-mobile/app` (native list / streaming chat / uploads / voice input / model & permission chips / session statistics / settings / plugin manager / design-studio preview). See the Chinese README.md for the full feature list.

**v2.11.0**

- **New brand identity "Moonlit Porthole" (whale-girl PWA icons & splash screens)**: a deep-sea blue gradient with a moon-white porthole framing the whale girl, keeping the three signal arcs top-right and two cream sparkles top-left. `lib/assets/generate.py` was rewritten as a 3× supersampled generator that produces 6 icons, 6 iOS splash screens and a preview sheet; `--check` validates sizes, modes and attribution files. The in-app boot, header and welcome screens pick up the new `icon-192.png` automatically.
- **Small sizes & adaptive masking**: maskable icons shrink the emblem to 0.74× inside the 80% safe circle; favicons for 16–32px use a transparent rounded blue tile with a simplified white whale silhouette; app icons share a 23% corner radius.
- **Brand board & licensing**: new `design/logo/logo.html` board (concept, light/dark sizes, mask previews, browser-tab favicon mock, lockups, phone splash mockup and palette). The character artwork comes from `fornarwhal/deepseek-whale-girl-icon`; the artwork and adapted icons/splash screens are released under CC BY-NC-SA 4.0 (attribution, non-commercial, share-alike), see `lib/assets/NOTICE-whale-girl.md`. Code remains MIT.

**v2.10.0**

- **Queued message list**: while a reply is running, a `排队消息` card above the composer shows the session inbox `next-turn` queue — count, message text, image thumbnails and file name/size. A single item is shown directly; multiple items collapse/expand from the header (expanded by default, hinting that they wait for the current reply to finish). Folding is locked while editing or an action is in flight.
- **Queue actions**: text-only items can be edited inline (save / cancel, Ctrl+Enter to save, Esc to cancel), removed, or steered into the running turn (`插话发送`, only enabled while running). Items containing images or files are not editable and explain why; subagent sessions follow the desktop mutability rules.
- **Optimistic updates & failures**: remove/steer apply immediately and edit applies its new text, then projections reconcile. If the item was already consumed (`session/queue-item-not-found`) the matching failure toast is shown and unsaved edit text is returned to the composer. A just-queued message appears as a local `发送中…` row until the real inbox row arrives, with no duplicates; the dock hides when the queue is empty.

**v2.9.0**

- **Reasoning translation** (for the official experimental CoT translation plugin): thinking blocks are rendered by the mobile app itself and translated paragraph by paragraph through the desktop's `cotTranslation/limits` / `cotTranslation/translate` RPCs; collapsed blocks are never translated until expanded, and translations are cached per service + target language + source text.
- **View original**: every translated block has a `查看原文 / 查看译文` toggle that switches locally without extra requests; live streaming blocks are translated incrementally, waiting for a paragraph to finish before sending it.
- **Graceful failure**: when the translation service fails the original text stays visible with a retry button; unavailable services show a clear hint.
- **Settings card**: a `思考翻译` card in Settings → Plugin settings (translation service select with localized options and availability notes, target language input validated as `auto` or a language code); saving calls `settings/update` and refreshes the available services.

**v2.8.0**

- **Whole-turn tool folding**: every finished turn collapses into a single summary row (`Done · Xs`, `Failed`, `Stopped`, with the tool-call count). Expanding it shows all tool calls and results, thinking, and intermediate replies of that turn. While running it shows `Thinking…` / `Calling tools (N called)`; manual expand/collapse state survives re-renders and history loads, and interleaved user messages split turns correctly.
- **Keyboard-aware composer**: while the mobile keyboard is open the stats strip and shortcut hint are hidden and only the composer stays anchored to the visible bottom; everything restores when the keyboard closes. iPad / landscape layouts are unchanged.
- **Simplified model sheet**: tapping a model switches immediately (no two-step wizard); reasoning effort is a single row of pill buttons; multilingual model badges render correctly; the agent-team toggle moved into the chat's More menu.
- **Plugin & official configuration**:
  - Two live cards at the top of Settings: **OpenCode Go usage** (5-hour / weekly / monthly windows with reset countdowns, monthly allowance, Zen overflow note, current-session spend and model / rate / input·cache·output tokens, refresh plus upgrade / console links) and **Context insights** (sessions, total tokens, turns, estimated cost, cache hit rate, billed sessions — six KPIs, an 8-segment stacked bar and legend, window note, refresh).
  - Official built-in settings rendered as Chinese cards from the desktop schema: appearance, conversation, model & permissions, voice input, advanced, plus "Official configuration" (web, web-deepseek-api, session log, sub-agent model selection, system prompt / persona, PowerShell sandbox, read-only MCP connector list) and "Plugin settings" (OpenCode patch, Fast mode, Context insights, Timeline, …).
  - Third-party plugin settings render dynamically (switch / number / text / textarea / select / number list) with translated English option values; saved cards and advanced sections stay open, advanced fields start collapsed.
  - Better empty-state and error hints for usage / insights cards when usage queries are disabled, the plugin is off, or the request fails.

**v2.7.0**

- **Auto-refresh session list**: every 4 seconds while on the list, plus immediate refresh when returning from a chat or back to the foreground — running counters and badges update without tapping refresh.
- **Three grouping modes**: by date (`Today / Yesterday / Last 7 days / Earlier`), by usage (cumulative turns: `Frequent · 5+ turns / Occasional · 1–4 turns / Unused / Not computed`, each row shows `N turns`), or by workspace (PC-style folder groups, collapsible, with running/total counts in the header). The choice is remembered.
- **Model & reasoning effort**: the model chip opens a sheet where you pick a model first, then its reasoning level (Off / Low / Medium / High / Very high / Max / Default; Off is hidden for DeepSeek account/official routes like on desktop). The chip shows both model and effort; applies via `session/selectModel` from the next message.
- **Agent team mode**: a toggle at the bottom of the model sheet (`agentTeams/setEnabled`); turning it off for a session that has already run asks for confirmation, and subagent sessions hide the toggle.

## How it works

```
phone / tablet ──┬─> http://<LAN-IP>:3081 (LAN gateway proxy, 0.0.0.0)
                 └─> https://<machine>.ts.net/ (Tailscale serve on 443, tailnet-only)
                           │  gate decision (x-dshm-real-ip / x-dshm-forwarded-host trusted from loopback only)
                           │  unapproved device → 302 gate page; approved device → forwarded
                           ▼
                     127.0.0.1:3081 gateway proxy ──> 127.0.0.1:3080 main server (Host rewritten to 127.0.0.1 to pass the /api trust fence)
                           │  injects boot.js (PC panel / phone gate / install guidance / mode popup / badge / QR)
                           │  /dsh-mobile/{manifest.webmanifest,sw.js,offline.html,assets/*} serves the PWA
                           ▼
                      state persisted to $DSH_HOME/dsh-mobile/state.json
```

Key mechanisms:

- `webServer.tapIndex` injects `/dsh-mobile/api/boot.js` into every GUI page (PC panel, phone gate, mode popup, QR code, PWA install guidance) and prepends a `crypto.randomUUID` polyfill into `<head>` (phones reach the GUI over `http://<IP>`, a non-secure context where several product UIs depend on that API and would crash without it), plus the PWA `<head>` (manifest / icons / splash screens / theme color / `viewport-fit=cover`);
- `webServer.register` serves the `/dsh-mobile/api/*` endpoints, the `/dsh-mobile/gate.html` gate page, and the PWA static assets;
- `subprocess` spawns the node gateway proxy process, forwarding HTTP and WebSocket (including the 101 upgrade handshake); it also drives the `tailscale status/serve` CLI for one-click remote access;
- Device approval, policy, mode selections, and the remote-access switch (`autoRemote`) are persisted via `fs`.

---

## Security model (v1.0.5 hardening)

Admin privileges and device type are **fully decoupled** — device classification only affects UI presentation, while **permissions are decided by the token**.

### Admin identity: token auth (PC loopback only)
- On first run a 128-bit random `adminToken` is generated (stored in `state.json`);
- `adminToken` is **only** returned in the `/state` response when the request is **a direct loopback connection from the same machine + not proxy-forwarded + Host pointing at 127.0.0.1/localhost** — so **only the PC's own browser can obtain it**;
- Admin endpoints (approve/revoke/policy/gateway) check `x-dshm-admin-token` plus a loopback Host;
- The old public `x-dshm-admin: 1` header is gone (any LAN device could forge it, which made the approval gate moot).

### Boundary protection
- **DNS rebinding**: admin endpoints and token responses require a loopback Host; requests where a malicious domain resolves to `127.0.0.1` get a 403. autoApprove likewise requires "not proxy-forwarded + loopback Host", closing the malicious-page self-register-and-self-approve path;
- **Proxy origin marker**: the gateway stamps every forwarded request with `x-dshm-proxied: 1` (trusted only when the peer is loopback), which separates "local direct (admin eligible)" from "via proxy (read-only)";
- **Tablet desktop-mode downgrade**: even if the management panel renders through the proxy, it cannot get the token and stays view-only (admin buttons hidden).

### Abuse prevention and policy
- `register` is rate-limited per source IP (5/min) and capped at 200 devices;
- With "Block direct WAN" enabled, enforcement is **server-side** (WAN registrations get a 403); the client-side "continue anyway" only affects local page rendering.

### rc.6 browser-auth adaptation
- Since DSH `0.1.0-rc.6`, index requests are authenticated by exchanging `?token` for a cookie. The gateway proxy grabs the current process token via `connection.authenticatedUrl()`, pre-fetches the auth cookie, and carries it when forwarding — **scanning the QR code (no token) goes straight into the GUI**, no token knowledge required.

### Remote access (v2.0) boundary
- `tailscale serve` publishes only inside your tailnet (governed by Tailscale ACLs): **no public listener, no inbound port**; TLS certificates are issued automatically by Tailscale;
- The remote entry point is an HTTPS secure context, so the PWA / Service Worker / splash screens / safe areas all work;
- The remote switch and policy still go through the **local token-protected admin endpoints** (`adminAllowed`: token + loopback Host + not WAN), so a phone or tablet cannot enable, disable, or change the port even after approval;
- PWA static assets under `/dsh-mobile/*` are not gated (icons, manifest, and offline page contain nothing sensitive; the gate page itself can be added to the home screen) — **DSH itself and `/api/*` still require device approval**;
- `autoRemote` stores a boolean only, never any secret; Tailscale authentication is the Tailscale client's job.

### Known risks and recommendations
- **Plaintext HTTP**: the gateway link has no TLS, so cookies (`dshm_dev`) and conversation content can be sniffed on the LAN — **strongly prefer Tailscale / ZeroTier (WireGuard-layer encryption)**;
- **Generalized loopback trust**: the proxy makes every gated request look local, so any `/api` trust in loopback generalizes to approved devices — this is inherent to the architecture; evaluate it when adding sensitive endpoints;
- The device approval records in `state.json` are plaintext JSON — don't put secrets in there.

---

## FAQ

**Q: The phone can't open `http://<IP>:3081`?**
Check: phone and PC on the same LAN; the gateway is running (visible in the panel); Windows firewall allows the port (Windows Security → Firewall → allow node.exe private-network inbound).

**Q: The plugin is gone after a DSH restart?**
The dynamic build is process-scoped and must be redeployed as described under Installation; device and policy data remain in `$DSH_HOME/dsh-mobile/state.json`.

**Q: Some phone pages are blank / throw errors?**
Force-refresh the page (to pull the latest boot.js). Most remaining issues come from the non-secure context missing `crypto.randomUUID` — the plugin ships a polyfill; if it still occurs, report the "boot version" shown at the bottom of the PC panel to the author.

**Q: Can WAN connect directly?**
Yes, but using a VPN (Tailscale / ZeroTier) is strongly recommended; enable "Block direct WAN" in the PC panel to force VPN-only access.

**Q: The phone can't connect after changing the gateway port?**
After saving the policy, **restart the gateway** (stop then start) and make sure the firewall allows the new port.

**Q: The phone can't open `https://…ts.net/` on a trip?**
Check in order: does the PC panel's "Remote access" card show **Tailscale connected** (click "Start Tailscale" if not); is Tailscale on the phone connected to the **same account** as the PC; is remote access enabled (showing the HTTPS address and QR code); is the PC powered on and DSH running? If you see the offline page, work through its checklist item by item.

**Q: The installed PWA opens stale content / a blank screen?**
The Service Worker only provides an offline fallback and does not cache frontend assets, so it should always be current. If it misbehaves: delete the home-screen icon → reopen the remote address in the browser and force-refresh → "Add to Home Screen" again. WeChat's built-in browser doesn't support PWA installation; use Safari / Chrome / Edge.

**Q: Does enabling remote access expose my PC to the public internet?**
No. `tailscale serve` publishes only inside your tailnet (governed by Tailscale ACLs); it doesn't listen publicly and opens no inbound port. The link is TLS-encrypted, and outside devices cannot connect directly.

**Q: How do I fully turn remote access off?**
Click "Disable remote access" in the PC panel (it runs `tailscale serve reset` and clears `autoRemote`); you can also run `tailscale serve reset` manually.

**Q: Updated to v2.0 but the PWA / "Remote access" card is missing?**
Make sure you installed the static plugin into the profile DSH actually uses (`web` for the Web GUI, `desktop` for the desktop build), then restart DSH. If you edited the source directory without a version bump, re-run `dsh plugin --profile <name> add "file:<path>"` (or `remove` + `add`) — pnpm copies `file:` dependencies, so profile files do not follow source-directory changes automatically.

---

## Third-party adaptation

[dsh-balance-plugin](https://github.com/Francis-Xavier-code/dsh-balance-plugin) (DeepSeek balance monitoring and usage statistics: balance monitoring · official top-up entry · Miyu-style usage stats · third-party plugin management) renders its overlay inline in the input bar, which causes mobile issues such as truncated overlays, overlays covered by the sidebar/topbar, and overflowing detail tables — this plugin ships a complete adaptation suite (overlay stacking/position fixes, render-level verification, iOS overlay migration, horizontal table scrolling). No extra configuration needed after installation. See section 8.4 of the docs.

---

## Documentation

Full development and usage documentation lives on the docs site: "DSH Guide → Chapter 17 Mobile Access Plugin" — [https://docs.tongai.vip/docs/dsh/zhinandaodu.html](https://docs.tongai.vip/docs/dsh/zhinandaodu.html) (17 chapters: installation, PC panel, phone flows, network-detection algorithms, gateway proxy, API reference, persistence, mobile UI adaptations, and more).

---

## License

MIT
