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
}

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
  if (res.status === 401 || res.status === 403 || (res.redirected && !json) || (ct.indexOf('application/json') < 0 && !json)) {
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
    minRawSeq: Infinity, hasMore: false, loadingOlder: false,
    loaded: false, error: '',
    running: false, state: null,
    conn: 'connecting', retry: 0, retryTimer: 0, stateTimer: 0, pollTimer: 0,
    stream: null, live: emptyLive(), liveTimer: 0,
    atBottom: true, sending: false,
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
  clearTimeout(c.retryTimer); clearTimeout(c.stateTimer); clearTimeout(c.liveTimer)
  if (c.pollTimer) { clearInterval(c.pollTimer); c.pollTimer = 0 }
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
    <div class="cin">
      <textarea id="composerInput" rows="1" placeholder="发消息给 DSH…" enterkeyhint="send" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="输入消息"></textarea>
      <button class="round stopbtn" id="stopBtn" type="button" hidden aria-label="停止生成" title="停止生成">${I.stop}</button>
      <button class="round sendbtn" id="sendBtn" type="button" disabled aria-label="发送消息">${I.send}</button>
    </div>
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
  updateChatHeader(c)
  updateComposer(c)
  updateOlder(c)
  renderChatBody(c)
  c.pollTimer = setInterval(() => { if (S_.chat === c && S_.view === 'chat' && document.visibilityState === 'visible' && c.loaded) refreshState(c) }, 6000)
}

function onMainClick(e) {
  const c = S_.chat; if (!c) return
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
  const send = $('#sendBtn'); if (send) send.disabled = !hasText || c.sending
  const stop = $('#stopBtn'); if (stop) stop.hidden = !c.running
  ta.placeholder = c.running ? '回复进行中，输入会排队…' : '发消息给 DSH…'
  updatePendingNote(c)
}
function updatePendingNote(c) {
  const note = $('#pendingNote'); if (!note || S_.chat !== c) return
  const pi = (c.state && c.state.pendingInput) || []
  if (!pi.length) { note.hidden = true; note.innerHTML = ''; return }
  note.hidden = false
  note.innerHTML = I.warn + '<span>会话正在等待确认（' + pi.map(esc).join(' / ') + '），请到电脑端处理。</span>'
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
    return Object.assign(base, {
      text: content.filter(x => x && x.type === 'text').map(x => x.text || '').join('\n'),
      images: content.filter(x => x && x.type === 'image').length,
      rpcId: d.source && d.source.rpcId,
    })
  }
  if (t === 'assistant/message') {
    const msg = d.message || {}
    const blocks = Array.isArray(msg.content) ? msg.content : []
    const reasoning = blocks.filter(b => b && b.type === 'reasoning').map(b => b.text || '').join('\n\n')
    const text = blocks.filter(b => b && b.type === 'text').map(b => b.text || '').join('\n\n')
    if (!reasoning && !text) return null
    return Object.assign(base, { reasoning, text, turn: d.turn, step: d.step })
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
  const n = normalizeEvent(raw)
  if (!n) return null
  c.records.push(n)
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
  if (n.type === 'turn/end') { c.running = false; updateComposer(c); updateChatHeader(c); scheduleState(c, 250) }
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
      return `<div class="msg user"><div class="bubble">${esc(n.text)}${n.images ? `<div class="imgs"><span class="imgchip">🖼 图片 ×${n.images}</span></div>` : ''}</div></div>`
    case 'assistant/message': return assistantHtml(n)
    case 'tool/call': return toolCardHtml(n, c.results && c.results.get(n.callId))
    case 'tool/result': return resultOnlyHtml(n)
    case 'turn/end':
      if (n.reason && n.reason !== 'completed') return `<div class="turn-note">${n.reason === 'aborted' || n.reason === 'cancelled' ? '已停止' : '本轮未完成'}${n.errMsg ? ' · ' + esc(n.errMsg) : ''}</div>`
      return ''
    default: return ''
  }
}

/* ───────────────────────── 输入 / 操作 ───────────────────────── */
async function sendPrompt() {
  const c = S_.chat; if (!c || !c.loaded) return
  const ta = $('#composerInput'); if (!ta) return
  const text = ta.value.trim(); if (!text || c.sending) return
  c.sending = true; updateComposer(c)
  const wasRunning = c.running
  try {
    await rpc('session/prompt', { request: { requestId: uuid(), sessionId: c.id, mode: 'queue', content: [{ type: 'text', text }], clientTimeZone: tzName() } })
    if (S_.chat !== c) return
    ta.value = ''; autoGrow(ta)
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
