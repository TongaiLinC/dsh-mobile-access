/* ════════════════════════════════════════════════════════════════════
   DSH 移动端 · 专用移动界面（v2.3）
   纯浏览器 ES 模块，无构建步骤；通过同源 DSH RPC（/api/<endpoint>）与
   WebSocket（/api/remote.mux · session/follow）读写电脑上的会话。
   ════════════════════════════════════════════════════════════════════ */
'use strict'

/* ───────────────────────── 基础工具 ───────────────────────── */
const $ = (sel, root = document) => root.querySelector(sel)
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel))
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC_MAP[c])
const pad2 = (n) => (n < 10 ? '0' : '') + n
const uuid = () => {
  try { if (crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID() } catch (e) {}
  return 'm-' + Date.now().toString(36) + '-' + Math.random().toString(16).slice(2, 12)
}
const cssId = (s) => (window.CSS && CSS.escape ? CSS.escape(String(s)) : String(s).replace(/["\\]/g, '\\$&'))
const baseName = (p) => String(p || '').replace(/[\\/]+$/, '').split(/[\\/]/).pop() || String(p || '')
const tzName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai' } catch (e) { return 'Asia/Shanghai' } }
const startOfDay = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime() }
function relTime(ts) {
  if (!ts) return ''
  const d = new Date(ts); const now = Date.now()
  const diff = now - ts
  const today = startOfDay(now)
  const day = startOfDay(ts)
  if (day >= today) {
    if (diff < 60000) return '刚刚'
    if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前'
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes())
  }
  if (day === today - 86400000) return '昨天 ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes())
  if (d.getFullYear() === new Date(now).getFullYear()) return (d.getMonth() + 1) + '月' + d.getDate() + '日'
  return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日'
}
function toast(msg) {
  const el = $('#toast'); if (!el || !msg) return
  el.textContent = String(msg)
  el.classList.add('show')
  clearTimeout(toast._t)
  toast._t = setTimeout(() => el.classList.remove('show'), 2400)
}
function copyText(text) {
  const done = () => toast('已复制')
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done)); return }
  } catch (e) {}
  fallbackCopy(text, done)
}
function fallbackCopy(text, done) {
  try {
    const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done()
  } catch (e) { toast('复制失败，请长按手动复制') }
}

/* ───────────────────────── 图标 ───────────────────────── */
const S = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`
const I = {
  plus: S('<path d="M12 5v14M5 12h14"/>'),
  search: S('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>'),
  x: S('<path d="M6 6l12 12M18 6 6 18"/>'),
  refresh: S('<path d="M20 11a8 8 0 0 0-14.3-4.3L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.3 4.3L20 16"/><path d="M20 20v-4h-4"/>'),
  sun: S('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  moon: S('<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z"/>'),
  auto: S('<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor" stroke="none"/>'),
  back: S('<path d="M15 5l-7 7 7 7"/>'),
  more: S('<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
  send: S('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  stop: S('<rect x="7" y="7" width="10" height="10" rx="2.2" fill="currentColor" stroke="none"/>'),
  chevRight: '<svg class="s-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  up: S('<path d="M12 19V5M6 11l6-6 6 6"/>'),
  down: S('<path d="M12 5v14M6 13l6 6 6-6"/>'),
  folder: S('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>'),
  chat: S('<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.5-4.8A8 8 0 1 1 21 12Z"/><path d="M8.5 11h.01M12 11h.01M15.5 11h.01"/>'),
  chatOutline: S('<path d="M21 12a8 8 0 0 1-11.5 7.2L4 21l1.5-4.8A8 8 0 1 1 21 12Z"/>'),
  queue: S('<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1.1" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.1" fill="currentColor" stroke="none"/>'),
  chevDown: S('<path d="m6 9 6 6 6-6"/>'),
  forward: S('<path d="M5 12h13M13 6l6 6-6 6"/>'),
  install: S('<path d="M12 4v10M8 10l4 4 4-4"/><path d="M5 19h14"/>'),
  spark: S('<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z"/>'),
  copy: S('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'),
  edit: S('<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="M13.5 6.5l4 4"/>'),
  external: S('<path d="M14 5h5v5"/><path d="M19 5l-8 8"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/>'),
  check: S('<path d="m5 12.5 4.5 4.5L19 7"/>'),
  warn: S('<path d="M12 4 2.8 19.5h18.4Z"/><path d="M12 10v4.5M12 17.2h.01"/>'),
  brain: S('<path d="M9.5 4a3 3 0 0 0-3 3 3 3 0 0 0-1 5.8A3.2 3.2 0 0 0 9 18h2V5.5A1.5 1.5 0 0 0 9.5 4Z"/><path d="M14.5 4a3 3 0 0 1 3 3 3 3 0 0 1 1 5.8A3.2 3.2 0 0 1 15 18h-2V5.5A1.5 1.5 0 0 1 14.5 4Z"/>'),
  wrench: S('<path d="M14.5 6.5a4 4 0 0 0 5 5L11 20a2.1 2.1 0 0 1-3-3L16.5 8.5"/>'),
  terminal: S('<path d="m5 8 4 4-4 4M12 17h7"/>'),
  file: S('<path d="M6 3h8l4 4v14H6Z"/><path d="M14 3v4h4"/>'),
  globe: S('<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.8 3 3.5 5.6 3.5 8.5s-.7 5.5-3.5 8.5c-2.8-3-3.5-5.6-3.5-8.5s.7-5.5 3.5-8.5Z"/>'),
  share: S('<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>'),
  plusSquare: S('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  sidebar: S('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>'),
  attach: S('<path d="M20 11.5 12 19.5a4.5 4.5 0 0 1-6.4-6.4l8-8a3 3 0 0 1 4.3 4.3l-8 8a1.6 1.6 0 0 1-2.3-2.3l7.4-7.4"/>'),
  mic: S('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>'),
  shield: S('<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.2 7.5 9.5 4.4-1.3 7.5-4.9 7.5-9.5V6Z"/><path d="m8.8 12 2.3 2.3 4.2-4.4"/>'),
  cpu: S('<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/>'),
  info: S('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),
  trash: S('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>'),
  image: S('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 15-5-5-8 8"/>'),
  chart: S('<path d="M4 20V5M4 20h16"/><path d="M8 16l3-4 3 3 5-7"/>'),
  clock: S('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  users: S('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.2 2.7-5.5 6-5.5s6 2.3 6 5.5"/><path d="M16 5.5a3 3 0 0 1 0 5.8M17.5 14.8c2.1.6 3.5 2.4 3.5 5.2"/>'),
  plug: S('<path d="M9 3v5M15 3v5"/><path d="M7 8h10v5a5 5 0 0 1-10 0Z"/><path d="M12 18v3"/>'),
  gear: S('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'),
  lock: S('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
}

/* ───────────────────────── 格式化工具 ───────────────────────── */
function fmtTok(n) {
  n = Number(n) || 0
  const scaled = (x) => (x >= 100 ? String(Math.round(x)) : String(Math.round(x * 10) / 10))
  if (n < 1000) return String(Math.round(n))
  if (n < 1000000) return scaled(n / 1000) + 'K'
  return scaled(n / 1000000) + 'M'
}
function fmtInt(n) { try { return Number(n || 0).toLocaleString('en-US') } catch (e) { return String(Math.round(Number(n) || 0)) } }
function fmtSize(b) {
  b = Number(b) || 0
  if (b < 1024) return b + ' B'
  if (b < 1048576) return (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB'
  return (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB'
}
function fmtDur(ms) {
  ms = Math.max(0, Number(ms) || 0)
  const s = ms / 1000
  if (s < 60) return String(Math.round(s * 10) / 10) + 's'
  const w = Math.round(s)
  return Math.floor(w / 60) + 'm' + (w % 60) + 's'
}
function fmtClock(ms) { const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000)); return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60) }
function proj(c, key) { return c && c.projections ? c.projections[key] : undefined }

/* ───────────────────────── 主题 ───────────────────────── */
const Theme = {
  key: 'dshm_m_theme',
  get() { try { return localStorage.getItem(this.key) || 'auto' } catch (e) { return 'auto' } },
  set(v) { try { localStorage.setItem(this.key, v) } catch (e) {} ; Theme.apply() },
  cycle() { const order = ['auto', 'light', 'dark']; const cur = order.indexOf(Theme.get()); Theme.set(order[(cur + 1) % order.length]); toast('主题：' + { auto: '跟随系统', light: '浅色', dark: '深色' }[Theme.get()]); syncThemeToHost() },
  isDark() { const t = Theme.get(); return t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) },
  apply() {
    const dark = Theme.isDark()
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', dark ? '#090f1b' : '#f3f6fb')
    const b = $('#themeBtn'); if (b) b.innerHTML = { auto: I.auto, light: I.sun, dark: I.moon }[Theme.get()] || I.auto
  },
}

/* ───────────────────────── Markdown 轻量渲染 ───────────────────────── */
function inlineMd(src) {
  const parts = esc(String(src)).split(/(`[^`\n]+`)/g)
  return parts.map((p, i) => {
    if (i % 2) return '<code>' + p.slice(1, -1) + '</code>'
    return p
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
      .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
      .replace(/(^|[\s(（])\*([^*\n]+)\*/g, '$1<em>$2</em>')
  }).join('')
}
function md(src) {
  const lines = String(src == null ? '' : src).replace(/\r\n?/g, '\n').split('\n')
  const out = []
  let i = 0
  let para = []
  let list = null
  const flushPara = () => { if (para.length) { out.push('<p>' + para.map(inlineMd).join('<br>') + '</p>'); para = [] } }
  const flushList = () => { if (list) { out.push('<' + list.tag + '>' + list.items.map(x => '<li>' + inlineMd(x) + '</li>').join('') + '</' + list.tag + '>'); list = null } }
  while (i < lines.length) {
    const line = lines[i]
    const fm = line.match(/^\s*(`{3,}|~{3,})\s*([\w.+#-]*)\s*$/)
    if (fm) {
      flushPara(); flushList()
      const fence = fm[1]; const lang = fm[2] || ''
      const closeRe = new RegExp('^\\s*' + (fence[0] === '`' ? '`' : '~') + '{' + fence.length + ',}\\s*$')
      const buf = []
      i++
      while (i < lines.length && !closeRe.test(lines[i])) { buf.push(lines[i]); i++ }
      i++
      out.push('<div class="codeblock"><div class="codebar"><span class="codelang">' + esc(lang || '代码') + '</span><button class="copybtn" type="button" data-copy>复制</button></div><pre><code>' + esc(buf.join('\n')) + '</code></pre></div>')
      continue
    }
    if (!line.trim()) { flushPara(); flushList(); i++; continue }
    const hm = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/)
    if (hm) { flushPara(); flushList(); const lv = Math.min(hm[1].length + 1, 5); out.push('<h' + lv + '>' + inlineMd(hm[2]) + '</h' + lv + '>'); i++; continue }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flushPara(); flushList(); out.push('<hr>'); i++; continue }
    if (/^\s*>/.test(line)) {
      flushPara(); flushList()
      const buf = []
      while (i < lines.length && /^\s*>/.test(lines[i])) { buf.push(lines[i].replace(/^\s*>\s?/, '')); i++ }
      out.push('<blockquote>' + md(buf.join('\n')) + '</blockquote>')
      continue
    }
    const ul = line.match(/^\s*[-*+]\s+(.*)$/)
    const ol = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (ul || ol) {
      flushPara()
      const tag = ul ? 'ul' : 'ol'
      if (!list || list.tag !== tag) { flushList(); list = { tag, items: [] } }
      list.items.push((ul || ol)[1]); i++; continue
    }
    flushList()
    para.push(line.trim()); i++
  }
  flushPara(); flushList()
  return out.join('')
}

/* ───────────────────────── 状态 ───────────────────────── */
const TITLE_KEY = 'dshm_m_title_cache_v1'
const S_ = {
  view: 'list',
  started: false,
  sessions: [],
  sessionsAt: 0,
  loading: false,
  filter: 'all',
  groupMode: (() => { try { const m = localStorage.getItem('dshm_m_group_mode'); return (m === 'usage' || m === 'workspace') ? m : 'date' } catch (e) { return 'date' } })(),
  expandedWs: (() => { try { return new Set(JSON.parse(localStorage.getItem('dshm_m_expanded_ws') || '[]') || []) } catch (e) { return new Set() } })(),
  usage: (() => { try { return JSON.parse(localStorage.getItem('dshm_m_usage_cache_v1') || '{}') || {} } catch (e) { return {} } })(),
  usageQueue: [], usageInflight: new Set(), usageActive: 0, usageErr: new Set(),
  query: '',
  snippets: new Map(),
  searchTimer: 0,
  searchSeq: 0,
  chat: null,
  titles: (() => { try { return JSON.parse(localStorage.getItem(TITLE_KEY) || '{}') || {} } catch (e) { return {} } })(),
  inflight: new Set(),
  queue: [],
  activeTitles: 0,
  deferredInstall: null,
  unauthorizedHandled: false,
  sheetCloser: null,
  models: null, modelsAt: 0,
  perms: null, permsAt: 0,
  speech: null, speechAt: 0,
  imgCache: new Map(),
  recPending: false,
  attSeq: 0,
  settings: null, settingsAt: 0, settingsLoading: false, settingsErr: '', settingsBusy: new Set(), settingsAdv: false,
  agentPresets: null, agentPresetsAt: 0, account: null, accountAt: 0,
  plugins: null, pluginsAt: 0, pluginsLoading: false, pluginsErr: '', pluginsQuery: '', pluginsFilter: 'all',
  pluginsBuiltinOpen: false, pluginsBusy: new Set(), pluginsNotice: '', pluginEntries: null,
  goUsage: null, goUsageAt: 0, goUsageLoading: false, goUsageErr: '',
  ctxSum: null, ctxSumAt: 0, ctxSumLoading: false, ctxSumErr: '',
  pluginSetAdv: {},
}

/* ───────────────────────── RPC ───────────────────────── */
class RpcError extends Error { constructor(code, message) { super(message || code); this.code = code } }
let rpcSeq = 0
async function rpc(endpoint, args) {
  const rpcId = 'm' + (++rpcSeq) + '-' + Math.random().toString(36).slice(2, 8)
  let res
  try {
    res = await fetch('/api/' + endpoint, {
      method: 'POST', credentials: 'same-origin',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ type: 'client-request', rpcId, method: endpoint, payload: { args: args === undefined ? {} : args } }),
    })
  } catch (e) { throw new RpcError('network', '网络异常：无法连接电脑上的 DSH') }
  const ct = res.headers.get('content-type') || ''
  let json = null
  try { json = await res.json() } catch (e) {}
  if (res.status === 401 || res.status === 403 || (res.redirected && !json)) {
    notifyUnauthorized()
    throw new RpcError('unauthorized', '访问权限已失效，需要重新授权')
  }
  if (!json || !json.result) throw new RpcError('bad-response', '服务响应异常（HTTP ' + res.status + '）')
  if (!json.result.ok) {
    const err = json.result.error || {}
    throw new RpcError(err.code || 'error', err.message || '请求失败')
  }
  return json.result.value
}
function notifyUnauthorized() {
  if (S_.unauthorizedHandled) return
  S_.unauthorizedHandled = true
  toast('访问权限已失效，正在跳转到授权页…')
  setTimeout(() => { location.replace('/dsh-mobile/gate.html') }, 1200)
}
function wsUrl() { return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/remote.mux' }

/* ───────────────────────── 连接状态 / 启动 ───────────────────────── */
function setConn(ok, text) {
  const el = $('#connState'); if (!el) return
  el.className = 'brand-sub ' + (ok ? 'ok' : 'off')
  const sp = el.querySelector('span'); if (sp) sp.textContent = text || (ok ? '已连接电脑' : '连接已断开')
}
async function fetchState() {
  try {
    const res = await fetch('/dsh-mobile/api/state', { credentials: 'same-origin', headers: { accept: 'application/json' } })
    const ct = res.headers.get('content-type') || ''
    if (ct.indexOf('application/json') < 0) return null
    return await res.json()
  } catch (e) { return null }
}
function renderFatal(title, msg, btnText, onBtn) {
  const app = $('#app'); if (!app) return
  app.innerHTML = `<div class="state-screen"><div class="st-ico">${I.warn}</div><h2>${esc(title)}</h2><p>${esc(msg)}</p><button class="stbtn" type="button">${I.refresh}<span>${esc(btnText || '重试')}</span></button></div>`
  const b = $('.stbtn', app); if (b) b.addEventListener('click', onBtn || (() => location.reload()))
}

/* ───────────────────────── 外壳 / 列表 ───────────────────────── */
function renderShell() {
  const root = $('#app')
  root.innerHTML = `
  <div class="shell" data-view="list" id="shell">
    <aside class="sidebar" id="sidebar">
      <header class="topbar">
        <img class="brand-logo" src="/dsh-mobile/assets/icon-192.png" alt="DSH" width="38" height="38">
        <div class="brand-text">
          <div class="brand-name">DSH 移动端</div>
          <div class="brand-sub" id="connState"><i></i><span>正在连接…</span></div>
        </div>
        <button class="iconbtn" id="refreshBtn" type="button" aria-label="刷新会话" title="刷新">${I.refresh}</button>
        <button class="iconbtn" id="themeBtn" type="button" aria-label="切换主题" title="切换主题">${I.auto}</button>
      </header>
      <nav class="navtabs" id="navTabs" aria-label="主导航">
        <button class="navtab active" data-nav="list" type="button">${I.chat}<span>会话</span></button>
        <button class="navtab" data-nav="plugins" type="button">${I.plug}<span>插件</span></button>
        <button class="navtab" data-nav="settings" type="button">${I.gear}<span>设置</span></button>
      </nav>
      <div class="searchrow">
        <label class="search">${I.search}<input id="searchInput" type="search" placeholder="搜索会话或消息…" autocomplete="off" enterkeyhint="search" aria-label="搜索会话"><button class="clear" id="searchClear" type="button" hidden aria-label="清除搜索">${I.x}</button></label>
      </div>
      <div class="chiprow" id="chipRow">
        <button class="chip active" data-filter="all" type="button">全部</button>
        <button class="chip" data-filter="running" type="button">运行中</button>
        <button class="chip grpchip" id="groupBtn" type="button" aria-label="切换会话分类方式" title="切换分类方式"><span id="groupLabel">按日期</span><span class="grp-caret">▾</span></button>
        <span class="count" id="sessionCount"></span>
      </div>
      <div class="install" id="installBar" hidden></div>
      <div class="listwrap" id="listwrap">
        <div id="sessionList"></div>
        <div class="list-foot"><a href="/?desktop=1" target="_blank" rel="noopener">切换到完整桌面版 ↗</a></div>
      </div>
      <button class="fab" id="fabNew" type="button" aria-label="新建会话" title="新建会话">${I.plus}</button>
    </aside>
    <main class="main" id="main"></main>
  </div>`
  wireShell()
  $('#main').addEventListener('click', onMainClick)
  $('#main').addEventListener('toggle', onMainToggle, true)
  Theme.apply()
}

function wireShell() {
  $('#navTabs').addEventListener('click', (e) => {
    const t = e.target.closest('.navtab'); if (!t) return
    const nav = t.dataset.nav
    if (nav === 'list') goList(); else openPage(nav)
  })
  $('#main').addEventListener('click', (e) => { if (e.target.closest('[data-pageback]')) goList() })
  $('#refreshBtn').addEventListener('click', () => { refreshAll(); })
  $('#themeBtn').addEventListener('click', () => Theme.cycle())
  $('#searchInput').addEventListener('input', onSearchInput)
  $('#searchClear').addEventListener('click', () => { S_.query = ''; $('#searchInput').value = ''; $('#searchClear').hidden = true; S_.snippets = new Map(); S_.searchSeq++; renderSessionList() })
  $('#chipRow').addEventListener('click', (e) => {
    if (e.target.closest('#groupBtn')) { openGroupSheet(); return }
    const ch = e.target.closest('.chip'); if (!ch) return
    S_.filter = ch.dataset.filter || 'all'
    renderSessionList()
  })
  $('#fabNew').addEventListener('click', openNewSheet)
  $('#sessionList').addEventListener('click', (e) => {
    const ws = e.target.closest('.ws-head')
    if (ws) {
      const cwd = ws.dataset.ws || ''
      if (S_.expandedWs.has(cwd)) S_.expandedWs.delete(cwd); else S_.expandedWs.add(cwd)
      try { localStorage.setItem('dshm_m_expanded_ws', JSON.stringify([...S_.expandedWs])) } catch (err) {}
      renderSessionList()
      return
    }
    const row = e.target.closest('.session'); if (!row) return
    const id = row.dataset.id; if (id) openSession(id)
  })
  $('#installBar').addEventListener('click', (e) => {
    if (e.target.closest('.in-x')) { try { localStorage.setItem('dshm_m_install_dismissed', String(Date.now())) } catch (err) {} renderInstallBar(); return }
    if (e.target.closest('.in-btn')) { if (S_.deferredInstall) S_.deferredInstall.prompt(); else openInstallSheet() }
  })
}

function setView(v) {
  S_.view = v
  const sh = $('#shell'); if (sh) sh.dataset.view = v
  $$('#navTabs .navtab').forEach((b) => b.classList.toggle('active', b.dataset.nav === v))
}
function openPage(v) {
  if (S_.chat) { closeChatStream(S_.chat); S_.chat = null }
  if (location.hash) { try { history.replaceState(null, '', location.pathname + location.search) } catch (e) {} }
  setView(v)
  if (v === 'settings') { renderSettingsPage(); ensureModels().catch(() => {}) }
  else if (v === 'plugins') renderPluginsPage()
}
function goList() {
  if (S_.chat) closeChatStream(S_.chat)
  S_.chat = null
  setView('list')
  renderPlaceholder()
  renderSessionList()
  if (S_.started) refreshAll()
}
function renderPlaceholder() {
  const main = $('#main'); if (!main) return
  main.innerHTML = `<div class="empty-main">
    <img src="/dsh-mobile/assets/icon-192.png" alt="DSH" width="64" height="64">
    <h2>选择一个会话开始</h2>
    <p>从左侧选择任意会话，继续电脑上的对话；或者点左下角的「＋」新建一个会话。</p>
    <span class="pill-hint">${I.sidebar}也可以双指/鼠标悬停查看，宽屏自动双栏</span>
  </div>`
}

/* ───────────────────────── 会话列表 ───────────────────────── */
function titleOf(s) {
  const c = s && S_.titles[s.sessionId]
  if (c && c.t) return c.t
  if (s && s.projections && s.projections.values && s.projections.values.title) return s.projections.values.title
  return ''
}
function titleCacheSet(id, t) {
  if (!t) return
  const s = S_.sessions.find(x => x.sessionId === id)
  S_.titles[id] = { u: s ? s.updatedAt : 0, t }
  saveTitles()
}
let titleSaveT = 0
function saveTitles() {
  clearTimeout(titleSaveT)
  titleSaveT = setTimeout(() => {
    try {
      const ids = new Set(S_.sessions.map(s => s.sessionId))
      const keep = {}
      let extra = 0
      for (const k of Object.keys(S_.titles)) {
        if (ids.has(k) || extra < 60) { keep[k] = S_.titles[k]; if (!ids.has(k)) extra++ }
      }
      S_.titles = keep
      localStorage.setItem(TITLE_KEY, JSON.stringify(keep))
    } catch (e) {}
  }, 500)
}
function updateTitleDOM(id, t) {
  if (!t) return
  const row = $(`.session[data-id="${cssId(id)}"] .s-title`)
  if (row) { row.textContent = t; row.classList.remove('ph') }
  if (S_.chat && S_.chat.id === id) { S_.chat.title = t; const el = $('#chatTitle'); if (el) el.textContent = t }
}
function ensureTitles() {
  for (const s of S_.sessions) {
    const c = S_.titles[s.sessionId]
    if (c && c.u === s.updatedAt && c.t) continue
    if (c && c.u === s.updatedAt && !c.t && c.done) continue
    if (S_.inflight.has(s.sessionId)) continue
    S_.inflight.add(s.sessionId); S_.queue.push(s)
  }
  pumpTitles()
}
function pumpTitles() {
  while (S_.activeTitles < 4 && S_.queue.length) {
    const s = S_.queue.shift()
    if (!S_.sessions.some(x => x.sessionId === s.sessionId)) { S_.inflight.delete(s.sessionId); continue }
    S_.activeTitles++
    rpc('session/projections', { request: { sessionId: s.sessionId } }).then((v) => {
      const t = (v && v.values && v.values.title) || ''
      S_.titles[s.sessionId] = { u: s.updatedAt, t, done: true }
      saveTitles()
      updateTitleDOM(s.sessionId, t)
      noteUsage(s.sessionId, s.updatedAt, v && v.values)
      if (S_.groupMode === 'usage') scheduleUsageRender()
    }).catch(() => {}).finally(() => {
      S_.activeTitles--
      S_.inflight.delete(s.sessionId)
      pumpTitles()
      if (S_.groupMode === 'usage') ensureUsage()
    })
  }
}

let usageSaveT = 0
function saveUsage() {
  clearTimeout(usageSaveT)
  usageSaveT = setTimeout(() => {
    try {
      const ids = new Set(S_.sessions.map(s => s.sessionId))
      const keep = {}; let extra = 0
      for (const k of Object.keys(S_.usage)) {
        if (ids.has(k) || extra < 60) { keep[k] = S_.usage[k]; if (!ids.has(k)) extra++ }
      }
      S_.usage = keep
      localStorage.setItem('dshm_m_usage_cache_v1', JSON.stringify(keep))
    } catch (e) {}
  }, 800)
}
function noteUsage(id, updatedAt, values) {
  const st = values && values.sessionStats
  if (!st || st.turns == null) return
  S_.usage[id] = { u: updatedAt, turns: Number(st.turns) || 0, steps: Number(st.steps) || 0 }
  saveUsage()
}
function ensureUsage() {
  if (S_.groupMode !== 'usage') return
  for (const s of S_.sessions) {
    const u = S_.usage[s.sessionId]
    if (u && u.u === s.updatedAt) continue
    const key = s.sessionId + '@' + s.updatedAt
    if (S_.usageErr.has(key)) continue
    if (S_.inflight.has(s.sessionId) || S_.usageInflight.has(s.sessionId)) continue
    S_.usageInflight.add(s.sessionId); S_.usageQueue.push(s)
  }
  pumpUsage()
}
function pumpUsage() {
  while (S_.usageActive < 6 && S_.usageQueue.length) {
    const s = S_.usageQueue.shift()
    if (!S_.sessions.some(x => x.sessionId === s.sessionId)) { S_.usageInflight.delete(s.sessionId); continue }
    S_.usageActive++
    rpc('session/projections', { request: { sessionId: s.sessionId } }).then((v) => {
      noteUsage(s.sessionId, s.updatedAt, v && v.values)
    }).catch(() => {
      S_.usageErr.add(s.sessionId + '@' + s.updatedAt)
    }).finally(() => {
      S_.usageActive--
      S_.usageInflight.delete(s.sessionId)
      if (S_.groupMode === 'usage') scheduleUsageRender()
      pumpUsage()
    })
  }
}
let usageRenderT = 0
function scheduleUsageRender() {
  if (usageRenderT) return
  usageRenderT = setTimeout(() => {
    usageRenderT = 0
    if (S_.groupMode === 'usage' && S_.view === 'list') { const lw = $('#listwrap'); const st = lw ? lw.scrollTop : 0; renderSessionList(); if (lw) lw.scrollTop = st }
  }, 150)
}

async function loadSessions() {
  if (S_.loading) return
  S_.loading = true
  try {
    const v = await rpc('session/list', { _request: {} })
    const items = (v && Array.isArray(v.items)) ? v.items : []
    S_.sessions = items.filter(s => s && !s.origin).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    S_.sessionsAt = Date.now()
    renderSessionList()
    ensureTitles()
    ensureUsage()
  } finally { S_.loading = false }
}
async function refreshAll() {
  if (!S_.started) return
  try {
    await loadSessions()
    setConn(true, '已连接电脑')
  } catch (e) {
    setConn(false, e && e.code === 'network' ? '无法连接电脑' : '连接异常')
    if (!S_.sessionsAt) {
      const box = $('#sessionList')
      if (box) box.innerHTML = `<div class="list-empty"><div class="em-ico">${I.warn}</div><h3>无法连接电脑上的 DSH</h3><p>${esc((e && e.message) || '请检查网络后点右上角刷新按钮重试')}</p></div>`
    }
  }
}

function onSearchInput(e) {
  S_.query = e.target.value || ''
  const cl = $('#searchClear'); if (cl) cl.hidden = !S_.query
  renderSessionList()
  clearTimeout(S_.searchTimer)
  const q = S_.query.trim()
  if (q.length < 2) { S_.searchSeq++; if (S_.snippets.size) { S_.snippets = new Map(); renderSessionList() } return }
  S_.searchTimer = setTimeout(async () => {
    const seq = ++S_.searchSeq
    try {
      const v = await rpc('session/search', { request: { query: q } })
      if (seq !== S_.searchSeq) return
      const map = new Map()
      for (const it of (v && v.items) || []) if (it && it.sessionId) map.set(it.sessionId, it.snippet || '')
      S_.snippets = map
      renderSessionList()
    } catch (err) {}
  }, 350)
}

function usageOf(s) {
  const u = S_.usage[s.sessionId]
  if (!u || u.u !== s.updatedAt || typeof u.turns !== 'number') return null
  return u
}
function usageTurns(s) { const u = usageOf(s); return u ? u.turns : -1 }
function workspaceGroups(list) {
  const map = new Map()
  for (const s of list) {
    const cwd = s.cwd || ''
    if (!map.has(cwd)) map.set(cwd, { cwd, at: 0, items: [], running: 0 })
    const g = map.get(cwd)
    g.items.push(s)
    g.at = Math.max(g.at, s.updatedAt || 0)
    if (s.running) g.running++
  }
  return [...map.values()].sort((a, b) => b.at - a.at)
}
function workspaceHtml(ws) {
  const name = ws.cwd ? baseName(ws.cwd) : '未指定工作区'
  const searching = !!S_.query.trim()
  const collapsed = !searching && !S_.expandedWs.has(ws.cwd)
  return `<section class="sgroup wsgroup${collapsed ? ' collapsed' : ''}">
    <button class="ws-head" type="button" data-ws="${esc(ws.cwd)}" aria-expanded="${collapsed ? 'false' : 'true'}">
      <span class="ws-ico">${I.folder}</span>
      <span class="ws-main"><span class="ws-name">${esc(name)}</span><span class="ws-path">${esc(ws.cwd || '没有工作目录')}</span></span>
      ${ws.running ? `<span class="ws-run"><i></i>${ws.running}</span>` : ''}
      <span class="ws-n">${ws.items.length}</span>
      <span class="ws-chev">${I.down}</span>
    </button>
    ${collapsed ? '' : ws.items.map(sessionRowHtml).join('')}
  </section>`
}
function sessionRowHtml(s) {
  const title = titleOf(s)
  const folder = baseName(s.cwd || '')
  const snippet = S_.snippets.get(s.sessionId) || ''
  const active = !!(S_.chat && S_.chat.id === s.sessionId)
  const meta = []
  if (s.running) meta.push('<span class="run-badge"><i></i>运行中</span>')
  if (S_.groupMode === 'usage') {
    const u = usageOf(s)
    if (u) meta.push('<span class="s-use">' + (u.turns > 0 ? '对话 ' + fmtInt(u.turns) + ' 轮' : '尚未使用') + '</span>')
  }
  if (folder) meta.push('<span class="cwd">' + esc(folder) + '</span>')
  return `<button class="session${s.running ? ' running' : ''}${active ? ' active' : ''}" type="button" data-id="${esc(s.sessionId)}">
    <span class="s-avatar">${s.running ? I.chat : I.chatOutline}</span>
    <span class="s-main">
      <span class="s-top"><span class="s-title${title ? '' : ' ph'}">${esc(title || (s.blank ? '新会话' : '未命名会话'))}</span><span class="s-time">${esc(relTime(s.updatedAt))}</span></span>
      ${snippet ? `<span class="snippet">${esc(snippet)}</span>` : ''}
      ${meta.length ? `<span class="s-meta">${meta.join('<span class="sep">·</span>')}</span>` : ''}
    </span>
    ${I.chevRight}
  </button>`
}
function renderSessionList() {
  const box = $('#sessionList'); if (!box) return
  const lw = $('#listwrap'); const keepScroll = lw ? lw.scrollTop : 0
  const q = S_.query.trim().toLowerCase()
  const runningCount = S_.sessions.filter(s => s.running).length
  let list = S_.sessions
  if (S_.filter === 'running') list = list.filter(s => s.running)
  if (q) {
    list = list.filter(s => {
      const title = titleOf(s).toLowerCase()
      const cwd = String(s.cwd || '').toLowerCase()
      const snip = (S_.snippets.get(s.sessionId) || '').toLowerCase()
      return title.includes(q) || cwd.includes(q) || snip.includes(q) || s.sessionId.toLowerCase().includes(q)
    })
  }
  const cnt = $('#sessionCount')
  if (cnt) cnt.textContent = list.length === S_.sessions.length ? `${S_.sessions.length} 个会话` : `${list.length} / ${S_.sessions.length} 个会话`
  const runChip = $('#chipRow .chip[data-filter="running"]')
  if (runChip) runChip.innerHTML = '运行中' + (runningCount ? ` <span class="n">${runningCount}</span>` : '')
  $$('#chipRow .chip').forEach(ch => { if (ch.dataset.filter) ch.classList.toggle('active', ch.dataset.filter === S_.filter) })
  const gl = $('#groupLabel'); if (gl) gl.textContent = ({ date: '按日期', usage: '使用次数', workspace: '按工作区' })[S_.groupMode] || '按日期'
  const swap = (html) => { if (box._dshHtml === html) return; box._dshHtml = html; box.innerHTML = html }
  if (!S_.sessionsAt) {
    if (!box.innerHTML) box.innerHTML = `<div class="list-empty"><div class="spinner-big" style="margin:24px auto"></div><p>正在读取电脑上的会话…</p></div>`
    return
  }
  if (!list.length) {
    swap(q
      ? `<div class="list-empty"><div class="em-ico">${I.search}</div><h3>没有找到相关会话</h3><p>换个关键词试试，搜索会同时匹配标题、目录和消息内容。</p></div>`
      : S_.filter === 'running'
        ? `<div class="list-empty"><div class="em-ico">${I.chat}</div><h3>当前没有运行中的会话</h3><p>切回「全部」查看所有会话。</p></div>`
        : `<div class="list-empty"><div class="em-ico">${I.chat}</div><h3>还没有会话</h3><p>点右下角「＋」开始第一次对话</p></div>`)
    if (lw) lw.scrollTop = keepScroll
    return
  }
  let html = ''
  if (S_.groupMode === 'workspace') {
    for (const ws of workspaceGroups(list)) html += workspaceHtml(ws)
  } else if (S_.groupMode === 'usage') {
    let pending = 0
    for (const s of list) if (!usageOf(s) && !S_.usageErr.has(s.sessionId + '@' + s.updatedAt)) pending++
    if (pending) html += `<div class="grp-note"><span class="spin-sm"></span>正在统计各会话的使用次数…（${pending}）</div>`
    const mapped = list.map(s => ({ s, t: usageTurns(s) }))
    const byTurns = (a, b) => (b.t - a.t) || ((b.s.updatedAt || 0) - (a.s.updatedAt || 0))
    const byTime = (a, b) => (b.s.updatedAt || 0) - (a.s.updatedAt || 0)
    const buckets = [
      ['常用 · 5 轮及以上', mapped.filter(x => x.t >= 5).sort(byTurns)],
      ['偶尔使用 · 1–4 轮', mapped.filter(x => x.t >= 1 && x.t < 5).sort(byTurns)],
      ['尚未使用', mapped.filter(x => x.t === 0).sort(byTime)],
      ['尚未统计', mapped.filter(x => x.t < 0).sort(byTime)],
    ]
    for (const [label, arr] of buckets) {
      if (!arr.length) continue
      html += `<section class="sgroup"><div class="section-label">${label} <span class="sl-n">${arr.length}</span></div>`
      for (const x of arr) html += sessionRowHtml(x.s)
      html += '</section>'
    }
  } else {
    const now = Date.now(); const today = startOfDay(now)
    const groups = [[], [], [], []]
    for (const s of list) {
      const t = s.updatedAt || now
      const diff = Math.floor((today - startOfDay(t)) / 86400000)
      const gi = diff <= 0 ? 0 : diff === 1 ? 1 : diff <= 7 ? 2 : 3
      groups[gi].push(s)
    }
    const labels = ['今天', '昨天', '7 天内', '更早']
    for (let gi = 0; gi < 4; gi++) {
      if (!groups[gi].length) continue
      html += `<section class="sgroup"><div class="section-label">${labels[gi]}</div>`
      for (const s of groups[gi]) html += sessionRowHtml(s)
      html += '</section>'
    }
  }
  swap(html)
  if (lw) lw.scrollTop = keepScroll
}
const GROUP_OPTS = [
  { id: 'date', title: '按日期', desc: '按最近更新时间分组：今天、昨天、7 天内、更早', ico: 'clock' },
  { id: 'usage', title: '按使用次数', desc: '按累计对话轮次分组：常用、偶尔使用、尚未使用，并显示每个会话的对话轮数', ico: 'chart' },
  { id: 'workspace', title: '按工作区（电脑端样式）', desc: '按工作目录分组、可折叠，像电脑端侧栏一样浏览', ico: 'folder' },
]
function setGroupMode(mode) {
  if (mode !== 'date' && mode !== 'usage' && mode !== 'workspace') mode = 'date'
  S_.groupMode = mode
  try { localStorage.setItem('dshm_m_group_mode', mode) } catch (e) {}
  renderSessionList()
  if (mode === 'usage') ensureUsage()
  const lw = $('#listwrap'); if (lw) lw.scrollTop = 0
  boxResetScroll()
}
function boxResetScroll() { const lw = $('#listwrap'); if (lw) lw.scrollTop = 0 }
function openGroupSheet() {
  const renderHtml = () => `<div class="sheet" role="dialog" aria-modal="true" aria-label="分类方式"><div class="sheet-handle"></div><h3>会话分类方式</h3><p class="sh-sub">选择会话列表的分组方式，设置会被记住。</p><div class="optlist">` + GROUP_OPTS.map(o => `<button class="popt${S_.groupMode === o.id ? ' sel' : ''}" type="button" data-gmode="${o.id}"><span class="popt-ico">${I[o.ico]}</span><span class="popt-main"><span class="popt-name">${o.title}</span><span class="popt-desc">${o.desc}</span></span><span class="d-check">${I.check}</span></button>`).join('') + `</div><button class="ghost-btn" data-close type="button">关闭</button></div>`
  openSheet(renderHtml(), (root) => {
    root.addEventListener('click', (e) => {
      const it = e.target.closest('.popt[data-gmode]'); if (!it) return
      setGroupMode(it.dataset.gmode); closeSheet(); toast('分类方式：' + (GROUP_OPTS.find(o => o.id === S_.groupMode) || {}).title)
    })
  })
}

/* ───────────────────────── 安装到主屏幕 ───────────────────────── */
function isStandalone() { try { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true } catch (e) { return false } }
function isIos() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) }
function renderInstallBar() {
  const bar = $('#installBar'); if (!bar) return
  if (isStandalone()) { bar.hidden = true; return }
  let dismissed = 0
  try { dismissed = Number(localStorage.getItem('dshm_m_install_dismissed') || 0) } catch (e) {}
  if (dismissed && Date.now() - dismissed < 7 * 86400000) { bar.hidden = true; return }
  bar.hidden = false
  bar.innerHTML = `<span class="in-ico">${I.install}</span>
    <span class="in-main"><div class="in-title">安装到主屏幕</div><div class="in-sub">像 App 一样全屏使用，启动即进入</div></span>
    <button class="in-btn" type="button">${S_.deferredInstall ? '安装' : '查看步骤'}</button>
    <button class="in-x" type="button" aria-label="关闭">${I.x}</button>`
}
function openInstallSheet() {
  const ios = isIos()
  const steps = ios
    ? `<div class="a2hs-step"><span class="num">1</span><span>在 Safari 中打开本页，点击底部工具栏的 <b>分享</b> 按钮 ${I.share}</span></div>
       <div class="a2hs-step"><span class="num">2</span><span>向下滚动，选择 <b>添加到主屏幕</b></span></div>
       <div class="a2hs-step"><span class="num">3</span><span>点右上角 <b>添加</b>，之后从主屏幕图标启动就好</span></div>
       <p class="sh-sub" style="margin-top:12px">提示：主屏幕的 DSH 是一个独立的全屏窗口，会自动进入移动版界面。</p>`
    : `<div class="a2hs-step"><span class="num">1</span><span>点击浏览器右上角 <b>⋮ 菜单</b></span></div>
       <div class="a2hs-step"><span class="num">2</span><span>选择 <b>安装应用</b> 或 <b>添加到主屏幕</b></span></div>
       <div class="a2hs-step"><span class="num">3</span><span>确认安装，之后从桌面图标启动</span></div>
       ${S_.deferredInstall ? `<button class="primary-btn" id="installNow" type="button">${I.install}立即安装</button>` : ''}`
  openSheet(`<div class="sheet" role="dialog" aria-modal="true" aria-label="安装到主屏幕"><div class="sheet-handle"></div><h3>安装到主屏幕</h3><p class="sh-sub">DSH 移动端支持安装为 PWA 应用，全屏运行、无地址栏。</p><div class="a2hs-steps">${steps}</div><button class="ghost-btn" data-close type="button">知道了</button></div>`, (root) => {
    const b = $('#installNow', root)
    if (b) b.addEventListener('click', () => { closeSheet(); if (S_.deferredInstall) S_.deferredInstall.prompt() })
  })
}

/* ───────────────────────── 对话视图 ───────────────────────── */
function newChat(id) {
  return {
    id, title: '', header: null, projections: null,
    records: [], seqSet: new Set(), calls: new Map(), results: new Map(),
    imgRefs: new Map(),
    minRawSeq: Infinity, hasMore: false, loadingOlder: false,
    loaded: false, error: '',
    running: false, state: null,
    conn: 'connecting', retry: 0, retryTimer: 0, stateTimer: 0, pollTimer: 0,
    projTimer: 0, lastProjAt: 0,
    stream: null, live: emptyLive(), liveTimer: 0,
    atBottom: true, sending: false,
    foldManual: new Map(), openTurn: null,
    attachments: [], recording: null,
    cotTexts: new Map(),
    queueOpen: true, queueEdit: null, queueBusy: '', queueEcho: null,
  }
}
function emptyLive() { return { active: false, attemptId: '', reasoning: '', text: '', tools: [], toolMap: {} } }
function findSession(id) { return S_.sessions.find(s => s.sessionId === id) || null }

async function openSession(id, opts) {
  if (!id) return
  opts = opts || {}
  if (!opts.force && S_.chat && S_.chat.id === id && S_.view === 'chat') return
  if (S_.chat) closeChatStream(S_.chat)
  const c = newChat(id)
  S_.chat = c
  if (!opts.fromHash) {
    const target = '#s/' + encodeURIComponent(id)
    if (location.hash !== target) location.hash = target
  }
  setView('chat')
  renderSessionList()
  renderChatFrame(c)
  openFollow(c)
  cotRefreshLimits()
}

function closeChatStream(c) {
  if (!c) return
  clearTimeout(c.retryTimer); clearTimeout(c.stateTimer); clearTimeout(c.liveTimer); clearTimeout(c.projTimer)
  if (c.pollTimer) { clearInterval(c.pollTimer); c.pollTimer = 0 }
  if (c.recording) {
    const R = c.recording
    try { clearInterval(R.timer); R.cancelled = true; if (R.rec && R.rec.state === 'recording') R.rec.stop() } catch (e) {}
    try { R.stream && R.stream.getTracks().forEach(t => t.stop()) } catch (e) {}
    c.recording = null
  }
  for (const a of c.attachments) { try { if (a.preview) URL.revokeObjectURL(a.preview); if (a.xhr && a.status === 'uploading') a.xhr.abort() } catch (e) {} }
  c.attachments = []
  const st = c.stream; c.stream = null
  if (st) { try { st.ws.onopen = st.ws.onmessage = st.ws.onclose = st.ws.onerror = null; st.ws.close() } catch (e) {} }
  c.closed = true
}

function renderChatFrame(c) {
  const main = $('#main'); if (!main) return
  main.innerHTML = `
  <header class="chatbar">
    <button class="iconbtn backbtn" id="backBtn" type="button" aria-label="返回会话列表">${I.back}</button>
    <div class="ct"><div class="ct-title" id="chatTitle">${esc(c.title || (findSession(c.id) && titleOf(findSession(c.id))) || '新会话')}</div><div class="ct-sub" id="chatSub"></div></div>
    <button class="iconbtn" id="chatRefresh" type="button" aria-label="刷新会话" title="刷新">${I.refresh}</button>
    <button class="iconbtn" id="chatMenu" type="button" aria-label="会话操作" title="更多">${I.more}</button>
  </header>
  <div class="messages" id="messages"><div class="msgs-inner" id="msgsInner">
    <button class="older" id="olderBtn" type="button" hidden>${I.up}<span>加载更早的消息</span></button>
    <div id="msgList"></div>
    <div id="liveBox"></div>
  </div></div>
  <button class="tobottom" id="toBottom" type="button" hidden aria-label="回到底部">${I.down}</button>
  <footer class="composer">
    <div class="pending-note" id="pendingNote" hidden></div>
    <div class="queue-dock" id="queueDock" hidden></div>
    <div class="cin-card">
      <div class="attach-rail" id="attachRail" hidden></div>
      <div class="rec-bar" id="recBar" hidden></div>
      <div class="cin">
        <button class="round ghostbtn" id="attachBtn" type="button" aria-label="添加图片或文件" title="添加图片或文件">${I.attach}</button>
        <textarea id="composerInput" rows="1" placeholder="发消息给 DSH…" enterkeyhint="send" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="输入消息"></textarea>
        <button class="round ghostbtn" id="micBtn" type="button" aria-label="语音输入" title="语音输入">${I.mic}</button>
        <button class="round stopbtn" id="stopBtn" type="button" hidden aria-label="停止生成" title="停止生成">${I.stop}</button>
        <button class="round sendbtn" id="sendBtn" type="button" disabled aria-label="发送消息">${I.send}</button>
      </div>
      <div class="cparams" id="cparams">
        <button class="pchip" id="modelChip" type="button" title="选择模型"><span class="pico">${I.cpu}</span><span class="ptxt">模型</span></button>
        <button class="pchip" id="permChip" type="button" title="文件权限"><span class="pico">${I.shield}</span><span class="ptxt">权限</span></button>
        <button class="pchip" id="ctxChip" type="button" title="上下文与统计"><span class="ctxring" id="ctxRing"></span><span class="ptxt">上下文</span></button>
      </div>
    </div>
    <input type="file" id="filePick" hidden multiple>
    <div class="stats-strip" id="statsStrip" role="button" tabindex="0"></div>
    <div class="chint">${/iphone|ipad|android/i.test(navigator.userAgent) ? '回车发送，回复自动跟随' : 'Enter 发送 · Shift+Enter 换行'}</div>
  </footer>`
  $('#backBtn').addEventListener('click', goBack)
  $('#chatRefresh').addEventListener('click', () => reloadChat(c))
  $('#chatMenu').addEventListener('click', openChatMenu)
  const msgs = $('#messages')
  msgs.addEventListener('scroll', () => { c.atBottom = nearBottom(msgs); updateToBottom(c) }, { passive: true })
  $('#toBottom').addEventListener('click', () => { c.atBottom = true; scrollBottom(); updateToBottom(c) })
  $('#olderBtn').addEventListener('click', () => loadOlder(c))
  const ta = $('#composerInput')
  ta.addEventListener('input', () => { autoGrow(ta); updateComposer(c) })
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendPrompt() } })
  $('#sendBtn').addEventListener('click', sendPrompt)
  $('#stopBtn').addEventListener('click', cancelTurn)
  $('#attachBtn').addEventListener('click', () => {
    if (c.recording) { toast('请先完成或取消录音'); return }
    const fp = $('#filePick'); if (fp) { fp.value = ''; fp.click() }
  })
  $('#filePick').addEventListener('change', (e) => { handlePicked(c, e.target.files); e.target.value = '' })
  $('#micBtn').addEventListener('click', () => {
    if (c.recording) { if (c.recording.phase === 'recording') stopRecording(c) } else startRecording(c)
  })
  $('#attachRail').addEventListener('click', (e) => { const rm = e.target.closest('[data-remove]'); if (rm) removeAttachment(c, rm.dataset.remove) })
  $('#recBar').addEventListener('click', (e) => {
    if (e.target.closest('#recCancel')) cancelRecording(c)
    else if (e.target.closest('#recDone')) stopRecording(c)
  })
  $('#modelChip').addEventListener('click', () => openModelsSheet(c))
  $('#permChip').addEventListener('click', () => openPermSheet(c))
  $('#ctxChip').addEventListener('click', () => openStatsSheet(c))
  $('#statsStrip').addEventListener('click', () => openStatsSheet(c))
  $('#statsStrip').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openStatsSheet(c) } })
  const qdock = $('#queueDock')
  if (qdock) {
    qdock.addEventListener('click', (e) => onQueueClick(c, e))
    qdock.addEventListener('input', (e) => {
      const qta = e.target
      if (qta && qta.classList && qta.classList.contains('qedit-ta') && c.queueEdit) {
        c.queueEdit.text = qta.value
        queueEditFit(qta)
        const sb = qdock.querySelector('[data-qact="save"]'); if (sb) sb.disabled = c.queueBusy !== '' || !qta.value.trim()
      }
    })
    qdock.addEventListener('keydown', (e) => {
      const qta = e.target
      if (!qta || !qta.classList || !qta.classList.contains('qedit-ta')) return
      if (e.key === 'Escape') { e.preventDefault(); if (!c.queueBusy) { c.queueEdit = null; renderQueueDock(c) } }
      else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); queueSaveEdit(c) }
    })
  }
  updateChatHeader(c)
  updateComposer(c)
  updateOlder(c)
  renderChatBody(c)
  renderAttachRail(c); renderRecBar(c); hydrateImages(c)
  renderQueueDock(c)
  c.pollTimer = setInterval(() => { if (S_.chat === c && S_.view === 'chat' && document.visibilityState === 'visible' && c.loaded) refreshState(c) }, 6000)
}

function onMainClick(e) {
  const c = S_.chat; if (!c) return
  const cotBtn = e.target.closest && e.target.closest('.cot-foot .cot-btn')
  if (cotBtn) {
    const r = cotBtn.closest('details.reason[data-cot-key]')
    const key = r && r.dataset.cotKey
    if (key) {
      if (cotBtn.hasAttribute('data-cot-retry')) cotRetry(c, key)
      else if (cotBtn.hasAttribute('data-cot-toggle')) cotToggleView(c, key)
    }
    return
  }
  const tfSum = e.target.closest && e.target.closest('details.turn-fold > summary')
  if (tfSum) {
    /* 只匹配整轮折叠的外层 summary（内层 details.tool / details.reason 不命中）。
       用 click 记录手动开合：程序里改 fold.open 不会触发 click，只有用户操作才会 */
    const fold = tfSum.parentElement
    if (!c.foldManual) c.foldManual = new Map()
    c.foldManual.set(fold.dataset.key, !fold.open)
    return
  }
  const uimg = e.target.closest('.uimg')
  if (uimg) { const url = uimg.dataset.url; if (url) openImageViewer(url); return }
  const cp = e.target.closest('.copybtn')
  if (cp) {
    const code = cp.closest('.codeblock') && cp.closest('.codeblock').querySelector('pre code')
    if (code) { copyText(code.textContent || ''); cp.textContent = '已复制'; setTimeout(() => { if (cp.isConnected) cp.textContent = '复制' }, 1400) }
    return
  }
  const sug = e.target.closest('.sug')
  if (sug) { const ta = $('#composerInput'); if (ta) { ta.value = sug.dataset.sug || ''; autoGrow(ta); updateComposer(c); ta.focus() } return }
  const retry = e.target.closest('#chatRetry')
  if (retry) reloadChat(c)
}

function updateChatHeader(c) {
  if (S_.chat !== c) return
  const t = $('#chatTitle'); if (t) t.textContent = c.title || (findSession(c.id) && titleOf(findSession(c.id))) || '新会话'
  const sub = $('#chatSub'); if (!sub) return
  const parts = []
  if (c.running) parts.push('<span class="running-tag"><i class="live-dot"></i>运行中</span>')
  else if (c.conn === 'reconnecting') parts.push('<span class="offline-tag">重新连接中…</span>')
  else if (c.loaded) parts.push('<span>空闲</span>')
  else parts.push('<span>加载中…</span>')
  const folder = c.header && c.header.cwd ? baseName(c.header.cwd) : (findSession(c.id) && findSession(c.id).cwd ? baseName(findSession(c.id).cwd) : '')
  if (folder) parts.push('<span class="cwd">' + esc(folder) + '</span>')
  sub.innerHTML = parts.join('<span style="opacity:.4">·</span>')
}

function autoGrow(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 148) + 'px' }
function updateComposer(c) {
  if (!c || S_.chat !== c) return
  const ta = $('#composerInput'); if (!ta) return
  const hasText = !!ta.value.trim()
  const ready = c.attachments.filter(a => a.status === 'ready').length
  const uploading = c.attachments.some(a => a.status === 'uploading')
  const rec = c.recording
  const send = $('#sendBtn'); if (send) send.disabled = (!hasText && !ready) || c.sending || uploading || !!rec
  const stop = $('#stopBtn'); if (stop) stop.hidden = !c.running
  const mic = $('#micBtn'); if (mic) { mic.classList.toggle('rec-on', !!(rec && rec.phase === 'recording')); mic.disabled = !!(rec && rec.phase === 'processing') }
  const ab = $('#attachBtn'); if (ab) ab.disabled = !!rec
  ta.placeholder = rec ? (rec.phase === 'recording' ? '正在录音…' : '正在转写语音…') : c.running ? '回复进行中，输入会排队…' : '发消息给 DSH…'
  updatePendingNote(c)
  updateChatParams(c)
}
function updatePendingNote(c) {
  const note = $('#pendingNote'); if (!note || S_.chat !== c) return
  const pi = (c.state && c.state.pendingInput) || []
  if (!pi.length) { note.hidden = true; note.innerHTML = ''; return }
  note.hidden = false
  note.innerHTML = I.warn + '<span>会话正在等待确认（' + pi.map(esc).join(' / ') + '），请到电脑端处理。</span>'
}

/* ───────────────────────── 排队消息（session inbox · next-turn） ───────────────────────── */
function queueRowsOf(c) {
  const inbox = proj(c, 'inbox')
  const rows = inbox && Array.isArray(inbox['next-turn']) ? inbox['next-turn'] : []
  return rows.filter(r => r && typeof r.id === 'string')
}
function queueMutableFor(c) {
  const s = proj(c, 'subagent')
  if (!s) return true
  return !!(s.address && s.address.mode === 'continuable')
}
function queueContentOf(row) {
  const content = row && Array.isArray(row.content) ? row.content : []
  const texts = []
  const atts = []
  let editable = content.length > 0
  for (const b of content) {
    if (!b) { editable = false; continue }
    if (b.type === 'text') {
      if (typeof b.text === 'string') texts.push(b.text); else editable = false
    } else if (b.type === 'image' && b.attachment) { atts.push({ kind: 'image', attachment: b.attachment }); editable = false }
    else if (b.type === 'file' && b.attachment) { atts.push({ kind: 'file', attachment: b.attachment }); editable = false }
    else editable = false
  }
  return { text: texts.join('\n'), editable, atts }
}
function queueEchoOf(c) {
  const echo = c.queueEcho; if (!echo) return null
  const rows = queueRowsOf(c)
  const admitted = rows.some(r => r.source && r.source.rpcId === echo.rpcId)
  const inTranscript = (c.records || []).some(n => n && n.rpcId === echo.rpcId)
  if (admitted || inTranscript || !c.running || Date.now() - echo.at > 20000) { c.queueEcho = null; return null }
  return echo
}
function queueEditFit(ta) {
  if (!ta) return
  ta.style.height = 'auto'
  ta.style.height = Math.min(Math.max(ta.scrollHeight, 44), 120) + 'px'
}
function queueAttHtml(a, i) {
  const ref = a.attachment || {}
  if (a.kind === 'image') {
    return '<span class="qatt qimg"><img class="qthumb" alt="排队消息图片" data-qimg="' + esc(ref.attachmentId || '') + '" data-qatt-i="' + i + '">' + (ref.attachmentId ? '' : '<span class="qimg-ico">' + I.image + '</span>') + '</span>'
  }
  const name = ref.name || '文件'
  return '<span class="qatt qfile" title="排队文件 ' + esc(name) + '">' + I.file + '<span class="qfile-name">' + esc(name) + '</span>' + (ref.bytes != null ? '<span class="qfile-size">' + esc(fmtSize(ref.bytes)) + '</span>' : '') + '</span>'
}
function queueEchoAttsHtml(atts) {
  if (!atts || !atts.length) return ''
  return '<div class="qatts">' + atts.map(a => '<span class="qatt qfrom-echo">' + (a.isImage ? I.image : I.file) + '<span class="qfile-name">' + esc(a.name || (a.isImage ? '图片' : '文件')) + '</span></span>').join('') + '</div>'
}
function hydrateQueueImages(c) {
  const dock = $('#queueDock'); if (!dock || !c || S_.chat !== c) return
  const imgs = $$('img.qthumb[data-qimg]', dock)
  if (!imgs.length) return
  const refs = new Map()
  for (const row of queueRowsOf(c)) {
    const q = queueContentOf(row)
    for (const a of q.atts) if (a.kind === 'image' && a.attachment && a.attachment.attachmentId) refs.set(a.attachment.attachmentId, a.attachment)
  }
  for (const img of imgs) {
    const id = img.dataset.qimg; if (!id) continue
    const cached = S_.imgCache.get(id)
    if (cached) { if (img.getAttribute('src') !== cached) img.src = cached; continue }
    if (img.dataset.busy) continue
    const ref = refs.get(id); if (!ref) continue
    img.dataset.busy = '1'
    rpc('session/attachment', { request: { sessionId: c.id, attachment: ref } }).then(v => {
      if (!v || !v.data) throw new Error('empty')
      const type = (v.attachment && v.attachment.mediaType) || ref.mediaType || 'image/png'
      const url = 'data:' + type + ';base64,' + v.data
      S_.imgCache.set(id, url)
      $$('img.qthumb[data-qimg="' + cssId(id) + '"]', $('#queueDock') || document).forEach(el => { el.src = url; el.dataset.loaded = '1' })
    }).catch(() => { if (img.dataset && img.isConnected) delete img.dataset.busy })
  }
}
function renderQueueDock(c) {
  const dock = $('#queueDock'); if (!dock || !c || S_.chat !== c) return
  const rows = queueRowsOf(c)
  const echo = queueEchoOf(c)
  const mutable = queueMutableFor(c)
  let ed = c.queueEdit
  if (ed) {
    const present = rows.some(r => r.id === ed.id && queueContentOf(r).editable && queueContentOf(r).text.trim())
    if (!present) {
      if (ed.text.trim() && ed.text !== ed.original) {
        const input = $('#composerInput')
        if (input) {
          const cur = input.value.replace(/\s+$/, '')
          input.value = cur ? cur + '\n\n' + ed.text : ed.text
          autoGrow(input); updateComposer(c)
          toast('这条排队消息已开始发送，未保存的改动已放回输入框')
        } else toast('这条排队消息已开始发送')
      } else toast('这条排队消息已开始发送')
      c.queueEdit = null; ed = null
    }
  }
  const total = rows.length + (echo ? 1 : 0)
  if (!total) {
    c.queueOpen = true; c.queueEdit = null
    dock.hidden = true; dock.innerHTML = ''
    return
  }
  const busy = c.queueBusy || ''
  const active = mutable && (!!ed || !!busy)
  const listVisible = total === 1 || c.queueOpen || active
  /* 重绘前保存编辑框内容、光标与滚动位置 */
  const prevTa = dock.querySelector('.qedit-ta')
  let caret = null
  if (prevTa && ed) { caret = [prevTa.selectionStart, prevTa.selectionEnd]; ed.text = prevTa.value }
  const focused = !!(prevTa && document.activeElement === prevTa)
  const prevUl = dock.querySelector('.qlist')
  const scrollTop = prevUl ? prevUl.scrollTop : 0
  let html = '<div class="qdock-card"><button class="qhead" type="button" data-qact="toggle" aria-controls="queueList" aria-expanded="' + (listVisible ? 'true' : 'false') + '"' + ((total === 1 || active) ? ' disabled' : '') + ' title="' + (total > 1 && !active ? (c.queueOpen ? '收起排队消息' : '展开排队消息') : '排队消息') + '">'
    + '<span class="qhead-ico">' + I.queue + '</span><span class="qhead-title">排队消息</span><span class="qhead-n">' + total + '</span>'
  if (!listVisible && c.running) html += '<span class="qhead-tip">等待当前回复结束后发送</span>'
  if (total > 1) html += '<span class="qhead-chev' + (listVisible ? ' open' : '') + '">' + I.chevDown + '</span>'
  html += '</button><ul class="qlist" id="queueList"' + (listVisible ? '' : ' hidden') + '>'
  rows.forEach((row, ri) => {
    const q = queueContentOf(row)
    const rowBusy = busy === row.id
    if (ed && ed.id === row.id && q.editable && q.text.trim()) {
      html += '<li class="qrow editing' + (rowBusy ? ' busy' : '') + '" data-qid="' + esc(row.id) + '">'
        + '<textarea class="qedit-ta" rows="2" aria-label="编辑排队消息" placeholder="编辑排队消息…">' + esc(ed.text) + '</textarea>'
        + '<div class="qacts"><button class="qact primary" type="button" data-qact="save"' + (rowBusy || !ed.text.trim() ? ' disabled' : '') + '>' + I.check + '保存</button>'
        + '<button class="qact" type="button" data-qact="cancel"' + (rowBusy ? ' disabled' : '') + '>' + I.x + '取消</button></div>'
        + '</li>'
      return
    }
    let inner = ''
    if (q.atts.length) inner += '<div class="qatts">' + q.atts.map((a, i) => queueAttHtml(a, i)).join('') + '</div>'
    inner += q.text ? '<div class="qrow-txt">' + esc(q.text) + '</div>' : '<div class="qrow-txt empty">（无文字内容）</div>'
    html += '<li class="qrow' + (rowBusy ? ' busy' : '') + '" data-qid="' + esc(row.id) + '" data-qri="' + ri + '"><div class="qrow-main">' + inner + '</div>'
    if (mutable) {
      const canEdit = q.editable && !!q.text.trim() && !rowBusy
      const steerTip = c.running ? '插话发送：立即插到当前回复中' : '仅运行中可插话发送'
      const editTip = (q.editable && q.text.trim()) ? '编辑排队消息' : '包含非文本内容，暂不支持编辑'
      html += '<div class="qacts">'
        + '<button class="qact qsteer" type="button" data-qact="steer"' + (rowBusy || !c.running ? ' disabled' : '') + ' title="' + steerTip + '">' + I.forward + '插话发送</button>'
        + '<button class="qact" type="button" data-qact="edit"' + (canEdit ? '' : ' disabled') + ' title="' + editTip + '" aria-label="编辑排队消息">' + I.edit + '编辑</button>'
        + '<button class="qact qdel" type="button" data-qact="remove"' + (rowBusy ? ' disabled' : '') + ' title="删除排队消息" aria-label="删除排队消息">' + I.trash + '删除</button>'
        + '</div>'
    }
    html += '</li>'
  })
  if (echo) {
    html += '<li class="qrow qecho" data-qecho="1"><div class="qrow-main">' + queueEchoAttsHtml(echo.atts) + (echo.text ? '<div class="qrow-txt">' + esc(echo.text) + '</div>' : '') + '</div><span class="qstate">发送中…</span></li>'
  }
  html += '</ul></div>'
  dock.hidden = false
  dock.innerHTML = html
  const ul = dock.querySelector('.qlist'); if (ul) ul.scrollTop = scrollTop
  if (ed) {
    const ta = dock.querySelector('.qedit-ta')
    if (ta) {
      queueEditFit(ta)
      if (focused) {
        ta.focus({ preventScroll: true })
        const s = caret || [ta.value.length, ta.value.length]
        const a = Math.min(s[0], ta.value.length), b = Math.min(s[1], ta.value.length)
        try { ta.setSelectionRange(a, b) } catch (e) {}
      }
    }
  }
  hydrateQueueImages(c)
}
function onQueueClick(c, e) {
  if (!c || S_.chat !== c) return
  const btn = e.target.closest('[data-qact]'); if (!btn || btn.disabled) return
  const act = btn.dataset.qact
  if (act === 'toggle') { if (c.queueBusy || c.queueEdit) return; c.queueOpen = !c.queueOpen; renderQueueDock(c); return }
  const li = btn.closest('.qrow[data-qid]'); if (!li) return
  const id = li.dataset.qid
  if (act === 'edit') {
    if (c.queueBusy) return
    const row = queueRowsOf(c).find(r => r.id === id); if (!row) return
    const q = queueContentOf(row); if (!q.editable || !q.text.trim()) return
    c.queueEdit = { id, text: q.text, original: q.text }
    c.queueOpen = true
    renderQueueDock(c)
    const qta = $('#queueDock .qedit-ta'); if (qta) { try { qta.focus(); qta.setSelectionRange(qta.value.length, qta.value.length) } catch (er) {} }
  } else if (act === 'cancel') {
    if (c.queueBusy && c.queueBusy === id) return
    c.queueEdit = null; renderQueueDock(c)
  } else if (act === 'save') queueSaveEdit(c)
  else if (act === 'remove') {
    if (c.queueBusy) return
    queueApply(c, id, { kind: 'remove' }, '删除失败：这条消息可能已经开始发送。', () => { patchQueueRows(c, rows => rows.filter(r => r.id !== id)) })
  } else if (act === 'steer') {
    if (c.queueBusy || !c.running) return
    queueApply(c, id, { kind: 'steer' }, '插话发送失败，请重试。', () => { patchQueueRows(c, rows => rows.filter(r => r.id !== id)) })
  }
}
async function queueSaveEdit(c) {
  const ed = c.queueEdit; if (!c || S_.chat !== c || !ed || c.queueBusy) return
  const qta = $('#queueDock .qedit-ta'); if (qta) ed.text = qta.value
  if (!ed.text.trim()) { toast('消息内容不能为空'); return }
  const action = { kind: 'edit', content: [{ type: 'text', text: ed.text }] }
  await queueApply(c, ed.id, action, '编辑失败：这条消息可能已经开始发送。', () => {
    if (c.queueEdit === ed) c.queueEdit = null
    patchQueueRows(c, rows => rows.map(r => (r.id === ed.id ? Object.assign({}, r, { content: action.content }) : r)))
  })
}
async function queueApply(c, itemId, action, failMsg, onOk) {
  if (!c || S_.chat !== c || c.queueBusy) return false
  if (c.queueEdit && c.queueEdit.id === itemId) { const qta = $('#queueDock .qedit-ta'); if (qta) c.queueEdit.text = qta.value }
  c.queueBusy = itemId; renderQueueDock(c)
  let ok = false
  try {
    await rpc('session/updateQueue', { request: { sessionId: c.id, itemId, action } })
    ok = true
    if (onOk) onOk()
  } catch (e) {
    const code = (e && e.code) || ''
    if (code === 'session/queue-item-not-found' || code === 'session/steer-unavailable') toast(failMsg)
    else toast((e && e.message) || failMsg)
  } finally {
    if (c.queueBusy === itemId) c.queueBusy = ''
    if (S_.chat === c) { scheduleProjections(c, 150); renderQueueDock(c) }
  }
  return ok
}
function patchQueueRows(c, fn) {
  const inbox = proj(c, 'inbox')
  const rows = inbox && Array.isArray(inbox['next-turn']) ? inbox['next-turn'] : []
  const next = fn(rows.slice())
  c.projections = Object.assign({}, c.projections || {}, { inbox: Object.assign({}, inbox || {}, { 'next-turn': next }) })
}

/* ───────────────────────── 会话参数 / 统计（模型 · 权限 · 上下文） ───────────────────────── */
const PERM_META = {
  'read-only': { title: '只读模式', desc: '只读取文件，不修改工作区' },
  'workspace-write': { title: '工作区可写', desc: '可以修改当前工作区里的文件' },
  'danger-full-access': { title: '完全权限', desc: '可执行任意命令并修改任意文件' },
}
function permLabel(v) { return (PERM_META[v] && PERM_META[v].title) || String(v || '权限') }
function selectOf(c) {
  const ms = proj(c, 'modelSelection')
  const sel = (ms && (ms.next || ms.lastUsed)) || (S_.models && S_.models.default) || null
  if (!sel) return null
  return { provider: sel.provider, model: sel.model, reasoningEffort: sel.reasoningEffort || '' }
}
const EFFORT_ZH = { off: '关闭思考', low: '低', medium: '中', high: '高', xhigh: '很高', max: '最高' }
const OFF_HIDDEN_PROVIDERS = new Set(['deepseek-account', 'deepseek-official'])
function effortLabel(id, name) { return EFFORT_ZH[id] || name || id || '' }
function effortStyleOptions(def, provider) {
  const r = def && def.reasoning
  if (!r) return []
  const list = Array.isArray(r.efforts) ? r.efforts : []
  const hidesOff = !!provider && OFF_HIDDEN_PROVIDERS.has(provider)
  const out = []
  if (r.defaultEffort === undefined) out.push({ id: '__default__', name: '默认（跟随提供商）', description: '不指定推理等级，由模型的提供商决定默认值。' })
  for (const e of list) {
    if (hidesOff && e.id === 'off' && e.id !== r.defaultEffort) continue
    out.push({ id: e.id, name: effortLabel(e.id, e.name), description: e.description || '' })
  }
  return out
}
function modelDisplay(c) {
  const sel = selectOf(c)
  if (!sel) return { title: '模型', sub: '', effortName: '', group: null, def: null, sel: null }
  let group = null, def = null
  const groups = (S_.models && S_.models.groups) || []
  for (const g of groups) {
    if (g.id === sel.provider) { group = g; def = (g.models || []).find(m => m.id === sel.model) || null; break }
  }
  let effortName = ''
  const r = def && def.reasoning
  if (r) {
    const eid = sel.reasoningEffort || r.defaultEffort || ''
    if (!eid) effortName = '默认'
    else {
      const e = ((r.efforts) || []).find(x => x.id === eid)
      effortName = effortLabel(eid, e && e.name)
    }
  }
  const name = def ? def.name : sel.model
  return { title: name, sub: effortName ? ' · ' + effortName : '', effortName, group, def, sel }
}
function contextInfo(c) {
  const pr = proj(c, 'contextPressure')
  let used, win
  if (pr) { used = pr.projectedTokens != null ? pr.projectedTokens : pr.pressureTokens; win = pr.contextWindow }
  if (used == null || !win) {
    const tl = proj(c, 'contextTimeline')
    if (tl && tl.ok) { used = tl.last ? tl.last.total : (tl.current && tl.current.total); win = tl.contextWindow }
  }
  if (used == null || !win) return null
  return { used: Number(used) || 0, win: Number(win) || 0, percent: Math.min(100, Math.round((Number(used) || 0) / Number(win) * 100)) }
}
function cacheHitPercent(tu) {
  if (!tu) return null
  const miss = (tu.uncachedInputTokens || 0) + (tu.cacheWriteTokens || 0)
  const read = tu.cacheReadTokens || 0
  const denom = miss + read
  if (!denom) return null
  return Math.round(read / denom * 100)
}
function tokenTotal(tu) {
  if (!tu) return 0
  return (tu.uncachedInputTokens || 0) + (tu.cacheReadTokens || 0) + (tu.cacheWriteTokens || 0) + (tu.outputTokens || 0)
}
function speedOf(c) {
  const st = proj(c, 'sessionStats')
  if (!st || !st.decodeMs || !st.decodeTokens) return 0
  return Math.round(st.decodeTokens / (st.decodeMs / 1000))
}
function updateChatParams(c) {
  if (!c || S_.chat !== c) return
  const mc = $('#modelChip')
  if (mc) {
    const d = modelDisplay(c); const t = mc.querySelector('.ptxt')
    if (t) t.textContent = d.title
    let eff = mc.querySelector('.peff')
    if (d.effortName) {
      if (!eff) { eff = document.createElement('span'); eff.className = 'peff'; mc.appendChild(eff) }
      eff.textContent = d.effortName
    } else if (eff) eff.remove()
    mc.setAttribute('aria-label', '模型：' + d.title + (d.effortName ? '，推理等级：' + d.effortName : ''))
    mc.title = (d.group ? d.group.name + ' · ' : '') + (d.sel ? d.sel.provider + '/' + d.sel.model + (d.effortName ? ' · ' + d.effortName : '') : '选择模型')
  }
  const pc = $('#permChip')
  if (pc) { const pv = (proj(c, 'permissions') || {}).currentValue; const t = pc.querySelector('.ptxt'); if (t) t.textContent = pv ? permLabel(pv) : '权限' }
  const cc = $('#ctxChip'), ring = $('#ctxRing')
  const ci = contextInfo(c)
  if (cc) { const t = cc.querySelector('.ptxt'); if (t) t.textContent = ci ? '上下文 ' + ci.percent + '%' : '上下文' }
  if (ring) {
    if (ci) {
      ring.style.display = ''
      ring.style.background = 'conic-gradient(var(' + (ci.percent >= 85 ? '--err' : '--accent') + ') ' + (ci.percent * 3.6) + 'deg, var(--surface-3) 0deg)'
      ring.className = 'ctxring on' + (ci.percent >= 85 ? ' hot' : '')
    } else ring.style.display = 'none'
  }
  const ss = $('#statsStrip')
  if (ss) {
    const stats = proj(c, 'sessionStats'), tu = proj(c, 'tokenUsage')
    const parts = []
    if (stats) parts.push(fmtInt(stats.turns) + ' 轮 ' + fmtInt(stats.steps) + ' 步' + (speedOf(c) ? ' · ' + speedOf(c) + ' tok/s' : ''))
    if (tu) parts.push(fmtTok(tokenTotal(tu)) + ' tok' + (cacheHitPercent(tu) != null ? ' · 缓存命中 ' + cacheHitPercent(tu) + '%' : ''))
    if (parts.length) { ss.innerHTML = parts.map(x => '<span>' + esc(x) + '</span>').join('<i class="sdot"></i>'); ss.hidden = false } else { ss.hidden = true; ss.innerHTML = '' }
  }
}

/* ───────────────────────── 历史图片 / 图片查看器 ───────────────────────── */
function setImg(btn, url) { btn.innerHTML = '<img src="' + esc(url) + '" alt="图片" loading="lazy">'; btn.dataset.url = url; btn.dataset.loaded = '1'; btn.classList.remove('pending') }
function hydrateImages(c) {
  if (!c || S_.chat !== c) return
  const btns = $$('.uimg[data-img]', $('#msgList') || document)
  for (const btn of btns) {
    const id = btn.dataset.img
    const cached = S_.imgCache.get(id)
    if (cached) { if (!btn.dataset.loaded) setImg(btn, cached); continue }
    if (btn.dataset.busy) continue
    const ref = c.imgRefs.get(id); if (!ref) continue
    btn.dataset.busy = '1'
    rpc('session/attachment', { request: { sessionId: c.id, attachment: ref } }).then(v => {
      if (!v || !v.data) throw new Error('empty')
      const type = (v.attachment && v.attachment.mediaType) || ref.mediaType || 'image/png'
      const url = 'data:' + type + ';base64,' + v.data
      S_.imgCache.set(id, url)
      const b = document.querySelector('.uimg[data-img="' + cssId(id) + '"]')
      if (b) setImg(b, url)
    }).catch(() => { delete btn.dataset.busy })
  }
}
function openImageViewer(url) {
  let v = $('#imgViewer')
  if (v) v.remove()
  v = document.createElement('div')
  v.id = 'imgViewer'; v.className = 'imgview'
  v.innerHTML = '<button class="imgview-x" type="button" aria-label="关闭图片">' + I.x + '</button><img src="' + esc(url) + '" alt="图片预览">'
  v.addEventListener('click', () => v.remove())
  document.body.appendChild(v)
}
function nearBottom(el) { return el.scrollHeight - el.scrollTop - el.clientHeight < 120 }
function isAtBottom() { const el = $('#messages'); return el ? nearBottom(el) : true }
function scrollBottom(smooth) { const el = $('#messages'); if (el) { try { el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }) } catch (e) { el.scrollTop = el.scrollHeight } } }
function updateToBottom(c) { const b = $('#toBottom'); if (b) b.hidden = !(c.loaded && c.atBottom === false) }
function updateOlder(c) {
  const b = $('#olderBtn'); if (!b) return
  const show = !!(c.hasMore && c.records.length)
  b.hidden = !show
  b.disabled = !!c.loadingOlder
  b.innerHTML = c.loadingOlder ? '<span class="spinner-big" style="width:13px;height:13px;border-width:2px;margin:0"></span><span>加载中…</span>' : I.up + '<span>加载更早的消息</span>'
}

function reloadChat(c) {
  if (!c) return
  const id = c.id
  closeChatStream(c)
  c.records = []; c.seqSet = new Set(); c.calls = new Map(); c.results = new Map(); c.minRawSeq = Infinity
  c.loaded = false; c.error = ''; c.hasMore = false; c.live = emptyLive(); c.closed = false; c.retry = 0
  c.foldManual = new Map(); c.openTurn = null
  c.conn = 'connecting'
  updateChatHeader(c); updateComposer(c); updateOlder(c); renderChatBody(c); renderLive(c)
  if (!c.pollTimer) c.pollTimer = setInterval(() => { if (S_.chat === c && S_.view === 'chat' && document.visibilityState === 'visible' && c.loaded) refreshState(c) }, 6000)
  openFollow(c)
}

/* ───────────────────────── session/follow 流式 ───────────────────────── */
function openFollow(c) {
  closeStreamOnly(c)
  const streamId = 'f_' + uuid().slice(0, 10)
  let ws
  try { ws = new WebSocket(wsUrl()) } catch (e) { scheduleReconnect(c); return }
  const st = { ws, streamId }
  c.stream = st
  ws.onopen = () => {
    if (c.stream !== st) return
    try {
      ws.send(JSON.stringify({ type: 'open', streamId, endpoint: 'session/follow', payload: { args: { request: { address: { kind: 'session', sessionId: c.id }, assistantStream: true, maxMessages: 80, activate: true } } } }))
    } catch (e) { scheduleReconnect(c) }
  }
  ws.onmessage = (e) => {
    if (c.stream !== st) return
    let m; try { m = JSON.parse(e.data) } catch (err) { return }
    if (!m || m.streamId !== streamId) return
    if (m.type === 'item') { try { onFollowItem(c, m.value) } catch (err) { console.error('follow item error', err) } }
    else if (m.type === 'error') { onFollowError(c, m.error) }
    else if (m.type === 'end') { c.stream = null; try { ws.close() } catch (err) {} scheduleReconnect(c, 400) }
  }
  ws.onclose = () => {
    if (c.stream !== st) return
    c.stream = null
    if (S_.chat === c && !c.closed) { c.conn = 'reconnecting'; updateChatHeader(c) }
    scheduleReconnect(c)
  }
  ws.onerror = () => {}
}
function closeStreamOnly(c) {
  const st = c.stream; c.stream = null
  clearTimeout(c.retryTimer)
  if (st) { try { st.ws.onopen = st.ws.onmessage = st.ws.onclose = st.ws.onerror = null; st.ws.close() } catch (e) {} }
}
function scheduleReconnect(c, delay) {
  if (c.closed || S_.chat !== c) return
  clearTimeout(c.retryTimer)
  c.retry = (c.retry || 0) + 1
  const wait = delay || Math.min(8000, 600 * Math.pow(1.7, Math.min(c.retry, 5)))
  c.retryTimer = setTimeout(() => { if (S_.chat === c && !c.stream && !c.closed) openFollow(c) }, wait)
}
function onFollowError(c, err) {
  const code = err && err.code || 'error'
  const msg = err && err.message || '会话流失败'
  c.stream = null
  if (!c.loaded) { c.error = msg; c.errorCode = code; renderChatBody(c); updateChatHeader(c) }
  if (code === 'session/not-found' || code === 'gateway/no-such-stream' || code === 'unauthorized') { if (!c.loaded) return }
  scheduleReconnect(c)
}
function onFollowItem(c, v) {
  if (!v || typeof v !== 'object') return
  if (v.type === 'snapshot') { onSnapshot(c, v); return }
  if (v.type === 'event') { onRawEvent(c, v.event || v); return }
  if (v.type === 'assistant-stream') { onStreamFrame(c, v.frame || v); return }
  if (v.type === 'assistantStream') { onStreamFrame(c, v.frame || v); return }
  if (v.event && typeof v.event.seq === 'number') { onRawEvent(c, v.event); return }
}
function onSnapshot(c, snap) {
  c.header = snap.header || null
  if (snap.projections && snap.projections.values) c.projections = snap.projections.values
  if (c.projections && c.projections.title) c.title = c.projections.title
  c.records = []; c.seqSet = new Set(); c.calls = new Map(); c.results = new Map(); c.minRawSeq = Infinity
  c.imgRefs = new Map()
  for (const rec of (snap.records || [])) { if (rec && rec.event) ingestRaw(c, rec.event) }
  c.records.sort((a, b) => a.seq - b.seq)
  for (const n of c.records) if (n.type === 'session/title' && n.title) c.title = n.title
  if (c.title) titleCacheSet(c.id, c.title)
  c.hasMore = !!snap.hasMore
  c.cursor = snap.cursor
  c.loaded = true; c.error = ''; c.conn = 'connected'; c.retry = 0
  applyBaseline(c, snap.assistantStream)
  updateChatHeader(c); updateComposer(c); updateOlder(c)
  renderQueueDock(c)
  renderChatBody(c)
  scheduleProjections(c, 900)
  c.atBottom = true
  requestAnimationFrame(() => { scrollBottom(); updateToBottom(c) })
  refreshState(c)
}

function normalizeEvent(ev) {
  if (!ev || typeof ev !== 'object') return null
  const t = ev.type; const d = ev.data || {}
  const base = { seq: ev.seq, time: ev.time, type: t }
  if (t === 'user/message') {
    const kind = d.source && d.source.kind
    if (kind !== 'user') return null
    const content = Array.isArray(d.content) ? d.content : []
    const images = []
    const files = []
    const texts = []
    for (const part of content) {
      if (!part || typeof part !== 'object') continue
      if (part.type === 'text') texts.push(part.text || '')
      else if (part.type === 'image') { if (part.attachment) images.push(part.attachment) }
      else if (part.type === 'file') { if (part.attachment) files.push(part.attachment) }
    }
    return Object.assign(base, {
      text: texts.join('\n'),
      images: content.filter(x => x && x.type === 'image').length,
      imageRefs: images,
      files,
      rpcId: d.source && d.source.rpcId,
    })
  }
  if (t === 'assistant/message') {
    const msg = d.message || {}
    const blocks = Array.isArray(msg.content) ? msg.content : []
    const reasoning = blocks.filter(b => b && b.type === 'reasoning').map(b => b.text || '').join('\n\n')
    const text = blocks.filter(b => b && b.type === 'text').map(b => b.text || '').join('\n\n')
    if (!reasoning && !text) return null
    return Object.assign(base, { reasoning, text, turn: d.turn, step: d.step, usage: d.usage || null })
  }
  if (t === 'tool/call') return Object.assign(base, { callId: d.callId || '', name: d.name || 'tool', args: d.arguments || '' })
  if (t === 'tool/result') {
    const msg = d.message || {}
    const content = Array.isArray(msg.content) ? msg.content : []
    const callId = msg.toolCallId || (msg.source && msg.source.callId) || d.callId || ''
    const text = content.filter(x => x && x.type === 'text').map(x => x.text || '').join('\n')
    return Object.assign(base, { callId, text: text || (typeof msg.content === 'string' ? msg.content : ''), isError: !!msg.isError })
  }
  if (t === 'session/title') return Object.assign(base, { title: d.title || '' })
  if (t === 'turn/start') return Object.assign(base, { turn: d.turn })
  if (t === 'turn/end') { const r = d.reason || {}; const em = (r.error && (r.error.message || r.error.code)) || r.message || ''; return Object.assign(base, { turn: d.turn, reason: r.kind, errMsg: typeof em === 'string' ? em : '' }) }
  return null
}
function ingestRaw(c, raw) {
  if (!raw || typeof raw.seq !== 'number') return null
  if (c.seqSet.has(raw.seq)) return null
  c.seqSet.add(raw.seq)
  if (raw.seq < c.minRawSeq) c.minRawSeq = raw.seq
  if (raw.type === 'assistant/message' && raw.data && raw.data.usage) {
    const u = raw.data.usage
    const total = u.totalTokens || ((u.inputTokens || 0) + (u.outputTokens || 0) + (u.cacheReadTokens || 0) + (u.cacheWriteTokens || 0))
    if (total > 0) {
      if (!c.turnUsage) c.turnUsage = {}
      const t = String(raw.data.turn != null ? raw.data.turn : '0')
      const prev = c.turnUsage[t]
      if (!prev || prev.seq < raw.seq) c.turnUsage[t] = { seq: raw.seq, total }
    }
  }
  const n = normalizeEvent(raw)
  if (!n) return null
  c.records.push(n)
  if (n.type === 'user/message' && n.imageRefs && n.imageRefs.length) {
    for (const ref of n.imageRefs) if (ref && ref.attachmentId) c.imgRefs.set(ref.attachmentId, ref)
  }
  if (n.type === 'tool/call') c.calls.set(n.callId, n)
  if (n.type === 'tool/result') c.results.set(n.callId, n)
  if (n.type === 'session/title' && n.title) c.title = n.title
  return n
}
function onRawEvent(c, raw) {
  if (!raw || typeof raw.seq !== 'number') return
  if (c.seqSet.has(raw.seq)) return
  const n = ingestRaw(c, raw)
  if (!n) return
  if (n.type === 'assistant/message') { clearLive(c) }
  if (n.type === 'turn/start') {
    c.running = true
    c.openTurn = { key: 't' + n.turn, turn: n.turn, startTime: n.time != null ? n.time : null }
    updateComposer(c); updateChatHeader(c)
    renderQueueDock(c)
  }
  if (n.type === 'turn/end') { c.running = false; updateComposer(c); updateChatHeader(c); renderQueueDock(c); scheduleState(c, 250); scheduleProjections(c, 500) }
  if (n.type === 'assistant/message') scheduleProjections(c, 400)
  if (n.type === 'session/title' && n.title) { c.title = n.title; titleCacheSet(c.id, n.title); updateChatHeader(c); updateTitleDOM(c.id, n.title) }
  if (!c.loaded) return
  if (n.type === 'user/message' || n.type === 'assistant/message') scheduleState(c, 350)
  if (n.type === 'user/message') scheduleProjections(c, 150)
  if (n.type === 'turn/start') return
  if (n.type === 'turn/end') { finalizeTurn(c, n); return }
  if (n.type === 'tool/result') { applyToolResult(c, n); return }
  appendRecordEl(c, n)
}
function appendRecordEl(c, n) {
  if (S_.chat !== c) return
  if (n.type === 'turn/start' || n.type === 'turn/end') return
  const near = isAtBottom()
  let html = ''
  if (n.type === 'assistant/message') html = assistantHtml(n, c)
  else if (n.type === 'tool/call') html = toolCardHtml(n, c.results && c.results.get(n.callId))
  else if (n.type === 'tool/result') html = resultOnlyHtml(n)
  else html = renderEventHtml(c, n)
  if (!html) return
  const list = $('#msgList'); if (!list) return
  if (n.type === 'user/message') {
    /* 用户消息永远不进折叠组；中途插话时它排在运行中组之后，使该组自然“封口” */
    list.insertAdjacentHTML('beforeend', html)
    if (near) scrollBottom()
    return
  }
  const fold = ensureRunningFold(c, n)
  const host = fold ? fold.querySelector(':scope > .tf-body > .tf-items') : list
  if (!host) return
  host.insertAdjacentHTML('beforeend', html)
  if (fold) refreshRunningFold(c, fold)
  hydrateImages(c)
  if (near) scrollBottom()
}
function applyToolResult(c, n) {
  if (S_.chat !== c) return
  const card = document.querySelector(`details.tool[data-call="${cssId(n.callId)}"]`)
  if (card) {
    if (card.dataset.result === '1') return
    card.dataset.result = '1'
    card.classList.remove('running'); card.classList.add(n.isError ? 'err' : 'done')
    const st = card.querySelector('.tool-state'); if (st) st.textContent = n.isError ? '失败' : '完成'
    const body = card.querySelector('.tool-body'); if (body) body.insertAdjacentHTML('beforeend', toolResultHtml(n))
    const fold = card.closest('details.turn-fold')
    if (fold) refreshRunningFold(c, fold)
    if (isAtBottom()) scrollBottom()
  } else appendRecordEl(c, n)
}

/* ───────────────────────── 流式输出（assistant-stream） ───────────────────────── */
function applyBaseline(c, baseline) {
  c.live = emptyLive()
  if (baseline && baseline.activeAttempt) {
    const a = baseline.activeAttempt
    c.live.active = true; c.live.attemptId = a.attemptId || ''
    const arr = Array.isArray(a.stream) ? a.stream : []
    for (const item of arr) { const chunk = item && item.chunk ? item.chunk : item; if (chunk) applyChunk(c.live, chunk) }
  }
  renderLive(c)
}
function applyChunk(L, chunk) {
  if (!chunk || typeof chunk !== 'object') return
  switch (chunk.type) {
    case 'text-delta': L.text += chunk.text || ''; break
    case 'reasoning-delta': L.reasoning += chunk.text || ''; break
    case 'block-start': {
      if (chunk.blockType && /tool/.test(chunk.blockType)) {
        const idx = chunk.index == null ? Object.keys(L.toolMap).length : chunk.index
        if (!L.toolMap[idx]) L.toolMap[idx] = { name: '', args: '', id: '' }
        L.tools = Object.keys(L.toolMap).sort((a, b) => a - b).map(k => L.toolMap[k])
      }
      break
    }
    case 'tool-call-delta': {
      const idx = chunk.index == null ? 0 : chunk.index
      let t = L.toolMap[idx]
      if (!t) { t = { name: '', args: '', id: '' }; L.toolMap[idx] = t }
      if (chunk.name) t.name = chunk.name
      if (chunk.id) t.id = chunk.id
      t.args += chunk.argumentsDelta || ''
      L.tools = Object.keys(L.toolMap).sort((a, b) => a - b).map(k => L.toolMap[k])
      break
    }
    default: break
  }
}
function onStreamFrame(c, f) {
  if (!f || typeof f !== 'object') return
  if (f.type === 'start') {
    c.live = emptyLive(); c.live.active = true; c.live.attemptId = f.attemptId || ''
    c.liveDom = null
    scheduleLive(c)
  } else if (f.type === 'chunk') {
    if (!c.live.active) { c.live = emptyLive(); c.live.active = true; c.live.attemptId = f.attemptId || ''; c.liveDom = null }
    applyChunk(c.live, f.chunk)
    scheduleLive(c)
  } else if (f.type === 'end') {
    c.live.active = false
    scheduleLive(c)
  }
}
function clearLive(c) { c.live = emptyLive(); c.liveDom = null; renderLive(c) }
function scheduleLive(c) {
  if (c.liveTimer) return
  c.liveTimer = setTimeout(() => { c.liveTimer = 0; if (S_.chat === c) renderLive(c) }, 60)
}
function renderLive(c) {
  if (S_.chat !== c) return
  const box = liveHost(c); if (!box) return
  const L = c.live
  if (!L || (!L.active && !L.text && !L.reasoning && !L.tools.length)) {
    if (box.firstChild) box.innerHTML = ''
    c.liveDom = null
    syncFoldSummary(c)
    return
  }
  const near = isAtBottom()
  /* 增量更新：只建一次骨架，之后只改文字与状态；绝不重建 <details>，
     否则流式期间每 60ms 的重绘会把用户刚收起的折叠重新展开并触发进场动画 */
  let d = c.liveDom
  if (!d || d.box !== box || !box.contains(d.wrap)) {
    box.innerHTML = ''
    const wrap = document.createElement('div'); wrap.className = 'msg assistant live'
    const thinkLine = document.createElement('div'); thinkLine.className = 'thinking-line'; thinkLine.innerHTML = '<i class="live-dot"></i><span>正在思考…</span>'
    const reason = document.createElement('details'); reason.className = 'reason'; reason.dataset.cotKey = 'live'
    const rsum = document.createElement('summary'); rsum.innerHTML = '<span class="r-lab"></span>'
    const rwrap = document.createElement('div'); rwrap.className = 'reason-body'
    const rcot = document.createElement('div'); rcot.className = 'cot'; rcot.setAttribute('data-cot-translation', 'true'); rcot.setAttribute('data-translation-state', 'ready'); rcot.setAttribute('data-translation-view', 'original')
    const rbody = document.createElement('div'); rbody.className = 'cot-body md'
    const rfoot = document.createElement('div'); rfoot.className = 'cot-foot'; rfoot.hidden = true
    rcot.appendChild(rbody); rcot.appendChild(rfoot); rwrap.appendChild(rcot); reason.appendChild(rsum); reason.appendChild(rwrap)
    const textEl = document.createElement('div'); textEl.className = 'md'
    const toolsWrap = document.createElement('div'); toolsWrap.className = 'live-tools'
    const typing = document.createElement('div'); typing.className = 'typing'; typing.innerHTML = '<i></i><i></i><i></i>'
    wrap.appendChild(thinkLine); wrap.appendChild(reason); wrap.appendChild(textEl); wrap.appendChild(toolsWrap); wrap.appendChild(typing)
    box.appendChild(wrap)
    d = c.liveDom = { box, wrap, thinkLine, reason, rsum, rbody, rfoot, textEl, toolsWrap, typing, reasonHtml: '', reasonLab: '', reasonFoot: '', textHtml: '', tools: [], reasonTouched: false }
    rsum.addEventListener('click', () => { d.reasonTouched = true })
  }
  const hasContent = !!(L.reasoning || L.text || L.tools.length)
  d.thinkLine.hidden = hasContent || !L.active
  d.typing.hidden = !L.active || !hasContent
  d.reason.hidden = !L.reasoning
  if (L.reasoning) {
    const lab = L.active ? '正在思考…' : '思考过程'
    if (lab !== d.reasonLab) { d.reasonLab = lab; d.rsum.innerHTML = I.brain + '<span>' + lab + '</span>' }
    if (!d.reasonTouched) {
      const wantOpen = !!L.active && !L.text
      if (d.reason.open !== wantOpen) d.reason.open = wantOpen
    }
    const liveText = tailText(L.reasoning, 3200)
    let le = cotGetEntry(c, 'live')
    if (le && !(cotAvailable() && le.selKey === cotSelKey(cotSelection()))) { COT.entries.delete(le.id); le = null }
    if (cotAvailable() && d.reason.open) {
      if (!le) le = cotCreate(c, 'live', liveText, !!L.active)
      else cotUpdateEntry(le, liveText, !!L.active)
    }
    const rh = le ? cotBodyHtml(le) : md(liveText)
    if (rh !== d.reasonHtml) { d.reasonHtml = rh; d.rbody.innerHTML = rh }
    const foot = le ? cotFootHtml(le) : ''
    if (foot !== d.reasonFoot) { d.reasonFoot = foot; d.rfoot.innerHTML = foot; d.rfoot.hidden = !foot }
    const cw = d.reason.querySelector('.cot')
    if (cw) {
      cw.setAttribute('data-translation-state', le ? (le.failed ? 'failed' : le.pending ? 'pending' : 'ready') : 'ready')
      cw.setAttribute('data-translation-view', le && !cotShowOriginal(le) ? 'translated' : 'original')
    }
  } else if (d.reasonFoot) { d.reasonFoot = ''; d.rfoot.innerHTML = ''; d.rfoot.hidden = true }
  d.textEl.hidden = !L.text
  if (L.text) {
    const th = md(L.text)
    if (th !== d.textHtml) { d.textHtml = th; d.textEl.innerHTML = th }
  }
  for (let i = 0; i < L.tools.length; i++) {
    const t = L.tools[i] || {}
    let el = d.tools[i]
    if (!el) {
      el = document.createElement('details'); el.className = 'tool running'; el.open = true
      el.innerHTML = '<summary><span class="tool-ico"></span><span class="tool-name"></span><span class="tool-brief"></span><span class="tool-state">生成参数</span><span class="tool-chev"></span></summary><div class="tool-body"><div class="tool-label">参数</div><pre class="tool-args"></pre></div>'
      const sum = el.querySelector('summary')
      sum.addEventListener('click', () => { el.dataset.touched = '1' })
      d.toolsWrap.appendChild(el); d.tools[i] = el
    }
    if (el.dataset.ico !== toolIcon(t.name || '')) {
      const ico = toolIcon(t.name || ''); el.dataset.ico = ico
      const slot = el.querySelector('.tool-ico'); if (slot) slot.innerHTML = ico
    }
    const name = t.name || '工具'
    const nameEl = el.querySelector('.tool-name'); if (nameEl && nameEl.textContent !== name) nameEl.textContent = name
    const brief = tailText((t.args || '').replace(/\s+/g, ' '), 60)
    const briefEl = el.querySelector('.tool-brief'); if (briefEl && briefEl.textContent !== brief) briefEl.textContent = brief
    const argsTxt = tailText(t.args || '…', 3000)
    const pre = el.querySelector('.tool-args'); if (pre && pre.textContent !== argsTxt) pre.textContent = argsTxt
  }
  while (d.tools.length > L.tools.length) { const x = d.tools.pop(); if (x) x.remove() }
  syncFoldSummary(c)
  if (near) scrollBottom()
}
function tailText(s, n) { s = String(s || ''); return s.length > n ? '…' + s.slice(s.length - n) : s }

/* ───────────────────────── 思考翻译（官方 cot-translation 插件） ───────────────────────── */
/* 对齐桌面端「思考翻译」：只在思考块展开时翻译，按空行切分片段顺序发送给所选翻译服务，
   译文就地替换原文并可切换查看原文；流式思考随尾部更新重新翻译。全局缓存按 服务+语言+原文 复用。 */
const COT_PROVIDERS = {
  bing: 'Bing',
  google: 'Google',
  'deepseek-account': 'DeepSeek Flash · 账号（付费）',
  'deepseek-official': 'DeepSeek Flash · 官方 API（付费）',
}
const COT_TARGET_RE = /^(?:auto|[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*)$/
const COT = {
  state: 'idle',           // idle | loading | ready | error
  seq: 0,
  at: 0,
  maxTextChars: 4000,
  prefs: null,             // { provider, targetLanguage }（电脑端设置）
  providers: [],           // availableProviders
  cache: new Map(),        // 服务+语言+原文 → 译文
  entries: new Map(),      // chatId + 片段 key → 翻译条目
  CACHE_MAX: 800,
}
function cotProviderLabel(p) { return COT_PROVIDERS[p] || String(p || '') }
function cotSelKey(sel) { return sel.provider + '\u0001' + sel.targetLanguage }
function cotSelection() {
  if (!COT.prefs) return null
  const target = COT.prefs.targetLanguage === 'auto' ? 'zh-CN' : COT.prefs.targetLanguage
  return { provider: COT.prefs.provider, targetLanguage: target }
}
function cotAvailable() { return COT.state === 'ready' && !!COT.prefs }
function cotCacheKey(sel, text) { return cotSelKey(sel) + '\u0000' + text }
function cotCached(sel, text) { return COT.cache.has(cotCacheKey(sel, text)) }
function cotCacheGet(sel, text) { return COT.cache.get(cotCacheKey(sel, text)) }
function cotCacheSet(sel, text, out) {
  const k = cotCacheKey(sel, text)
  if (COT.cache.has(k)) COT.cache.delete(k)
  COT.cache.set(k, out)
  while (COT.cache.size > COT.CACHE_MAX) COT.cache.delete(COT.cache.keys().next().value)
}

/* 与桌面端 reasoningFragments 一致的切分：按空行分段；超长段优先在空白处切，代理对不劈开；
   流式未完成的尾部片段保留在原文里，不送去翻译。 */
function cotFragments(text, running, maxTextChars) {
  const max = Math.max(1, maxTextChars || 4000)
  const sep = /\r?\n(?:[\t ]*\r?\n)+/g
  const out = []
  let start = 0
  for (;;) {
    sep.lastIndex = start
    const m = sep.exec(text)
    const body = m ? text.slice(start, m.index) : text.slice(start)
    const suffix = m ? m[0] : ''
    if (!body) {
      if (m) { start = m.index + m[0].length; continue }
      break
    }
    const complete = !!m || !running
    let remaining = body
    while (remaining.length > max) {
      let cut = max
      const code = remaining.charCodeAt(cut - 1)
      if (code >= 0xD800 && code <= 0xDBFF) cut -= 1
      const whitespace = remaining.slice(0, cut).search(/\s+\S*$/)
      if (whitespace > 0) cut = whitespace
      out.push({ text: remaining.slice(0, cut), suffix: '', complete: complete })
      const tail = remaining.slice(cut)
      const lead = tail.match(/^\s+/)
      remaining = tail.slice(lead ? lead[0].length : 0)
    }
    if (remaining) out.push({ text: remaining, suffix: suffix, complete: complete })
    if (!m) break
    start = m.index + m[0].length
  }
  return out
}

async function cotRefreshLimits() {
  const seq = ++COT.seq
  COT.state = 'loading'
  COT.at = Date.now()
  try {
    const snap = await rpc('cotTranslation/limits', {})
    if (seq !== COT.seq) return
    const maxChars = Number(snap && snap.maxTextChars)
    COT.maxTextChars = isFinite(maxChars) && maxChars > 0 ? Math.floor(maxChars) : 4000
    COT.providers = Array.isArray(snap && snap.availableProviders) ? snap.availableProviders.filter((x) => typeof x === 'string') : []
    const prefs = snap && snap.preferences
    if (prefs && typeof prefs === 'object' && typeof prefs.provider === 'string' && typeof prefs.targetLanguage === 'string') {
      COT.prefs = { provider: prefs.provider, targetLanguage: prefs.targetLanguage }
      COT.state = 'ready'
    } else {
      COT.prefs = null; COT.state = 'error'; COT.providers = []
    }
  } catch (e) {
    if (seq !== COT.seq) return
    COT.prefs = null; COT.state = 'error'; COT.providers = []; COT.maxTextChars = 4000
  }
  COT.at = Date.now()
  cotAfterLimits()
}
function cotMaybeLoad() {
  if (COT.state === 'loading') return
  const age = Date.now() - COT.at
  if (COT.state === 'ready' && age < 30000) return
  if (COT.state === 'error' && age < 15000) return
  cotRefreshLimits()
}
function cotAfterLimits() {
  if (S_.view === 'settings') paintSettingsBody()
  const c = S_.chat
  if (c && S_.view === 'chat') cotResync(c)
}
function cotResync(c) {
  if (!c || S_.chat !== c) return
  const sel = cotAvailable() ? cotSelection() : null
  const sk = sel ? cotSelKey(sel) : ''
  let stale = false
  for (const e of COT.entries.values()) if (e.chatId === c.id && (!sel || e.selKey !== sk)) { stale = true; break }
  if (stale) {
    for (const e of Array.from(COT.entries.values())) if (e.chatId === c.id) COT.entries.delete(e.id)
    renderChatBody(c)      // 服务/语言已变：原文重建；展开的思考块由 cotScan 重新按新配置翻译
    cotScan(c)
    return
  }
  cotScan(c)
}
function cotScan(c) {
  if (!c || S_.chat !== c || S_.view !== 'chat' || !cotAvailable()) return
  const sel = cotSelection(); const sk = cotSelKey(sel)
  document.querySelectorAll('#main details.reason[data-cot-key]').forEach((el) => {
    const key = el.dataset.cotKey
    if (key === 'live') {
      if (el.open && c.liveDom && c.liveDom.reason === el && c.live && c.live.reasoning) cotLiveOpen(c)
      return
    }
    if (!el.open) return
    const text = c.cotTexts && c.cotTexts.get(key)
    if (text == null) return
    const e = cotGetEntry(c, key)
    if (e && e.selKey !== sk) { COT.entries.delete(e.id); cotCreate(c, key, text, false) }
    else if (!e) cotCreate(c, key, text, false)
    else cotPaint(e)
  })
  for (const e of COT.entries.values()) if (e.chatId === c.id) cotPaint(e)
}

function cotEntryId(c, key) { return c.id + '\u0001' + key }
function cotGetEntry(c, key) { return COT.entries.get(cotEntryId(c, key)) || null }
function cotCreate(c, key, text, running) {
  const sel = cotSelection(); if (!sel) return null
  const id = cotEntryId(c, key)
  const e = {
    id, chatId: c.id, key, sessionId: c.id,
    sel: { provider: sel.provider, targetLanguage: sel.targetLanguage }, selKey: cotSelKey(sel),
    maxChars: COT.maxTextChars, text: null, running: false, frags: [],
    pending: false, failed: false, showOriginal: false,
  }
  COT.entries.set(id, e)
  cotUpdateEntry(e, text, running)
  return e
}
function cotUpdateEntry(e, text, running) {
  text = String(text == null ? '' : text)
  running = !!running
  if (e.text === text && e.running === running) return
  e.text = text; e.running = running
  e.frags = cotFragments(text, running, e.maxChars)
  cotRun(e)
  cotPaint(e)
}
async function cotRun(e) {
  if (e.pending) return
  const gen = COT.seq
  for (;;) {
    if (COT.entries.get(e.id) !== e) return
    const next = e.frags.find((f) => f.complete && f.text.trim() !== '' && !cotCached(e.sel, f.text))
    if (!next) return
    e.pending = true; e.failed = false
    cotPaint(e)
    try {
      const out = await rpc('cotTranslation/translate', { request: { text: next.text, provider: e.sel.provider, targetLanguage: e.sel.targetLanguage, sessionId: e.sessionId } })
      if (typeof out !== 'string') throw new Error('翻译服务返回异常')
      if (gen !== COT.seq || COT.entries.get(e.id) !== e) { e.pending = false; return }
      cotCacheSet(e.sel, next.text, out)
    } catch (err) {
      if (gen === COT.seq && COT.entries.get(e.id) === e) { e.pending = false; e.failed = true; cotPaint(e) }
      else e.pending = false
      return
    }
    e.pending = false
    cotPaint(e)
  }
}
function cotRetry(c, key) {
  const e = cotGetEntry(c, key); if (!e || e.pending) return
  e.failed = false
  cotRun(e); cotPaint(e)
}
function cotToggleView(c, key) {
  const e = cotGetEntry(c, key); if (!e || e.pending || e.failed) return
  e.showOriginal = !e.showOriginal
  cotPaint(e)
}
function cotHasTranslatable(e) { return e.frags.some((f) => f.complete && f.text.trim() !== '') }
function cotDone(e) { return e.frags.every((f) => !f.complete || f.text.trim() === '' || cotCached(e.sel, f.text)) }
function cotShowOriginal(e) { return !!e.failed || !!e.showOriginal }
function cotBodyHtml(e) {
  if (cotShowOriginal(e)) return md(e.text)
  let src = ''
  for (const f of e.frags) {
    const translated = f.complete && f.text.trim() !== '' ? cotCacheGet(e.sel, f.text) : undefined
    src += (translated === undefined ? f.text : translated) + f.suffix
  }
  return md(src)
}
function cotFootHtml(e) {
  if (e.failed) return `<span class="cot-msg err">翻译暂不可用，已显示原文</span><button class="cot-btn" type="button" data-cot-retry>重试</button>`
  if (e.pending) return `<span class="cot-spin" aria-hidden="true"></span><span class="cot-msg">正在翻译思考内容…</span>`
  if (!cotHasTranslatable(e) || !cotDone(e)) return ''
  return `<button class="cot-btn" type="button" data-cot-toggle>${e.showOriginal ? '查看译文' : '查看原文'}</button>`
}
function cotSetState(el, e) {
  const body = cotBodyHtml(e)
  const foot = cotFootHtml(e)
  const b = el.querySelector('.cot-body')
  if (b && b._cotHtml !== body) { b._cotHtml = body; b.innerHTML = body }
  const f = el.querySelector('.cot-foot')
  if (f && f._cotHtml !== foot) { f._cotHtml = foot; f.innerHTML = foot; f.hidden = !foot }
  const w = el.querySelector('.cot')
  if (w) {
    w.setAttribute('data-translation-state', e.failed ? 'failed' : e.pending ? 'pending' : 'ready')
    w.setAttribute('data-translation-view', cotShowOriginal(e) ? 'original' : 'translated')
  }
}
function cotPaint(e) {
  if (!e) return
  const c = S_.chat
  if (!c || c.id !== e.chatId || S_.view !== 'chat') return
  if (e.key === 'live') {
    const d = c.liveDom
    if (!d || !d.reason || d.reason.dataset.cotKey !== 'live') return
    cotSetState(d.reason, e)
    d.reasonHtml = cotBodyHtml(e)
    d.reasonFoot = cotFootHtml(e)
    return
  }
  document.querySelectorAll('#main details.reason[data-cot-key]').forEach((el) => {
    if (el.dataset.cotKey === e.key) cotSetState(el, e)
  })
}
function cotReasonHtml(c, key, text) {
  const src = String(text == null ? '' : text)
  if (c && c.cotTexts) c.cotTexts.set(key, src)
  return `<details class="reason" data-cot-key="${esc(key)}"><summary>${I.brain}<span>思考过程</span></summary><div class="reason-body"><div class="cot" data-cot-translation="true" data-translation-state="ready" data-translation-view="original"><div class="cot-body md">${md(src)}</div><div class="cot-foot" hidden></div></div></div></details>`
}
function cotLiveOpen(c) {
  if (!c || S_.chat !== c || !cotAvailable()) return
  const d = c.liveDom
  if (!d || !d.reason || d.reason.dataset.cotKey !== 'live' || !d.reason.open) return
  const L = c.live
  if (!L || !L.reasoning) return
  const sk = cotSelKey(cotSelection())
  let e = cotGetEntry(c, 'live')
  if (e && e.selKey !== sk) { COT.entries.delete(e.id); e = null }
  const liveText = tailText(L.reasoning, 3200)
  if (!e) cotCreate(c, 'live', liveText, !!L.active)
  else cotUpdateEntry(e, liveText, !!L.active)
}
function onMainToggle(e) {
  const el = e.target
  if (!el || !el.matches || !el.matches('details.reason[data-cot-key]')) return
  if (!el.open) return
  const c = S_.chat; if (!c || S_.view !== 'chat') return
  const key = el.dataset.cotKey
  if (key === 'live') {
    if (cotAvailable()) cotLiveOpen(c)
    else cotMaybeLoad()
    return
  }
  if (!cotAvailable()) { cotMaybeLoad(); return }
  const text = c.cotTexts && c.cotTexts.get(key)
  if (text == null) return
  const sk = cotSelKey(cotSelection())
  let en = cotGetEntry(c, key)
  if (en && en.selKey !== sk) { COT.entries.delete(en.id); en = null }
  if (!en) cotCreate(c, key, text, false)
  else cotPaint(en)
}

/* 设置页的「思考翻译」卡片（电脑端设置项，移动端只读其值并保存到电脑端） */
function cotSettingsCardHtml() {
  const v = settingsView('cot-translation'); if (!v) return ''
  const vals = v.value || {}
  const provider = vals.provider || (COT.prefs && COT.prefs.provider) || 'bing'
  const target = vals.targetLanguage || (COT.prefs && COT.prefs.targetLanguage) || 'auto'
  const known = ['bing', 'google', 'deepseek-account', 'deepseek-official']
  const base = COT.state === 'ready' && COT.providers.length ? COT.providers.slice() : known
  const opts = base.map((p) => ({ v: p, label: cotProviderLabel(p) }))
  if (!opts.some((o) => o.v === provider)) opts.unshift({ v: provider, label: cotProviderLabel(provider) + ' — 不可用' })
  const busyP = S_.settingsBusy.has(settingsKey('cot-translation', 'provider'))
  const busyT = S_.settingsBusy.has(settingsKey('cot-translation', 'targetLanguage'))
  const sel = '<span class="sselwrap"><select class="ssel" data-set="cot-translation|provider"' + (busyP ? ' disabled' : '') + '>' + opts.map((o) => '<option value="' + esc(o.v) + '"' + (o.v === provider ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>' + I.down + '</span>'
  const inp = '<input class="tinput" type="text" data-set="cot-translation|targetLanguage" data-type="text" value="' + esc(target) + '" placeholder="auto" autocomplete="off" spellcheck="false" aria-label="目标语言"' + (busyT ? ' disabled' : '') + '>'
  const rows = []
  rows.push(srow('翻译服务', '展开的思考内容将发送给所选翻译服务', sel))
  rows.push(srow('目标语言', 'auto 跟随移动端界面语言（中文）；也可填语言代码，如 zh、en、ja', inp, true))
  if (COT.state === 'ready' && COT.providers.length && COT.providers.indexOf(provider) < 0) rows.push('<p class="cot-note err">此服务暂不可用，请在电脑端配置 DeepSeek 账号或官方 API 服务，或改选可用的翻译服务</p>')
  rows.push('<p class="cot-note">展开的思考内容会发送给所选翻译服务，可能包含私有代码或对话细节。</p>')
  if (provider === 'deepseek-account' || provider === 'deepseek-official') rows.push('<p class="cot-note">付费提示：每个未缓存片段都会通过所选账号或官方 API 凭据单独发送一次 DeepSeek Flash 请求；更改服务、语言、原文或请求设置可能产生新的付费请求。</p>')
  else rows.push('<p class="cot-note">Bing 和 Google 翻译无需额外登录或 API key，但匿名接口可能拒绝或限制请求。</p>')
  return `<details class="set-group set-adv pset" data-pset="cot-translation"${S_.pluginSetOpen && S_.pluginSetOpen['cot-translation'] ? ' open' : ''}><summary class="sg-head"><span class="sg-ico">${I.brain}</span><span class="sg-title">思考翻译</span><span class="sg-hint">思考过程 · 翻译服务 · 目标语言</span><span class="sg-arrow">${I.chevRight}</span></summary><div class="sg-body">${rows.join('')}</div></details>`
}

/* ───────────────────────── session/state 轮询 ───────────────────────── */
function scheduleState(c, ms) {
  clearTimeout(c.stateTimer)
  c.stateTimer = setTimeout(() => { refreshState(c) }, ms == null ? 200 : ms)
}
async function refreshState(c) {
  if (!c || c.closed) return
  try {
    const v = await rpc('session/state', { request: { sessionId: c.id } })
    if (S_.chat !== c || c.closed || !v) return
    c.state = v
    const running = !!v.running
    if (running !== c.running) {
      c.running = running
      if (S_.chat === c) { updateComposer(c); updateChatHeader(c); renderQueueDock(c) }
      const s = findSession(c.id); if (s) { s.running = running; renderSessionList() }
    }
    updatePendingNote(c)
    if (running) scheduleProjections(c, 1500)
  } catch (e) {}
}

/* ───────────────────────── 历史分页 ───────────────────────── */
async function loadOlder(c) {
  if (!c || c.loadingOlder || !c.hasMore || !isFinite(c.minRawSeq)) return
  c.loadingOlder = true; updateOlder(c)
  try {
    const v = await rpc('session/events', { request: { address: { kind: 'session', sessionId: c.id }, beforeSeq: c.minRawSeq, maxMessages: 60 } })
    if (S_.chat !== c) return
    for (const rec of (v && v.records) || []) { if (rec && rec.event) ingestRaw(c, rec.event) }
    c.hasMore = !!(v && v.hasMore)
    c.records.sort((a, b) => a.seq - b.seq)
    const el = $('#messages'); const before = el ? el.scrollHeight : 0; const prevTop = el ? el.scrollTop : 0
    renderChatBody(c)
    if (el) el.scrollTop = prevTop + (el.scrollHeight - before)
  } catch (e) { toast((e && e.message) || '加载失败') }
  finally { c.loadingOlder = false; if (S_.chat === c) updateOlder(c) }
}

/* ───────────────────────── 消息渲染 ───────────────────────── */
function renderChatBody(c) {
  if (S_.chat !== c) return
  const list = $('#msgList'); if (!list) return
  if (!c.loaded) {
    if (c.error) {
      list.innerHTML = `<div class="state-screen" style="height:auto;padding:56px 12px"><div class="st-ico">${I.warn}</div><h2>无法打开这个会话</h2><p>${esc(c.error)}</p><button class="stbtn" id="chatRetry" type="button">${I.refresh}<span>重试</span></button></div>`
    } else {
      list.innerHTML = '<div style="padding:56px 0;display:flex;justify-content:center"><div class="spinner-big"></div></div>'
    }
    return
  }
  if (!c.records.length) { list.innerHTML = welcomeHtml(c); return }
  let html = ''
  for (const u of buildTimeline(c)) {
    if (u.kind === 'user') html += userMessageHtml(u.node)
    else if (u.kind === 'turn') html += turnFoldHtml(c, u)
  }
  list.innerHTML = html || welcomeHtml(c)
  hydrateImages(c)
  renderLive(c)
  cotScan(c)
}

/* ───────────────────────── 工作步骤整轮折叠 ───────────────────────── */
/** 把 c.records（seq 升序）归并成渲染单元：用户消息 + 每轮一个 turn 组 */
function buildTimeline(c) {
  const units = []
  const used = new Set()
  const starts = new Map()
  let g = null
  const uniq = (base) => {
    if (!used.has(base)) { used.add(base); return base }
    for (let i = 2; i < 100000; i++) { const k = base + ':' + i; if (!used.has(k)) { used.add(k); return k } }
    return base + ':' + Date.now()
  }
  const close = (interrupted) => {
    if (!g) return
    if (interrupted && !g.end) { g.interrupted = true; g.state = 'done' }
    units.push(g); g = null
  }
  const ensure = (turn, seq) => {
    if (g) return g
    g = { kind: 'turn', key: '', turn: turn != null ? turn : null, startSeq: seq, state: 'running',
      startTime: (turn != null && starts.has(turn)) ? starts.get(turn) : null, endTime: null, end: null, items: [], answer: null, interrupted: false,
      stats: { tools: 0, fail: 0, ms: null } }
    return g
  }
  for (const n of c.records) {
    if (n.type === 'user/message') { close(true); units.push({ kind: 'user', node: n }); continue }
    if (n.type === 'turn/start') { close(true); if (n.turn != null && n.time != null) starts.set(n.turn, n.time); const x = ensure(n.turn, n.seq); x.startTime = n.time != null ? n.time : null; continue }
    if (n.type === 'turn/end') {
      const x = ensure(n.turn, n.seq)
      if (x.turn == null && n.turn != null) x.turn = n.turn
      if (x.startTime == null && x.turn != null && starts.has(x.turn)) x.startTime = starts.get(x.turn)
      x.end = n
      x.endTime = n.time != null ? n.time : null
      x.state = (n.reason === 'completed' || !n.reason) ? 'done' : (n.reason === 'error' ? 'error' : 'stopped')
      close(false)
      continue
    }
    if (n.type === 'assistant/message') {
      const x = ensure(n.turn, n.seq)
      if (x.turn == null && n.turn != null) x.turn = n.turn
      if (x.startTime == null && x.turn != null && starts.has(x.turn)) x.startTime = starts.get(x.turn)
      x.items.push(n); continue
    }
    if (n.type === 'tool/call' || n.type === 'tool/result') { ensure(null, n.seq).items.push(n); continue }
  }
  close(false)
  /* 结尾未收束的组：只有确实仍在运行（有 running/active 信号）才显示“正在执行”，否则按已完成处理 */
  const last = units.length ? units[units.length - 1] : null
  if (last && last.kind === 'turn' && !last.end && !last.interrupted) {
    const L = c.live || {}
    const live = !!(L.active || L.text || L.reasoning || (L.tools && L.tools.length))
    last.state = (c.running || live) ? 'running' : 'done'
  }
  /* 被用户中途插话封口的组：状态跟随同一轮真正结束时的 turn/end（与实时 finalizeTurn 一致） */
  for (const u of units) {
    if (u.kind !== 'turn' || !u.interrupted || u.turn == null) continue
    for (const v of units) {
      if (v.kind === 'turn' && v !== u && v.end && v.turn === u.turn) { u.state = v.state; break }
    }
  }
  /* 组的 key 统一在分组完成后按“组所属 turn”分配（tool/call 记录本身不带 turn，
     可能到组内后续 assistant/message 或 turn/end 才知道属于哪一轮；实时路径也用同样的规则） */
  used.clear()
  for (const u of units) {
    if (u.kind !== 'turn') continue
    u.key = uniq(u.turn != null ? 't' + u.turn : 'b' + u.startSeq)
  }
  for (const u of units) if (u.kind === 'turn') finalizeTurnGroup(c, u)
  return units
}

/** 计算回答 / 工具计数 / 耗时（历史分组与实时分组共用） */
function finalizeTurnGroup(c, g) {
  if (g.state === 'done' && !g.interrupted && g.items.length) {
    const last = g.items[g.items.length - 1]
    if (last.type === 'assistant/message' && last.text) {
      g.answer = last
      g.items = g.items.slice(0, -1)          // 它的 reasoning 在渲染时由 g.answer.reasoning 补回折叠体末尾
    }
  }
  let tools = 0, fail = 0
  const seen = new Set()
  for (const n of g.items) {
    if (n.type === 'tool/call') {
      tools++; seen.add(n.callId)
      const r = c.results && c.results.get(n.callId)
      if (r && r.isError) fail++
    }
  }
  for (const n of g.items) {
    if (n.type === 'tool/result' && !seen.has(n.callId)) { tools++; if (n.isError) fail++ }
  }
  const ms = (g.startTime != null && g.endTime != null) ? Math.max(0, g.endTime - g.startTime) : null
  g.stats = { tools, fail, ms }
}

function groupHasReasoning(g) {
  if (g.answer && g.answer.reasoning) return true
  return (g.items || []).some(x => x.type === 'assistant/message' && x.reasoning)
}
function foldDur(ms) {
  const sec = Math.max(1, Math.round(ms / 1000))
  return sec < 60 ? sec + ' 秒' : Math.floor(sec / 60) + ' 分 ' + (sec % 60) + ' 秒'
}
function foldShouldOpen(c, g) {
  if (c.foldManual && c.foldManual.has(g.key)) return c.foldManual.get(g.key) === true
  return g.state !== 'done'
}
function foldSummary(c, g) {
  const st = g.stats || { tools: 0, fail: 0, ms: null }
  const meta = []
  let label = '已完成', icon = I.check
  if (g.state === 'running') {
    label = '正在执行'; icon = ''
    meta.push(st.tools ? '正在调用工具（已调用 ' + st.tools + ' 个）' : '正在思考…')
  } else {
    if (g.state === 'error') { label = '处理失败'; icon = I.warn }
    else if (g.state === 'stopped') { label = '已停止'; icon = I.warn }
    if (st.tools) meta.push(st.tools + ' 次工具调用')
    else if (groupHasReasoning(g)) meta.push('思考过程')
    if (st.fail) meta.push(st.fail + ' 个失败')
    if (g.state === 'done' && !g.interrupted && st.ms != null) meta.push('用时 ' + foldDur(st.ms))
  }
  return { label, meta: meta.join(' · '), icon }
}
function turnNoteFromRecord(end) {
  if (!end || !end.reason || end.reason === 'completed') return ''
  return `<div class="turn-note">${end.reason === 'aborted' || end.reason === 'cancelled' ? '已停止' : '本轮未完成'}${end.errMsg ? ' · ' + esc(end.errMsg) : ''}</div>`
}
function processItemHtml(c, n) {
  if (n.type === 'assistant/message') return assistantHtml(n, c)
  if (n.type === 'tool/call') return toolCardHtml(n, c.results && c.results.get(n.callId))
  if (n.type === 'tool/result') return resultOnlyHtml(n)                  // 孤立结果
  return ''
}
function turnFoldHtml(c, g) {
  const hasItems = g.items.length > 0 || !!(g.answer && g.answer.reasoning)
  const hasAnswer = !!(g.answer && g.answer.text)
  const note = g.state !== 'done' && g.end ? turnNoteFromRecord(g.end) : ''
  if (!hasItems && !hasAnswer) return note
  if (!hasItems) return `<div class="msg assistant answer"><div class="md">${md(g.answer.text)}</div></div>` + note
  const s = foldSummary(c, g)
  const open = g.state === 'running' || foldShouldOpen(c, g)
  const called = new Set(g.items.filter(x => x.type === 'tool/call').map(x => x.callId))
  let body = ''
  for (const n of g.items) {
    if (n.type === 'tool/result' && (called.has(n.callId) || (c.calls && c.calls.has(n.callId)))) continue
    body += processItemHtml(c, n)
  }
  if (g.answer && g.answer.reasoning)                          // 最终回答 step 的思考留在折叠内
    body += cotReasonHtml(c, 's' + g.answer.seq, g.answer.reasoning)
  let h = `<details class="turn-fold ${g.state}" data-key="${esc(g.key)}" data-state="${g.state}"${open ? ' open' : ''}>`
  h += `<summary><span class="tf-ico" aria-hidden="true">${s.icon}</span><span class="tf-label">${esc(s.label)}</span><span class="tf-meta">${esc(s.meta)}</span><span class="tf-chev" aria-hidden="true"></span></summary>`
  h += `<div class="tf-body"><div class="tf-items">${body}</div>${g.state === 'running' ? '<div class="tf-live"></div>' : ''}</div></details>`
  if (hasAnswer) h += `<div class="msg assistant answer"><div class="md">${md(g.answer.text)}</div></div>`
  h += note
  return h
}

/* —— 实时增量：运行中折叠壳的定位 / 懒创建 / 摘要刷新 —— */
function activeFold() {
  const list = $('#msgList'); if (!list) return null
  const last = list.lastElementChild
  return last && last.matches('details.turn-fold[data-state="running"]') ? last : null
}
function uniqueFoldKey(base) {
  const used = new Set()
  document.querySelectorAll('#msgList details.turn-fold').forEach(el => { if (el.dataset.key) used.add(el.dataset.key) })
  if (!used.has(base)) return base
  for (let i = 2; i < 1000; i++) { const k = base + ':' + i; if (!used.has(k)) return k }
  return base + ':' + Date.now()
}
function ensureRunningFold(c, n) {
  const cur = activeFold(); if (cur) return cur
  const list = $('#msgList'); if (!list || !c.loaded) return null
  const L = c.live || {}
  const inTurn = !!c.openTurn || c.running || (L.active || L.text || L.reasoning || (L.tools && L.tools.length))
  if (!inTurn) return null
  const base = (c.openTurn && c.openTurn.key) || (n.turn != null ? 't' + n.turn : 'b' + n.seq)
  const key = uniqueFoldKey(base)
  if (!c.openTurn) c.openTurn = { key, turn: n.turn != null ? n.turn : null, startTime: null }
  const open = !(c.foldManual && c.foldManual.has(key)) || c.foldManual.get(key) === true
  list.insertAdjacentHTML('beforeend',
    `<details class="turn-fold running" data-key="${esc(key)}" data-state="running"${open ? ' open' : ''}>` +
    `<summary><span class="tf-ico" aria-hidden="true"></span><span class="tf-label">正在执行</span><span class="tf-meta">正在思考…</span><span class="tf-chev" aria-hidden="true"></span></summary>` +
    `<div class="tf-body"><div class="tf-items"></div><div class="tf-live"></div></div></details>`)
  return list.lastElementChild
}
function liveHost(c) {
  const f = activeFold()
  return f ? f.querySelector(':scope > .tf-body > .tf-live') : $('#liveBox')
}
function runningFoldMeta(tools) { return tools > 0 ? '正在调用工具（已调用 ' + tools + ' 个）' : '正在思考…' }
function setFoldRunningText(fold, tools) {
  const lab = fold.querySelector(':scope > summary > .tf-label')
  if (lab && lab.textContent !== '正在执行') lab.textContent = '正在执行'
  const metaEl = fold.querySelector(':scope > summary > .tf-meta')
  const meta = runningFoldMeta(tools)
  if (metaEl && metaEl.textContent !== meta) metaEl.textContent = meta
}
function refreshRunningFold(c, fold) {
  if (!fold || fold.dataset.state !== 'running') return
  const items = fold.querySelector(':scope > .tf-body > .tf-items')
  let tools = 0
  if (items) tools = items.querySelectorAll(':scope > details.tool').length
  if (fold === activeFold()) {
    const L = c.live || {}
    if (L.tools) for (const t of L.tools) { if (t && (!t.id || !c.calls.has(t.id))) tools++ }
  }
  setFoldRunningText(fold, tools)
}
function syncFoldSummary(c) { refreshRunningFold(c, activeFold()) }
function setFoldSummary(fold, s) {
  const ico = fold.querySelector(':scope > summary > .tf-ico'); if (ico) ico.innerHTML = s.icon || ''
  const lab = fold.querySelector(':scope > summary > .tf-label'); if (lab && lab.textContent !== s.label) lab.textContent = s.label
  const meta = fold.querySelector(':scope > summary > .tf-meta'); if (meta && meta.textContent !== s.meta) meta.textContent = s.meta
}
function finalFoldSummary(state, tools, fail, hasReason, ms) {
  let label = '已完成', icon = I.check
  if (state === 'error') { label = '处理失败'; icon = I.warn }
  else if (state === 'stopped') { label = '已停止'; icon = I.warn }
  const meta = []
  if (tools) meta.push(tools + ' 次工具调用'); else if (hasReason) meta.push('思考过程')
  if (fail) meta.push(fail + ' 个失败')
  if (state === 'done' && ms != null) meta.push('用时 ' + foldDur(ms))
  return { label, meta: meta.join(' · '), icon }
}
function findTurnStartTime(c, turn) {
  if (!c.records || turn == null) return null
  for (let i = c.records.length - 1; i >= 0; i--) {
    const r = c.records[i]
    if (r.type === 'turn/start' && r.turn === turn) return r.time != null ? r.time : null
  }
  return null
}
/** turn/end 到达：就地定稿本轮（及途中被用户插话封口的组），失败时整体重绘兜底 */
function finalizeTurn(c, n) {
  if (S_.chat !== c) return
  const near = isAtBottom()
  const msgs = $('#messages')
  const beforeH = msgs ? msgs.scrollHeight : 0
  const beforeTop = msgs ? msgs.scrollTop : 0
  const startedAt = (c.openTurn && c.openTurn.turn === n.turn && c.openTurn.startTime != null) ? c.openTurn.startTime : findTurnStartTime(c, n.turn)
  c.openTurn = null
  if (c.liveTimer) { clearTimeout(c.liveTimer); c.liveTimer = 0 }
  const folds = [...document.querySelectorAll('#msgList > details.turn-fold[data-state="running"]')]
  if (!folds.length) {
    c.live = emptyLive(); c.liveDom = null
    renderChatBody(c)
    if (near) scrollBottom()
    return
  }
  try {
    const reason = n.reason || 'completed'
    const state = reason === 'completed' ? 'done' : (reason === 'error' ? 'error' : 'stopped')
    c.live = emptyLive(); c.liveDom = null
    let answerEl = null
    folds.forEach((fold, idx) => {
      const isLast = idx === folds.length - 1
      const live = fold.querySelector(':scope > .tf-body > .tf-live'); if (live) live.remove()
      fold.dataset.state = state
      fold.classList.remove('running'); fold.classList.add(state)
      const items = fold.querySelector(':scope > .tf-body > .tf-items')
      /* 最终回答只保留正文：仅「已完成」且本轮最后一个组可提取 */
      if (state === 'done' && isLast && items) {
        const last = items.lastElementChild
        const mdEl = last && last.matches('.msg.assistant') ? last.querySelector(':scope > .md') : null
        if (mdEl && mdEl.textContent.trim()) {
          mdEl.remove()
          answerEl = document.createElement('div'); answerEl.className = 'msg assistant answer'
          answerEl.appendChild(mdEl)
          const reasonEl = last.querySelector(':scope > details.reason')
          if (reasonEl) last.replaceWith(reasonEl); else last.remove()   // 与历史渲染一致：思考保持为独立的 details.reason
          fold.insertAdjacentElement('afterend', answerEl)
        }
      }
      const tools = items ? items.querySelectorAll(':scope > details.tool').length : 0
      const fail = items ? items.querySelectorAll(':scope > details.tool.err').length : 0
      const hasReason = !!(items && items.querySelector('details.reason'))
      const empty = state === 'done' && items && !items.children.length
      if (empty) { fold.remove(); return }
      const ms = (state === 'done' && isLast && startedAt != null && n.time != null) ? Math.max(0, n.time - startedAt) : null
      setFoldSummary(fold, finalFoldSummary(state, tools, fail, hasReason, ms))
      /* 自动收起：仅「已完成」且用户未手动开合过该组；异常/停止保持展开 */
      if (state === 'done' && !(c.foldManual && c.foldManual.has(fold.dataset.key))) fold.open = false
    })
    const lastFold = folds[folds.length - 1]
    if (reason !== 'completed' && lastFold && lastFold.isConnected) {
      const note = document.createElement('div'); note.className = 'turn-note'
      const stopped = reason === 'aborted' || reason === 'cancelled'
      note.textContent = (stopped ? '已停止' : '本轮未完成') + (n.errMsg ? ' · ' + n.errMsg : '')
      lastFold.insertAdjacentElement('afterend', note)
    }
    if (near) scrollBottom()
    else if (msgs) msgs.scrollTop = beforeTop + (msgs.scrollHeight - beforeH)
  } catch (e) {
    try { renderChatBody(c) } catch (e2) {}
    if (near) scrollBottom()
  }
}

function welcomeHtml(c) {
  const folder = c.header && c.header.cwd ? baseName(c.header.cwd) : ''
  const sugs = ['帮我看看当前项目的结构和最近改动', '整理一下这个目录里需要注意的问题', '写一个脚本来自动化我常做的事']
  return `<div class="welcome"><img src="/dsh-mobile/assets/icon-192.png" alt="" width="52" height="52"><h3>${folder ? esc(folder) : '新会话'}</h3><p>向 DSH 发送第一条消息开始对话</p></div>
  <div class="suggest"><h4>可以试试</h4><div class="sug-list">${sugs.map(s => `<button class="sug" type="button" data-sug="${esc(s)}">${I.spark}<span>${esc(s)}</span></button>`).join('')}</div></div>`
}
function assistantHtml(n, c) {
  let h = '<div class="msg assistant">'
  if (n.reasoning) h += cotReasonHtml(c, 's' + n.seq, n.reasoning)
  if (n.text) h += `<div class="md">${md(n.text)}</div>`
  h += '</div>'
  return h
}
function toolIcon(name) {
  const n = String(name || '').toLowerCase()
  if (/(pwsh|bash|shell|exec|run|terminal)/.test(n)) return I.terminal
  if (/(read|write|edit|file|patch|glob|grep|ls|list)/.test(n)) return I.file
  if (/(fetch|search|web|http|browser)/.test(n)) return I.globe
  if (/(chat|agent|message)/.test(n)) return I.chat
  return I.wrench
}
function toolBrief(name, argsStr) {
  let o = null
  try { o = JSON.parse(argsStr) } catch (e) {}
  if (o && typeof o === 'object') {
    for (const k of ['description', 'summary', 'path', 'file_path', 'filePath', 'command', 'cmd', 'pattern', 'query', 'url', 'prompt', 'name']) {
      const v = o[k]
      if (typeof v === 'string' && v.trim()) return v.replace(/\s+/g, ' ').slice(0, 90)
    }
  }
  return String(argsStr || '').replace(/\s+/g, ' ').slice(0, 90) || (name || '')
}
function argsHtml(argsStr) {
  let shown = String(argsStr || '')
  try { const o = JSON.parse(shown); shown = JSON.stringify(o, null, 2) } catch (e) {}
  if (shown.length > 4000) shown = shown.slice(0, 4000) + '\n…（已截断）'
  return `<pre class="tool-args">${esc(shown || '（无参数）')}</pre>`
}
function toolResultHtml(res) {
  const text = String(res.text || '').trim()
  const cap = 8000
  const shown = text.length > cap ? text.slice(0, cap) + '\n…（结果较长，已截断 ' + (text.length - cap) + ' 字符，完整内容请在电脑端查看）' : text
  return `<div class="tool-label" style="margin-top:10px">结果</div><pre class="tool-out">${esc(shown || '（无输出）')}</pre>`
}
function toolCardHtml(call, res) {
  const name = call.name || 'tool'
  const brief = toolBrief(name, call.args)
  const cls = res ? (res.isError ? 'err' : 'done') : 'running'
  const state = res ? (res.isError ? '失败' : '完成') : '运行中'
  return `<details class="tool ${cls}" data-call="${esc(call.callId)}">
    <summary><span class="tool-ico">${toolIcon(name)}</span><span class="tool-name">${esc(name)}</span><span class="tool-brief">${esc(brief)}</span><span class="tool-state">${state}</span><span class="tool-chev"></span></summary>
    <div class="tool-body"><div class="tool-label">参数</div>${argsHtml(call.args)}${res ? toolResultHtml(res) : ''}</div>
  </details>`
}
function resultOnlyHtml(res) {
  return `<details class="tool ${res.isError ? 'err' : 'done'}" data-call="${esc(res.callId)}"><summary><span class="tool-ico">${I.wrench}</span><span class="tool-name">工具结果</span><span class="tool-brief"></span><span class="tool-state">${res.isError ? '失败' : '完成'}</span><span class="tool-chev"></span></summary><div class="tool-body">${toolResultHtml(res)}</div></details>`
}
function renderEventHtml(c, n) {
  switch (n.type) {
    case 'user/message':
      return userMessageHtml(n)
    case 'assistant/message': return assistantHtml(n, c)
    case 'tool/call': return toolCardHtml(n, c.results && c.results.get(n.callId))
    case 'tool/result': return resultOnlyHtml(n)
    case 'turn/end':
      if (n.reason && n.reason !== 'completed') return `<div class="turn-note">${n.reason === 'aborted' || n.reason === 'cancelled' ? '已停止' : '本轮未完成'}${n.errMsg ? ' · ' + esc(n.errMsg) : ''}</div>`
      return ''
    default: return ''
  }
}

function userMessageHtml(n) {
  const refs = n.imageRefs || []
  const files = n.files || []
  const text = n.text || ''
  let media = ''
  if (refs.length) {
    media += '<div class="uimgs">' + refs.map(r => {
      const url = S_.imgCache.get(r.attachmentId)
      const inner = url ? '<img src="' + esc(url) + '" alt="图片" loading="lazy">' : '<span class="uimg-ph">' + I.image + '</span>'
      return '<button class="uimg' + (url ? '' : ' pending') + '" type="button" data-img="' + esc(r.attachmentId) + '"' + (url ? ' data-url="' + esc(url) + '" data-loaded="1"' : '') + ' aria-label="查看图片" title="点击查看大图">' + inner + '</button>'
    }).join('') + '</div>'
  } else if (n.images) {
    media += '<div class="imgs"><span class="imgchip">🖼 图片 ×' + n.images + '</span></div>'
  }
  if (files.length) {
    media += '<div class="ufiles">' + files.map(f => '<div class="ufile"><span class="ufile-ico">' + I.file + '</span><span class="ufile-main"><span class="ufile-name">' + esc(f.name || '文件') + '</span><span class="ufile-size">' + esc(fmtSize(f.bytes)) + '</span></span></div>').join('') + '</div>'
  }
  if (!text && !media) return ''
  return '<div class="msg user"><div class="bubble">' + media + (text ? '<div class="ubtext">' + esc(text) + '</div>' : '') + '</div></div>'
}

/* ───────────────────────── 输入 / 操作 ───────────────────────── */
async function sendPrompt() {
  const c = S_.chat; if (!c || !c.loaded) return
  const ta = $('#composerInput'); if (!ta) return
  const text = ta.value.trim()
  if (c.recording) { toast(c.recording.phase === 'recording' ? '请先结束录音' : '语音正在转写，请稍候'); return }
  const ready = c.attachments.filter(a => a.status === 'ready')
  if ((!text && !ready.length) || c.sending) return
  if (c.attachments.some(a => a.status === 'uploading')) { toast('文件还在上传中，请稍候'); return }
  c.sending = true; updateComposer(c)
  const wasRunning = c.running
  const content = []
  for (const a of ready) content.push({ type: 'file', receiptId: a.receiptId })
  if (text) content.push({ type: 'text', text })
  const rpcId = uuid()
  try {
    await rpc('session/prompt', { request: { requestId: rpcId, sessionId: c.id, mode: 'queue', content, clientTimeZone: tzName() } })
    if (S_.chat !== c) return
    ta.value = ''; autoGrow(ta)
    for (const a of ready) { try { if (a.preview) URL.revokeObjectURL(a.preview) } catch (e) {} }
    c.attachments = []
    renderAttachRail(c)
    c.running = true; c.atBottom = true
    updateComposer(c); updateChatHeader(c)
    scheduleState(c, 700)
    if (wasRunning) {
      c.queueOpen = true
      c.queueEcho = { rpcId, text, at: Date.now(), atts: ready.map(a => ({ name: a.name, size: a.size, isImage: a.isImage })) }
      toast('已加入等待队列')
    }
    scheduleProjections(c, 120)
    renderQueueDock(c)
    setTimeout(() => { if (S_.chat === c) { scrollBottom(); updateToBottom(c) } }, 80)
  } catch (e) { toast((e && e.message) || '发送失败') }
  finally { c.sending = false; if (S_.chat === c) updateComposer(c) }
}
async function cancelTurn() {
  const c = S_.chat; if (!c) return
  try { await rpc('session/cancel', { request: { sessionId: c.id } }); toast('已请求停止'); scheduleState(c, 500) }
  catch (e) { toast((e && e.message) || '停止失败') }
}

/* ───────────────────────── 底部弹层 ───────────────────────── */
function sheetKey(e) { if (e.key === 'Escape') closeSheet() }
function closeSheet() {
  const ex = $('.sheet-backdrop'); if (ex) ex.remove()
  document.removeEventListener('keydown', sheetKey)
  S_.sheetCloser = null
}
function openSheet(html, wire) {
  closeSheet()
  const bd = document.createElement('div')
  bd.className = 'sheet-backdrop'
  bd.innerHTML = html
  bd.addEventListener('click', (e) => {
    if (e.target === bd) { closeSheet(); return }
    if (e.target.closest('[data-close]')) closeSheet()
  })
  document.addEventListener('keydown', sheetKey)
  document.body.appendChild(bd)
  S_.sheetCloser = () => bd.remove()
  if (wire) wire(bd)
}

function recentDirs() {
  const seen = new Map()
  for (const s of S_.sessions) {
    if (!s.cwd) continue
    if (!seen.has(s.cwd)) seen.set(s.cwd, { cwd: s.cwd, at: s.updatedAt || 0 })
    else seen.get(s.cwd).at = Math.max(seen.get(s.cwd).at, s.updatedAt || 0)
  }
  return [...seen.values()].sort((a, b) => b.at - a.at).slice(0, 6)
}
function openNewSheet() {
  const dirs = recentDirs()
  const sel0 = dirs.length ? dirs[0].cwd : ''
  openSheet(`<div class="sheet" role="dialog" aria-modal="true" aria-label="新建会话">
    <div class="sheet-handle"></div>
    <h3>新建会话</h3>
    <p class="sh-sub">选择一个工作目录，新会话会在该目录下创建。</p>
    ${dirs.length ? `<div class="field-label">最近使用的目录</div><div class="dirlist">${dirs.map((d, i) => `<button type="button" class="dir${i === 0 ? ' sel' : ''}" data-cwd="${esc(d.cwd)}">${I.folder}<span class="d-main"><span class="d-name">${esc(baseName(d.cwd))}</span><span class="d-path">${esc(d.cwd)}</span></span><span class="d-check">${I.check}</span></button>`).join('')}</div>` : ''}
    <div class="field-label">其他工作目录（可选）</div>
    <input class="field" id="newCwd" type="text" placeholder="${dirs.length ? '留空则使用上面选中的目录' : '例如 D:\\Projects\\my-app'}" autocomplete="off" autocapitalize="off" spellcheck="false">
    <button class="primary-btn" id="newGo" type="button">${I.plus}<span>开始新会话</span></button>
    <button class="ghost-btn" data-close type="button">取消</button>
  </div>`, (root) => {
    let selected = sel0
    root.addEventListener('click', (e) => {
      const d = e.target.closest('.dir'); if (!d) return
      selected = d.dataset.cwd || ''
      $$('.dir', root).forEach(x => x.classList.toggle('sel', x === d))
      const inp = $('.field', root); if (inp) inp.value = ''
    })
    $('#newGo', root).addEventListener('click', async () => {
      const btn = $('#newGo', root)
      const custom = String($('#newCwd', root).value || '').trim()
      const cwd = custom || selected || ''
      btn.disabled = true; btn.innerHTML = '正在创建…'
      try {
        const request = {}
        if (cwd) request.cwd = cwd
        const r = await rpc('session/create', { request })
        closeSheet()
        toast('已创建新会话')
        await loadSessions().catch(() => {})
        if (r && r.sessionId) openSession(r.sessionId)
        else toast('创建成功但没有返回会话 ID')
      } catch (e) {
        btn.disabled = false; btn.innerHTML = I.plus + '<span>开始新会话</span>'
        toast((e && e.message) || '创建失败')
      }
    })
  })
}

function teamRowHtml(c) {
  const t = teamAvailableFor(c) ? teamStateOf(c) : null
  if (!t) return ''
  return '<button class="sheet-item teammenu-item" data-act="team" type="button" role="switch" aria-checked="' + (t.on ? 'true' : 'false') + '" aria-label="智能体团队协作"><span class="team-ico">' + I.users + '</span><span class="si-main"><span class="si-title">智能体团队协作</span><div class="si-desc">' + (t.on ? '已开启 · 点按关闭' : '未开启 · 点按开启') + '</div></span><span class="switch' + (t.on ? ' on' : '') + '"><span class="k"></span></span></button>'
}
function openChatMenu() {
  const c = S_.chat; if (!c) return
  let teamBusy = false
  openSheet(`<div class="sheet" role="dialog" aria-modal="true" aria-label="会话操作">
    <div class="sheet-handle"></div>
    <button class="sheet-item" data-act="rename" type="button">${I.edit}<span class="si-main">重命名会话</span></button>
    <button class="sheet-item" data-act="stats" type="button">${I.chart}<span class="si-main">会话信息与统计</span></button>
    <button class="sheet-item" data-act="design" type="button">${I.image}<span class="si-main"><span class="si-title">设计台预览</span><div class="si-desc">查看电脑端本会话的设计稿</div></span></button>
    ${teamRowHtml(c)}
    <button class="sheet-item" data-act="copyid" type="button">${I.copy}<span class="si-main">复制会话 ID</span></button>
    <button class="sheet-item" data-act="desktop" type="button">${I.external}<span class="si-main"><span class="si-title">打开完整桌面版</span><div class="si-desc">在浏览器里查看桌面端全部功能</div></span></button>
    <div class="sheet-sep"></div>
    <button class="sheet-item" data-act="reload" type="button">${I.refresh}<span class="si-main">重新加载会话</span></button>
    <button class="sheet-item" data-act="close" type="button">${I.x}<span class="si-main">关闭</span></button>
  </div>`, (root) => {
    root.addEventListener('click', (e) => {
      const it = e.target.closest('.sheet-item'); if (!it) return
      const act = it.dataset.act
      if (act === 'close') { closeSheet(); return }
      if (act === 'team') {
        const t = teamStateOf(c); if (!t || teamBusy) return
        teamBusy = true
        setTeamEnabled(c, !t.on).then(() => { toast('智能体团队协作已' + (!t.on ? '开启' : '关闭')) }).catch((err) => { toast((err && err.code === 'TEAM_LEAD_REQUIRED') ? '仅团队负责人的主会话可以开启团队协作' : ((err && err.message) || '切换团队协作失败')) }).finally(() => { teamBusy = false; closeSheet() })
        return
      }
      if (act === 'rename') { closeSheet(); openRenameSheet(c); return }
      if (act === 'stats') { closeSheet(); openStatsSheet(c); return }
      if (act === 'design') { closeSheet(); openDesignSheet(c); return }
      if (act === 'copyid') { copyText(c.id); closeSheet(); return }
      if (act === 'desktop') { window.open('/?desktop=1', '_blank', 'noopener'); closeSheet(); return }
      if (act === 'reload') { closeSheet(); reloadChat(c); return }
    })
  })
}
/* ───────────────────────── 设计台预览（电脑端 dsh-design-studio 插件） ───────────────────────── */
function designGetJson(url) {
  return fetch(url, { credentials: 'same-origin', headers: { accept: 'application/json' } }).then(async (r) => {
    let j = null
    try { j = await r.json() } catch (e) {}
    if (!r.ok || !j) { const err = new Error((j && (j.message || j.error)) || ('HTTP ' + r.status)); err.code = j && j.error; err.status = r.status; throw err }
    return j
  })
}
function designInjectNav(html) {
  const script = '<scr' + 'ipt>(function(){document.addEventListener("click",function(e){var t=e.target;var a=t&&t.closest?t.closest("a[href]"):null;if(!a)return;var h=a.getAttribute("href")||"";if(/^[A-Za-z0-9_-]+\\.html?(#.*)?$/.test(h)){e.preventDefault();try{parent.postMessage({type:"dshm-design-nav",key:decodeURIComponent(h.replace(/#.*$/,""))},"*")}catch(err){}}},true)})()</scr' + 'ipt>'
  const idx = html.toLowerCase().lastIndexOf('</body>')
  if (idx < 0) return html + script
  return html.slice(0, idx) + script + html.slice(idx)
}
function openDesignSheet(c) {
  const st = { state: null, screens: [], screen: '', loading: true, err: '', html: '', bLoading: false, bErr: '', seq: 0 }
  const sheetHtml = () => {
    const head = '<div class="sheet-handle"></div><h3>设计台预览</h3><p class="sh-sub">电脑端设计工作台里本会话的设计稿，直接在手机上查看。</p>'
    if (st.loading) return head + '<div class="sh-empty"><span class="spin-sm"></span>正在读取设计稿…</div><button class="ghost-btn" data-close type="button">关闭</button>'
    if (st.err) return head + '<div class="sh-empty">' + esc(st.err) + '</div><button class="ghost-btn ds-refresh" type="button">' + I.refresh + '<span>重新读取</span></button><button class="ghost-btn" data-close type="button">关闭</button>'
    const chips = '<div class="ds-pages" role="tablist" aria-label="设计稿屏幕">' + st.screens.map((x) => '<button class="ds-page' + (x.key === st.screen ? ' on' : '') + '" type="button" role="tab" aria-selected="' + (x.key === st.screen ? 'true' : 'false') + '" data-key="' + esc(x.key) + '">' + esc(x.label || String(x.key).replace(/\.html?$/i, '')) + '</button>').join('') + '</div>'
    let stage
    if (st.bLoading) stage = '<div class="ds-stage ds-wait"><span class="spin-sm"></span><span>正在加载设计稿…</span></div>'
    else if (st.bErr) stage = '<div class="ds-stage ds-wait"><div class="sh-empty">' + esc(st.bErr) + '</div><button class="ghost-btn ds-refresh" type="button">' + I.refresh + '<span>重试</span></button></div>'
    else stage = '<div class="ds-stage"><iframe class="ds-frame" sandbox="allow-scripts" referrerpolicy="no-referrer" title="设计稿预览" srcdoc="' + esc(st.html) + '"></iframe></div>'
    return head + chips + stage + '<div class="ds-actions"><button class="ghost-btn ds-refresh" type="button">' + I.refresh + '<span>刷新</span></button><button class="ghost-btn" data-close type="button">关闭</button></div>'
  }
  const paint = () => { const sheet = $('.sheet-backdrop .sheet.ds-sheet'); if (sheet) sheet.innerHTML = sheetHtml() }
  const loadBundle = async (fresh) => {
    const sState = st.state; if (!sState || !st.screen) return
    const seq = ++st.seq
    st.bLoading = true; st.bErr = ''; paint()
    try {
      const q = new URLSearchParams({ session: c.id, key: st.screen, targetKey: (sState.target && sState.target.targetKey) || sState.targetKey || '', parent: location.origin, fresh: fresh ? '1' : '0' })
      const b = await designGetJson('/dsh-design-studio/api/bundle?' + q.toString())
      if (seq !== st.seq) return
      st.bLoading = false
      if (!b || !b.html) { st.bErr = '这块屏幕暂时无法预览'; paint(); return }
      st.html = designInjectNav(b.html); paint()
    } catch (e) {
      if (seq !== st.seq) return
      st.bLoading = false
      st.bErr = (e && e.code === 'moved') ? '设计稿已更新，请点刷新' : ((e && e.code === 'no-screen') ? '这一屏还没有内容' : ((e && e.message) || '预览加载失败'))
      paint()
    }
  }
  const loadState = async (fresh) => {
    st.loading = true; st.err = ''; st.seq++; paint()
    try {
      const s = await designGetJson('/dsh-design-studio/api/state?panel=0&session=' + encodeURIComponent(c.id))
      st.state = s
      st.screens = Array.isArray(s && s.screens) ? s.screens.filter((x) => x && x.key) : []
      if (!st.screens.length) { st.loading = false; st.err = '当前会话还没有可预览的设计稿。在电脑端打开设计台并生成设计稿后会出现在这里。'; paint(); return }
      if (!st.screens.some((x) => x.key === st.screen)) st.screen = st.screens.some((x) => x.key === s.entry) ? s.entry : st.screens[0].key
      st.loading = false
      await loadBundle(fresh)
    } catch (e) {
      st.loading = false
      st.err = (e && (e.code === 'not-file' || e.status === 404)) ? '当前会话还没有可预览的设计稿。在电脑端打开设计台并生成设计稿后会出现在这里。' : (((e && e.code === 'forbidden') || e.status === 403) ? '设计台没有开放在手机端访问（需要电脑端 DSH 0.3 且插件已启用）。' : ((e && e.message) || '读取设计稿失败'))
      paint()
    }
  }
  const onMsg = (ev) => {
    const sheet = $('.sheet-backdrop .sheet.ds-sheet')
    if (!sheet) { window.removeEventListener('message', onMsg); return }
    const frame = sheet.querySelector('.ds-frame')
    if (!ev.data || ev.data.type !== 'dshm-design-nav') return
    if (!frame || ev.source !== frame.contentWindow) return
    const key = String(ev.data.key || '')
    if (st.screens.some((x) => x.key === key) && key !== st.screen) { st.screen = key; loadBundle(false) }
  }
  window.addEventListener('message', onMsg)
  openSheet('<div class="sheet sheet-tall ds-sheet" role="dialog" aria-modal="true" aria-label="设计台预览"></div>', (root) => {
    root.addEventListener('click', (e) => {
      const p = e.target.closest('.ds-page')
      if (p) { const k = p.dataset.key; if (k && k !== st.screen) { st.screen = k; loadBundle(false) } return }
      if (e.target.closest('.ds-refresh')) { loadState(true); return }
    })
  })
  paint()
  loadState(false)
}
function openRenameSheet(c) {
  openSheet(`<div class="sheet" role="dialog" aria-modal="true" aria-label="重命名会话">
    <div class="sheet-handle"></div>
    <h3>重命名会话</h3>
    <p class="sh-sub">标题会同步到电脑端。</p>
    <input class="field" id="renameInput" type="text" maxlength="120" placeholder="会话标题" value="${esc(c.title || '')}" autocomplete="off">
    <button class="primary-btn" id="renameGo" type="button">${I.check}<span>保存</span></button>
    <button class="ghost-btn" data-close type="button">取消</button>
  </div>`, (root) => {
    const inp = $('#renameInput', root); const btn = $('#renameGo', root)
    setTimeout(() => { try { inp.focus(); inp.select() } catch (e) {} }, 150)
    btn.addEventListener('click', async () => {
      const t = inp.value.trim()
      if (!t) { toast('请输入标题'); return }
      btn.disabled = true; btn.innerHTML = '保存中…'
      try {
        await rpc('session/rename', { request: { sessionId: c.id, title: t } })
        c.title = t; titleCacheSet(c.id, t); updateChatHeader(c); updateTitleDOM(c.id, t)
        renderSessionList()
        closeSheet(); toast('已重命名')
      } catch (e) {
        btn.disabled = false; btn.innerHTML = I.check + '<span>保存</span>'
        toast((e && e.message) || '重命名失败')
      }
    })
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); btn.click() } })
  })
}

/* ───────────────────────── 附件上传 ───────────────────────── */
const IMG_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const MAX_ATTACH = 12
function handlePicked(c, fileList) {
  const files = Array.from(fileList || [])
  if (!files.length) return
  if (c.recording) { toast('请先完成或取消录音'); return }
  const room = MAX_ATTACH - c.attachments.length
  if (room <= 0) { toast('一次最多添加 ' + MAX_ATTACH + ' 个附件'); return }
  if (files.length > room) toast('最多 ' + MAX_ATTACH + ' 个附件，多余的已忽略')
  for (const file of files.slice(0, room)) {
    const id = 'att_' + (++S_.attSeq) + '_' + Date.now().toString(36)
    const att = { id, name: file.name || ('文件-' + id), size: file.size || 0, mime: file.type || '', isImage: IMG_TYPES.includes(file.type), status: 'uploading', progress: 0, receiptId: '', error: '', preview: '' }
    try { if (att.isImage) att.preview = URL.createObjectURL(file) } catch (e) {}
    c.attachments.push(att)
    uploadAttachment(c, att, file)
  }
  renderAttachRail(c); updateComposer(c)
}
function uploadAttachment(c, att, file) {
  const q = new URLSearchParams()
  q.set('sessionId', c.id)
  q.set('name', att.name)
  if (att.isImage) q.set('mediaType', att.mime)
  const xhr = new XMLHttpRequest()
  att.xhr = xhr
  xhr.open('POST', '/api/session/uploadFileBinary?' + q.toString(), true)
  xhr.withCredentials = true
  xhr.setRequestHeader('content-type', 'application/octet-stream')
  xhr.upload.onprogress = (e) => { if (e.lengthComputable) { att.progress = Math.min(99, Math.round(e.loaded / e.total * 100)); updateAttachChip(c, att) } }
  xhr.onload = () => {
    if (att.removed) return
    let json = null
    try { json = JSON.parse(xhr.responseText) } catch (e) {}
    if (xhr.status === 401 || xhr.status === 403) { notifyUnauthorized(); att.status = 'error'; att.error = '访问权限已失效'; renderAttachRail(c); updateComposer(c); return }
    const errMsg = (json && json.error && json.error.message) || '上传失败（HTTP ' + xhr.status + '）'
    if (!json || xhr.status >= 400 || json.ok === false) { att.status = 'error'; att.error = errMsg; renderAttachRail(c); updateComposer(c); toast(errMsg); return }
    const val = json.value || null
    att.receiptId = (val && val.receiptId) || ''
    att.progress = 100
    att.status = att.receiptId ? 'ready' : 'error'
    if (att.status === 'error') att.error = '没有拿到文件凭证'
    renderAttachRail(c); updateComposer(c)
  }
  xhr.onerror = () => { if (att.removed) return; att.status = 'error'; att.error = '网络异常，上传失败'; renderAttachRail(c); updateComposer(c); toast(att.error) }
  xhr.onabort = () => {}
  xhr.send(file)
}
function renderAttachRail(c) {
  if (!c || S_.chat !== c) return
  const rail = $('#attachRail'); if (!rail) return
  if (!c.attachments.length) { rail.hidden = true; rail.innerHTML = ''; return }
  rail.hidden = false
  rail.innerHTML = c.attachments.map(a => {
    const thumb = a.preview ? '<img class="att-thumb" src="' + esc(a.preview) + '" alt="">' : '<span class="att-ico">' + (a.isImage ? I.image : I.file) + '</span>'
    const st = a.status === 'uploading' ? '上传中 ' + a.progress + '%' : a.status === 'ready' ? '已就绪' : '失败'
    return '<div class="attchip ' + a.status + (a.isImage ? ' isimg' : '') + '" data-att="' + esc(a.id) + '">' + thumb + '<span class="att-main"><span class="att-name">' + esc(a.name) + '</span><span class="att-meta">' + esc(fmtSize(a.size) + ' · ' + st) + (a.status === 'error' && a.error ? ' · ' + esc(a.error) : '') + '</span>' + (a.status === 'uploading' ? '<span class="att-prog"><i style="width:' + a.progress + '%"></i></span>' : '') + '</span><button class="att-x" type="button" data-remove="' + esc(a.id) + '" aria-label="移除附件">' + I.x + '</button></div>'
  }).join('')
}
function updateAttachChip(c, att) {
  const rail = $('#attachRail'); if (!rail) return
  const el = rail.querySelector('[data-att="' + cssId(att.id) + '"]'); if (!el) return
  const meta = el.querySelector('.att-meta'); if (meta) meta.textContent = fmtSize(att.size) + ' · 上传中 ' + att.progress + '%'
  const bar = el.querySelector('.att-prog i'); if (bar) bar.style.width = att.progress + '%'
}
function removeAttachment(c, id) {
  const i = c.attachments.findIndex(a => a.id === id); if (i < 0) return
  const a = c.attachments[i]
  a.removed = true
  try { if (a.xhr && a.status === 'uploading') a.xhr.abort(); if (a.preview) URL.revokeObjectURL(a.preview) } catch (e) {}
  c.attachments.splice(i, 1)
  renderAttachRail(c); updateComposer(c)
}

/* ───────────────────────── 语音输入（录音 → 转写为文字） ───────────────────────── */
function bytesToBase64(bytes) {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  return btoa(binary)
}
function encodeWave(samples) {
  const buf = new ArrayBuffer(44 + samples.length * 2)
  const dv = new DataView(buf)
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)) }
  writeStr(0, 'RIFF'); dv.setUint32(4, 36 + samples.length * 2, true); writeStr(8, 'WAVE'); writeStr(12, 'fmt ')
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 16000, true); dv.setUint32(28, 32000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); writeStr(36, 'data'); dv.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) { const x = Math.max(-1, Math.min(1, samples[i] || 0)); dv.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true) }
  return new Uint8Array(buf)
}
async function ensureSpeech(force) {
  const now = Date.now()
  if (!force && S_.speech && now - S_.speechAt < 30000) return S_.speech
  try { S_.speech = await rpc('speech/catalog'); S_.speechAt = now; if (S_.view === 'settings') paintSettingsBody() } catch (e) { if (!S_.speech) throw e }
  return S_.speech
}
function pickRecorderMime() {
  if (typeof MediaRecorder === 'undefined') return ''
  for (const m of ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', '']) {
    try { if (!m || MediaRecorder.isTypeSupported(m)) return m } catch (e) {}
  }
  return ''
}
function stopTracks(stream) { try { stream && stream.getTracks().forEach(t => t.stop()) } catch (e) {} }
async function startRecording(c) {
  if (!c || S_.chat !== c || c.recording || c.closed) return
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined' || !(window.AudioContext || window.webkitAudioContext)) { toast('当前浏览器不支持录音，请改用系统输入法语音'); return }
  if (!window.isSecureContext) { toast('需要 HTTPS 才能使用麦克风'); return }
  let cat = null
  try { cat = await ensureSpeech() } catch (e) { toast((e && e.message) || '语音服务不可用'); return }
  const maxDur = Math.max(10, Math.min(120, (cat && cat.maxDurationSeconds) || 120))
  const maxBytes = (cat && cat.maxAudioBytes) || 4194304
  let stream
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false }) }
  catch (e) {
    const n = e && e.name
    toast(n === 'NotAllowedError' || n === 'SecurityError' ? '没有麦克风权限：请在系统设置中允许浏览器使用麦克风' : n === 'NotFoundError' ? '没有找到可用的麦克风' : '无法打开麦克风')
    return
  }
  if (S_.chat !== c || c.closed || c.recording) { stopTracks(stream); return }
  const R = { phase: 'recording', stream, rec: null, chunks: [], startedAt: Date.now(), timer: 0, cancelled: false, maxDur, maxBytes }
  let rec
  try { const mime = pickRecorderMime(); rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream) }
  catch (e) { try { rec = new MediaRecorder(stream) } catch (e2) { stopTracks(stream); toast('无法启动录音'); return } }
  R.rec = rec
  rec.ondataavailable = (e) => { if (e.data && e.data.size) R.chunks.push(e.data) }
  rec.onerror = () => { if (c.recording === R) { toast('录音出错，请重试'); cancelRecording(c) } }
  rec.onstop = () => { stopTracks(stream); finishRecording(c, R) }
  try { rec.start(1000) } catch (e) { stopTracks(stream); toast('无法启动录音'); return }
  c.recording = R
  R.timer = setInterval(() => {
    if (c.recording !== R || R.phase !== 'recording') return
    updateRecBar(c)
    if (Date.now() - R.startedAt >= R.maxDur * 1000) { toast('已达到最长录音时长'); stopRecording(c) }
  }, 250)
  renderRecBar(c); updateComposer(c)
  toast('开始录音，再点一次麦克风结束')
}
function stopRecording(c) {
  const R = c && c.recording; if (!R || R.phase !== 'recording') return
  R.phase = 'processing'
  clearInterval(R.timer)
  renderRecBar(c); updateComposer(c)
  try { if (R.rec && R.rec.state !== 'inactive') R.rec.stop(); else { stopTracks(R.stream); finishRecording(c, R) } }
  catch (e) { stopTracks(R.stream); finishRecording(c, R) }
}
function cancelRecording(c) {
  const R = c && c.recording; if (!R) return
  R.cancelled = true; R.phase = 'cancel'
  try { clearInterval(R.timer) } catch (e) {}
  try { if (R.rec && R.rec.state !== 'inactive') R.rec.stop() } catch (e) {}
  stopTracks(R.stream)
  if (c.recording === R) c.recording = null
  renderRecBar(c); updateComposer(c)
}
async function finishRecording(c, R) {
  if (R.cancelled || c.recording !== R) return
  R.phase = 'processing'
  renderRecBar(c); updateComposer(c)
  let next = null
  try {
    const type = (R.rec && R.rec.mimeType) || 'audio/webm'
    const blob = new Blob(R.chunks, { type })
    if (!blob.size) throw new Error('没有录到声音，请再试一次')
    if (blob.size > R.maxBytes) throw new Error('录音文件太大，请说短一点')
    const bytes = await transcodeToWav(blob)
    if (R.cancelled || c.recording !== R) return
    next = await transcribeAudio(c, bytes)
  } catch (e) {
    if (c.recording === R && !R.cancelled) { c.recording = null; renderRecBar(c); updateComposer(c); toast((e && e.message) || '语音转写失败') }
    return
  }
  if (R.cancelled || c.recording !== R) return
  insertTranscript(c, next)
  c.recording = null
  renderRecBar(c); updateComposer(c)
}
async function transcodeToWav(blob) {
  const AC = window.AudioContext || window.webkitAudioContext
  const ctx = new AC()
  let decoded
  try { decoded = await ctx.decodeAudioData(await blob.arrayBuffer()) } finally { try { ctx.close() } catch (e) {} }
  const dur = Math.min(decoded.duration || 0, 120)
  if (!(dur > 0)) throw new Error('没有录到声音，请再试一次')
  const rate = 16000
  const frames = Math.max(1, Math.floor(dur * rate))
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
  if (!Offline) throw new Error('当前浏览器不支持音频转码')
  const off = new Offline(1, frames, rate)
  const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start(0)
  const rendered = await new Promise((res, rej) => { off.oncomplete = (ev) => res(ev.renderedBuffer); off.onerror = () => rej(new Error('音频转码失败')); off.startRendering() })
  return encodeWave(rendered.getChannelData(0))
}
async function transcribeAudio(c, bytes) {
  const cat = await ensureSpeech(true).catch(() => S_.speech)
  const sel = cat && cat.selection
  const req = { audioBase64: bytesToBase64(bytes) }
  if (sel && sel.mode === 'explicit' && sel.providerId) req.providerId = sel.providerId
  if (sel && sel.language && sel.language !== 'auto') req.language = sel.language
  let v
  try { v = await rpc('speech/transcribe', { request: req }) }
  catch (e) {
    /* 本机 SenseVoice worker 冷启动偶尔在首个请求上连接失败，重试一次即可 */
    if (e && e.code === 'speech/transcription-failed' && /fetch failed|ECONNREFUSED/i.test(String(e.message || ''))) {
      await new Promise((r) => setTimeout(r, 600))
      try { v = await rpc('speech/transcribe', { request: req }) } catch (e2) { e = e2 }
    }
    if (!v) {
      if (e && e.code === 'speech/invalid-audio') throw new Error('录音格式不被支持，请再试一次')
      if (e && e.code === 'speech/transcription-failed') throw new Error('语音识别失败：' + ((e && e.message) || ''))
      throw e
    }
  }
  const text = (v && v.text ? String(v.text) : '').trim()
  if (!text) throw new Error('没有识别到内容，请再说一次')
  return text
}
function insertTranscript(c, text) {
  const ta = $('#composerInput'); if (!ta) return
  const cur = ta.value
  ta.value = cur && !/\s$/.test(cur) ? cur + ' ' + text : cur + text
  autoGrow(ta); updateComposer(c)
  toast('已转写为文字，可确认后发送')
}
function renderRecBar(c) {
  if (!c || S_.chat !== c) return
  const bar = $('#recBar'); if (!bar) return
  const R = c.recording
  if (!R) { bar.hidden = true; bar.innerHTML = ''; return }
  bar.hidden = false
  if (R.phase === 'recording') {
    bar.innerHTML = '<span class="rec-dot"></span><span class="rec-txt">正在录音</span><span class="rec-time" id="recTime">' + fmtClock(Date.now() - R.startedAt) + '</span><span class="rec-sp"></span><button class="rec-btn cancel" id="recCancel" type="button">' + I.x + '取消</button><button class="rec-btn done" id="recDone" type="button">' + I.check + '完成</button>'
  } else if (R.phase === 'processing') {
    bar.innerHTML = '<span class="spinner-big" style="width:13px;height:13px;border-width:2px;margin:0"></span><span class="rec-txt">正在转写语音…</span><span class="rec-sp"></span><button class="rec-btn cancel" id="recCancel" type="button">取消</button>'
  } else {
    bar.innerHTML = '<span class="rec-txt">正在结束录音…</span>'
  }
}
function updateRecBar(c) {
  if (!c || S_.chat !== c) return
  const R = c.recording; if (!R) return
  const t = $('#recTime'); if (t && R.phase === 'recording') t.textContent = fmtClock(Date.now() - R.startedAt)
}

/* ───────────────────────── 模型 / 权限 / 统计面板 ───────────────────────── */
async function ensureModels(force) {
  const now = Date.now()
  if (!force && S_.models && now - S_.modelsAt < 30000) return S_.models
  try { S_.models = await rpc('models/catalog'); S_.modelsAt = now; if (S_.view === 'settings') paintSettingsBody() } catch (e) { if (!S_.models) throw e }
  return S_.models
}
async function ensurePerms(force) {
  const now = Date.now()
  if (!force && S_.perms && now - S_.permsAt < 30000) return S_.perms
  try { S_.perms = await rpc('permissionPresets/catalog'); S_.permsAt = now; if (S_.view === 'settings') paintSettingsBody() } catch (e) { if (!S_.perms) throw e }
  return S_.perms
}
async function refreshProjections(c) {
  if (!c || c.closed || S_.chat !== c) return
  try {
    const v = await rpc('session/projections', { request: { sessionId: c.id } })
    if (S_.chat !== c || c.closed || !v) return
    if (v.values && typeof v.values === 'object') {
      c.projections = Object.assign({}, c.projections || {}, v.values)
      c.lastProjAt = Date.now()
      if (c.projections.title) { c.title = c.projections.title; updateTitleDOM(c.id, c.title) }
      updateChatHeader(c); updateChatParams(c)
      hydrateImages(c)
      renderQueueDock(c)
    }
  } catch (e) {}
}
function scheduleProjections(c, ms) {
  if (!c || c.closed || S_.chat !== c) return
  if (c.projTimer) return
  c.projTimer = setTimeout(() => { c.projTimer = 0; refreshProjections(c) }, ms == null ? 250 : ms)
}
function modelBadgeOf(m) {
  const b = m && m.badge
  if (!b) return null
  let raw = typeof b === 'string' ? b : b.text
  if (raw && typeof raw === 'object') raw = raw['zh-CN'] || raw['zh'] || raw['zh-Hans'] || raw['en'] || Object.values(raw).find((v) => typeof v === 'string')
  if (!raw) return null
  const tone = (typeof b === 'object' && b.tone) || 'info'
  return { text: String(raw), tone: String(tone) }
}
function modelBadgeHtml(m) {
  const b = modelBadgeOf(m)
  return b ? '<span class="mi-badge tone-' + esc(b.tone) + '">' + esc(b.text) + '</span>' : ''
}
function teamStateOf(c) {
  const t = proj(c, 'agentTeam')
  return t !== undefined && t !== null ? { on: !!t.enabled } : null
}
function teamAvailableFor(c) {
  if (!c) return false
  const s = findSession(c.id)
  if (s && s.origin === 'subagent') return false
  if (proj(c, 'subagent') != null) return false
  return teamStateOf(c) !== null
}
async function setTeamEnabled(c, enabled) {
  await rpc('agentTeams/setEnabled', { agentId: c.id, enabled })
  const t = proj(c, 'agentTeam') || {}
  c.projections = Object.assign({}, c.projections || {}, { agentTeam: Object.assign({}, t, { enabled: !!enabled }) })
  scheduleProjections(c, 500)
}
function openModelsSheet(c) {
  let loading = !S_.models
  let cur = selectOf(c) || null
  let busy = false
  let teamBusy = false
  const validSel = () => {
    if (!cur || !cur.provider || !cur.model) return false
    for (const g of (S_.models && S_.models.groups) || []) if (g.id === cur.provider) return (g.models || []).some((m) => m.id === cur.model)
    return false
  }
  const curDef = () => {
    if (!cur) return null
    for (const g of (S_.models && S_.models.groups) || []) if (g.id === cur.provider) return (g.models || []).find((m) => m.id === cur.model) || null
    return null
  }
  const effOpts = () => effortStyleOptions(curDef(), cur && cur.provider)
  const effIdOf = (opts) => {
    const def = curDef()
    if (!def || !def.reasoning) return ''
    if (cur.reasoningEffort && opts.some((o) => o.id === cur.reasoningEffort)) return cur.reasoningEffort
    const de = def.reasoning.defaultEffort
    if (de === undefined) return opts.some((o) => o.id === '__default__') ? '__default__' : (opts[0] ? opts[0].id : '')
    return opts.some((o) => o.id === de) ? de : (opts[0] ? opts[0].id : '')
  }
  const renderHtml = () => {
    const head = '<div class="sheet-handle"></div><h3>选择模型</h3>'
    if (loading) return '<div class="sheet" role="dialog" aria-modal="true" aria-label="选择模型">' + head + '<div class="sh-empty"><span class="spinner-big" style="width:16px;height:16px;border-width:2px;margin:0"></span>正在加载模型列表…</div><button class="ghost-btn" data-close type="button">关闭</button></div>'
    if (!S_.models) return '<div class="sheet" role="dialog" aria-modal="true" aria-label="选择模型">' + head + '<div class="sh-empty">模型列表加载失败，请稍后重试。</div><button class="ghost-btn" data-close type="button">关闭</button></div>'
    const sel = validSel() ? cur : null
    const def = curDef()
    const opts = sel ? effOpts() : []
    const eid = sel ? effIdOf(opts) : ''
    let effortHtml = ''
    if (sel && def && def.reasoning && opts.length > 1) {
      effortHtml = '<div class="effseg" role="group" aria-label="思考程度"><span class="effseg-lab">思考程度</span><div class="effseg-pills">' + opts.map((o) => '<button class="effpill' + (o.id === eid ? ' sel' : '') + '" type="button" data-effort="' + esc(o.id) + '" aria-pressed="' + (o.id === eid ? 'true' : 'false') + '"' + (busy ? ' disabled' : '') + '>' + esc(o.name) + '</button>').join('') + '</div></div>'
    }
    const groups = (S_.models.groups || []).map((g) => ({ g, ms: g.models || [] })).filter((x) => x.ms.length)
    const list = groups.map(({ g, ms }) => '<div class="mgroup"><div class="mgroup-head">' + esc(g.name || g.id) + '</div><div class="mgroup-list">' + ms.map((m) => {
      const on = !!sel && sel.provider === g.id && sel.model === m.id
      return '<button class="mitem' + (on ? ' sel' : '') + '" type="button" data-provider="' + esc(g.id) + '" data-model="' + esc(m.id) + '"' + (busy ? ' disabled' : '') + '><span class="mi-main"><span class="mi-name">' + esc(m.name || m.id) + modelBadgeHtml(m) + '</span>' + (m.description ? '<span class="mi-desc">' + esc(m.description) + '</span>' : '') + '</span><span class="d-check">' + I.check + '</span></button>'
    }).join('') + '</div></div>').join('')
    const fails = S_.models.failures || []
    const failHtml = fails.length ? '<div class="mgroup"><div class="mgroup-head">不可用的提供商</div>' + fails.map((f) => '<div class="mitem disabled"><span class="mi-main"><span class="mi-name">' + esc(f.name || f.id) + '</span><span class="mi-desc">' + esc(f.message || '') + '</span></span></div>').join('') + '</div>' : ''
    return '<div class="sheet sheet-tall" role="dialog" aria-modal="true" aria-label="选择模型">' + head + '<p class="sh-sub">点模型即切换，新选择从下一条消息起生效。</p>' + effortHtml + '<div class="msheet">' + (groups.length ? list : '<div class="sh-empty">还没有可用的模型</div>') + failHtml + '</div><button class="ghost-btn" data-close type="button">关闭</button></div>'
  }
  const paint = () => {
    const ex = $('.sheet-backdrop'); if (!ex) return
    const sc = ex.querySelector('.msheet'); const top = sc ? sc.scrollTop : 0
    ex.innerHTML = renderHtml()
    const sc2 = ex.querySelector('.msheet'); if (sc2) sc2.scrollTop = top
  }
  const applySelection = async (provider, model, effort) => {
    if (busy) return
    busy = true; paint()
    try {
      const req = { sessionId: c.id, provider, model }
      if (effort !== undefined && effort !== null && effort !== '') req.reasoningEffort = effort
      const v = await rpc('session/selectModel', { request: req })
      const sel = (v && v.selected) || { provider: req.provider, model: req.model, reasoningEffort: req.reasoningEffort }
      const ms = proj(c, 'modelSelection') || {}
      c.projections = Object.assign({}, c.projections || {}, { modelSelection: Object.assign({}, ms, { next: { provider: sel.provider || req.provider, model: sel.model || req.model, reasoningEffort: sel.reasoningEffort } }) })
      cur = { provider: sel.provider || req.provider, model: sel.model || req.model, reasoningEffort: sel.reasoningEffort || '' }
      busy = false
      updateChatParams(c)
      closeSheet()
      const md = modelDisplay(c)
      toast('已切换：' + md.title + (md.effortName ? ' · ' + md.effortName : ''))
      scheduleProjections(c, 600)
    } catch (e) {
      busy = false; toast((e && e.message) || '切换模型失败'); paint()
    }
  }
  openSheet(renderHtml(), (root) => {
    root.addEventListener('click', async (e) => {
      const mi = e.target.closest('.mitem[data-model]')
      if (mi) {
        if (busy) return
        const provider = mi.dataset.provider, model = mi.dataset.model
        if (cur && cur.provider === provider && cur.model === model) { closeSheet(); return }
        let def = null
        for (const g of (S_.models && S_.models.groups) || []) if (g.id === provider) { def = (g.models || []).find((m) => m.id === model) || null; break }
        if (!def) return
        const effort = def.reasoning && def.reasoning.defaultEffort !== undefined ? def.reasoning.defaultEffort : undefined
        await applySelection(provider, model, effort)
        return
      }
      const ep = e.target.closest('.effpill[data-effort]')
      if (ep && cur) {
        if (busy) return
        const opts = effOpts()
        const want = ep.dataset.effort
        if (want === effIdOf(opts)) { closeSheet(); return }
        await applySelection(cur.provider, cur.model, want === '__default__' ? undefined : want)
      }
    })
    if (loading) ensureModels(true).then(() => { loading = false; paint() }).catch(() => { loading = false; paint() })
    refreshProjections(c).then(() => { if ($('.sheet-backdrop')) { cur = selectOf(c) || cur; paint() } }).catch(() => {})
  })
}
function openPermSheet(c) {
  let cur = (proj(c, 'permissions') || {}).currentValue || ''
  const renderHtml = () => {
    const opts = (S_.perms && S_.perms.options) || []
    const items = opts.map(o => {
      const meta = PERM_META[o.value] || {}
      const on = o.value === cur
      return '<button class="popt' + (on ? ' sel' : '') + '" type="button" data-preset="' + esc(o.value) + '"><span class="popt-ico">' + I.shield + '</span><span class="popt-main"><span class="popt-name">' + esc(meta.title || o.name || o.value) + '</span><span class="popt-desc">' + esc(o.description || meta.desc || '') + '</span></span><span class="d-check">' + I.check + '</span></button>'
    }).join('')
    return '<div class="sheet" role="dialog" aria-modal="true" aria-label="文件权限"><div class="sheet-handle"></div><h3>文件权限</h3><p class="sh-sub">控制 DSH 在这个会话里能读写哪些文件。调整后立即生效。</p>' + (opts.length ? '<div class="optlist">' + items + '</div>' : '<div class="sh-empty">正在读取权限列表…</div>') + '<button class="ghost-btn" data-close type="button">关闭</button></div>'
  }
  const paint = () => { const ex = $('.sheet-backdrop'); if (ex) ex.innerHTML = renderHtml() }
  openSheet(renderHtml(), (root) => {
    root.addEventListener('click', async (e) => {
      const it = e.target.closest('.popt[data-preset]'); if (!it) return
      const preset = it.dataset.preset
      if (preset === cur) { closeSheet(); return }
      if (it.dataset.busy) return
      it.dataset.busy = '1'
      try {
        await rpc('permissionPresets/set', { request: { sessionId: c.id, preset } })
        const per = proj(c, 'permissions') || {}
        c.projections = Object.assign({}, c.projections || {}, { permissions: Object.assign({}, per, { currentValue: preset }) })
        cur = preset
        updateChatParams(c); closeSheet()
        toast('文件权限已切换为「' + permLabel(preset) + '」')
        scheduleProjections(c, 600)
      } catch (err) { delete it.dataset.busy; toast((err && err.message) || '切换权限失败') }
    })
    if (!S_.perms) ensurePerms(true).then(() => paint()).catch(() => paint())
  })
}
function openStatsSheet(c) {
  const renderHtml = () => {
    const dir = proj(c, 'workingDirectory') || (c.header && c.header.cwd) || (findSession(c.id) && findSession(c.id).cwd) || ''
    const preset = proj(c, 'agentPreset') || (c.header && c.header.agentPreset) || ''
    const md = modelDisplay(c)
    const ci = contextInfo(c)
    const stats = proj(c, 'sessionStats') || {}
    const tu = proj(c, 'tokenUsage') || {}
    const speed = speedOf(c)
    const hit = cacheHitPercent(tu)
    const bd = proj(c, 'contextBreakdown') || {}
    const tl = proj(c, 'contextTimeline') || {}
    const sub = proj(c, 'subagentCatalog') || []
    const rows = []
    rows.push('<section class="st-sec"><h4>环境</h4><div class="st-rows">')
    rows.push('<div class="st-row"><span class="st-k">工作目录</span><span class="st-v" title="' + esc(dir) + '">' + esc(dir || '—') + '</span></div>')
    if (preset) rows.push('<div class="st-row"><span class="st-k">Agent 预设</span><span class="st-v">' + esc(preset) + '</span></div>')
    if (md.sel) rows.push('<div class="st-row"><span class="st-k">模型</span><span class="st-v">' + esc(md.sel.provider + ' / ' + md.sel.model + (md.sel.reasoningEffort ? ' · ' + md.sel.reasoningEffort : '')) + '</span></div>')
    rows.push('</div></section>')
    rows.push('<section class="st-sec"><h4>上下文</h4>')
    if (ci) {
      rows.push('<div class="st-big"><span>' + esc(fmtInt(ci.used)) + ' / ' + esc(fmtTok(ci.win)) + ' tokens</span><span class="st-pct">' + ci.percent + '%</span></div><div class="st-bar"><i style="width:' + ci.percent + '%"></i></div>')
      const parts = []
      if (bd.systemTokens != null) parts.push(['系统', bd.systemTokens])
      if (bd.toolsTokens != null) parts.push(['工具', bd.toolsTokens])
      if (bd.messageTokens != null) parts.push(['消息', bd.messageTokens])
      if (parts.length) rows.push('<div class="st-legend">' + parts.map(p => '<span><i class="st-dot d' + p[0] + '"></i>' + p[0] + ' ' + esc(fmtTok(p[1])) + '</span>').join('') + '</div>')
    } else rows.push('<div class="st-empty">还没有上下文数据，发送一条消息后会出现。</div>')
    const curCtx = tl && tl.ok ? tl.current : null
    if (curCtx && Number(curCtx.total) > 0) {
      const segs = [
        { label: '系统提示词', value: Number(curCtx.system) || 0, cls: 'p-system' },
        { label: '工具定义', value: Number(curCtx.tools) || 0, cls: 'p-tools' },
        { label: '用户消息', value: Number(curCtx.user) || 0, cls: 'p-user' },
        { label: '注入上下文', value: Number(curCtx.inject) || 0, cls: 'p-inject' },
        { label: '技能注入', value: Number(curCtx.skill) || 0, cls: 'p-skill' },
        { label: '推理', value: Number(curCtx.assistantReasoning) || 0, cls: 'p-think' },
        { label: '回答', value: Number(curCtx.assistantAnswerTokens) || 0, cls: 'p-answer' },
        { label: '工具调用', value: Number(curCtx.assistantCallTokens) || 0, cls: 'p-tool' },
        { label: '工具结果', value: Number(curCtx.tool) || 0, cls: 'p-result' },
      ].filter((x) => x.value > 0)
      if (segs.length) rows.push('<div class="st-ctx-title">Token 构成（dsh-context 口径）</div>' + ctxPartsBarHtml(segs))
      const ct = tl.counts || {}
      const nn = (x) => (x != null ? fmtInt(x) : '—')
      const cells = [['轮次', nn(ct.turns)], ['步骤', nn(ct.steps)], ['工具调用', nn(tl.toolCalls)], ['压缩', nn(ct.compactions)], ['剪枝', nn(ct.prunes)], ['技能', nn(ct.skills)]]
      rows.push('<div class="st-grid st-ctx-grid">' + cells.map((x) => '<div class="st-cell"><span class="st-num">' + esc(x[1]) + '</span><span class="st-lab">' + esc(x[0]) + '</span></div>').join('') + '</div>')
    }
    rows.push('</section>')
    const turnTotals = Object.keys(c.turnUsage || {}).map(k => Object.assign({ turn: Number(k) }, c.turnUsage[k])).sort((a, b) => a.turn - b.turn)
    const turns = []
    for (let i = 0; i < turnTotals.length; i++) {
      const cur = turnTotals[i]; const prev = i > 0 ? turnTotals[i - 1] : null
      turns.push({ turn: cur.turn, v: prev ? Math.max(0, cur.total - prev.total) : cur.total })
    }
    if (turns.length) {
      const max = Math.max.apply(null, turns.map(t => t.v)) || 1
      rows.push('<section class="st-sec"><h4>增量（按轮次）</h4><div class="st-bars">' + turns.slice(-24).map(t => '<i style="height:' + Math.max(4, Math.round(t.v / max * 100)) + '%" title="' + esc('第 ' + t.turn + ' 轮 +' + fmtTok(t.v) + ' tokens') + '"></i>').join('') + '</div><div class="st-hint">按当前已加载的最近轮次统计</div></section>')
    }
    rows.push('<section class="st-sec"><h4>统计</h4><div class="st-grid">')
    const cell = (k, v) => '<div class="st-cell"><span class="st-num">' + esc(v) + '</span><span class="st-lab">' + esc(k) + '</span></div>'
    rows.push(cell('轮次', fmtInt(stats.turns)))
    rows.push(cell('步骤', fmtInt(stats.steps)))
    rows.push(cell('速度', speed ? speed + ' tok/s' : '—'))
    rows.push(cell('总 tokens', tokenTotal(tu) > 0 ? fmtTok(tokenTotal(tu)) : '—'))
    rows.push(cell('缓存命中', hit != null ? hit + '%' : '—'))
    rows.push(cell('上下文', ci ? ci.percent + '%' : '—'))
    rows.push('</div></section>')
    if (sub.length) {
      rows.push('<section class="st-sec"><h4>子智能体（' + sub.length + '）</h4><div class="st-subs">' + sub.map(sb => '<div class="st-sub"><span class="st-sub-ico">' + I.users + '</span><span class="st-sub-main"><span class="st-sub-lab">' + esc(sb.label || sb.id || '子智能体') + '</span><span class="st-sub-meta">' + esc(sb.mode || '') + (sb.createdAt ? ' · ' + relTime(sb.createdAt) : '') + '</span></span></div>').join('') + '</div></section>')
    }
    return '<div class="sheet sheet-tall" role="dialog" aria-modal="true" aria-label="会话信息与统计"><div class="sheet-handle"></div><h3>会话信息与统计</h3><p class="sh-sub">数据来自电脑端本会话的实时投影。</p><div class="st-body">' + rows.join('') + '</div><button class="ghost-btn" data-close type="button">关闭</button></div>'
  }
  const paint = () => { const ex = $('.sheet-backdrop'); if (ex) ex.innerHTML = renderHtml() }
  openSheet(renderHtml(), () => {})
}


/* ═════════════════════════ 设置（v2.5） ═════════════════════════ */
const HOST_THEME = { auto: 'system', light: 'light', dark: 'dark' }
const LOCAL_THEME = { system: 'auto', light: 'light', dark: 'dark' }
function hostThemePref(local) { return HOST_THEME[local] || 'system' }
function localThemePref(host) { return LOCAL_THEME[host] || 'auto' }
function applyHostTheme(hostPref) {
  const local = localThemePref(hostPref)
  try { localStorage.setItem(Theme.key, local) } catch (e) {}
  Theme.apply()
}
function adoptHostTheme() {
  const v = settingsView('ui-theme')
  const pref = v && v.value && v.value.preference
  if (pref) applyHostTheme(pref)
}
function syncThemeToHost() {
  const want = Theme.get()
  const go = async () => {
    if (!S_.settings) {
      try {
        const d = await rpc('settings/describe', {})
        if (d && Array.isArray(d.namespaces)) { S_.settings = d; S_.settingsAt = Date.now() }
      } catch (e) { return }
    }
    const v = settingsView('ui-theme')
    if (!v) return
    const pref = hostThemePref(want)
    if ((v.value || {}).preference === pref) return
    try {
      const res = await rpc('settings/update', { ns: 'ui-theme', patch: { preference: pref }, expectedRevision: v.revision })
      if (res) { replaceNsView('ui-theme', res); if (S_.view === 'settings') paintSettingsBody() }
    } catch (e) { toast('主题已在手机切换，同步到电脑失败') }
    try { localStorage.setItem(Theme.key, want) } catch (e) {}
    Theme.apply()
  }
  go().catch(() => {})
}

function settingsView(ns) {
  const d = S_.settings
  if (!d || !Array.isArray(d.namespaces)) return null
  for (const v of d.namespaces) if (v && v.ns === ns) return v
  return null
}
function settingsVal(ns, fallback) {
  const v = settingsView(ns)
  const val = v ? v.value : undefined
  if (val === undefined || val === null) return fallback
  return val
}
function replaceNsView(ns, view) {
  if (!view || !S_.settings) return
  const list = S_.settings.namespaces
  const i = list.findIndex((v) => v && v.ns === ns)
  const next = Object.assign({}, view, { ns })
  if (i >= 0) list[i] = Object.assign({}, list[i], next)
  else list.push(next)
}
async function ensureAgentPresets(force) {
  const now = Date.now()
  if (!force && S_.agentPresets && now - S_.agentPresetsAt < 60000) return S_.agentPresets
  try {
    const v = await rpc('agentPresets/list', {})
    S_.agentPresets = (v && v.presets) || []
    S_.agentPresetsAt = now
    if (S_.view === 'settings') paintSettingsBody()
  } catch (e) {}
  return S_.agentPresets
}
async function ensureAccount(force) {
  const now = Date.now()
  if (!force && S_.account && now - S_.accountAt < 30000) return S_.account
  try {
    S_.account = await rpc('account/getState', {})
    S_.accountAt = now
    if (S_.view === 'settings') paintSettingsBody()
  } catch (e) {}
  return S_.account
}
async function loadSettings(manual) {
  if (S_.settingsLoading) return
  S_.settingsLoading = true
  S_.settingsErr = ''
  if (S_.view === 'settings') paintSettingsBody()
  try {
    const d = await rpc('settings/describe', {})
    if (!d || !Array.isArray(d.namespaces)) throw new Error('设置数据格式异常')
    S_.settings = d
    S_.settingsAt = Date.now()
    S_.settingsErr = ''
    adoptHostTheme()
    S_.permsAt = 0
    ensurePerms().catch(() => {})
    ensureAgentPresets(true).catch(() => {})
    ensureAccount(true).catch(() => {})
    ensureSpeech().then(() => { if (S_.view === 'settings') paintSettingsBody() }).catch(() => {})
    if (settingsView('dsh-opencode-patch')) ensureGoUsage(false).catch(() => {})
    if (settingsView('dsh-context')) ensureCtxSummary(false).catch(() => {})
    if (settingsView('cot-translation')) cotRefreshLimits()
    if (S_.view === 'settings') paintSettingsBody()
    if (manual) toast('设置已刷新')
  } catch (e) {
    S_.settingsErr = (e && e.message) || String(e)
    if (S_.view === 'settings') paintSettingsBody()
    if (manual) toast(S_.settingsErr || '刷新失败')
  } finally {
    S_.settingsLoading = false
    if (S_.view === 'settings' && !S_.settings) paintSettingsBody()
  }
}

/* ── 设置控件 ── */
function settingsKey(ns, field) { return ns + '|' + field }
function segCtl(ns, field, value, opts) {
  const busy = S_.settingsBusy.has(settingsKey(ns, field))
  return '<div class="seg" role="radiogroup">' + opts.map((o) =>
    '<button class="seg-btn' + (o.v === value ? ' on' : '') + '" type="button" role="radio" aria-checked="' + (o.v === value ? 'true' : 'false') + '" data-set="' + esc(ns + '|' + field) + '" data-val="' + esc(o.v) + '"' + (busy ? ' disabled' : '') + '>' + esc(o.label) + '</button>').join('') + '</div>'
}
function selectCtl(ns, field, value, opts) {
  const busy = S_.settingsBusy.has(settingsKey(ns, field))
  const list = opts.slice()
  if (value !== undefined && value !== null && value !== '' && !list.some((o) => o.v === value)) list.unshift({ v: value, label: String(value) })
  return '<span class="sselwrap"><select class="ssel" data-set="' + esc(ns + '|' + field) + '"' + (busy ? ' disabled' : '') + '>' + list.map((o) => '<option value="' + esc(o.v) + '"' + (o.v === value ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>' + I.down + '</span>'
}
function switchCtl(ns, field, value) {
  const busy = S_.settingsBusy.has(settingsKey(ns, field))
  return '<button class="switch' + (value ? ' on' : '') + '" type="button" role="switch" aria-checked="' + (value ? 'true' : 'false') + '" data-set="' + esc(ns + '|' + field) + '" data-type="bool" aria-label="开关"' + (busy ? ' disabled' : '') + '><span class="k"></span></button>'
}
function stepCtl(ns, field, value, min, max, step) {
  const busy = S_.settingsBusy.has(settingsKey(ns, field))
  const v = Number(value)
  const s = step || 1
  return '<div class="stepper" data-set="' + esc(ns + '|' + field) + '" data-min="' + min + '" data-max="' + max + '" data-step="' + s + '">' +
    '<button type="button" class="stepbtn" data-dir="-1" aria-label="减少"' + (busy || v <= min ? ' disabled' : '') + '>−</button>' +
    '<span class="stepval">' + esc(String(isFinite(v) ? v : min)) + '</span>' +
    '<button type="button" class="stepbtn" data-dir="1" aria-label="增加"' + (busy || v >= max ? ' disabled' : '') + '>+</button></div>'
}
function srow(label, desc, ctl, block) {
  return '<div class="srow' + (block ? ' block' : '') + '"><div class="srow-text"><span class="srow-lab">' + esc(label) + '</span>' + (desc ? '<span class="srow-desc">' + esc(desc) + '</span>' : '') + '</div><div class="srow-ctl">' + ctl + '</div></div>'
}
function sgroup(icon, title, rows) {
  return '<section class="set-group"><div class="sg-head"><span class="sg-ico">' + icon + '</span><span class="sg-title">' + esc(title) + '</span></div>' + rows.join('') + '</section>'
}

/* ── 设置页数据映射 ── */
function accountStatusText(s) {
  return ({ 'credential-stored': '已保存电脑端 DeepSeek 凭据', 'signed-in': '已登录', 'needs-sign-in': '未登录', 'sign-in-required': '需要登录', 'signed-out': '未登录' })[s] || String(s || '未知')
}
function modelNameOf(provider, model) {
  for (const g of (S_.models && S_.models.groups) || []) {
    if (g.id !== provider) continue
    const m = (g.models || []).find((x) => x.id === model)
    return { model: (m && m.name) || model || '', provider: g.name || g.id || '' }
  }
  return { model: model || '', provider: provider || '' }
}
function defaultModelLabel(v) {
  v = v || {}
  if (!v.model) return '未设置'
  const n = modelNameOf(v.provider, v.model)
  return n.model + (n.provider ? ' · ' + n.provider : '')
}
function presetOpts(cur) {
  const out = []
  const list = S_.agentPresets
  if (list && list.length) for (const p of list) out.push({ v: p.id, label: p.name || p.id })
  else if (cur) out.push({ v: cur, label: cur })
  return out
}
function presetDesc(id) {
  const p = (S_.agentPresets || []).find((x) => x.id === id)
  return (p && p.description) || ''
}
function permOpts() {
  const from = (S_.perms && S_.perms.options) || []
  const vals = from.length ? from.map((o) => o.value) : ['read-only', 'workspace-write', 'danger-full-access']
  return vals.map((v) => ({ v, label: permLabel(v) }))
}

/* ── 插件与官方配置（按电脑端 schema + 目录渲染） ── */
const KNOWN_SET_NS = new Set(['ui-theme', 'ui-chat', 'ui-conversation', 'agent-default-model', 'permission', 'agent-preset-registry', 'speech-to-text', 'subagent', 'agent-loop', 'ui-workspace', 'worktree', 'ui-cua', 'account'])
const PSET_TITLES = { 'dsh-opencode-patch': 'OpenCode 补丁', 'fast-mode': 'Fast 模式', 'dsh-context': '上下文洞察', 'timeline-experimental': 'Timeline 任务树', 'app-cast': 'App Cast', 'dsh-market': '插件市场' }
const PSET_DESCS = { 'dsh-opencode-patch': 'OpenCode Zen / Go 网关补丁', 'fast-mode': '更快：并行调度与精简输出', 'dsh-context': '上下文洞察面板', 'timeline-experimental': 'Timeline 任务树', 'app-cast': 'App Cast 投屏', 'dsh-market': '社区插件市场' }
const PSET_CORE_RE = /^(ui-|llm-|agent-|web-|web$|system-prompt$|locale$|shortcuts$|session-log-|pwsh-|subagent|permission$|speech-to-text$|worktree$|forge-|cot-|product-analytics$|mcp-manager$|connection$|plugin-market$|action-cards$|account$)/
const PSET_HIDDEN_NS = new Set(['dsh-ops', 'dsh-market', 'app-cast'])
const SET_SECRET_RE = /(secret|token|password|credential|apikey|api_key|privatekey|private_key)/i

const SET_BILLING_OPTS = [{ v: 'auto', label: '自动' }, { v: 'account', label: '账号额度' }, { v: 'api-key', label: 'API Key' }]
const SET_SHOWHIDE_OPTS = [{ v: 'show', label: '显示' }, { v: 'hide', label: '隐藏' }]

/* 精选目录：官方内置配置 + 常用第三方插件。未列入目录的字段会折叠到「更多选项（高级）」里按原 key 渲染（密钥类一律不渲染）。 */
const SET_CATALOG = [
  { ns: 'web', group: 'official', title: '网页搜索与获取', hint: '联网搜索 / 网页抓取的提供方', fields: {
    searchProvider: { label: '网页搜索提供方', hint: '填写电脑端已安装提供方的 ID（例如 deepseek-search-api），留空表示未启用', kind: 'text', placeholder: '例如 deepseek-search-api' },
    fetchProvider: { label: '网页获取提供方', hint: '填写电脑端已安装提供方的 ID（例如 deepseek-fetch-api），留空表示未启用', kind: 'text', placeholder: '例如 deepseek-fetch-api' },
  } },
  { ns: 'web-deepseek-api', group: 'official', title: 'DeepSeek 搜索与获取 API', hint: '结果数 · 计费方式 · 请求频率', fields: {
    count: { label: '每次搜索结果数', hint: '1–50，默认 10', kind: 'number', min: 1, max: 50, step: 1 },
    sendOriginalQuestion: { label: '发送原始问题', hint: '搜索时把用户的原始问题一并发送给搜索接口', kind: 'switch' },
    searchBilling: { label: '搜索计费方式', hint: '自动 / 账号额度 / API Key', kind: 'select', options: SET_BILLING_OPTS },
    fetchBilling: { label: '获取计费方式', hint: '自动 / 账号额度 / API Key', kind: 'select', options: SET_BILLING_OPTS },
    searchRequestsPerSecond: { label: '搜索请求频率', hint: '每秒最多发起的搜索请求数', kind: 'number', min: 1, max: 60, step: 1 },
    searchBaseURL: { label: '搜索服务地址', hint: '留空使用默认地址', kind: 'text', placeholder: 'https://…', advanced: true },
    fetchBaseURL: { label: '获取服务地址', hint: '留空使用默认地址', kind: 'text', placeholder: 'https://…', advanced: true },
  } },
  { ns: 'session-log-deepseek', group: 'official', title: '会话日志上传', hint: '隐私开关', fields: {
    enabled: { label: '上传会话日志', hint: '随 DeepSeek 官方模型 API 请求上传会话日志，用于改进模型', kind: 'switch' },
  } },
  { ns: 'subagent-model-selection-settings', group: 'official', title: '子智能体模型选择', hint: '可选模型 · 默认模型', fields: {
    enabled: { label: '启用模型选择', hint: '允许为子智能体单独选择模型', kind: 'switch' },
    defaultModel: { label: '默认子智能体模型', hint: '未设置时跟随主模型', kind: 'summary', fmt: (val) => subagentModelText(val) },
    allowedModels: { label: '可选模型', hint: '子智能体可用的模型白名单', kind: 'summary', fmt: (val) => subagentAllowedText(val) },
  } },
  { ns: 'system-prompt', group: 'official', title: '系统提示词 / 人设', hint: '人设前缀与后缀（对所有代理生效）', fields: {
    personaPrefix: { label: '人设前缀', hint: '追加在系统提示词开头，{{model}} 会替换为当前模型名', kind: 'textarea', rows: 3 },
    personaSuffix: { label: '人设后缀', hint: '追加在系统提示词结尾', kind: 'textarea', rows: 2 },
  } },
  { ns: 'pwsh-sandbox', group: 'official', title: '命令执行限制', hint: '超时 · 输出上限（高级）', fields: {
    timeoutMs: { label: '命令超时（毫秒）', hint: '单条命令默认超时时间，默认 120000', kind: 'number', min: 1000, step: 1000, advanced: true },
    maxTimeoutMs: { label: '最长超时（毫秒）', hint: '命令可申请的最长超时时间，默认 600000', kind: 'number', min: 1000, step: 1000, advanced: true },
    maxOutputBytes: { label: '输出上限（字节）', hint: '单条命令输出超过上限后会被截断，默认 64000', kind: 'number', min: 1024, step: 1024, advanced: true },
  } },
  { ns: 'mcp-manager', group: 'official', title: 'MCP 连接器', hint: '已配置的 MCP 服务器（只读）', fields: {
    servers: { kind: 'mcp' },
  } },
  { ns: 'dsh-opencode-patch', group: 'plugin', title: 'OpenCode 补丁', hint: 'OpenCode Zen / Go 网关补丁', fields: {
    usageEnabled: { label: '开启 Go 用量查询', hint: '允许电脑端查询 OpenCode Go 套餐额度并在设置页显示', kind: 'switch' },
  } },
  { ns: 'fast-mode', group: 'plugin', title: 'Fast 模式', hint: '更快：并行调度与精简输出', hidden: ['sessions'], fields: {
    enabled: { label: '开启 Fast 模式', hint: '更宽的工具并行、更少过程文字；不改动思考强度', kind: 'switch' },
    gear: { label: '并行档位', hint: '自动（标准）由调度器按会话自适应；保守 = 完全不干预', kind: 'select', options: [
      { v: 'auto', label: '自动（标准）' }, { v: 'safe', label: '保守（不干预）' }, { v: 'fast', label: '快速' }, { v: 'turbo', label: '涡轮' }, { v: 'aggressive', label: '激进' }, { v: 'max', label: '最大' }, { v: 'ludicrous', label: '极致' },
    ] },
    outputDiscipline: { label: '精简输出', hint: '少写过程，直接给结论', kind: 'select', options: [{ v: 'late', label: '默认（按需精简）' }, { v: '::b:true', label: '开启' }, { v: '::b:false', label: '关闭' }] },
    stepBudget: { label: '单轮步数上限', hint: '0 表示不限', kind: 'number', min: 0, max: 80, step: 1 },
    probeFirst: { label: '不确定先查证', hint: '拿不准就先读一次再动手', kind: 'switch' },
    actBeforePlan: { label: '先执行后解释', hint: '最多一行计划，想清楚就直接做', kind: 'switch' },
    repeatNudge: { label: '重复时换方法', hint: '同一调用重复或结果不变时提醒换方法', kind: 'switch' },
    workspaceMap: { label: '开局附文件清单', hint: '会话开始时自动附上工作区文件清单', kind: 'switch' },
    stallGuard: { label: '工具超时自动取消', hint: '跑太久的调用会被取消，把控制权交回来', kind: 'switch' },
  } },
  { ns: 'dsh-context', group: 'plugin', title: '上下文洞察', hint: '面板入口 · 时间线 · 提示词', fields: {
    defaultOverviewRange: { label: '洞察默认时间范围', kind: 'select', options: [{ v: 'today', label: '今天' }, { v: '7d', label: '近 7 天' }, { v: '30d', label: '近 30 天' }] },
    insightsEntry: { label: '洞察入口', hint: '是否显示上下文洞察入口', kind: 'select', options: SET_SHOWHIDE_OPTS },
    defaultPlacement: { label: '默认面板位置', kind: 'select', options: [{ v: 'all', label: '全部入口' }, { v: 'tab', label: '会话标签页' }, { v: 'sidebar', label: '侧边栏' }, { v: 'hide', label: '隐藏' }] },
    defaultTimelineMetric: { label: '时间线右轴指标', kind: 'select', options: [{ v: 'duration', label: '耗时' }, { v: 'tps', label: '输出速度' }, { v: 'cache', label: '缓存命中率' }, { v: 'none', label: '不显示' }] },
    fleetTab: { label: 'Fleet 标签页', hint: '显示 Agent 家族与委派事件', kind: 'select', options: SET_SHOWHIDE_OPTS },
    sessionPanelCard: { label: '会话面板卡片', hint: '是否在会话面板显示上下文卡片', kind: 'select', options: SET_SHOWHIDE_OPTS },
    balanceSource: { label: '余额来源', hint: '余额卡片读取账号余额还是 API 余额', kind: 'select', options: [{ v: 'account', label: '账号' }, { v: 'api', label: 'API' }] },
    defaultGranularity: { label: '时间线粒度', kind: 'select', options: [{ v: 'step', label: '按步骤' }, { v: 'turn', label: '按轮次' }], advanced: true },
    defaultTimelineMode: { label: '时间线模式', kind: 'select', options: [{ v: 'total', label: '全量' }, { v: 'delta', label: '增量' }], advanced: true },
    defaultDeltaBase: { label: '增量基线', kind: 'select', options: [{ v: 'step', label: '按步骤' }, { v: 'turn', label: '按轮次' }], advanced: true },
    defaultToolSort: { label: '工具排序', kind: 'select', options: [{ v: 'size', label: '按大小' }, { v: 'count', label: '按次数' }, { v: 'name', label: '按名称' }], advanced: true },
    defaultFileSort: { label: '文件排序', kind: 'select', options: [{ v: 'count', label: '按次数' }, { v: 'lines', label: '按行数' }, { v: 'latest', label: '最新' }, { v: 'path', label: '按路径' }, { v: 'name', label: '按名称' }], advanced: true },
    overviewAutoSteps: { label: '自动总览阈值', hint: '达到该步数后自动生成总览', kind: 'select', options: [{ v: '100', label: '100 步' }, { v: '200', label: '200 步' }, { v: '300', label: '300 步' }, { v: 'off', label: '关闭' }], advanced: true },
    promptPrefix: { label: '提示词前缀', hint: '追加到上下文洞察提示词开头', kind: 'textarea', rows: 2, advanced: true },
    promptSuffix: { label: '提示词后缀', hint: '追加到上下文洞察提示词结尾', kind: 'textarea', rows: 2, advanced: true },
  } },
  { ns: 'timeline-experimental', group: 'plugin', title: 'Timeline 任务树', hint: '区间报告 · 进度条 · 语言', fields: {
    reportsEnabled: { label: '生成区间报告', hint: '关闭后仍保留已保存的报告', kind: 'switch' },
    language: { label: '任务树语言', hint: '仅影响 Timeline 任务树文本与后台摘要', kind: 'select', options: [{ v: 'ui', label: '跟随界面' }, { v: 'chat', label: '跟随对话' }, { v: 'zh-CN', label: '简体中文' }, { v: 'en', label: 'English' }, { v: 'ja', label: '日本語' }, { v: 'es', label: 'Español' }, { v: 'fr', label: 'Français' }, { v: 'de', label: 'Deutsch' }, { v: 'ru', label: 'Русский' }, { v: 'pt', label: 'Português' }] },
    segmentedProgress: { label: '分段进度条', hint: '用不同颜色区分已完成 / 进行中 / 待处理 / 阻塞', kind: 'switch' },
    autoOpenSidebar: { label: '自动展开侧栏', hint: '对话中首次出现任务树时展开侧栏', kind: 'switch' },
    allowTodo: { label: '允许 Todo 工具', hint: '预设已提供 Todo 时允许代理使用', kind: 'switch' },
    progressDecimals: { label: '进度小数位', kind: 'select', options: [{ v: '0', label: '0 位' }, { v: '1', label: '1 位' }, { v: '2', label: '2 位' }, { v: '3', label: '3 位' }], advanced: true },
  } },
]
const SET_CATALOG_BY_NS = {}
for (const c of SET_CATALOG) SET_CATALOG_BY_NS[c.ns] = c

function schemaRef(v, id) {
  const refs = v && v.schema && v.schema.refs
  if (!refs || id === undefined || id === null) return null
  if (typeof id === 'object') return id
  return refs[id] || null
}
function psetRoot(v) { return schemaRef(v, v && v.schema && v.schema.uid) }
function psetNode(v, field) {
  const root = psetRoot(v)
  if (!root || !root.dict) return null
  return schemaRef(v, root.dict[field])
}
function psetFields(v) {
  const root = psetRoot(v)
  if (!root || !root.dict) return []
  const out = []
  for (const k of Object.keys(root.dict)) {
    const node = schemaRef(v, root.dict[k]); if (!node) continue
    const meta = node.meta || {}
    if (meta.role === 'credential-ref' || meta.role === 'secret' || meta.secret || meta.sensitive) continue
    const t = node.type
    if (t === 'boolean' || t === 'number' || t === 'string') { out.push(k); continue }
    if (t === 'union') {
      if ((node.list || []).some((id) => { const r = schemaRef(v, id); return r && (r.type === 'const' || r.type === 'boolean') })) out.push(k)
      continue
    }
    if (t === 'array') { const r = schemaRef(v, node.inner); if (r && (r.type === 'string' || r.type === 'number')) out.push(k) }
  }
  return out
}
function psetFieldCtl(ns, field, value, node, v) {
  const meta = node.meta || {}
  const t = node.type
  if (t === 'boolean') return switchCtl(ns, field, !!value)
  if (t === 'number') {
    const val = value != null ? value : (meta.default != null ? meta.default : '')
    return '<input class="numin" type="number" inputmode="decimal" data-set="' + esc(ns + '|' + field) + '" data-type="num" value="' + esc(val) + '"' + (meta.min != null ? ' min="' + esc(meta.min) + '"' : '') + (meta.max != null ? ' max="' + esc(meta.max) + '"' : '') + ' step="' + esc(meta.step != null ? meta.step : 'any') + '">'
  }
  if (t === 'string') {
    const val = value != null ? value : (meta.default != null ? meta.default : '')
    const long = meta.role === 'textarea' || String(val).length > 42 || (meta.max != null && meta.max > 400)
    if (long) return '<textarea class="tarea" rows="' + Math.min(5, Math.max(2, Math.ceil(String(val).length / 40))) + '" data-set="' + esc(ns + '|' + field) + '" data-type="text" spellcheck="false">' + esc(val) + '</textarea>'
    return '<input class="tinput" type="text" data-set="' + esc(ns + '|' + field) + '" data-type="text" value="' + esc(val) + '" autocomplete="off" spellcheck="false">'
  }
  if (t === 'union') {
    const opts = []; let hasBool = false
    for (const id of (node.list || [])) { const r = schemaRef(v, id); if (!r) continue; if (r.type === 'boolean') { hasBool = true; continue } if (r.type === 'const') opts.push({ v: String(r.value), label: String(r.value) }) }
    if (!opts.length) return ''
    if (hasBool) opts.push({ v: '::b:false', label: '关闭（false）' }, { v: '::b:true', label: '开启（true）' })
    let cur = value != null ? value : meta.default
    if (typeof cur === 'boolean') cur = cur ? '::b:true' : '::b:false'
    return selectCtl(ns, field, String(cur != null ? cur : opts[0].v), opts)
  }
  if (t === 'array') {
    const inner = schemaRef(v, node.inner)
    const arr = Array.isArray(value) ? value : (Array.isArray(meta.default) ? meta.default : [])
    return '<textarea class="tarea" rows="' + Math.min(4, Math.max(2, arr.length || 1)) + '" data-set="' + esc(ns + '|' + field) + '" data-type="' + (inner && inner.type === 'number' ? 'numlist' : 'list') + '" spellcheck="false" placeholder="每行一项">' + esc(arr.join('\n')) + '</textarea>'
  }
  return ''
}
function subagentModelText(val) {
  if (!val || typeof val !== 'object' || !val.model) return '未设置（跟随主模型）'
  const n = modelNameOf(val.provider, val.model)
  return (n.model || val.model) + (val.provider ? ' · ' + (n.provider || val.provider) : '')
}
function subagentAllowedText(val) {
  const arr = Array.isArray(val) ? val : []
  if (!arr.length) return '未限制'
  return arr.map((x) => (x && x.model) ? ((x.provider ? x.provider + ' / ' : '') + x.model) : String(x)).join('、')
}
function mcpServersHtml(val) {
  const servers = (val && typeof val === 'object') ? val : {}
  const names = Object.keys(servers)
  if (!names.length) return '<div class="set-hintline">未配置 MCP 服务器，请在电脑端「插件 → 连接器」管理。</div>'
  return '<div class="set-mcp-list">' + names.map((n) => {
    const s = servers[n] || {}
    const desc = s.command || s.url || s.endpoint || ''
    return '<div class="set-mcp-item"><span class="set-mcp-name">' + esc(n) + '</span>' + (desc ? '<span class="set-mcp-desc">' + esc(String(desc).slice(0, 80)) + '</span>' : '') + '</div>'
  }).join('') + '</div><div class="set-hintline">服务器的新增与编辑请在电脑端「插件 → 连接器」完成。</div>'
}
function catalogCtl(v, ns, field, value, node, spec) {
  const kind = spec.kind
  if (kind === 'switch') return switchCtl(ns, field, !!value)
  if (kind === 'select') {
    let cur = value
    if (typeof cur === 'boolean') cur = cur ? '::b:true' : '::b:false'
    return selectCtl(ns, field, cur != null ? String(cur) : '', spec.options || [])
  }
  if (kind === 'number') {
    const val = value != null ? value : (node.meta && node.meta.default != null ? node.meta.default : '')
    return '<input class="numin" type="number" inputmode="decimal" data-set="' + esc(ns + '|' + field) + '" data-type="num" value="' + esc(val) + '"' + (spec.min != null ? ' min="' + esc(spec.min) + '"' : '') + (spec.max != null ? ' max="' + esc(spec.max) + '"' : '') + ' step="' + esc(spec.step != null ? spec.step : 'any') + '">'
  }
  if (kind === 'text') {
    const val = value != null ? value : ''
    return '<input class="tinput" type="text" data-set="' + esc(ns + '|' + field) + '" data-type="text" value="' + esc(val) + '" autocomplete="off" spellcheck="false"' + (spec.placeholder ? ' placeholder="' + esc(spec.placeholder) + '"' : '') + '>'
  }
  if (kind === 'textarea') {
    const val = value != null ? value : ''
    return '<textarea class="tarea" rows="' + (spec.rows || 3) + '" data-set="' + esc(ns + '|' + field) + '" data-type="text" spellcheck="false">' + esc(val) + '</textarea>'
  }
  if (kind === 'summary') return '<span class="set-summary">' + esc(spec.fmt ? spec.fmt(value) : String(value == null ? '—' : value)) + '</span>'
  return psetFieldCtl(ns, field, value, node, v)
}
function catalogRowHtml(v, ns, field, spec) {
  const node = psetNode(v, field)
  if (!node) return ''
  const vals = v.value || {}
  const meta = node.meta || {}
  if (spec.kind === 'mcp') {
    return '<div class="srow block"><div class="srow-text"><span class="srow-lab">' + esc(spec.label || field) + '</span>' + (meta.description ? '<span class="srow-desc">' + esc(meta.description) + '</span>' : '') + '</div><div class="srow-ctl">' + mcpServersHtml(vals[field]) + '</div></div>'
  }
  const ctl = catalogCtl(v, ns, field, vals[field], node, spec)
  if (!ctl) return ''
  const block = spec.kind === 'textarea' || spec.kind === 'text' || spec.kind === 'summary' || node.type === 'array' || (node.type === 'string' && spec.kind !== 'switch')
  return srow(spec.label || field, spec.hint || '', ctl, block)
}
function catalogCardHtml(c) {
  const v = settingsView(c.ns); if (!v) return ''
  const vals = v.value || {}
  const basic = []; const adv = []
  for (const f of Object.keys(c.fields)) {
    const spec = c.fields[f]
    const html = catalogRowHtml(v, c.ns, f, spec)
    if (!html) continue
    if (spec.advanced) adv.push(html); else basic.push(html)
  }
  const skip = new Set(Object.keys(c.fields).concat(c.hidden || []))
  for (const f of psetFields(v)) {
    if (skip.has(f) || SET_SECRET_RE.test(f)) continue
    const node = psetNode(v, f); if (!node) continue
    const ctl = psetFieldCtl(c.ns, f, vals[f], node, v); if (!ctl) continue
    const meta = node.meta || {}
    const desc = String(meta.description || '').split(' / ')[0]
    adv.push(srow(f, desc.slice(0, 140), ctl, node.type === 'string' || node.type === 'array'))
  }
  const rows = basic.concat(adv.length ? ['<details class="set-subadv" data-psetadv="' + esc(c.ns) + '"' + (S_.pluginSetAdv && S_.pluginSetAdv[c.ns] ? ' open' : '') + '><summary class="set-subadv-head">更多选项（高级）<span class="sg-arrow">' + I.chevRight + '</span></summary><div class="set-subadv-body">' + adv.join('') + '</div></details>'] : [])
  if (!rows.length) return ''
  return '<details class="set-group set-adv pset" data-pset="' + esc(c.ns) + '"' + (S_.pluginSetOpen && S_.pluginSetOpen[c.ns] ? ' open' : '') + '><summary class="sg-head"><span class="sg-ico">' + (c.group === 'official' ? I.cpu : I.plug) + '</span><span class="sg-title">' + esc(c.title) + '</span><span class="sg-hint">' + esc(c.hint || '') + '</span><span class="sg-arrow">' + I.chevRight + '</span></summary><div class="sg-body">' + rows.join('') + '</div></details>'
}
function pluginSettingsHtml() {
  const d = S_.settings; if (!d || !Array.isArray(d.namespaces)) return ''
  const official = []; const plugins = []
  const cot = cotSettingsCardHtml(); if (cot) plugins.push(cot)
  for (const c of SET_CATALOG) {
    const html = catalogCardHtml(c); if (!html) continue
    if (c.group === 'official') official.push(html); else plugins.push(html)
  }
  for (const v of d.namespaces) {
    if (!v || !v.ns || KNOWN_SET_NS.has(v.ns) || PSET_HIDDEN_NS.has(v.ns) || SET_CATALOG_BY_NS[v.ns] || PSET_CORE_RE.test(v.ns) || String(v.ns).indexOf('@') === 0) continue
    if (!v.schema || !v.schema.refs) continue
    const fields = psetFields(v).filter((f) => !SET_SECRET_RE.test(f)); if (!fields.length) continue
    const root = psetRoot(v)
    const vals = v.value || {}
    const rows = fields.map((f) => {
      const node = psetNode(v, f); const meta = node.meta || {}
      const ctl = psetFieldCtl(v.ns, f, vals[f], node, v)
      if (!ctl) return ''
      const block = node.type === 'string' || node.type === 'array'
      return srow(f, String(meta.description || '').slice(0, 140), ctl, block)
    }).filter(Boolean)
    if (!rows.length) continue
    plugins.push('<details class="set-group set-adv pset" data-pset="' + esc(v.ns) + '"' + (S_.pluginSetOpen && S_.pluginSetOpen[v.ns] ? ' open' : '') + '><summary class="sg-head"><span class="sg-ico">' + I.plug + '</span><span class="sg-title">' + esc(PSET_TITLES[v.ns] || v.ns) + '</span><span class="sg-hint">' + esc(PSET_DESCS[v.ns] || '插件设置') + '</span><span class="sg-arrow">' + I.chevRight + '</span></summary><div class="sg-body">' + rows.join('') + '</div></details>')
  }
  let out = ''
  if (official.length) out += '<div class="pset-head">官方配置</div>' + official.join('')
  if (plugins.length) out += '<div class="pset-head">插件设置</div>' + plugins.join('')
  return out
}

/* ── 用量与洞察卡片 ── */
function setClockText(ts) {
  try { const d = new Date(ts); const p = (n) => (n < 10 ? '0' : '') + n; return p(d.getHours()) + ':' + p(d.getMinutes()) } catch (e) { return '' }
}
function fmtResetIn(iso) {
  const t = Date.parse(iso); if (!isFinite(t)) return ''
  const diff = t - Date.now()
  if (diff <= 0) return '已重置'
  const m = Math.round(diff / 60000)
  if (m < 1) return '<1 分钟后重置'
  if (m < 60) return m + ' 分钟后重置'
  const h = Math.round(m / 60)
  if (h < 24) return h + ' 小时后重置'
  return Math.round(h / 24) + ' 天后重置'
}
function usageBarHtml(pct, status) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0))
  return '<div class="go-bar' + (status === 'rate-limited' ? ' limited' : '') + '"><i style="width:' + p + '%"></i></div>'
}
function goWindowHtml(label, w) {
  if (!w) return ''
  const pct = Math.round(Number(w.percent) || 0)
  return '<div class="go-row"><div class="go-row-top"><span class="go-lab">' + esc(label) + '</span><span class="go-reset">' + esc(fmtResetIn(w.resetsAt)) + '</span><span class="go-pct' + (w.status === 'rate-limited' ? ' limited' : '') + '">' + pct + '%</span></div>' + usageBarHtml(pct, w.status) + '</div>'
}
function goUsageCardHtml() {
  const d = S_.goUsage
  const loading = S_.goUsageLoading
  const usable = d && (d.rolling || d.weekly || d.monthly || d.session || d.quotaUnavailable)
  let inner = ''
  if (loading && !d) inner = '<div class="uc-load"><span class="spinner-big" style="width:16px;height:16px;border-width:2px;margin:0"></span>正在查询 OpenCode Go 用量…</div>'
  else if (!d) inner = '<div class="uc-err">' + esc(S_.goUsageErr || 'OpenCode Go 用量暂不可用') + '<br><span class="uc-err-hint">请确认插件已启用并已在电脑端配置 Go 凭据</span></div>'
  else if (d.usageEnabled === false && !usable) inner = '<div class="uc-note">Go 用量查询未开启，可在下方「OpenCode 补丁」里打开 usageEnabled 后点右上角刷新。</div>'
  else {
    const bits = []
    if (d.quotaUnavailable) bits.push('<div class="uc-note">额度查询暂不可用，请稍后再试。</div>')
    bits.push(goWindowHtml('5 小时', d.rolling))
    bits.push(goWindowHtml('每周', d.weekly))
    bits.push(goWindowHtml('每月', d.monthly))
    if (d.allowance && (d.allowance.go != null || d.allowance.goPlus != null)) {
      bits.push('<div class="uc-note">月度额度：Go $' + esc(String(d.allowance.go != null ? d.allowance.go : '—')) + ' · Plus $' + esc(String(d.allowance.goPlus != null ? d.allowance.goPlus : '—')) + '</div>')
    }
    if (d.zenOverflow) bits.push('<div class="uc-note">Go 额度已用尽，超出部分按 Zen 按量计费。</div>')
    const s = d.session
    if (s) {
      const spend = s.costFormatted || (s.costUsd != null ? '$' + Number(s.costUsd).toFixed(2) : '—')
      const line = []
      if (s.activeModelName || s.activeModel) line.push(s.activeModelName || s.activeModel)
      if (s.activeRateFormatted) line.push(s.activeRateFormatted)
      const tok = []
      if (s.inputTokens != null) tok.push('输入 ' + fmtTok(s.inputTokens))
      if (s.cacheReadTokens != null) tok.push('缓存 ' + fmtTok(s.cacheReadTokens))
      if (s.outputTokens != null) tok.push('输出 ' + fmtTok(s.outputTokens))
      bits.push('<div class="uc-spend"><div class="uc-spend-top"><span class="uc-spend-lab">当前会话消耗</span><span class="uc-spend-val">' + esc(spend) + '</span></div>' + (line.length ? '<div class="uc-spend-sub">' + esc(line.join(' · ')) + '</div>' : '') + (tok.length ? '<div class="uc-spend-sub">' + esc(tok.join(' · ')) + '</div>' : '') + '</div>')
    }
    inner = bits.filter(Boolean).join('')
    if (S_.goUsageErr) inner += '<div class="uc-err-note">刷新失败，显示的是上次数据：' + esc(S_.goUsageErr) + '</div>'
  }
  const up = S_.goUsageAt ? '更新于 ' + setClockText(S_.goUsageAt) : ''
  return '<section class="set-group ucard" id="goUsageCard">' +
    '<div class="uc-head"><span class="uc-ico">' + I.gear + '</span><div class="uc-titles"><span class="uc-title">OpenCode Go 用量</span><span class="uc-sub">' + esc(up || 'OpenCode 套餐额度与本次会话消耗') + '</span></div>' +
    '<button class="uc-refresh' + (loading ? ' spin' : '') + '" type="button" data-act="refresh-go"' + (loading ? ' disabled' : '') + ' aria-label="刷新 Go 用量">' + I.refresh + '</button></div>' +
    '<div class="uc-body">' + inner + '</div>' +
    '<div class="uc-foot"><a class="uc-link" href="https://opencode.ai/go" target="_blank" rel="noopener">升级套餐' + I.external + '</a><a class="uc-link" href="https://opencode.ai/console" target="_blank" rel="noopener">控制台' + I.external + '</a></div>' +
    '</section>'
}
function ctxPartLabel(key) {
  return ({ system: '系统提示词', tools: '工具定义', user: '用户消息', inject: '注入上下文', skill: '技能注入', toolCalls: '工具调用', thinking: '推理', answers: '回答' })[key] || key
}
function ctxPartClass(key) {
  return ({ system: 'p-system', tools: 'p-tools', user: 'p-user', inject: 'p-inject', skill: 'p-skill', toolCalls: 'p-tool', thinking: 'p-think', answers: 'p-answer' })[key] || 'p-other'
}
function ctxPartsBarHtml(parts, labels) {
  if (!parts.length) return ''
  const total = parts.reduce((a, p) => a + (Number(p.value) || 0), 0) || 1
  const bar = '<div class="ctx-bar">' + parts.map((p) => '<i class="ctx-seg ' + p.cls + '" style="width:' + Math.max(1, Math.round((Number(p.value) || 0) / total * 1000) / 10) + '%"></i>').join('') + '</div>'
  const legend = '<div class="ctx-legend">' + parts.map((p) => '<span class="ctx-leg"><i class="ctx-dot ' + p.cls + '"></i><span class="ctx-leg-l">' + esc(p.label) + '</span><span class="ctx-leg-v">' + esc(fmtTok(p.value)) + ' · ' + Math.round((Number(p.value) || 0) / total * 100) + '%</span></span>').join('') + '</div>'
  return bar + legend
}
function ctxSummaryCardHtml() {
  const d = S_.ctxSum
  const loading = S_.ctxSumLoading
  let inner = ''
  if (loading && !d) inner = '<div class="uc-load"><span class="spinner-big" style="width:16px;height:16px;border-width:2px;margin:0"></span>正在读取上下文洞察…</div>'
  else if (!d) inner = '<div class="uc-err">' + esc(S_.ctxSumErr || '上下文洞察暂不可用') + '<br><span class="uc-err-hint">需要电脑端已启用 dsh-context 插件</span></div>'
  else {
    const s = d.summary || d
    const rawParts = Array.isArray(s.tokenParts) ? s.tokenParts.filter((p) => p && (Number(p.value) || 0) > 0) : []
    const parts = rawParts.map((p) => ({ value: Number(p.value) || 0, cls: ctxPartClass(p.key), label: ctxPartLabel(p.key) }))
    const kpi = (v, l) => '<div class="uc-kpi"><span class="uc-kpi-v">' + esc(v) + '</span><span class="uc-kpi-l">' + esc(l) + '</span></div>'
    const cost = s.costUsd != null ? '$' + Number(s.costUsd).toFixed(2) : '—'
    const hit = s.cacheHit != null ? String(s.cacheHit) + '%' : '—'
    inner = '<div class="uc-kpis">' + kpi(fmtInt(s.sessions || 0), '会话') + kpi(fmtTok(s.tokens || 0), '总 Token') + kpi(fmtInt(s.turns || 0), '轮次') + kpi(cost, '预估成本') + kpi(hit, '缓存命中') + kpi(fmtInt(s.usageSessions || 0) || '—', '计费会话') + '</div>' + ctxPartsBarHtml(parts)
    if (s.window && (s.window.from || s.window.to)) inner += '<div class="uc-note">统计窗口：' + esc(String(s.window.from || '…')) + ' ~ ' + esc(String(s.window.to || '…')) + (s.sessionsTotal && s.sessionsTotal !== s.sessions ? ' · 共 ' + fmtInt(s.sessionsTotal) + ' 个会话，已统计 ' + fmtInt(s.sessions || 0) + ' 个' : '') + '</div>'
    if (d.pricingReady === false) inner += '<div class="uc-note">部分会话尚未完成计价，成本为预估值。</div>'
    if (S_.ctxSumErr) inner += '<div class="uc-err-note">刷新失败，显示的是上次数据：' + esc(S_.ctxSumErr) + '</div>'
  }
  const up = S_.ctxSumAt ? '更新于 ' + setClockText(S_.ctxSumAt) : ''
  return '<section class="set-group ucard" id="ctxSummaryCard">' +
    '<div class="uc-head"><span class="uc-ico">' + I.chart + '</span><div class="uc-titles"><span class="uc-title">上下文洞察</span><span class="uc-sub">' + esc(up || '近期会话的 Token 构成与开销') + '</span></div>' +
    '<button class="uc-refresh' + (loading ? ' spin' : '') + '" type="button" data-act="refresh-ctx"' + (loading ? ' disabled' : '') + ' aria-label="刷新上下文洞察">' + I.refresh + '</button></div>' +
    '<div class="uc-body">' + inner + '</div>' +
    '</section>'
}
async function ensureGoUsage(force) {
  const now = Date.now()
  if (!force && S_.goUsage && now - S_.goUsageAt < 60000) return S_.goUsage
  if (S_.goUsageLoading) return S_.goUsage
  S_.goUsageLoading = true
  if (S_.view === 'settings') paintSettingsBody()
  try {
    const v = await rpc('opencodeGoUsage/read', {})
    S_.goUsage = v && v.usage ? v.usage : v
    S_.goUsageAt = Date.now()
    S_.goUsageErr = ''
  } catch (e) {
    S_.goUsageErr = (e && e.message) || '查询失败'
  } finally {
    S_.goUsageLoading = false
    if (S_.view === 'settings') paintSettingsBody()
  }
  return S_.goUsage
}
async function ensureCtxSummary(force) {
  const now = Date.now()
  if (!force && S_.ctxSum && now - S_.ctxSumAt < 60000) return S_.ctxSum
  if (S_.ctxSumLoading) return S_.ctxSum
  S_.ctxSumLoading = true
  if (S_.view === 'settings') paintSettingsBody()
  try {
    const r = await fetch('/api/dsh-context/overview', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ part: 'summary' }) })
    const j = await r.json().catch(() => null)
    if (!j || j.ok === false) throw new Error((j && j.error && j.error.message) || ('上下文洞察不可用（' + r.status + '）'))
    S_.ctxSum = { summary: j.summary || (j.value && j.value.summary) || {}, pricingReady: j.pricingReady, revision: j.revision }
    S_.ctxSumAt = Date.now()
    S_.ctxSumErr = ''
  } catch (e) {
    S_.ctxSumErr = (e && e.message) || '读取失败'
  } finally {
    S_.ctxSumLoading = false
    if (S_.view === 'settings') paintSettingsBody()
  }
  return S_.ctxSum
}
function settingsBodyHtml() {
  const has = (ns) => !!settingsView(ns)
  const theme = settingsVal('ui-theme', {}) || {}
  const chat = settingsVal('ui-chat', {}) || {}
  const conv = settingsVal('ui-conversation', {}) || {}
  const perm = settingsVal('permission', {}) || {}
  const defModel = settingsVal('agent-default-model', {}) || {}
  const reg = settingsVal('agent-preset-registry', {}) || {}
  const speechPref = settingsVal('speech-to-text', {}) || {}
  const sub = settingsVal('subagent', {}) || {}
  const loop = settingsVal('agent-loop', {}) || {}
  const ws = settingsVal('ui-workspace', {}) || {}
  const cua = settingsVal('ui-cua', {}) || {}
  const wt = settingsVal('worktree', {}) || {}
  const H = []
  const cards = []
  if (has('dsh-opencode-patch')) cards.push(goUsageCardHtml())
  if (has('dsh-context')) cards.push(ctxSummaryCardHtml())
  if (cards.length) H.push('<div class="usage-cards">' + cards.join('') + '</div>')
  if (has('ui-theme')) {
    H.push(sgroup(I.sun, '外观', [
      srow('主题', '同步到电脑端 DSH 的外观主题', segCtl('ui-theme', 'preference', theme.preference || 'system', [{ v: 'system', label: '跟随系统' }, { v: 'light', label: '浅色' }, { v: 'dark', label: '深色' }]), true),
      srow('界面字号', '电脑端界面文字大小（px）', stepCtl('ui-theme', 'fontSize', theme.fontSize != null ? theme.fontSize : 15, 10, 22, 1)),
      srow('代码字号', '代码块与编辑器字号（px）', stepCtl('ui-theme', 'codeFontSize', theme.codeFontSize != null ? theme.codeFontSize : 11, 10, 16, 1)),
      srow('终端字号', '终端输出文字大小（px）', stepCtl('ui-theme', 'terminalFontSize', theme.terminalFontSize != null ? theme.terminalFontSize : 13, 10, 20, 1)),
    ]))
  }
  if (has('ui-chat') || has('ui-conversation')) {
    const rows = []
    if (has('ui-chat')) {
      rows.push(srow('工作步骤展示', '对话里工具调用等步骤的展示密度', segCtl('ui-chat', 'transcriptView', chat.transcriptView || 'standard', [{ v: 'compact', label: '精简' }, { v: 'standard', label: '标准' }, { v: 'detailed', label: '详细' }, { v: 'verbose', label: '完整' }]), true))
      rows.push(srow('步骤折叠时机', '何时收起已展示的工作步骤', segCtl('ui-chat', 'collapseTiming', chat.collapseTiming || 'completion', [{ v: 'completion', label: '回答结束时' }, { v: 'next-input', label: '下次输入时' }]), true))
      rows.push(srow('折叠后显示', '步骤收起后保留哪部分回复', segCtl('ui-chat', 'foldedReplies', chat.foldedReplies || 'all', [{ v: 'all', label: '全部回复' }, { v: 'final', label: '最终回复' }]), true))
      rows.push(srow('性能用量', '是否显示速度、tokens 等用量', segCtl('ui-chat', 'performanceUsage', chat.performanceUsage || 'detailed', [{ v: 'compact', label: '紧凑' }, { v: 'detailed', label: '详细' }]), true))
      rows.push(srow('链接打开方式', '点击回复里的链接时在哪里打开', segCtl('ui-chat', 'linkOpening', chat.linkOpening || 'sidebar', [{ v: 'sidebar', label: '侧边栏' }, { v: 'new-tab', label: '新标签页' }]), true))
    }
    if (has('ui-conversation')) {
      rows.push(srow('忙碌时回车', 'DSH 正在回复时按回车的动作', segCtl('ui-conversation', 'busyEnter', conv.busyEnter || 'queue', [{ v: 'queue', label: '排队发送' }, { v: 'steer', label: '立即引导' }]), true))
      rows.push(srow('并发上传数', '同时上传的附件数量上限', stepCtl('ui-conversation', 'maxConcurrentFileUploads', conv.maxConcurrentFileUploads != null ? conv.maxConcurrentFileUploads : 2, 1, 8, 1)))
    }
    H.push(sgroup(I.chat, '对话', rows))
  }
  if (has('agent-default-model') || has('permission') || has('agent-preset-registry')) {
    const rows = []
    if (has('agent-default-model')) rows.push(srow('默认模型', '新会话使用的默认模型', '<button class="bsel" type="button" data-act="default-model"><span class="bsel-txt">' + esc(defaultModelLabel(defModel)) + '</span>' + I.down + '</button>', true))
    if (has('permission')) rows.push(srow('默认文件权限', '新会话默认的写入权限', segCtl('permission', 'defaultPreset', perm.defaultPreset || 'danger-full-access', permOpts()), true))
    if (has('agent-preset-registry')) rows.push(srow('默认 Agent 预设', presetDesc(reg.selectedDefault), selectCtl('agent-preset-registry', 'selectedDefault', reg.selectedDefault || '', presetOpts(reg.selectedDefault))))
    H.push(sgroup(I.cpu, '模型与权限', rows))
  }
  if (has('speech-to-text')) {
    const provs = [{ v: 'auto', label: '自动选择（推荐）' }].concat(((S_.speech && S_.speech.providers) || []).map((p) => ({ v: p.id, label: (p.name || p.id) + (p.location === 'cloud' ? ' · 云端' : ' · 本地') })))
    H.push(sgroup(I.mic, '语音输入', [
      srow('识别服务', '移动端语音输入使用的转写服务', selectCtl('speech-to-text', 'defaultProvider', speechPref.defaultProvider || 'auto', provs)),
      srow('识别语言', '语音转写的语言提示', selectCtl('speech-to-text', 'language', speechPref.language || 'auto', [{ v: 'auto', label: '自动识别' }, { v: 'zh', label: '中文（普通话）' }, { v: 'en', label: 'English' }, { v: 'yue', label: '粤语' }, { v: 'ja', label: '日本語' }, { v: 'ko', label: '한국어' }])),
    ]))
  }
  const advRows = []
  if (has('subagent')) {
    advRows.push(srow('子智能体嵌套深度', '子智能体最多再派生几层', stepCtl('subagent', 'maxDepth', sub.maxDepth != null ? sub.maxDepth : 1, 0, 10, 1)))
    advRows.push(srow('同时运行的子智能体', '并行子智能体数量上限', stepCtl('subagent', 'maxActiveSubagents', sub.maxActiveSubagents != null ? sub.maxActiveSubagents : 8, 1, 32, 1)))
  }
  if (has('agent-loop')) advRows.push(srow('并行工具调用', '一轮里最多同时执行的工具数', stepCtl('agent-loop', 'maxParallelToolCalls', loop.maxParallelToolCalls != null ? loop.maxParallelToolCalls : 10, 1, 64, 1)))
  if (has('ui-workspace')) advRows.push(srow('最近工作区数量', '侧边栏保留的最近工作区数量', stepCtl('ui-workspace', 'recentViewLimit', ws.recentViewLimit != null ? ws.recentViewLimit : 10, 0, 50, 1)))
  if (has('worktree')) advRows.push(srow('归档时保留工作树', '归档会话时是否保留 git 工作树', switchCtl('worktree', 'retainOnArchive', !!wt.retainOnArchive)))
  if (has('ui-cua')) {
    advRows.push(srow('允许桌面控制（CUA）', '允许 Agent 操作电脑桌面窗口', switchCtl('ui-cua', 'enabled', !!cua.enabled)))
    advRows.push(srow('阻止系统输入', '桌面控制期间阻止真实鼠标键盘输入', switchCtl('ui-cua', 'blockSystemInput', !!cua.blockSystemInput)))
  }
  if (advRows.length) {
    H.push('<details class="set-group set-adv"' + (S_.settingsAdv ? ' open' : '') + ' data-adv><summary class="sg-head"><span class="sg-ico">' + I.wrench + '</span><span class="sg-title">高级设置</span><span class="sg-hint">子智能体 · 并发 · 桌面控制</span><span class="sg-arrow">' + I.chevRight + '</span></summary><div class="sg-body">' + advRows.join('') + '</div></details>')
  }
  H.push(pluginSettingsHtml())
  const acct = S_.account
  if (acct) {
    const links = acct.links || {}
    const rows = [srow('电脑端账号', '', '<span class="acc-status' + (acct.status === 'credential-stored' ? ' ok' : '') + '">' + esc(accountStatusText(acct.status)) + '</span>')]
    if (links.usageUrl || links.topUpUrl) {
      rows.push('<div class="srow block"><div class="srow-text"><span class="srow-lab">用量与充值</span><span class="srow-desc">在 DeepSeek 开放平台查看用量或充值</span></div><div class="acc-links">' + (links.usageUrl ? '<a class="acc-link" href="' + esc(links.usageUrl) + '" target="_blank" rel="noopener">查询用量' + I.external + '</a>' : '') + (links.topUpUrl ? '<a class="acc-link" href="' + esc(links.topUpUrl) + '" target="_blank" rel="noopener">前往充值' + I.external + '</a>' : '') + '</div></div>')
    }
    H.push(sgroup(I.shield, '账号与用量', rows))
  }
  return H.join('') || '<div class="set-empty">电脑端没有可显示的设置项</div>'
}

function renderSettingsPage() {
  const main = $('#main'); if (!main) return
  main.innerHTML = '<div class="page" id="pageSettings">' +
    '<header class="pagehead"><button class="iconbtn pageback" type="button" data-pageback aria-label="返回会话列表">' + I.back + '</button><div class="ph-main"><h1>设置</h1><p>电脑端 DSH 的偏好设置，修改后立即保存并在电脑端生效</p></div>' +
    '<button class="iconbtn" id="setRefresh" type="button" aria-label="刷新设置" title="刷新设置">' + I.refresh + '</button></header>' +
    '<div class="page-scroll" id="setScroll"><div id="setBody"></div></div></div>'
  $('#setRefresh').addEventListener('click', () => { loadSettings(true); if (settingsView('dsh-opencode-patch')) ensureGoUsage(true).catch(() => {}); if (settingsView('dsh-context')) ensureCtxSummary(true).catch(() => {}) })
  const body = $('#setBody')
  body.addEventListener('click', onSettingsClick)
  body.addEventListener('change', onSettingsChange)
  body.addEventListener('toggle', (e) => {
    if (!e.target || !e.target.matches) return
    if (e.target.matches('details[data-adv]')) S_.settingsAdv = !!e.target.open
    if (e.target.matches('details[data-pset]')) { S_.pluginSetOpen = S_.pluginSetOpen || {}; S_.pluginSetOpen[e.target.dataset.pset] = !!e.target.open }
    if (e.target.matches('details[data-psetadv]')) { S_.pluginSetAdv = S_.pluginSetAdv || {}; S_.pluginSetAdv[e.target.dataset.psetadv] = !!e.target.open }
  }, true)
  paintSettingsBody()
  if (!S_.settings || Date.now() - S_.settingsAt > 15000) loadSettings(false)
  else {
    if (settingsView('dsh-opencode-patch')) ensureGoUsage(false).catch(() => {})
    if (settingsView('dsh-context')) ensureCtxSummary(false).catch(() => {})
    if (settingsView('cot-translation') && COT.state === 'idle') cotRefreshLimits()
  }
}
function paintSettingsBody() {
  const body = $('#setBody'); if (!body) return
  const sc = $('#setScroll'); const keep = sc ? sc.scrollTop : 0
  if (!S_.settings) {
    if (S_.settingsErr) {
      body.innerHTML = '<div class="page-err"><div class="pe-ico">' + I.warn + '</div><h3>读取设置失败</h3><p>' + esc(S_.settingsErr) + '</p><button class="primary-btn" id="setRetry" type="button">' + I.refresh + '<span>重试</span></button></div>'
    } else {
      body.innerHTML = '<div class="set-loading"><div class="spinner-big" style="margin:24px auto"></div><p>正在读取电脑端设置…</p></div>'
    }
    return
  }
  body.innerHTML = settingsBodyHtml() + '<p class="set-note">设置保存在电脑端 DSH，修改后立即生效。部分插件自己的设置页仍需在电脑端修改。</p>'
  if (sc) sc.scrollTop = keep
}

function onSettingsClick(e) {
  if (e.target.closest('#setRetry')) { loadSettings(true); return }
  if (e.target.closest('[data-act="refresh-go"]')) { ensureGoUsage(true); return }
  if (e.target.closest('[data-act="refresh-ctx"]')) { ensureCtxSummary(true); return }
  const seg = e.target.closest('.seg-btn[data-set]')
  if (seg) {
    const parts = seg.dataset.set.split('|'); const ns = parts[0], field = parts[1]
    const val = seg.dataset.val
    const curVal = (settingsVal(ns, {}) || {})[field]
    if (val === curVal) return
    if (ns === 'ui-theme' && field === 'preference') {
      applySetting(ns, field, val, { after: () => applyHostTheme(val), toast: '主题：' + ({ system: '跟随系统', light: '浅色', dark: '深色' }[val] || val) })
      return
    }
    if (ns === 'permission' && field === 'defaultPreset') { applySetting(ns, field, val, { toast: '默认权限已更新：' + permLabel(val) }); return }
    if (ns === 'ui-chat' && field === 'linkOpening') { applySetting(ns, field, val, { toast: '链接打开方式已更新' }); return }
    applySetting(ns, field, val)
    return
  }
  const sw = e.target.closest('.switch[data-set]')
  if (sw) {
    const parts = sw.dataset.set.split('|'); const ns = parts[0], field = parts[1]
    const curVal = !!(settingsVal(ns, {}) || {})[field]
    const lab = (sw.closest('.srow') && sw.closest('.srow').querySelector('.srow-lab') || {}).textContent || ''
    applySetting(ns, field, !curVal, { toast: (!curVal ? '已开启' : '已关闭') + (lab ? '：' + lab : '') })
    return
  }
  const sb = e.target.closest('.stepbtn')
  if (sb) {
    const wrap = sb.closest('.stepper[data-set]'); if (!wrap) return
    const parts = wrap.dataset.set.split('|'); const ns = parts[0], field = parts[1]
    const curVal = Number((settingsVal(ns, {}) || {})[field] || 0)
    const min = Number(wrap.dataset.min), max = Number(wrap.dataset.max), step = Number(wrap.dataset.step) || 1
    let next = curVal + (sb.dataset.dir === '1' ? step : -step)
    next = Math.max(min, Math.min(max, next))
    if (next === curVal) return
    applySetting(ns, field, next)
    return
  }
  if (e.target.closest('[data-act="default-model"]')) openDefaultModelSheet()
}
function onSettingsChange(e) {
  const sel = e.target.closest('select.ssel[data-set]')
  if (sel) {
    const parts = sel.dataset.set.split('|'); const ns = parts[0], field = parts[1]
    let val = sel.value
    if (typeof val === 'string' && val.indexOf('::b:') === 0) val = val.slice(4) === 'true'
    const curVal = (settingsVal(ns, {}) || {})[field]
    if (val === curVal) return
    if (ns === 'speech-to-text' && field === 'defaultProvider') {
      applySetting(ns, field, val, { after: () => { S_.speech = null; S_.speechAt = 0; ensureSpeech().catch(() => {}) }, toast: '已切换语音识别服务' })
      return
    }
    if (ns === 'cot-translation' && field === 'provider') { applySetting(ns, field, val, { toast: '翻译服务：' + cotProviderLabel(val) }); return }
    if (ns === 'agent-preset-registry' && field === 'selectedDefault') { applySetting(ns, field, val, { toast: '默认 Agent 预设已更新' }); return }
    applySetting(ns, field, val)
    return
  }
  const inp = e.target.closest('input.numin[data-set], input.tinput[data-set], textarea.tarea[data-set]')
  if (inp) {
    const parts = inp.dataset.set.split('|'); const ns = parts[0], field = parts[1]
    const cur = (settingsVal(ns, {}) || {})[field]
    const type = inp.dataset.type || 'text'
    let val
    if (type === 'num') { const n = Number(inp.value); if (inp.value === '' || !isFinite(n)) { toast('请输入有效数字'); paintSettingsBody(); return } val = n }
    else if (type === 'list') val = String(inp.value || '').split(/\r?\n/).map((x) => x.trim()).filter((x) => x.length > 0)
    else if (type === 'numlist') { val = String(inp.value || '').split(/\r?\n/).map((x) => x.trim()).filter((x) => x.length > 0).map(Number); if (val.some((n) => !isFinite(n))) { toast('请输入有效的数字列表'); paintSettingsBody(); return } }
    else val = String(inp.value == null ? '' : inp.value)
    if (ns === 'cot-translation' && field === 'targetLanguage') {
      val = val.trim()
      if (!COT_TARGET_RE.test(val)) { toast('请填写 auto 或语言代码，例如 zh、en、ja'); paintSettingsBody(); return }
      if (val === cur) return
      applySetting(ns, field, val, { toast: '目标语言已保存' })
      return
    }
    if (JSON.stringify(val) === JSON.stringify(cur)) return
    applySetting(ns, field, val)
  }
}
async function applySetting(ns, field, value, opts) {
  opts = opts || {}
  const key = settingsKey(ns, field)
  if (S_.settingsBusy.has(key)) return
  const v = settingsView(ns)
  if (!v) { toast('设置项尚未加载'); return }
  S_.settingsBusy.add(key)
  if (S_.view === 'settings') paintSettingsBody()
  try {
    const res = await rpc('settings/update', { ns, patch: { [field]: value }, expectedRevision: v.revision })
    if (res) replaceNsView(ns, res)
    if (ns === 'cot-translation') { COT.entries.clear(); cotRefreshLimits() }
    if (opts.after) opts.after(res)
    if (S_.view === 'settings') paintSettingsBody()
    toast(opts.toast || '已保存')
  } catch (e) {
    const code = (e && e.code) || ''
    if (/conflict/i.test(String(code))) {
      S_.settingsBusy.delete(key)
      await loadSettings(false)
      toast('设置已在别处修改，已为你刷新，请再试一次')
      return
    }
    toast((e && e.message) || '保存失败')
  } finally {
    S_.settingsBusy.delete(key)
    if (S_.view === 'settings') paintSettingsBody()
  }
}

function openDefaultModelSheet() {
  let loading = !S_.models
  const render = () => {
    const d = settingsVal('agent-default-model', {}) || {}
    if (loading) return '<div class="sheet sheet-tall" role="dialog" aria-modal="true" aria-label="默认模型"><div class="sheet-handle"></div><h3>默认模型</h3><div class="sh-empty"><span class="spinner-big" style="width:16px;height:16px;border-width:2px;margin:0"></span>正在加载模型列表…</div><button class="ghost-btn" data-close type="button">取消</button></div>'
    if (!S_.models) return '<div class="sheet sheet-tall" role="dialog" aria-modal="true" aria-label="默认模型"><div class="sheet-handle"></div><h3>默认模型</h3><div class="sh-empty">模型列表加载失败，请稍后重试。</div><button class="ghost-btn" data-close type="button">取消</button></div>'
    const groups = S_.models.groups || []
    const list = groups.map((g) => '<div class="mgroup"><div class="mgroup-head">' + esc(g.name || g.id) + '</div><div class="mgroup-list">' + (g.models || []).map((m) => {
      const on = d.provider === g.id && d.model === m.id
      return '<button class="mitem' + (on ? ' sel' : '') + '" type="button" data-dprovider="' + esc(g.id) + '" data-model="' + esc(m.id) + '"><span class="mi-main"><span class="mi-name">' + esc(m.name || m.id) + (m.badge ? ' <span class="mi-badge">' + esc(m.badge) + '</span>' : '') + '</span>' + (m.description ? '<span class="mi-desc">' + esc(m.description) + '</span>' : '') + '</span><span class="d-check">' + I.check + '</span></button>'
    }).join('') + '</div></div>').join('')
    const fails = S_.models.failures || []
    const failHtml = fails.length ? '<div class="mgroup"><div class="mgroup-head">不可用的提供商</div>' + fails.map((f) => '<div class="mitem disabled"><span class="mi-main"><span class="mi-name">' + esc(f.name || f.id) + '</span><span class="mi-desc">' + esc(f.message || '') + '</span></span></div>').join('') + '</div>' : ''
    return '<div class="sheet sheet-tall" role="dialog" aria-modal="true" aria-label="默认模型"><div class="sheet-handle"></div><h3>默认模型</h3><p class="sh-sub">新会话默认使用的模型（来自电脑端配置）。</p><div class="msheet">' + (groups.length ? list : '<div class="sh-empty">还没有可用的模型</div>') + failHtml + '</div><button class="ghost-btn" data-close type="button">取消</button></div>'
  }
  const paint = () => { const ex = $('.sheet-backdrop'); if (ex) ex.innerHTML = render() }
  openSheet(render(), (root) => {
    root.addEventListener('click', async (e) => {
      const mi = e.target.closest('.mitem[data-model]'); if (!mi || mi.dataset.busy) return
      const provider = mi.dataset.dprovider, model = mi.dataset.model
      mi.dataset.busy = '1'
      try {
        const v = settingsView('agent-default-model')
        const res = await rpc('settings/update', { ns: 'agent-default-model', patch: { provider, model }, expectedRevision: v ? v.revision : undefined })
        if (res) replaceNsView('agent-default-model', res)
        closeSheet()
        if (S_.view === 'settings') paintSettingsBody()
        toast('默认模型已更新')
      } catch (err) { delete mi.dataset.busy; toast((err && err.message) || '保存失败') }
    })
    if (loading) ensureModels(true).then(() => { loading = false; paint() }).catch(() => { loading = false; paint() })
  })
}

/* ═════════════════════════ 插件（v2.5） ═════════════════════════ */
function locText(v, fallback) {
  if (v == null) return fallback || ''
  if (typeof v === 'string') return v
  if (typeof v === 'object') {
    for (const k of ['zh', 'zh-CN', 'zh-Hans', 'en']) if (typeof v[k] === 'string' && v[k]) return v[k]
    for (const k of Object.keys(v)) if (typeof v[k] === 'string' && v[k]) return v[k]
    return fallback || ''
  }
  return String(v)
}
function bundleTitle(b) { return locText(b && b.meta && b.meta.title, '') || (b && b.name) || '未命名插件' }
function bundleDesc(b) {
  const md = b && b.meta && b.meta.description
  if (md) { const t = locText(md, ''); if (t) return t }
  return (b && typeof b.description === 'string' && b.description) || ''
}
function bundleBadges(b) {
  const out = []
  if (b.version) out.push('<span class="ptag v">v' + esc(b.version) + '</span>')
  if (b.official) out.push('<span class="ptag off">官方</span>')
  if (b.availability === 'missing') out.push('<span class="ptag missing">未安装</span>')
  else if (b.error) out.push('<span class="ptag danger">不可用</span>')
  else if (!b.enabled) out.push('<span class="ptag muted">已停用</span>')
  return out.join('')
}
function bundleRowState(b, r) {
  if (!r || !r.entryId) return null
  const live = (S_.pluginEntries || []).find((p) => p && p.entryId === r.entryId)
  if (!live) return null
  return live
}
function bundleToggleable(b) {
  if (!b || b.readOnlyReason || b.error) return false
  if (b.availability === 'missing') return false
  if (b.availability === 'installation' && b.optional) return true
  return b.installed !== false
}
function pluginCardHtml(b) {
  const name = b.name
  const title = bundleTitle(b)
  const desc = bundleDesc(b)
  const busy = S_.pluginsBusy.has(name)
  const toggleable = bundleToggleable(b)
  const rowsN = (b.rows || []).length
  const icoCls = b.official ? ' pico-official' : (b.availability === 'profile' ? '' : ' pico-muted')
  const footBits = [name]
  if (rowsN) footBits.push(rowsN + ' 个模块')
  if (b.error) footBits.push(b.error.message || b.error.code || '加载失败')
  else if (b.readOnlyReason === 'management-required') footBits.push('由 DSH 核心管理')
  else if (b.update) footBits.push('有可用更新')
  let ctl = ''
  if (toggleable) ctl = '<button class="switch' + (b.enabled ? ' on' : '') + '" type="button" role="switch" aria-checked="' + (b.enabled ? 'true' : 'false') + '" aria-label="' + (b.enabled ? '停用' : '启用') + ' ' + esc(title) + '" data-pact="toggle" data-pname="' + esc(name) + '"' + (busy ? ' disabled' : '') + '><span class="k"></span></button>'
  else if (b.readOnlyReason === 'management-required') ctl = '<span class="plock" title="由 DSH 核心管理">' + I.lock + '</span>'
  else if (b.availability === 'missing') ctl = '<span class="plock" title="需要先在电脑端安装">' + I.lock + '</span>'
  return '<div class="pcard' + (b.enabled ? ' on' : '') + (b.error ? ' has-err' : '') + '" data-pname="' + esc(name) + '">' +
    '<button class="pcard-main" type="button" data-pact="detail" data-pname="' + esc(name) + '">' +
    '<span class="pico' + icoCls + '">' + I.plug + '</span>' +
    '<span class="pbody"><span class="ptop"><span class="ptitle">' + esc(title) + '</span>' + bundleBadges(b) + '</span>' +
    (desc ? '<span class="pdesc">' + esc(desc) + '</span>' : '') +
    '<span class="pfoot">' + esc(footBits.join(' · ')) + '</span></span></button>' + ctl + '</div>'
}
function renderPluginsPage() {
  const main = $('#main'); if (!main) return
  main.innerHTML = '<div class="page" id="pagePlugins">' +
    '<header class="pagehead"><button class="iconbtn pageback" type="button" data-pageback aria-label="返回会话列表">' + I.back + '</button><div class="ph-main"><h1>插件</h1><p>管理电脑端 DSH 的插件、随附模块与内置组件</p></div>' +
    '<button class="iconbtn" id="pgRefresh" type="button" aria-label="刷新插件" title="刷新插件">' + I.refresh + '</button></header>' +
    '<div class="pl-searchrow"><label class="search">' + I.search + '<input id="pgSearch" type="search" placeholder="搜索插件名称或描述…" autocomplete="off" enterkeyhint="search" aria-label="搜索插件"><button class="clear" id="pgSearchClear" type="button" hidden aria-label="清除搜索">' + I.x + '</button></label></div>' +
    '<div class="plugins-chips" id="pgChips"><button class="chip" data-pfilter="all" type="button">全部</button><button class="chip" data-pfilter="on" type="button">已启用</button><button class="chip" data-pfilter="off" type="button">已停用</button><span class="count" id="pgCount"></span></div>' +
    '<div class="page-scroll" id="pgScroll"><div id="pgList"></div></div></div>'
  $('#pgRefresh').addEventListener('click', () => loadPlugins(true))
  const inp = $('#pgSearch')
  inp.value = S_.pluginsQuery || ''
  $('#pgSearchClear').hidden = !S_.pluginsQuery
  inp.addEventListener('input', () => {
    S_.pluginsQuery = inp.value || ''
    $('#pgSearchClear').hidden = !S_.pluginsQuery
    paintPlugins()
  })
  $('#pgSearchClear').addEventListener('click', () => {
    S_.pluginsQuery = ''; inp.value = ''; $('#pgSearchClear').hidden = true; paintPlugins()
  })
  $('#pgChips').addEventListener('click', (e) => {
    const ch = e.target.closest('.chip'); if (!ch) return
    S_.pluginsFilter = ch.dataset.pfilter || 'all'
    paintPlugins()
  })
  const list = $('#pgList')
  list.addEventListener('click', onPluginsClick)
  paintPlugins()
  if (!S_.plugins || Date.now() - S_.pluginsAt > 15000) loadPlugins(false)
}
async function loadPlugins(manual) {
  if (S_.pluginsLoading) return
  S_.pluginsLoading = true
  S_.pluginsErr = ''
  if (S_.view === 'plugins') paintPlugins()
  try {
    const res = await Promise.all([
      rpc('pluginManager/listBundles', { options: {} }),
      rpc('pluginManager/listPlugins', {}).catch(() => []),
    ])
    const bundles = res[0], plugins = res[1]
    S_.plugins = Array.isArray(bundles) ? bundles : []
    S_.pluginEntries = Array.isArray(plugins) ? plugins : []
    S_.pluginsAt = Date.now()
    S_.pluginsErr = ''
    if (S_.view === 'plugins') paintPlugins()
    if (manual) toast('插件列表已刷新')
  } catch (e) {
    S_.pluginsErr = (e && e.message) || String(e)
    if (S_.view === 'plugins') paintPlugins()
    if (manual) toast('刷新失败：' + S_.pluginsErr)
  } finally {
    S_.pluginsLoading = false
  }
}
function pluginsGroupsHtml(items, key) {
  const openBuiltin = S_.pluginsBuiltinOpen || !!(S_.pluginsQuery && S_.pluginsQuery.trim()) || (S_.pluginsFilter && S_.pluginsFilter !== 'all')
  const profile = items.filter((b) => b.availability === 'profile')
  const optional = items.filter((b) => b.availability === 'installation' && b.optional)
  const builtin = items.filter((b) => b.availability === 'installation' && !b.optional)
  const missing = items.filter((b) => b.availability === 'missing')
  const sec = (title, hint, arr, k) => {
    if (!arr.length) return ''
    const open = k !== 'builtin' || openBuiltin
    return '<section class="pgroup" data-group="' + k + '"><div class="pgroup-head"><span class="pgroup-title">' + esc(title) + '<em>' + arr.length + '</em></span>' + (hint ? '<span class="pgroup-hint">' + esc(hint) + '</span>' : '') + (k === 'builtin' ? '<button class="pgroup-toggle" type="button" data-pact="toggle-builtin">' + (open ? '收起' : '展开') + '</button>' : '') + '</div>' + (open ? arr.map(pluginCardHtml).join('') : '') + '</section>'
  }
  return sec('已安装插件', '随你的 profile 安装', profile, 'profile') +
    sec('随附模块', 'DSH 随附，可按需启用', optional, 'optional') +
    sec('内置组件', 'DSH 核心与官方组件', builtin, 'builtin') +
    sec('可安装', '需要先在电脑端安装', missing, 'missing')
}
function paintPlugins() {
  const box = $('#pgList'); if (!box) return
  const sc = $('#pgScroll'); const keep = sc ? sc.scrollTop : 0
  const list = S_.plugins
  const filter = S_.pluginsFilter || 'all'
  $$('#pgChips .chip').forEach((ch) => ch.classList.toggle('active', ch.dataset.pfilter === filter))
  const cnt = $('#pgCount')
  if (cnt) cnt.textContent = list ? list.filter((b) => b.enabled).length + ' / ' + list.length + ' 个已启用' : ''
  if (!list) {
    if (S_.pluginsErr) box.innerHTML = '<div class="page-err"><div class="pe-ico">' + I.warn + '</div><h3>读取插件列表失败</h3><p>' + esc(S_.pluginsErr) + '</p><button class="primary-btn" id="pgRetry" type="button">' + I.refresh + '<span>重试</span></button></div>'
    else box.innerHTML = '<div class="pl-skel"><div class="sk-card"></div><div class="sk-card"></div><div class="sk-card"></div><div class="sk-card"></div></div>'
    if (sc) sc.scrollTop = keep
    return
  }
  const q = (S_.pluginsQuery || '').trim().toLowerCase()
  const hay = (b) => [b.name, bundleTitle(b), bundleDesc(b), (b.rows || []).map((r) => locText(r.meta && r.meta.title, '') + ' ' + (r.moduleName || '')).join(' ')].join(' ').toLowerCase()
  const items = list.filter((b) => {
    if (filter === 'on' && !b.enabled) return false
    if (filter === 'off' && b.enabled) return false
    if (q && !hay(b).includes(q)) return false
    return true
  })
  let html = ''
  if (S_.pluginsNotice) {
    html += '<div class="pnotice"><span class="pn-ico">' + I.info + '</span><div class="pn-main"><span>' + esc(S_.pluginsNotice) + '</span><small>部分改动需要重启 DSH 桌面端后生效</small></div><button class="pn-x" type="button" data-pact="dismiss-notice" aria-label="关闭提示">' + I.x + '</button></div>'
  }
  if (!items.length) {
    html += q || filter !== 'all'
      ? '<div class="pempty"><div class="pe-ico">' + I.search + '</div><h3>没有匹配的插件</h3><p>换个关键词或筛选条件试试。</p></div>'
      : '<div class="pempty"><div class="pe-ico">' + I.plug + '</div><h3>电脑端没有插件</h3></div>'
  } else {
    html += pluginsGroupsHtml(items, filter)
  }
  box.innerHTML = html
  if (sc) sc.scrollTop = keep
}
async function onPluginsClick(e) {
  if (e.target.closest('#pgRetry')) { loadPlugins(true); return }
  const t = e.target.closest('[data-pact]'); if (!t) return
  const act = t.dataset.pact
  if (act === 'dismiss-notice') { S_.pluginsNotice = ''; paintPlugins(); return }
  if (act === 'toggle-builtin') { S_.pluginsBuiltinOpen = !S_.pluginsBuiltinOpen; paintPlugins(); return }
  if (act === 'detail') { openPluginDetail(t.dataset.pname); return }
  if (act === 'toggle') { toggleBundle(t.dataset.pname); return }
}
function handleChangeResult(res, label, target) {
  const app = res && res.application
  if (!res || app === 'failed' || app === 'cancelled') {
    const msg = (res && res.error && res.error.message) || (app === 'cancelled' ? '操作已取消' : '操作失败')
    toast(msg); return false
  }
  if (app === 'restart-required') {
    S_.pluginsNotice = '「' + label + '」已' + (target ? '启用' : '停用') + '，需要重启 DSH 桌面端后生效'
    toast('已保存，重启 DSH 桌面端后生效')
  } else if (app === 'overridden') {
    toast('该插件由上层配置覆盖，改动未生效')
  } else {
    toast((target ? '已启用：' : '已停用：') + label)
  }
  return true
}
async function toggleBundle(name) {
  const b = (S_.plugins || []).find((x) => x.name === name)
  if (!b || S_.pluginsBusy.has(name)) return
  const target = !b.enabled
  S_.pluginsBusy.add(name)
  if (S_.view === 'plugins') paintPlugins()
  try {
    const res = await rpc('pluginManager/setBundleEnabled', { name, enabled: target })
    handleChangeResult(res, bundleTitle(b), target)
    await loadPlugins(false)
  } catch (e) {
    toast('操作失败：' + ((e && e.message) || e))
  } finally {
    S_.pluginsBusy.delete(name)
    if (S_.view === 'plugins') paintPlugins()
  }
}
function pluginDetailHtml(b) {
  const name = b.name
  const title = bundleTitle(b)
  const desc = bundleDesc(b)
  const busy = S_.pluginsBusy.has(name)
  const canToggle = bundleToggleable(b)
  const rows = b.rows || []
  const info = []
  info.push(['状态', b.error ? '不可用' : b.enabled ? '已启用' : '已停用'])
  if (b.version) info.push(['版本', b.version])
  info.push(['安装位置', b.availability === 'profile' ? 'Profile 依赖' : b.availability === 'installation' ? 'DSH 内置' : '未安装'])
  if (b.official) info.push(['来源', 'DeepSeek 官方'])
  else if (b.source) info.push(['来源', b.source])
  const reasonText = b.readOnlyReason === 'management-required' ? '由 DSH 核心管理，不能在移动端开关或移除' : (b.readOnlyReason || '')
  if (reasonText) info.push(['限制', reasonText])
  if (b.error) info.push(['错误', (b.error.code || '错误') + (b.error.message ? '：' + b.error.message : '')])
  const rowsHtml = rows.length ? '<div class="pd-sec"><h4>包含模块（' + rows.length + '）</h4><div class="pd-rows">' + rows.map((r) => {
    const live = bundleRowState(b, r)
    const rt = locText(r.meta && r.meta.title, '') || r.moduleName || r.rowId || '模块'
    const rd = locText(r.meta && r.meta.description, '')
    const rowReadonly = live && live.readOnlyReason
    const canRow = !!(r.entryId && !b.readOnlyReason && !b.error && !rowReadonly)
    const rowOn = live && live.enabled
    const diagnostic = live && live.diagnostic
    return '<div class="pd-row"><div class="pd-row-text"><span class="pd-row-lab">' + esc(rt) + '</span><span class="pd-row-mod">' + esc(r.moduleName || '') + '</span>' + (rd ? '<span class="pd-row-desc">' + esc(rd) + '</span>' : '') + (diagnostic ? '<span class="pd-row-err">' + esc(locText(diagnostic, '')) + '</span>' : '') + '</div>' + (canRow ? '<button class="switch' + (rowOn ? ' on' : '') + '" type="button" role="switch" aria-checked="' + (rowOn ? 'true' : 'false') + '" aria-label="开关模块 ' + esc(rt) + '" data-pd="row" data-entry="' + esc(r.entryId) + '"' + (busy ? ' disabled' : '') + '><span class="k"></span></button>' : '') + '</div>'
  }).join('') + '</div></div>' : ''
  const actions = []
  if (canToggle) actions.push('<button class="primary-btn' + (b.enabled ? ' danger' : '') + '" type="button" data-pd="bundle-toggle"' + (busy ? ' disabled' : '') + '>' + (b.enabled ? I.x + '<span>停用此插件</span>' : I.check + '<span>启用此插件</span>') + '</button>')
  if (b.removable && b.availability === 'profile' && !b.readOnlyReason) actions.push('<button class="ghost-btn danger" type="button" data-pd="remove"' + (busy ? ' disabled' : '') + '>' + I.trash + '<span>卸载插件</span></button>')
  const infoHtml = '<div class="pd-info">' + info.map(([k, v]) => '<div class="pd-irow"><span class="pd-ik">' + esc(k) + '</span><span class="pd-iv">' + esc(v) + '</span></div>').join('') + '</div>'
  return '<div class="sheet sheet-tall pdetail" role="dialog" aria-modal="true" aria-label="插件详情"><div class="sheet-handle"></div>' +
    '<div class="pd-head"><span class="pico' + (b.official ? ' pico-official' : '') + '">' + I.plug + '</span><div class="pd-title"><h3>' + esc(title) + '</h3><span class="pd-pkg">' + esc(name) + '</span></div></div>' +
    '<div class="pd-tags">' + bundleBadges(b) + '</div>' +
    (desc ? '<p class="sh-desc pd-desc">' + esc(desc) + '</p>' : '') +
    infoHtml + rowsHtml +
    (actions.length ? '<div class="pd-actions">' + actions.join('') + '</div>' : '') +
    '<div class="pd-sec"><h4>说明文档</h4><div id="pdDoc" class="pd-doc"><div class="pd-doc-load"><span class="spinner-big" style="width:14px;height:14px;border-width:2px;margin:0"></span>正在读取文档…</div></div></div>' +
    '<button class="ghost-btn" data-close type="button">关闭</button></div>'
}
function openPluginDetail(name) {
  const b = (S_.plugins || []).find((x) => x.name === name)
  if (!b) { toast('插件不存在'); return }
  openSheet(pluginDetailHtml(b), (root) => {
    // 文档异步加载
    const docBox = $('#pdDoc', root)
    const loadDoc = async () => {
      const cached = pluginDocs.get(name)
      if (cached) { if (docBox && document.contains(docBox)) docBox.innerHTML = cached; return }
      try {
        const d = await rpc('pluginManager/readBundleDetail', { name, language: 'zh', options: { npmFileSources: [] } })
        const html = d && d.status === 'found' && d.markdown ? '<div class="md">' + md(d.markdown) + '</div>' : '<div class="pd-doc-none">该插件没有提供详细说明文档</div>'
        pluginDocs.set(name, html)
        if (docBox && document.contains(docBox)) docBox.innerHTML = html
      } catch (e) {
        if (docBox && document.contains(docBox)) docBox.innerHTML = '<div class="pd-doc-none">读取文档失败：' + esc((e && e.message) || '未知错误') + '</div>'
      }
    }
    if (docBox) loadDoc()
    root.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-pd]'); if (!btn || btn.disabled) return
      const kind = btn.dataset.pd
      const cur = (S_.plugins || []).find((x) => x.name === name) || b
      if (kind === 'row') {
        const entryId = btn.dataset.entry
        const live = (S_.pluginEntries || []).find((p) => p.entryId === entryId)
        const target = !(live && live.enabled)
        btn.disabled = true
        try {
          const res = await rpc('pluginManager/setPluginEnabled', { id: entryId, enabled: target })
          handleChangeResult(res, locText((cur.rows || []).find((r) => r.entryId === entryId)?.meta?.title, '') || '模块', target)
          await loadPlugins(false)
          closeSheet(); openPluginDetail(name)
        } catch (err) { btn.disabled = false; toast((err && err.message) || '操作失败') }
        return
      }
      if (kind === 'bundle-toggle') {
        S_.pluginsBusy.add(name)
        try {
          const res = await rpc('pluginManager/setBundleEnabled', { name, enabled: !cur.enabled })
          handleChangeResult(res, bundleTitle(cur), !cur.enabled)
          await loadPlugins(false)
          closeSheet(); openPluginDetail(name)
        } catch (err) { toast((err && err.message) || '操作失败') }
        finally { S_.pluginsBusy.delete(name) }
        return
      }
      if (kind === 'remove') { openRemoveConfirm(name); return }
    })
  })
}
function openRemoveConfirm(name) {
  const b = (S_.plugins || []).find((x) => x.name === name)
  const label = b ? bundleTitle(b) : name
  openSheet('<div class="sheet" role="dialog" aria-modal="true" aria-label="卸载插件"><div class="sheet-handle"></div><h3>卸载插件</h3><p class="sh-sub">确定要从电脑端 profile 移除「' + esc(label) + '」吗？卸载操作会修改电脑端 DSH 的插件配置。</p><button class="primary-btn danger" id="pdRemoveGo" type="button">' + I.trash + '<span>确认卸载</span></button><button class="ghost-btn" data-close type="button">取消</button></div>', (root) => {
    const btn = $('#pdRemoveGo', root)
    btn.addEventListener('click', async () => {
      if (btn.disabled) return
      btn.disabled = true; btn.innerHTML = I.trash + '<span>正在卸载…</span>'
      try {
        const res = await rpc('pluginManager/removeBundle', { name })
        const ok = handleChangeResult(res, label, false)
        closeSheet()
        await loadPlugins(false)
        if (ok) S_.pluginsNotice = '「' + label + '」已卸载' + (res.application === 'restart-required' ? '，需要重启 DSH 桌面端后生效' : '')
      } catch (err) { btn.disabled = false; btn.innerHTML = I.trash + '<span>确认卸载</span>'; toast((err && err.message) || '卸载失败') }
    })
  })
}
const pluginDocs = new Map()

/* ───────────────────────── 路由 / 返回 ───────────────────────── */
function goBack() {
  if (S_.hashPushed && location.hash) { history.back(); return }
  try { history.replaceState(null, '', location.pathname + location.search) } catch (e) {}
  goList()
}
function onHash() {
  if (!S_.started) return
  const m = location.hash.match(/^#s\/(.+)$/)
  const id = m ? decodeURIComponent(m[1]) : ''
  if (id) {
    if (!S_.chat || S_.chat.id !== id) openSession(id, { fromHash: true })
  } else {
    S_.hashPushed = false
    if (S_.chat) goList()
  }
}

/* ───────────────────────── 启动 ───────────────────────── */
function registerSW() {
  try {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/dsh-mobile/sw.js', { scope: '/' }).catch(() => {})
  } catch (e) {}
}
function bindInstallEvents() {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S_.deferredInstall = e; renderInstallBar() })
  window.addEventListener('appinstalled', () => {
    S_.deferredInstall = null
    try { localStorage.setItem('dshm_m_install_dismissed', String(Date.now())) } catch (e) {}
    renderInstallBar(); toast('已安装到主屏幕')
  })
}
/* iOS 26 standalone 的 100dvh 不含底部安全区，会把输入框顶高一截；
   用 visualViewport / innerHeight 算真实可视高度写入 --app-h（键盘弹出时也跟随收缩） */
let _vvFullH = 0
function syncAppHeight() {
  try {
    const vv = window.visualViewport
    const h = Math.round((vv && vv.height) || window.innerHeight || 0)
    const top = Math.max(0, Math.round((vv && vv.offsetTop) || 0))
    /* 键盘判定：与“键盘收起时的基准高度”比较（iOS PWA 下 window.innerHeight 也可能随键盘一起变小） */
    if (h > _vvFullH) _vvFullH = h
    const kb = !!(h && _vvFullH && (_vvFullH - h) > 120)
    if (h > 0) document.documentElement.style.setProperty('--app-h', h + 'px')
    document.documentElement.style.setProperty('--app-top', top + 'px')
    document.documentElement.classList.toggle('kb-open', kb)
  } catch (e) {}
}
function keepAppPinned() {
  syncAppHeight()
  if (S_.chat && S_.chat.atBottom && S_.view === 'chat') scrollBottom()
}
function watchViewport() {
  const stable = () => { try { window.scrollTo(0, 0) } catch (e) {} keepAppPinned() }
  document.addEventListener('focusin', (e) => {
    const t = e.target
    if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) { setTimeout(stable, 60); setTimeout(stable, 320) }
  })
  document.addEventListener('focusout', () => { setTimeout(syncAppHeight, 80); setTimeout(syncAppHeight, 360) })
  window.addEventListener('scroll', () => { if (window.scrollY || document.documentElement.scrollTop) { try { window.scrollTo(0, 0) } catch (e) {} } syncAppHeight() }, { passive: true })
}
async function start() {
  syncAppHeight()
  watchViewport()
  window.addEventListener('resize', keepAppPinned)
  window.addEventListener('orientationchange', () => { _vvFullH = 0; setTimeout(syncAppHeight, 120); setTimeout(keepAppPinned, 400) })
  try { if (window.visualViewport) { window.visualViewport.addEventListener('resize', keepAppPinned); window.visualViewport.addEventListener('scroll', syncAppHeight) } } catch (e) {}
  Theme.apply()
  renderShell()
  renderInstallBar()
  try { if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => Theme.apply()) } catch (e) {}
  registerSW()
  bindInstallEvents()
  const st = await fetchState()
  if (!st || !st.ok) {
    if (!navigator.onLine) renderFatal('网络已断开', '请检查网络连接，或确认设备仍能通过 Tailscale 访问电脑。', '重新连接', () => location.reload())
    else renderFatal('无法连接电脑上的 DSH', '请确认电脑上的 DeepSeek Harness 正在运行，并已开启「手机远程访问」。', '重试', () => location.reload())
    return
  }
  const status = st.device ? st.device.status : ''
  if (status !== 'approved') { location.replace('/dsh-mobile/gate.html'); return }
  S_.started = true
  setConn(true, '已连接电脑')
  ensureModels().catch(() => {})
  ensurePerms().catch(() => {})
  ensureSpeech().catch(() => {})
  window.addEventListener('hashchange', onHash)
  window.addEventListener('online', () => { refreshAll(); if (S_.chat) refreshState(S_.chat) })
  window.addEventListener('offline', () => setConn(false, '网络已断开'))
  await refreshAll()
  onHash()
  if (!location.hash && S_.view === 'list') setView('list')
  setInterval(() => { if (S_.started && S_.view === 'list' && document.visibilityState === 'visible') refreshAll() }, 4000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S_.started) { syncAppHeight(); refreshAll(); if (S_.chat) refreshState(S_.chat) }
  })
}

start().catch((e) => {
  console.error(e)
  renderFatal('界面加载失败', String((e && e.message) || e), '重新加载', () => location.reload())
})
