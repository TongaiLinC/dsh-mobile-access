#!/usr/bin/env node
/**
 * dsh-mobile-access E2E 测试（v1.0.5 基线断言）。
 *
 * 运行：node tests/e2e.mjs
 * 依赖：.e2e/node_modules/playwright-core（首次：cd .e2e && npm install）
 *      系统 Chrome（默认 C:/Program Files/Google/Chrome/Application/chrome.exe，可用 CHROME_PATH 覆盖）
 * 前置：隔离 DSH_HOME（默认 C:/Users/TongYiLinC/dsh-e2e-home）已装好 web profile，
 *      其中 bundles 含 dsh-mobile-access，node_modules 已 pnpm install。
 *
 * 流程：启动隔离 `dsh web` → Playwright 驱动系统 Chrome 断言注入/管理 API/门禁/批准放行
 *      → 关闭网关 + 杀实例 → 校验端口释放。失败截图写入 tests/artifacts/<时间戳>/。
 *
 * 环境变量：
 *   E2E_MAIN_PORT=16001     主实例端口
 *   E2E_GATEWAY_PORT=3081   网关代理端口
 *   E2E_HOME=...            隔离 DSH_HOME
 *   CHROME_PATH=...         系统 Chrome 可执行文件
 *   E2E_HEADFUL=1           有头模式（调试用）
 *   E2E_V2=1                启用 v2.0 可选断言（PWA manifest/图标/offline/Tailscale API；未实现则 SKIP）
 *   E2E_KEEP=1              跳过清理（调试用，会留下进程/端口，务必手动清理）
 */

import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { startInstance, isPortOpen, waitForPort, waitForPortClosed } from './harness.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const E2E_DEPS = path.join(ROOT, '.e2e', 'package.json')

// ─────────────────────────── 配置 ───────────────────────────
const MAIN_PORT = Number(process.env.E2E_MAIN_PORT || 16001)
const GATEWAY_PORT = Number(process.env.E2E_GATEWAY_PORT || 3081)
const HOME = process.env.E2E_HOME || 'C:/Users/TongYiLinC/dsh-e2e-home'
const V2 = process.env.E2E_V2 === '1'
const KEEP = process.env.E2E_KEEP === '1'
const HEADLESS = process.env.E2E_HEADFUL !== '1'
const MAIN = `http://127.0.0.1:${MAIN_PORT}`
const GW = `http://127.0.0.1:${GATEWAY_PORT}`
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'

const STAMP = new Date().toISOString().replace(/[:.]/g, '-')
const ARTIFACT_DIR = path.join(__dirname, 'artifacts', STAMP)

// ─────────────────────────── 结果记录 ───────────────────────────
const results = []
let pageRegistry = []
const startedAt = Date.now()

function consoleLine(status, name, detail) {
  const tag = status === 'PASS' ? 'PASS' : status === 'FAIL' ? 'FAIL' : 'SKIP'
  const suffix = detail ? ` — ${detail}` : ''
  console.log(`[${tag}] ${name}${suffix}`)
}

function info(label, text) {
  console.log(`[INFO] ${label}${text ? ` — ${text}` : ''}`)
}

async function check(name, fn) {
  const t0 = Date.now()
  try {
    const detail = await fn()
    const ms = Date.now() - t0
    results.push({ name, status: 'PASS', detail: detail ? String(detail) : '', ms })
    consoleLine('PASS', name, detail)
    return true
  } catch (error) {
    const ms = Date.now() - t0
    const detail = error && error.message ? error.message : String(error)
    results.push({ name, status: 'FAIL', detail, ms })
    consoleLine('FAIL', name, detail)
    await captureFailure(name)
    return false
  }
}

function skip(name, reason) {
  results.push({ name, status: 'SKIP', detail: reason, ms: 0 })
  consoleLine('SKIP', name, reason)
}

function registerPage(label, page) {
  pageRegistry.push({ label, page })
}

/** 收集页面未捕获异常 / console.error（console.error 仅作为 INFO，不作为失败依据）。 */
function attachDiagnostics(page, label) {
  const pageErrors = []
  const consoleErrors = []
  page.on('pageerror', (error) => pageErrors.push(error && error.stack ? error.stack : String(error)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  registerPage(label, page)
  return { pageErrors, consoleErrors }
}

function slug(text) {
  return String(text)
    .replace(/[^\w\u4e00-\u9fa5-]+/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 60)
}

async function captureFailure(name) {
  mkdirp(ARTIFACT_DIR)
  for (const { label, page } of pageRegistry) {
    try {
      if (page.isClosed()) continue
      const file = path.join(ARTIFACT_DIR, `${slug(name)}-${label}.png`)
      await page.screenshot({ path: file, fullPage: false, timeout: 5000 })
      info('失败截图', file)
    } catch (error) {
      info('失败截图失败', `${label}: ${error.message}`)
    }
  }
}

function mkdirp(dir) {
  try { fs.mkdirSync(dir, { recursive: true }) } catch { /* ignore */ }
}

// ─────────────────────────── HTTP / 浏览器工具 ───────────────────────────
/**
 * 单次 HTTP 请求（不跟随重定向）。返回：
 *  { status, contentType, headers, body(JSON|null), text(原始文本), size, url }
 * body 仅在 content-type/内容可 JSON.parse 时非空；text/size 供 HTML、boot.js 等断言使用。
 */
async function getJson(url, options = {}) {
  const res = await fetch(url, { redirect: 'manual', ...options })
  const contentType = res.headers.get('content-type') || ''
  const text = await res.text()
  let body = null
  try { body = JSON.parse(text) } catch { /* non-JSON（HTML/JS/图片等） */ }
  return { status: res.status, contentType, headers: res.headers, body, text, size: text.length, url: res.url }
}

async function adminOp(token, payload) {
  return getJson(`${MAIN}/dsh-mobile/api/admin`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-dshm-admin-token': String(token || '') },
    body: JSON.stringify(payload),
  })
}

/**
 * 兼容两种管理契约：v1.0.5 实际为 {op:'proxy', action:'start'|'stop'}，
 * 任务书曾描述 {op:'proxy-start'}；两种都试，任一成功即视为成功。
 */
async function adminProxy(token, action) {
  const payloads =
    action === 'start'
      ? [{ op: 'proxy', action: 'start' }, { op: 'proxy-start' }]
      : [{ op: 'proxy', action: 'stop' }, { op: 'proxy-stop' }]
  const attempts = []
  for (const payload of payloads) {
    const res = await adminOp(token, payload)
    attempts.push(`${JSON.stringify(payload)} -> HTTP ${res.status} ${JSON.stringify(res.body)}`)
    if (res.status === 200 && res.body && res.body.ok) return { ok: true, used: payload, res, attempts }
  }
  return { ok: false, attempts, res: null }
}

function resolveChrome() {
  if (process.env.CHROME_PATH) {
    if (fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
    throw new Error(`CHROME_PATH 指向的文件不存在：${process.env.CHROME_PATH}`)
  }
  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    path.join(os.homedir(), 'AppData/Local/Google/Chrome/Application/chrome.exe'),
  ]
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate
  throw new Error('未找到系统 Chrome，请设置 CHROME_PATH 为 chrome.exe 路径')
}

function loadPlaywright() {
  if (!fs.existsSync(path.join(ROOT, '.e2e', 'node_modules', 'playwright-core'))) {
    console.error(
      `[FAIL] 缺少 E2E 依赖 playwright-core。\n` +
        `       请在 ${path.join(ROOT, '.e2e')} 执行：npm install\n` +
        `       （该依赖只装到 .e2e/，不会修改插件 package.json）`,
    )
    process.exit(2)
  }
  const require = createRequire(E2E_DEPS)
  return require('playwright-core')
}

// ─────────────────────────── 测试上下文 ───────────────────────────
let instance = null
let browser = null
let timeoutScale = 1 // 慢机器/CI 可调
let adminToken = ''
let proxyStarted = false
let policyOriginalPort = null
let registeredDeviceId = ''
let pcContext = null
let mobileContext = null
let mainPage = null

// ═══════════════════════════ 基线断言 ═══════════════════════════
async function runBaseline() {
  // ── A. PC 桌面视口：index 注入 + 无未捕获报错 ──
  let pcDiag = null
  await check('a1 PC 桌面视口 GET / 返回 HTTP 200', async () => {
    pcContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' })
    mainPage = await pcContext.newPage()
    pcDiag = attachDiagnostics(mainPage, 'pc')
    const response = await mainPage.goto(`${MAIN}/`, { waitUntil: 'domcontentloaded', timeout: 30000 * timeoutScale })
    if (!response) throw new Error('导航无 HTTP 响应')
    if (response.status() !== 200) throw new Error(`HTTP ${response.status()}`)
    return `HTTP 200，viewport=1440x900`
  })

  await check('a2 PC 页面 title 含 "DeepSeek Harness"', async () => {
    if (!mainPage) throw new Error('PC 页面未创建（a1 失败）')
    await mainPage.waitForFunction(() => String(document.title).includes('DeepSeek Harness'), null, {
      timeout: 20000 * timeoutScale,
    })
    return `title="${await mainPage.title()}"`
  })

  await check('a3 SPA index 已注入 boot.js script 标签', async () => {
    if (!mainPage) throw new Error('PC 页面未创建（a1 失败）')
    const locator = mainPage.locator('script[src*="/dsh-mobile/api/boot.js"]')
    const count = await locator.count()
    if (count < 1) throw new Error('未找到注入的 boot.js script 标签')
    const src = await locator.first().getAttribute('src')
    return `${count} 个，src=${src}`
  })

  await check('a4 PC 页面无未捕获 JS 报错', async () => {
    if (!mainPage || !pcDiag) throw new Error('PC 页面未创建（a1 失败）')
    await mainPage.waitForTimeout(2000 * timeoutScale) // 给客户端插件初始化留时间
    if (pcDiag.pageErrors.length > 0) {
      throw new Error(`${pcDiag.pageErrors.length} 个 pageerror：${pcDiag.pageErrors.slice(0, 3).join(' | ')}`)
    }
    return `pageerror=0（console.error=${pcDiag.consoleErrors.length} 条，仅记录）`
  })

  // 附加观测（INFO，不影响判定）：v1.0.4/1.0.5 的 no-store meta 与 crypto polyfill
  try {
    const indexRes = await fetch(`${MAIN}/`)
    const indexHtml = await indexRes.text()
    const noStore = indexHtml.includes('http-equiv="Cache-Control"')
    const uuidPoly = indexHtml.includes('dshmUuidPoly')
    info('index 附加注入', `no-store meta=${noStore ? '有' : '无'}，crypto.randomUUID polyfill=${uuidPoly ? '有' : '无'}`)
    if (mainPage && !mainPage.isClosed()) {
      const dshmCount = await mainPage.locator('[class*="dshm-"]').count().catch(() => -1)
      info('PC 端 dshm-* UI 元素数量', String(dshmCount))
    }
  } catch { /* INFO only */ }

  // ── B. 管理 API /state ──
  let state = null
  await check('b1 GET /dsh-mobile/api/state 返回 application/json', async () => {
    const res = await getJson(`${MAIN}/dsh-mobile/api/state`)
    state = res
    if (!String(res.contentType).includes('application/json')) {
      throw new Error(`content-type=${res.contentType}，HTTP ${res.status}`)
    }
    return `HTTP ${res.status}，content-type=${res.contentType}`
  })

  await check('b2 /state 返回 ok:true', async () => {
    if (!state || !state.body) throw new Error('state 未取到（b1 失败）')
    if (state.body.ok !== true) throw new Error(`ok=${JSON.stringify(state.body.ok)}`)
    return `access.type=${state.body.access && state.body.access.type}，proxy.port=${state.body.proxy && state.body.proxy.port}`
  })

  await check('b3 /state 含 adminToken（本机回环直连）', async () => {
    if (!state || !state.body) throw new Error('state 未取到（b1 失败）')
    adminToken = typeof state.body.adminToken === 'string' ? state.body.adminToken : ''
    if (adminToken.length < 16) throw new Error(`adminToken 缺失或过短（length=${adminToken.length}）`)
    return `adminToken 已获取（${adminToken.length} chars）`
  })

  await check('b4 /state 含 urls/policy/proxy 字段', async () => {
    if (!state || !state.body) throw new Error('state 未取到（b1 失败）')
    const body = state.body
    const missing = []
    if (!body.urls || typeof body.urls !== 'object') missing.push('urls')
    if (!body.policy || typeof body.policy !== 'object') missing.push('policy')
    if (!body.proxy || typeof body.proxy !== 'object') missing.push('proxy')
    if (missing.length) throw new Error(`缺少字段：${missing.join(', ')}`)
    return `urls.lan=${(body.urls.lan || []).length} 个，proxy.running=${body.proxy.running}`
  })

  // 网关端口对齐（默认 3081；如环境变量覆盖则通过 admin policy 设置）
  if (adminToken) {
    const currentPort = state && state.body && state.body.proxy ? Number(state.body.proxy.port) : null
    policyOriginalPort = currentPort
    if (currentPort !== GATEWAY_PORT) {
      const res = await adminOp(adminToken, { op: 'policy', policy: { proxyPort: GATEWAY_PORT, requireVpnForWan: false } })
      if (res.status === 200 && res.body && res.body.ok) info('网关端口配置', `已通过 admin policy 设为 ${GATEWAY_PORT}`)
      else info('网关端口配置', `设置失败（HTTP ${res.status} ${JSON.stringify(res.body)}），继续按 ${currentPort} 探测`)
    }
  }

  // ── C. 启动网关代理 ──
  await check(`c1 admin 启动代理（端口 ${GATEWAY_PORT}）返回 ok:true`, async () => {
    if (!adminToken) throw new Error('缺少 adminToken（b3 失败）')
    const started = await adminProxy(adminToken, 'start')
    if (!started.ok) throw new Error(`管理接口拒绝：${started.attempts.join(' ; ')}`)
    proxyStarted = true
    const body = started.res.body || {}
    return `used=${JSON.stringify(started.used)}，pid=${body.pid}`
  })

  await check(`c2 网关端口 ${GATEWAY_PORT} 可连接`, async () => {
    if (!proxyStarted) throw new Error('代理未启动（c1 失败）')
    await waitForPort(GATEWAY_PORT, 15000 * timeoutScale)
    return `127.0.0.1:${GATEWAY_PORT} 已监听`
  })

  await check('c3 未批准访问网关根路径 302 到 gate.html', async () => {
    if (!proxyStarted) throw new Error('代理未启动（c1 失败）')
    const res = await getJson(`${GW}/`, { headers: { 'user-agent': IPHONE_UA } })
    if (res.status !== 302) throw new Error(`HTTP ${res.status}（期望 302）`)
    const location = res.headers.get('location') || ''
    if (!location.includes('/dsh-mobile/gate.html')) throw new Error(`location=${location}（期望含 /dsh-mobile/gate.html）`)
    return `HTTP 302 → ${location}`
  })

  // ── D. 移动端（iPhone UA 390x844）首次访问：门禁页 ──
  await check('d1 移动端首次访问最终落到 /dsh-mobile/gate.html', async () => {
    if (!proxyStarted) throw new Error('代理未启动（c1 失败）')
    mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      userAgent: IPHONE_UA,
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 3,
      locale: 'zh-CN',
    })
    const gatePage = await mobileContext.newPage()
    attachDiagnostics(gatePage, 'mobile-gate')
    await gatePage.goto(`${GW}/`, { waitUntil: 'domcontentloaded', timeout: 30000 * timeoutScale })
    await gatePage.waitForURL((url) => String(url).includes('/dsh-mobile/gate.html'), { timeout: 15000 * timeoutScale })
    if (!gatePage.url().includes('/dsh-mobile/gate.html')) throw new Error(`最终 URL=${gatePage.url()}`)
    return `最终 URL=${gatePage.url()}`
  })

  await check('d2 gate 页面渲染门禁 UI', async () => {
    const gatePage = mobileContext ? mobileContext.pages().find((p) => p.url().includes('gate.html')) : null
    if (!gatePage) throw new Error('gate 页面不存在（d1 失败）')
    await gatePage.waitForFunction(
      () => {
        const view = document.getElementById('view')
        if (!view) return false
        return /批准|申请访问|等待|进入|VPN/.test(view.innerText || '')
      },
      null,
      { timeout: 15000 * timeoutScale },
    )
    const title = await gatePage.title()
    const text = (await gatePage.locator('body').innerText()).replace(/\s+/g, ' ').trim().slice(0, 120)
    const cardCount = await gatePage.locator('.card, #view, button').count()
    return `title="${title}"，UI 元素=${cardCount}，正文片段="${text}"`
  })

  // ── E. 注册 → 批准 → 已批准移动端加载真正的 SPA ──
  await check('e1 经 API 注册设备（非本机 hostname，约定为 pending）', async () => {
    registeredDeviceId = `e2e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`.slice(0, 64)
    const res = await getJson(`${MAIN}/dsh-mobile/api/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ deviceId: registeredDeviceId, name: 'E2E iPhone', hostname: 'e2e-iphone' }),
    })
    if (res.status !== 200 || !res.body || res.body.ok !== true) {
      throw new Error(`HTTP ${res.status} ${JSON.stringify(res.body)}`)
    }
    if (res.body.status !== 'pending') throw new Error(`注册后 status=${res.body.status}（期望 pending）`)
    return `deviceId=${registeredDeviceId}，status=pending`
  })

  await check('e2 PC 端 admin 批准设备', async () => {
    if (!registeredDeviceId) throw new Error('设备未注册（e1 失败）')
    if (!adminToken) throw new Error('缺少 adminToken（b3 失败）')
    const res = await adminOp(adminToken, { op: 'approve', deviceId: registeredDeviceId })
    if (res.status !== 200 || !res.body || res.body.ok !== true) {
      throw new Error(`HTTP ${res.status} ${JSON.stringify(res.body)}`)
    }
    // 复核：带 token 的 /state 应能列出该设备且状态 approved
    const after = await getJson(`${MAIN}/dsh-mobile/api/state`, {
      headers: { 'x-dshm-admin-token': adminToken },
    })
    const device = after.body && Array.isArray(after.body.devices)
      ? after.body.devices.find((d) => d.id === registeredDeviceId)
      : null
    if (!device) throw new Error('批准后 /state devices 列表未包含该设备')
    if (device.status !== 'approved') throw new Error(`批准后设备状态=${device.status}`)
    return `deviceId=${registeredDeviceId}，status=approved`
  })

  await check('e3 已批准移动端经网关加载真正的 SPA', async () => {
    if (!proxyStarted) throw new Error('代理未启动（c1 失败）')
    if (!mobileContext) throw new Error('移动 context 不存在（d1 失败）')
    if (!registeredDeviceId) throw new Error('设备未注册（e1 失败）')
    // 让移动浏览器携带已批准设备的 cookie（等价于 gate 页注册后 PC 批准的状态）
    await mobileContext.addCookies([
      { name: 'dshm_dev', value: registeredDeviceId, url: `${GW}/`, sameSite: 'Lax' },
    ])
    const appPage = await mobileContext.newPage()
    attachDiagnostics(appPage, 'mobile-app')
    await appPage.goto(`${GW}/`, { waitUntil: 'domcontentloaded', timeout: 30000 * timeoutScale })
    await appPage.waitForFunction(
      () => String(document.title).includes('DeepSeek Harness') && !String(location.pathname).includes('gate.html'),
      null,
      { timeout: 25000 * timeoutScale },
    )
    const title = await appPage.title()
    const bootCount = await appPage.locator('script[src*="/dsh-mobile/api/boot.js"]').count()
    return `url=${appPage.url()}，title="${title}"，boot.js 注入=${bootCount > 0}`
  })

  await check('e4 已批准移动端 document.cookie 含 dshm_dev', async () => {
    const appPage = mobileContext
      ? mobileContext.pages().find((p) => !p.isClosed() && !p.url().includes('gate.html'))
      : null
    if (!appPage) throw new Error('SPA 页面不存在（e3 失败）')
    const cookie = await appPage.evaluate(() => document.cookie)
    const match = String(cookie)
      .split('; ')
      .find((part) => part.startsWith('dshm_dev='))
    if (!match) throw new Error(`document.cookie 中无 dshm_dev（cookie="${cookie}"）`)
    return `document.cookie 含 ${match.slice(0, 40)}…`
  })

  // ── F. gate.html 直连可访问 ──
  let gateHtmlRes = null
  await check('f1 GET /dsh-mobile/gate.html 返回 HTTP 200', async () => {
    gateHtmlRes = await getJson(`${MAIN}/dsh-mobile/gate.html`)
    if (gateHtmlRes.status !== 200) throw new Error(`HTTP ${gateHtmlRes.status}`)
    const length = gateHtmlRes.headers.get('content-length') || `${gateHtmlRes.size}（body 实测）`
    return `HTTP 200，content-length=${length}`
  })

  await check('f2 gate.html content-type 为 text/html', async () => {
    if (!gateHtmlRes) throw new Error('gate.html 未取到（f1 失败）')
    const contentType = String(gateHtmlRes.contentType)
    if (!contentType.includes('text/html')) throw new Error(`content-type=${contentType}`)
    return `content-type=${contentType}`
  })
}

// ═══════════════════════════ v2.0 可选断言（默认 SKIP） ═══════════════════════════
/**
 * v2.0 契约尚在实现中，以下按「候选路径探测」编写：
 *  - 未实现的资源/接口 → SKIP（不判失败）
 *  - 实现了但格式错误 → FAIL（真实缺陷）
 * v2 契约确定后，把候选数组收敛为准确路径即可。
 */
function v2Checks() {
  const state = { manifest: null, manifestPath: '' }

  // 基础 DSH 内核本身已提供 /manifest.webmanifest（name/icons 齐全）与 SPA fallback，
  // 因此 v2 断言只认「插件专属」证据：/dsh-mobile/* 路由，或 index/boot.js 里的插件钩子，
  // 避免把内核已有能力误判为插件 v2 已实现。
  const MANIFEST_CANDIDATES = [
    '/dsh-mobile/manifest.webmanifest',
    '/dsh-mobile/manifest.json',
    '/dsh-mobile/pwa/manifest.webmanifest',
    '/dsh-mobile/api/manifest',
  ]
  const ICON_CANDIDATES = [
    '/dsh-mobile/icons/icon-192.png',
    '/dsh-mobile/icons/icon-512.png',
    '/dsh-mobile/icon-192.png',
    '/dsh-mobile/icon-512.png',
    '/dsh-mobile/pwa/icon-192.png',
  ]
  const OFFLINE_CANDIDATES = [
    '/dsh-mobile/offline.html',
    '/dsh-mobile/offline',
    '/dsh-mobile/pwa/offline.html',
  ]
  const REMOTE_CANDIDATES = [
    '/dsh-mobile/api/tailscale',
    '/dsh-mobile/api/tailscale/status',
    '/dsh-mobile/api/remote',
    '/dsh-mobile/api/remote/status',
    '/dsh-mobile/api/tailscale?op=status',
  ]
  const isJson = (res) => String(res.contentType || '').includes('json')
  const isSpaFallback = (res) =>
    String(res.contentType || '').includes('text/html') && String(res.text || '').includes('__DSH_BOOT__')

  return [
    {
      name: 'v2: PWA manifest 可访问并可解析',
      async run() {
        for (const candidate of MANIFEST_CANDIDATES) {
          const res = await getJson(MAIN + candidate)
          if (res.status === 404) continue
          if (res.status !== 200) throw new Error(`${candidate} 返回 HTTP ${res.status}（期望 200/404）`)
          if (!isJson(res)) continue // 非插件 JSON（SPA fallback 等）→ 视为尚未实现
          if (!res.body || typeof res.body !== 'object') throw new Error(`${candidate} content-type 为 JSON 但内容无法解析`)
          state.manifest = res.body
          state.manifestPath = candidate
          if (typeof res.body.name !== 'string' || !res.body.name) throw new Error(`${candidate} 缺 name`)
          if (!Array.isArray(res.body.icons) || res.body.icons.length === 0) throw new Error(`${candidate} 缺 icons[]`)
          return `${candidate}，name="${res.body.name}"，icons=${res.body.icons.length}`
        }
        throw new Error('SKIP')
      },
    },
    {
      name: 'v2: PWA 图标素材返回 200 且为图片',
      async run() {
        const urls = []
        if (state.manifest && Array.isArray(state.manifest.icons)) {
          for (const icon of state.manifest.icons.slice(0, 4)) {
            if (icon && typeof icon.src === 'string') urls.push(new URL(icon.src, MAIN + state.manifestPath).toString())
          }
        }
        const declared = urls.length > 0
        if (!declared) {
          for (const candidate of ICON_CANDIDATES) urls.push(MAIN + candidate)
        }
        for (const url of urls) {
          const res = await getJson(url)
          if (res.status === 404) {
            if (declared) throw new Error(`manifest 声明的图标 404：${url}`)
            continue
          }
          if (res.status !== 200) throw new Error(`${url} 返回 HTTP ${res.status}`)
          const contentType = String(res.contentType || '')
          if (!contentType.startsWith('image/')) {
            // manifest 声明为图标却不是图片 → 真实缺陷；静态候选命中的非图片 → 视为未实现
            if (declared) throw new Error(`manifest 声明的图标 content-type=${contentType}（期望 image/*）：${url}`)
            continue
          }
          return `${url}，content-type=${contentType}，${res.size}B`
        }
        throw new Error('SKIP')
      },
    },
    {
      name: 'v2: offline 离线页可访问',
      async run() {
        for (const candidate of OFFLINE_CANDIDATES) {
          const res = await getJson(MAIN + candidate)
          if (res.status === 404) continue
          if (res.status !== 200) throw new Error(`${candidate} 返回 HTTP ${res.status}`)
          const contentType = String(res.contentType || '')
          if (!contentType.includes('text/html')) throw new Error(`${candidate} content-type=${contentType}（期望 text/html）`)
          if (isSpaFallback(res)) continue // SPA 兜底返回的 index 不是离线页
          return `${candidate}，content-type=${contentType}，${res.size}B`
        }
        throw new Error('SKIP')
      },
    },
    {
      name: 'v2: 安装引导 / service worker 钩子存在',
      async run() {
        // 只认插件钩子：基础 DSH 的 index 本身已含 rel="manifest"，不能算插件 v2 命中。
        const indexRes = await getJson(MAIN + '/')
        const bootRes = await getJson(MAIN + '/dsh-mobile/api/boot.js')
        const sources = [
          ['index', String(indexRes.text || '')],
          ['boot.js', String(bootRes.text || '')],
        ]
        const patterns = [
          ['beforeinstallprompt', /beforeinstallprompt/],
          ['serviceWorker 注册', /serviceWorker\s*\.\s*register|navigator\.serviceWorker/],
          ['安装引导文案', /安装到主屏幕|添加到主屏幕|添加到桌面/],
          ['dshm-install 钩子', /dshm-install|dshmInstall/],
        ]
        const hits = []
        for (const [label, text] of sources) {
          for (const [name, re] of patterns) if (re.test(text)) hits.push(`${label}:${name}`)
        }
        if (hits.length === 0) throw new Error('SKIP')
        return `检测到 ${hits.join('、')}`
      },
    },
    {
      name: 'v2: Tailscale 一键远程 API 可用',
      async run() {
        // 契约未定：先无 token 探测；403/401 时带 adminToken 重试；405 视为路由存在但方法不符，跳过。
        for (const candidate of REMOTE_CANDIDATES) {
          for (const token of ['', adminToken]) {
            const res = token
              ? await getJson(MAIN + candidate, { headers: { 'x-dshm-admin-token': token } })
              : await getJson(MAIN + candidate)
            if (res.status === 404) break // 路径不存在 → 换下一个候选
            if (res.status === 405) break // 路由存在但 GET 不被接受 → 不能据此判定已实现
            if (res.status === 403 || res.status === 401) {
              if (!token && adminToken) continue // 无 token 被拒 → 带 token 重试
              throw new Error(`${candidate} 带管理 token 仍返回 HTTP ${res.status}`)
            }
            if (res.status !== 200) throw new Error(`${candidate} 返回 HTTP ${res.status}`)
            if (!isJson(res)) break // 非 JSON（SPA fallback 等）→ 视为未实现
            if (res.body && typeof res.body.ok === 'boolean') {
              return `${candidate} → ok:${res.body.ok}，body=${JSON.stringify(res.body).slice(0, 160)}`
            }
            throw new Error(`${candidate} JSON 响应缺 ok 字段：${JSON.stringify(res.body).slice(0, 160)}`)
          }
        }
        // 兜底信号：v2 计划在 /state 暴露 remote 字段
        try {
          const stateRes = await getJson(`${MAIN}/dsh-mobile/api/state`)
          if (stateRes.body && Object.prototype.hasOwnProperty.call(stateRes.body, 'remote')) {
            return `/state.remote 已暴露：${JSON.stringify(stateRes.body.remote).slice(0, 160)}`
          }
        } catch { /* 兜底探测失败忽略 */ }
        throw new Error('SKIP')
      },
    },
  ]
}

async function runV2Optional() {
  if (!V2) {
    for (const item of v2Checks()) skip(item.name, '未启用（E2E_V2=1 时运行；当前 v1.0.5 基线默认跳过）')
    return
  }
  info('v2 可选断言', 'E2E_V2=1 已启用：未实现的契约按 SKIP 处理，实现但格式错误按 FAIL 处理')
  for (const item of v2Checks()) {
    const t0 = Date.now()
    try {
      const detail = await item.run()
      results.push({ name: item.name, status: 'PASS', detail, ms: Date.now() - t0 })
      consoleLine('PASS', item.name, detail)
    } catch (error) {
      if (String(error.message) === 'SKIP') {
        skip(item.name, 'v2 契约尚未实现（资源/接口未找到）')
      } else {
        results.push({ name: item.name, status: 'FAIL', detail: error.message, ms: Date.now() - t0 })
        consoleLine('FAIL', item.name, error.message)
        await captureFailure(item.name)
      }
    }
  }
}

// ═══════════════════════════ 清理与汇总 ═══════════════════════════
function portPidHint(port) {
  try {
    const out = execSync('netstat -ano', { encoding: 'utf8' })
    const lines = out.split(/\r?\n/).filter((line) => line.includes('LISTENING') && new RegExp(`[:.]${port}\\s`).test(line))
    return lines.map((line) => line.trim()).join(' ; ')
  } catch {
    return ''
  }
}

async function finalize() {
  // 1) 关闭网关代理（admin proxy-stop）
  if (instance && adminToken && proxyStarted && !KEEP) {
    await check(`g1 admin 关闭网关代理（proxy-stop）`, async () => {
      const stopped = await adminProxy(adminToken, 'stop')
      if (!stopped.ok) throw new Error(`管理接口拒绝：${stopped.attempts.join(' ; ')}`)
      return `used=${JSON.stringify(stopped.used)}`
    })
    await check(`g2 网关端口 ${GATEWAY_PORT} 已释放`, async () => {
      await waitForPortClosed(GATEWAY_PORT, 15000 * timeoutScale)
      return `127.0.0.1:${GATEWAY_PORT} 已关闭`
    })
  } else {
    skip('g1 admin 关闭网关代理（proxy-stop）', KEEP ? 'E2E_KEEP=1 跳过清理' : '网关未启动，无需关闭')
    skip(`g2 网关端口 ${GATEWAY_PORT} 已释放`, KEEP ? 'E2E_KEEP=1 跳过清理' : '网关未启动，无需关闭')
  }

  // 2) 清理设备/策略（best effort，不影响判定）
  if (instance && adminToken && !KEEP) {
    if (registeredDeviceId) {
      try {
        const res = await adminOp(adminToken, { op: 'forget', deviceId: registeredDeviceId })
        info('清理测试设备', `${registeredDeviceId} → HTTP ${res.status}`)
      } catch (error) {
        info('清理测试设备失败', error.message)
      }
    }
    if (policyOriginalPort !== null && policyOriginalPort !== GATEWAY_PORT) {
      try {
        await adminOp(adminToken, { op: 'policy', policy: { proxyPort: policyOriginalPort } })
        info('恢复网关端口配置', String(policyOriginalPort))
      } catch { /* best effort */ }
    }
  }

  // 3) 关闭浏览器
  try {
    if (browser) await browser.close()
  } catch (error) {
    info('关闭浏览器异常', error.message)
  }

  // 4) 停止实例 + 校验主端口释放
  if (instance && !KEEP) {
    await check(`g3 DSH 实例已停止且端口 ${MAIN_PORT} 已释放`, async () => {
      await instance.stop({ timeoutMs: 20000 * timeoutScale })
      if (await isPortOpen(MAIN_PORT)) throw new Error(`端口 ${MAIN_PORT} 仍可连接`)
      return `pid=${instance.pid}，127.0.0.1:${MAIN_PORT} 已关闭`
    })
  } else {
    skip(`g3 DSH 实例已停止且端口 ${MAIN_PORT} 已释放`, KEEP ? 'E2E_KEEP=1 跳过清理（实例 pid=' + (instance && instance.pid) + '）' : '实例未启动')
    if (KEEP && instance) info('E2E_KEEP=1 提示', `实例仍在运行：url=${instance.url} pid=${instance.pid}，请手动 taskkill /F /T /PID ${instance.pid}`)
  }
}

function writeArtifacts() {
  mkdirp(ARTIFACT_DIR)
  const summary = {
    stamp: STAMP,
    startedAt: new Date(startedAt).toISOString(),
    finishedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    config: {
      mainPort: MAIN_PORT,
      gatewayPort: GATEWAY_PORT,
      home: HOME,
      v2: V2,
      headful: !HEADLESS,
      chrome: safeChromePath(),
    },
    env: {
      pluginVersion: readPluginVersion(),
      node: process.version,
      platform: process.platform,
    },
    counts: countResults(),
    results,
    hints: {
      cleanup: `若仍残留端口，可执行：netstat -ano | findstr :${MAIN_PORT} / ${GATEWAY_PORT}，然后 taskkill /F /T /PID <pid>`,
      portPidHint: portPidHint(MAIN_PORT) || portPidHint(GATEWAY_PORT) || '',
    },
  }
  try {
    fs.writeFileSync(path.join(ARTIFACT_DIR, 'summary.json'), JSON.stringify(summary, null, 2), 'utf8')
    if (instance) fs.writeFileSync(path.join(ARTIFACT_DIR, 'dsh-web.log'), instance.getLog() || '', 'utf8')
    info('测试产物目录', ARTIFACT_DIR)
  } catch (error) {
    info('写入测试产物失败', error.message)
  }
}

function safeChromePath() {
  try { return resolveChrome() } catch { return '' }
}

function readPluginVersion() {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version || 'unknown'
  } catch {
    return 'unknown'
  }
}

function countResults() {
  const count = { PASS: 0, FAIL: 0, SKIP: 0, total: results.length }
  for (const item of results) count[item.status] = (count[item.status] || 0) + 1
  return count
}

function printSummary() {
  const counts = countResults()
  const durationS = ((Date.now() - startedAt) / 1000).toFixed(1)
  console.log('')
  console.log('═'.repeat(72))
  console.log(`dsh-mobile-access E2E 汇总：PASS ${counts.PASS} / FAIL ${counts.FAIL} / SKIP ${counts.SKIP}（共 ${counts.total} 条），耗时 ${durationS}s`)
  if (counts.FAIL > 0) {
    console.log('失败项：')
    for (const item of results.filter((r) => r.status === 'FAIL')) console.log(`  [FAIL] ${item.name} — ${item.detail}`)
  }
  const pass = counts.FAIL === 0
  console.log(pass ? '结果：全部基线断言通过 ✅' : '结果：存在失败项 ❌')
  console.log(`产物目录：${ARTIFACT_DIR}`)
  console.log('═'.repeat(72))
}

// ═══════════════════════════ main ═══════════════════════════
async function main() {
  info('运行环境', `node ${process.version} / ${process.platform} / 插件 v${readPluginVersion()}`)
  info('目标', `主实例 ${MAIN}，网关 ${GW}，DSH_HOME=${HOME}`)
  if (V2) info('模式', 'E2E_V2=1（v2.0 可选断言启用）')
  if (KEEP) info('模式', 'E2E_KEEP=1（跳过清理，将保留进程/端口）')
  mkdirp(ARTIFACT_DIR)

  // setup: Chrome
  let chromium = null
  await check('setup: 系统 Chrome 可用并启动 Chromium', async () => {
    const chromePath = resolveChrome()
    const playwright = loadPlaywright()
    chromium = playwright.chromium
    browser = await chromium.launch({
      executablePath: chromePath,
      headless: HEADLESS,
      args: ['--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking'],
    })
    const version = browser.version()
    return `${chromePath}（${version}，headless=${HEADLESS}）`
  })
  if (!browser) return

  // setup: 网关端口空闲
  let gatewayPortFree = true
  await check(`setup: 网关端口 ${GATEWAY_PORT} 启动前空闲`, async () => {
    if (await isPortOpen(GATEWAY_PORT)) {
      gatewayPortFree = false
      throw new Error(
        `端口 ${GATEWAY_PORT} 已被占用（可能是上次测试残留的网关进程）。` +
          `请执行 netstat -ano | findstr :${GATEWAY_PORT} 查 PID 后 taskkill /F /T /PID <pid>，或设置 E2E_GATEWAY_PORT`,
      )
    }
    return `127.0.0.1:${GATEWAY_PORT} 空闲`
  })

  // setup: 主实例
  await check(`setup: 启动隔离 DSH 实例（${MAIN}）`, async () => {
    instance = await startInstance({ port: MAIN_PORT, home: HOME, timeoutMs: 90000, verbose: process.env.E2E_VERBOSE === '1' })
    const sync = instance.profileSync || { ok: true, skipped: true }
    if (sync.ok && !sync.skipped) {
      info('profile 依赖同步', 'pnpm install 完成（file: 依赖是拷贝，已刷新为当前工作树代码）')
    } else if (sync.skipped) {
      info('profile 依赖同步', `已跳过（${sync.reason || '跳过'}）`)
    } else {
      info('profile 依赖同步失败', String(sync.reason || '未知原因'))
    }
    return `pid=${instance.pid}，profile=${instance.profileDir}`
  })
  if (!instance) {
    info('中止', '实例未就绪，跳过基线断言（详见失败信息与日志）')
    return
  }

  if (!gatewayPortFree) {
    info('中止', `网关端口 ${GATEWAY_PORT} 被占用，跳过门禁/网关相关断言`)
    return
  }

  try {
    await runBaseline()
  } catch (error) {
    results.push({ name: 'baseline: 未预期异常', status: 'FAIL', detail: error.message, ms: 0 })
    consoleLine('FAIL', 'baseline: 未预期异常', error.message)
  }

  await runV2Optional()
}

// 顶层执行：确保 finally 一定清理并输出汇总
main()
  .catch((error) => {
    results.push({ name: '运行器异常', status: 'FAIL', detail: error && error.message ? error.message : String(error), ms: 0 })
    consoleLine('FAIL', '运行器异常', error && error.message ? error.message : String(error))
  })
  .then(finalize)
  .catch((error) => {
    console.error(`[FAIL] 清理阶段异常：${error && error.message ? error.message : error}`)
    results.push({ name: '清理异常', status: 'FAIL', detail: String(error && error.message ? error.message : error), ms: 0 })
  })
  .then(() => {
    writeArtifacts()
    printSummary()
    const counts = countResults()
    process.exitCode = counts.FAIL > 0 ? 1 : 0
  })
