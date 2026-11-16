/**
 * dsh-mobile-access E2E harness.
 *
 * 职责：在**隔离的 DSH_HOME** 上启动一个真实的 `dsh web` 实例，等待其 HTTP 就绪，
 * 返回可清理的句柄；并提供端口/HTTP 探测工具。测试本身（Playwright 驱动系统 Chrome）
 * 见 tests/e2e.mjs。
 *
 * 设计约束：
 *  - 不依赖任何第三方 npm 包（只用 node: 内置模块），便于 `node tests/harness.mjs` 自检。
 *  - 不修改仓库 lib/index.js、package.json 等受保护文件；实例从 profile 的
 *    node_modules 软链加载插件。
 *  - Windows 下用 `taskkill /F /T /PID <pid>` 杀整棵进程树（dsh web 会派生网关子进程），
 *    清理后轮询确认端口释放。
 *
 * 典型用法：
 *   import { startInstance, waitForHttp, waitForPort, waitForPortClosed, findFreePort } from './harness.mjs'
 *   const inst = await startInstance({ port: 16001 })
 *   try { ... } finally { await inst.stop() }
 */

import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import path from 'node:path'

export const DEFAULT_HOME = 'C:/Users/TongYiLinC/dsh-e2e-home'
export const DEFAULT_PROFILE = 'web'
const IS_WIN = process.platform === 'win32'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** 冒烟探针：判断 TCP 端口当前是否可连接（不抛错）。 */
export function isPortOpen(port, host = '127.0.0.1', timeoutMs = 1200) {
  return new Promise((resolve) => {
    const socket = net.connect({ port: Number(port), host })
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      socket.destroy()
      resolve(value)
    }
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
    socket.setTimeout(timeoutMs, () => finish(false))
  })
}

/**
 * 等待端口可连接。超时抛错。
 * @returns {Promise<true>}
 */
export async function waitForPort(port, timeoutMs = 30000, host = '127.0.0.1') {
  const started = Date.now()
  const deadline = started + timeoutMs
  while (Date.now() < deadline) {
    if (await isPortOpen(port, host, 800)) return true
    await sleep(150)
  }
  throw new Error(`等待端口 ${host}:${port} 可连接超时（${timeoutMs}ms）`)
}

/** 等待端口关闭（清理校验用）。超时抛错。 */
export async function waitForPortClosed(port, timeoutMs = 15000, host = '127.0.0.1') {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (!(await isPortOpen(port, host, 600))) return true
    await sleep(150)
  }
  throw new Error(`端口 ${host}:${port} 在 ${timeoutMs}ms 内仍未释放`)
}

/** 让操作系统分配一个空闲的本地 TCP 端口（测试扩展/调试用）。 */
export function findFreePort(host = '127.0.0.1') {
  return new Promise((resolve, reject) => {
    const server = net.createServer()
    server.unref()
    server.on('error', reject)
    server.listen(0, host, () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

/**
 * 单次 HTTP GET（不跟随重定向），返回 { status, headers, body }。
 * 用于端口探测与短请求；业务断言建议用 fetch（见 e2e.mjs）。
 */
export function httpGet(url, timeoutMs = 5000, { followRedirects = false, maxRedirects = 5 } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, { timeout: timeoutMs }, async (res) => {
      const chunks = []
      res.on('data', (c) => chunks.push(c))
      res.on('end', () => {
        const result = { status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }
        const location = res.headers.location
        if (followRedirects && location && result.status >= 300 && result.status < 400 && maxRedirects > 0) {
          const next = new URL(location, url).toString()
          httpGet(next, timeoutMs, { followRedirects, maxRedirects: maxRedirects - 1 }).then(resolve, reject)
          return
        }
        resolve(result)
      })
    })
    req.on('timeout', () => { req.destroy(new Error(`HTTP GET 超时（${timeoutMs}ms）：${url}`)) })
    req.on('error', reject)
  })
}

/**
 * 轮询等待 URL 返回期望的 HTTP 状态码（默认 200），返回最后一次成功的 {status,headers,body}。
 *
 * @param {string} url
 * @param {number} timeoutMs
 * @param {{ expect?: number, abort?: () => (null|Error|string) }} [options]
 *        abort 在每轮探测前调用：返回非空表示应中止（用于「进程已退出」快速失败）。
 */
export async function waitForHttp(url, timeoutMs = 30000, options = {}) {
  const { expect = 200, abort = null } = options
  const deadline = Date.now() + timeoutMs
  let lastError = '尚未收到任何响应'
  while (Date.now() < deadline) {
    if (abort) {
      const reason = abort()
      if (reason) throw new Error(typeof reason === 'string' ? reason : reason.message || String(reason))
    }
    try {
      const res = await httpGet(url, 4000)
      lastError = `HTTP ${res.status}`
      if (res.status === expect) return res
    } catch (error) {
      lastError = error && error.message ? error.message : String(error)
    }
    await sleep(250)
  }
  throw new Error(`等待 ${url} 返回 ${expect} 超时（${timeoutMs}ms），最后结果：${lastError}`)
}

function killTree(pid) {
  if (!pid) return
  if (IS_WIN) {
    spawnSync('taskkill', ['/F', '/T', '/PID', String(pid)], { stdio: 'ignore', windowsHide: true })
    return
  }
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {
    try { process.kill(pid, 'SIGKILL') } catch { /* already gone */ }
  }
}

function tail(text, lines = 25) {
  const arr = String(text || '').trim().split(/\r?\n/)
  return arr.slice(Math.max(0, arr.length - lines)).join('\n')
}

/**
 * 构造跨平台 spawn 参数。
 * - POSIX：直接执行 dsh。
 * - Windows：dsh 解析到 `dsh.cmd` shim，只有 cmd.exe 能执行；把「命令 + 受控参数」
 *   拼成一行交给 `cmd /d /s /c "..."`，用 windowsVerbatimArguments 保证引号原样传递。
 *   这样既避免 Node 的 DEP0190（shell:true + args 数组）告警，也不需要转义用户输入
 *   （此处参数只有数字端口与固定子命令）。
 */
function buildSpawn(bin, args) {
  if (!IS_WIN) return { file: bin, argv: args, verbatim: false }
  const quote = (value) => {
    const text = String(value)
    if (text === '') return '""'
    return /[\s"]/.test(text) ? `"${text.replace(/"/g, '\\"')}"` : text
  }
  const command = [bin, ...args].map(quote).join(' ')
  return {
    file: process.env.ComSpec || 'cmd.exe',
    argv: ['/d', '/s', '/c', `"${command}"`],
    verbatim: true,
  }
}

/**
 * 同步 profile 依赖。
 *
 * 重要（实测）：pnpm 对 `file:` 依赖是**拷贝**（isolated 布局下复制到 .pnpm 虚拟 store），
 * 不是指向源仓库的软链。因此「改 lib/index.js 后重启实例即生效」并不成立——必须重跑
 * `pnpm install` 让拷贝刷新。E2E 每次启动前自动同步一次（约 0.5–1s），保证测的是当前
 * 工作树代码。可用 E2E_SKIP_SYNC=1 跳过（外部已手工同步时）。
 */
function syncProfile(profileDir) {
  if (process.env.E2E_SKIP_SYNC === '1') return { ok: true, skipped: true, reason: 'E2E_SKIP_SYNC=1' }
  const spec = buildSpawn(process.env.PNPM_BIN || 'pnpm', ['install', '--silent'])
  const result = spawnSync(spec.file, spec.argv, {
    cwd: profileDir,
    windowsVerbatimArguments: spec.verbatim,
    windowsHide: true,
    encoding: 'utf8',
    timeout: 180000,
  })
  if (result.error) return { ok: false, skipped: false, reason: String(result.error.message || result.error) }
  if (result.status !== 0) {
    return { ok: false, skipped: false, reason: `pnpm install exit=${result.status}：${tail(result.stderr || result.stdout, 8)}` }
  }
  return { ok: true, skipped: false }
}

/**
 * 启动隔离的 `dsh web` 实例并等待就绪。
 *
 * @param {object} [options]
 * @param {number} [options.port=16001]        主服务端口（只监听 127.0.0.1）
 * @param {string} [options.home]              DSH_HOME（默认 E2E_HOME 环境变量或 DEFAULT_HOME）
 * @param {string} [options.profile='web']     profile 名，对应 <home>/profiles/<name>
 * @param {number} [options.timeoutMs=60000]   就绪超时
 * @param {boolean} [options.verbose=false]    把实例日志同步打印到 stdout
 * @param {boolean} [options.syncProfile=true] 启动前在 profile 目录跑 pnpm install（刷新 file: 依赖拷贝）
 * @param {Record<string,string>} [options.env] 额外环境变量（覆盖继承值）
 * @returns {Promise<{url:string,port:number,pid:number,home:string,profileDir:string,
 *   profileSync:{ok:boolean,skipped:boolean,reason?:string},
 *   getLog:()=>string, stop:(opts?:{timeoutMs?:number})=>Promise<void>}>}
 */
export async function startInstance(options = {}) {
  const {
    port = 16001,
    home = process.env.E2E_HOME || DEFAULT_HOME,
    profile = DEFAULT_PROFILE,
    timeoutMs = 60000,
    verbose = false,
    syncProfile: doSync = true,
    env = {},
  } = options

  const profileDir = path.join(home, 'profiles', profile)
  if (!existsSync(home)) throw new Error(`DSH_HOME 不存在：${home}`)
  if (!existsSync(profileDir)) throw new Error(`profile 目录不存在：${profileDir}`)
  // pnpm 的 file: 依赖是拷贝而非软链：每次启动前刷新，确保实例加载当前工作树代码。
  const profileSync = doSync ? syncProfile(profileDir) : { ok: true, skipped: true, reason: 'syncProfile=false' }
  if (!profileSync.ok) {
    process.stderr.write(`[WARN] profile 依赖同步失败（将按现有拷贝启动，可能不是最新代码）：${profileSync.reason}
`)
  }
  if (await isPortOpen(port)) {
    throw new Error(
      `端口 127.0.0.1:${port} 已被占用，无法启动隔离实例。` +
        `请先停止占用进程（netstat -ano | findstr :${port} 后 taskkill /F /T /PID <pid>），` +
        `或设置 E2E_MAIN_PORT 换一个空闲端口。`,
    )
  }

  const bin = process.env.DSH_BIN || 'dsh'
  const args = ['web', '--port', String(port)]
  // Windows 下 dsh 是 .cmd shim，必须经 cmd.exe 解析；但不使用 shell:true（会触发
  // Node DEP0190 并带来注入风险），改为显式拼一条受控命令行交给 cmd /d /s /c。
  const spawnSpec = buildSpawn(bin, args)
  const child = spawn(spawnSpec.file, spawnSpec.argv, {
    cwd: profileDir,
    env: { ...process.env, DSH_HOME: String(home).replace(/\\/g, '/'), ...env },
    windowsVerbatimArguments: spawnSpec.verbatim,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let log = ''
  const append = (chunk) => {
    const text = chunk.toString()
    log += text
    if (verbose) process.stdout.write(text)
  }
  if (child.stdout) child.stdout.on('data', append)
  if (child.stderr) child.stderr.on('data', append)

  let exitInfo = null
  const exited = new Promise((resolve) => {
    child.once('exit', (code, signal) => {
      exitInfo = { code, signal }
      resolve(exitInfo)
    })
    child.once('error', (error) => {
      exitInfo = { code: null, signal: null, error: String(error && error.message ? error.message : error) }
      resolve(exitInfo)
    })
  })
  // 后台实例退出不应造成 unhandled rejection
  exited.catch(() => {})

  const url = `http://127.0.0.1:${port}`
  let stopped = false

  async function stop(stopOptions = {}) {
    if (stopped) return
    stopped = true
    if (!exitInfo) {
      try { killTree(child.pid) } catch { /* best effort */ }
    }
    await Promise.race([exited, sleep(5000)])
    try {
      await waitForPortClosed(port, stopOptions.timeoutMs ?? 15000)
    } catch {
      // 进程已退出但端口探测仍有连接缓存时再兜底一次强制清理
      if (!exitInfo) {
        try { killTree(child.pid) } catch { /* best effort */ }
        await sleep(500)
      }
      throw new Error(`实例停止后端口 ${port} 仍被占用（pid=${child.pid}）；请手动检查 netstat -ano`)
    }
  }

  try {
    await waitForHttp(url + '/', timeoutMs, {
      expect: 200,
      abort: () => {
        if (!exitInfo) return null
        const reason = exitInfo.error || `exit code=${exitInfo.code} signal=${exitInfo.signal}`
        return `dsh web 启动失败（${reason}）：\n${tail(log)}`
      },
    })
  } catch (error) {
    try { killTree(child.pid) } catch { /* best effort */ }
    await sleep(300)
    throw new Error(`${error.message}\n--- dsh web 日志（末尾）---\n${tail(log)}`)
  }

  return {
    url,
    port,
    pid: child.pid,
    home: String(home),
    profileDir,
    profileSync,
    getLog: () => log,
    stop,
  }
}
