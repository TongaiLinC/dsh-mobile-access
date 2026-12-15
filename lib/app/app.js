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
  cycle() { const order = ['auto', 'light', 'dark']; const cur = order.indexOf(Theme.get()); Theme.set(order[(cur + 1) % order.length]); toast('主题：' + { auto: '跟随系统', light: '浅色', dark: '深色' }[Theme.get()]) },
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
      <div class="searchrow">
        <label class="search">${I.search}<input id="searchInput" type="search" placeholder="搜索会话或消息…" autocomplete="off" enterkeyhint="search" aria-label="搜索会话"><button class="clear" id="searchClear" type="button" hidden aria-label="清除搜索">${I.x}</button></label>
      </div>
      <div class="chiprow" id="chipRow">
        <button class="chip active" data-filter="all" type="button">全部</button>
        <button class="chip" data-filter="running" type="button">运行中</button>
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
  Theme.apply()
}

function wireShell() {
  $('#refreshBtn').addEventListener('click', () => { refreshAll(); })
  $('#themeBtn').addEventListener('click', () => Theme.cycle())
  $('#searchInput').addEventListener('input', onSearchInput)
  $('#searchClear').addEventListener('click', () => { S_.query = ''; $('#searchInput').value = ''; $('#searchClear').hidden = true; S_.snippets = new Map(); S_.searchSeq++; renderSessionList() })
  $('#chipRow').addEventListener('click', (e) => {
    const ch = e.target.closest('.chip'); if (!ch) return
    S_.filter = ch.dataset.filter || 'all'
    renderSessionList()
  })
  $('#fabNew').addEventListener('click', openNewSheet)
  $('#sessionList').addEventListener('click', (e) => {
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
}
function goList() {
  if (S_.chat) closeChatStream(S_.chat)
  S_.chat = null
  setView('list')
  renderPlaceholder()
  renderSessionList()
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
    }).catch(() => {}).finally(() => {
      S_.activeTitles--
      S_.inflight.delete(s.sessionId)
      pumpTitles()
    })
  }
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

function sessionRowHtml(s) {
  const title = titleOf(s)
  const folder = baseName(s.cwd || '')
  const snippet = S_.snippets.get(s.sessionId) || ''
  const active = !!(S_.chat && S_.chat.id === s.sessionId)
  return `<button class="session${s.running ? ' running' : ''}${active ? ' active' : ''}" type="button" data-id="${esc(s.sessionId)}">
    <span class="s-avatar">${s.running ? I.chat : I.chatOutline}</span>
    <span class="s-main">
      <span class="s-title${title ? '' : ' ph'}">${esc(title || (s.blank ? '新会话' : '未命名会话'))}</span>
      ${snippet ? `<span class="snippet">${esc(snippet)}</span>` : ''}
      <span class="s-meta">${s.running ? `<span class="run-badge"><i></i>运行中</span><span class="sep">·</span>` : ''}<span>${esc(relTime(s.updatedAt))}</span>${folder ? `<span class="sep">·</span><span class="cwd">${esc(folder)}</span>` : ''}</span>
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
  $$('#chipRow .chip').forEach(ch => ch.classList.toggle('active', ch.dataset.filter === S_.filter))
  if (!S_.sessionsAt) { if (!box.innerHTML) box.innerHTML = `<div class="list-empty"><div class="spinner-big" style="margin:24px auto"></div><p>正在读取电脑上的会话…</p></div>`; return }
  if (!list.length) {
    box.innerHTML = q
      ? `<div class="list-empty"><div class="em-ico">${I.search}</div><h3>没有找到相关会话</h3><p>换个关键词试试，搜索会同时匹配标题、目录和消息内容。</p></div>`
      : S_.filter === 'running'
        ? `<div class="list-empty"><div class="em-ico">${I.chat}</div><h3>当前没有运行中的会话</h3><p>切回「全部」查看所有会话。</p></div>`
        : `<div class="list-empty"><div class="em-ico">${I.chat}</div><h3>还没有会话</h3><p>点右下角「＋」开始第一次对话</p></div>`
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
    let html = ''
    for (let gi = 0; gi < 4; gi++) {
      if (!groups[gi].length) continue
      html += `<div class="section-label">${labels[gi]}</div>`
      for (const s of groups[gi]) html += sessionRowHtml(s)
    }
    box.innerHTML = html
  }
  if (lw) lw.scrollTop = keepScroll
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
    attachments: [], recording: null,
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
  updateChatHeader(c)
  updateComposer(c)
  updateOlder(c)
  renderChatBody(c)
  renderAttachRail(c); renderRecBar(c); hydrateImages(c)
  c.pollTimer = setInterval(() => { if (S_.chat === c && S_.view === 'chat' && document.visibilityState === 'visible' && c.loaded) refreshState(c) }, 6000)
}

function onMainClick(e) {
  const c = S_.chat; if (!c) return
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
function modelDisplay(c) {
  const sel = selectOf(c)
  if (!sel) return { title: '模型', sub: '', group: null, def: null, sel: null }
  let group = null, def = null
  const groups = (S_.models && S_.models.groups) || []
  for (const g of groups) {
    if (g.id === sel.provider) { group = g; def = (g.models || []).find(m => m.id === sel.model) || null; break }
  }
  let effortName = sel.reasoningEffort || ''
  if (def && def.reasoning && Array.isArray(def.reasoning.efforts)) {
    const e = def.reasoning.efforts.find(x => x.id === effortName)
    if (e) effortName = e.name
  }
  const name = def ? def.name : sel.model
  return { title: name, sub: effortName ? ' · ' + effortName : '', group, def, sel }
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
    if (t) t.textContent = d.title + d.sub
    mc.title = (d.group ? d.group.name + ' · ' : '') + (d.sel ? d.sel.provider + '/' + d.sel.model + (d.sel.reasoningEffort ? ' · ' + d.sel.reasoningEffort : '') : '选择模型')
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
  if (n.type === 'turn/start') { c.running = true; updateComposer(c); updateChatHeader(c) }
  if (n.type === 'turn/end') { c.running = false; updateComposer(c); updateChatHeader(c); scheduleState(c, 250); scheduleProjections(c, 500) }
  if (n.type === 'assistant/message') scheduleProjections(c, 400)
  if (n.type === 'session/title' && n.title) { c.title = n.title; titleCacheSet(c.id, n.title); updateChatHeader(c); updateTitleDOM(c.id, n.title) }
  if (!c.loaded) return
  if (n.type === 'user/message' || n.type === 'assistant/message') scheduleState(c, 350)
  if (n.type === 'tool/result') { applyToolResult(c, n); return }
  appendRecordEl(c, n)
}
function appendRecordEl(c, n) {
  const near = isAtBottom()
  const html = n.type === 'tool/result' ? resultOnlyHtml(n) : renderEventHtml(c, n)
  if (!html) return
  const list = $('#msgList')
  if (list && S_.chat === c) list.insertAdjacentHTML('beforeend', html)
  hydrateImages(c)
  if (near) scrollBottom()
}
function applyToolResult(c, n) {
  if (S_.chat !== c) return
  const card = document.querySelector(`details.tool[data-call="${cssId(n.callId)}"]`)
  if (card) {
    card.classList.remove('running'); card.classList.add(n.isError ? 'err' : 'done')
    const st = card.querySelector('.tool-state'); if (st) st.textContent = n.isError ? '失败' : '完成'
    const body = card.querySelector('.tool-body'); if (body) body.insertAdjacentHTML('beforeend', toolResultHtml(n))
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
    scheduleLive(c)
  } else if (f.type === 'chunk') {
    if (!c.live.active) { c.live = emptyLive(); c.live.active = true; c.live.attemptId = f.attemptId || '' }
    applyChunk(c.live, f.chunk)
    scheduleLive(c)
  } else if (f.type === 'end') {
    c.live.active = false
    scheduleLive(c)
  }
}
function clearLive(c) { c.live = emptyLive(); renderLive(c) }
function scheduleLive(c) {
  if (c.liveTimer) return
  c.liveTimer = setTimeout(() => { c.liveTimer = 0; if (S_.chat === c) renderLive(c) }, 60)
}
function renderLive(c) {
  if (S_.chat !== c) return
  const box = $('#liveBox'); if (!box) return
  const L = c.live
  if (!L || (!L.active && !L.text && !L.reasoning && !L.tools.length)) { if (box.innerHTML) box.innerHTML = ''; return }
  const near = isAtBottom()
  if (!L.text && !L.reasoning && !L.tools.length) {
    box.innerHTML = `<div class="msg assistant live"><div class="thinking-line"><i class="live-dot"></i><span>正在思考…</span></div></div>`
  } else {
    let h = '<div class="msg assistant live">'
    if (L.reasoning) h += `<details class="reason"${L.active && !L.text ? ' open' : ''}><summary>${I.brain}<span>${L.active ? '正在思考…' : '思考过程'}</span></summary><div class="reason-body md">${md(tailText(L.reasoning, 3200))}</div></details>`
    if (L.text) h += `<div class="md">${md(L.text)}</div>`
    for (const t of L.tools) {
      h += `<details class="tool running" open><summary><span class="tool-ico">${toolIcon(t.name)}</span><span class="tool-name">${esc(t.name || '工具')}</span><span class="tool-brief">${esc(tailText((t.args || '').replace(/\s+/g, ' '), 60))}</span><span class="tool-state">生成参数</span><span class="tool-chev"></span></summary><div class="tool-body"><div class="tool-label">参数</div><pre class="tool-args">${esc(tailText(t.args || '…', 3000))}</pre></div></details>`
    }
    if (L.active) h += '<div class="typing"><i></i><i></i><i></i></div>'
    h += '</div>'
    box.innerHTML = h
  }
  if (near) scrollBottom()
}
function tailText(s, n) { s = String(s || ''); return s.length > n ? '…' + s.slice(s.length - n) : s }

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
      if (S_.chat === c) { updateComposer(c); updateChatHeader(c) }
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
  for (const n of c.records) {
    if (n.type === 'tool/result') continue
    html += renderEventHtml(c, n)
  }
  list.innerHTML = html || welcomeHtml(c)
  hydrateImages(c)
}
function welcomeHtml(c) {
  const folder = c.header && c.header.cwd ? baseName(c.header.cwd) : ''
  const sugs = ['帮我看看当前项目的结构和最近改动', '整理一下这个目录里需要注意的问题', '写一个脚本来自动化我常做的事']
  return `<div class="welcome"><img src="/dsh-mobile/assets/icon-192.png" alt="" width="52" height="52"><h3>${folder ? esc(folder) : '新会话'}</h3><p>向 DSH 发送第一条消息开始对话</p></div>
  <div class="suggest"><h4>可以试试</h4><div class="sug-list">${sugs.map(s => `<button class="sug" type="button" data-sug="${esc(s)}">${I.spark}<span>${esc(s)}</span></button>`).join('')}</div></div>`
}
function assistantHtml(n) {
  let h = '<div class="msg assistant">'
  if (n.reasoning) h += `<details class="reason"><summary>${I.brain}<span>思考过程</span></summary><div class="reason-body md">${md(n.reasoning)}</div></details>`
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
    case 'assistant/message': return assistantHtml(n)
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
  try {
    await rpc('session/prompt', { request: { requestId: uuid(), sessionId: c.id, mode: 'queue', content, clientTimeZone: tzName() } })
    if (S_.chat !== c) return
    ta.value = ''; autoGrow(ta)
    for (const a of ready) { try { if (a.preview) URL.revokeObjectURL(a.preview) } catch (e) {} }
    c.attachments = []
    renderAttachRail(c)
    c.running = true; c.atBottom = true
    updateComposer(c); updateChatHeader(c)
    scheduleState(c, 700)
    if (wasRunning) toast('已加入等待队列')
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

function openChatMenu() {
  const c = S_.chat; if (!c) return
  openSheet(`<div class="sheet" role="dialog" aria-modal="true" aria-label="会话操作">
    <div class="sheet-handle"></div>
    <button class="sheet-item" data-act="rename" type="button">${I.edit}<span class="si-main">重命名会话</span></button>
    <button class="sheet-item" data-act="stats" type="button">${I.chart}<span class="si-main">会话信息与统计</span></button>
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
      if (act === 'rename') { closeSheet(); openRenameSheet(c); return }
      if (act === 'stats') { closeSheet(); openStatsSheet(c); return }
      if (act === 'copyid') { copyText(c.id); closeSheet(); return }
      if (act === 'desktop') { window.open('/?desktop=1', '_blank', 'noopener'); closeSheet(); return }
      if (act === 'reload') { closeSheet(); reloadChat(c); return }
    })
  })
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
  try { S_.speech = await rpc('speech/catalog'); S_.speechAt = now } catch (e) { if (!S_.speech) throw e }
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
  try { S_.models = await rpc('models/catalog'); S_.modelsAt = now } catch (e) { if (!S_.models) throw e }
  return S_.models
}
async function ensurePerms(force) {
  const now = Date.now()
  if (!force && S_.perms && now - S_.permsAt < 30000) return S_.perms
  try { S_.perms = await rpc('permissionPresets/catalog'); S_.permsAt = now } catch (e) { if (!S_.perms) throw e }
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
    }
  } catch (e) {}
}
function scheduleProjections(c, ms) {
  if (!c || c.closed || S_.chat !== c) return
  if (c.projTimer) return
  c.projTimer = setTimeout(() => { c.projTimer = 0; refreshProjections(c) }, ms == null ? 250 : ms)
}
function openModelsSheet(c) {
  let step = 'list'
  let chosen = null
  let loading = !S_.models
  const sel0 = selectOf(c) || {}
  let cur = { provider: sel0.provider || '', model: sel0.model || '', effort: sel0.reasoningEffort || '' }
  const renderHtml = () => {
    if (loading) return '<div class="sheet" role="dialog" aria-modal="true" aria-label="选择模型"><div class="sheet-handle"></div><h3>选择模型</h3><div class="sh-empty"><span class="spinner-big" style="width:16px;height:16px;border-width:2px;margin:0"></span>正在加载模型列表…</div><button class="ghost-btn" data-close type="button">关闭</button></div>'
    if (!S_.models) return '<div class="sheet" role="dialog" aria-modal="true" aria-label="选择模型"><div class="sheet-handle"></div><h3>选择模型</h3><div class="sh-empty">模型列表加载失败，请稍后重试。</div><button class="ghost-btn" data-close type="button">关闭</button></div>'
    if (step === 'effort' && chosen) {
      const def = chosen.def
      const efforts = (def && def.reasoning && def.reasoning.efforts) || []
      const eff = chosen.effort || (def && def.reasoning && def.reasoning.defaultEffort) || (efforts[0] && efforts[0].id) || ''
      chosen.effort = eff
      const desc = (efforts.find(e => e.id === eff) || {}).description || ''
      return '<div class="sheet" role="dialog" aria-modal="true" aria-label="推理强度"><div class="sheet-handle"></div>' +
        '<button class="sheet-back" data-back type="button">' + I.back + '<span>' + esc(chosen.providerName) + ' · ' + esc(def.name || chosen.model) + '</span></button>' +
        '<h3>推理强度</h3><p class="sh-sub">模型会按所选强度进行思考，关闭则直接回答。</p>' +
        '<div class="efforts">' + efforts.map(e => '<button class="effort' + (e.id === eff ? ' sel' : '') + '" type="button" data-effort="' + esc(e.id) + '"><span class="eff-name">' + esc(e.name || e.id) + '</span>' + (e.id === eff ? '<span class="eff-check">' + I.check + '</span>' : '') + '</button>').join('') + '</div>' +
        (desc ? '<p class="sh-desc">' + esc(desc) + '</p>' : '') +
        '<button class="primary-btn" id="effortGo" type="button">' + I.check + '<span>使用这个模型</span></button>' +
        '<button class="ghost-btn" data-back type="button">返回模型列表</button></div>'
    }
    const groups = S_.models.groups || []
    const fails = S_.models.failures || []
    const list = groups.map(g => '<div class="mgroup"><div class="mgroup-head">' + esc(g.name || g.id) + '</div><div class="mgroup-list">' + (g.models || []).map(m => {
      const on = cur.provider === g.id && cur.model === m.id
      return '<button class="mitem' + (on ? ' sel' : '') + '" type="button" data-provider="' + esc(g.id) + '" data-model="' + esc(m.id) + '"><span class="mi-main"><span class="mi-name">' + esc(m.name || m.id) + (m.badge ? ' <span class="mi-badge">' + esc(m.badge) + '</span>' : '') + '</span>' + (m.description ? '<span class="mi-desc">' + esc(m.description) + '</span>' : '') + '</span><span class="d-check">' + I.check + '</span></button>'
    }).join('') + '</div></div>').join('')
    const failHtml = fails.length ? '<div class="mgroup"><div class="mgroup-head">不可用的提供商</div>' + fails.map(f => '<div class="mitem disabled"><span class="mi-main"><span class="mi-name">' + esc(f.name || f.id) + '</span><span class="mi-desc">' + esc(f.message || '') + '</span></span></div>').join('') + '</div>' : ''
    return '<div class="sheet sheet-tall" role="dialog" aria-modal="true" aria-label="选择模型"><div class="sheet-handle"></div><h3>选择模型</h3><p class="sh-sub">新选择会从下一条消息开始生效。</p><div class="msheet">' + (groups.length ? list : '<div class="sh-empty">还没有可用的模型</div>') + failHtml + '</div><button class="ghost-btn" data-close type="button">取消</button></div>'
  }
  const paint = () => { const ex = $('.sheet-backdrop'); if (ex) ex.innerHTML = renderHtml() }
  const apply = async (root) => {
    if (!chosen || chosen.busy) return
    chosen.busy = true
    try {
      const req = { sessionId: c.id, provider: chosen.provider, model: chosen.model }
      const efforts = (chosen.def && chosen.def.reasoning && chosen.def.reasoning.efforts) || []
      if (efforts.length) req.reasoningEffort = chosen.effort || undefined
      const v = await rpc('session/selectModel', { request: req })
      const sel = (v && v.selected) || { provider: req.provider, model: req.model, reasoningEffort: req.reasoningEffort }
      const ms = proj(c, 'modelSelection') || {}
      c.projections = Object.assign({}, c.projections || {}, { modelSelection: Object.assign({}, ms, { next: sel }) })
      cur = { provider: sel.provider || req.provider, model: sel.model || req.model, effort: sel.reasoningEffort || '' }
      updateChatParams(c)
      closeSheet(); toast('已切换模型：' + (chosen.def.name || chosen.model))
      scheduleProjections(c, 600)
    } catch (e) { chosen.busy = false; toast((e && e.message) || '切换模型失败') }
  }
  openSheet(renderHtml(), (root) => {
    root.addEventListener('click', async (e) => {
      if (e.target.closest('[data-back]')) { step = 'list'; paint(); return }
      const mi = e.target.closest('.mitem[data-model]')
      if (mi) {
        const provider = mi.dataset.provider, model = mi.dataset.model
        let group = null, def = null
        for (const g of (S_.models && S_.models.groups) || []) if (g.id === provider) { group = g; def = (g.models || []).find(m => m.id === model) || null; break }
        if (!def) return
        const efforts = (def.reasoning && def.reasoning.efforts) || []
        chosen = { provider, model, providerName: (group && (group.name || group.id)) || provider, def, effort: (def.reasoning && def.reasoning.defaultEffort) || (efforts[0] && efforts[0].id) || '', busy: false }
        if (efforts.length) { step = 'effort'; paint(); return }
        await apply(root)
        return
      }
      const ef = e.target.closest('.effort[data-effort]')
      if (ef) { chosen.effort = ef.dataset.effort; paint(); return }
      if (e.target.closest('#effortGo')) { await apply(root); return }
    })
    if (loading) {
      ensureModels(true).then(() => { loading = false; paint() }).catch(() => { loading = false; paint() })
    }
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
async function start() {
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
  if (!location.hash) setView('list')
  setInterval(() => { if (S_.started && S_.view === 'list' && document.visibilityState === 'visible') refreshAll() }, 15000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S_.started) { refreshAll(); if (S_.chat) refreshState(S_.chat) }
  })
}

start().catch((e) => {
  console.error(e)
  renderFatal('界面加载失败', String((e && e.message) || e), '重新加载', () => location.reload())
})
