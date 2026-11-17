/* dsh-mobile-access client module — entry for the DSH 0.2.x web/desktop shell.
 *
 * The host half (lib/index.js) injects a boot script into the HTTP index page, which
 * is how the browser Web UI gets its 📱 panel. Since DSH 0.2.2 the Desktop window
 * boots from `dsh-app://app/` with a bundled frontend, so that injection never runs
 * there. This client module is the desktop-shell counterpart: it registers a
 * "手机远程访问" page in the left sidebar's global panel list, a matching
 * settings section, and talks to the same /dsh-mobile/api host endpoints.
 */
window.__ModuleLoader__.load({
  id: 'dsh-mobile-access',
  factory: (require) => {
    const React = require('react')

    /* QR encoder — same implementation as the host boot runtime (kept self-contained). */
    var dshmQR = (function () {
      var CAP = [19, 34, 55, 80, 108, 136]
      var ECC = [7, 10, 15, 20, 26, 18]
      var ALIGN = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]]
      var exp = new Array(512)
      var log = new Array(256)
      ;(function () {
        var x = 1
        for (var i = 0; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D }
        for (var i = 255; i < 512; i++) exp[i] = exp[i - 255]
      })()
      function mul(a, b) { return a === 0 || b === 0 ? 0 : exp[log[a] + log[b]] }
      function rsGen(degree) {
        var g = [1]
        for (var i = 0; i < degree; i++) {
          var next = new Array(g.length + 1)
          for (var j = 0; j < next.length; j++) next[j] = 0
          for (var j = 0; j < g.length; j++) {
            next[j] = next[j] ^ mul(g[j], 1)
            next[j + 1] = next[j + 1] ^ mul(g[j], exp[i])
          }
          g = next
        }
        return g
      }
      function rsEncode(data, degree) {
        var gen = rsGen(degree)
        var rem = new Array(degree)
        for (var i = 0; i < degree; i++) rem[i] = 0
        for (var i = 0; i < data.length; i++) {
          var factor = data[i] ^ rem[0]
          for (var j = 0; j < degree - 1; j++) rem[j] = rem[j + 1]
          rem[degree - 1] = 0
          if (factor !== 0) for (var j = 0; j < degree; j++) rem[j] = rem[j] ^ mul(gen[j + 1], factor)
        }
        return rem
      }
      function bch15(d) {
        var g = 0x537
        var msg = d << 10
        var rem = msg
        for (var i = 14; i >= 10; i--) if (rem & (1 << i)) rem = rem ^ (g << (i - 10))
        return (msg | rem) ^ 0x5412
      }
      function maskFn(mask, r, c) {
        switch (mask) {
          case 0: return (r + c) % 2 === 0
          case 1: return r % 2 === 0
          case 2: return c % 3 === 0
          case 3: return (r + c) % 3 === 0
          case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0
          case 5: return ((r * c) % 2 + (r * c) % 3) === 0
          case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0
          case 7: return (((r + c) % 2 + (r * c) % 3) % 2) === 0
        }
        return false
      }
      function baseMatrix(version) {
        var size = 17 + version * 4
        var m = []
        var isFunc = []
        for (var r = 0; r < size; r++) {
          m.push(new Array(size))
          isFunc.push(new Array(size))
          for (var c = 0; c < size; c++) { m[r][c] = -1; isFunc[r][c] = false }
        }
        function set(r, c, v, f) { m[r][c] = v; if (f) isFunc[r][c] = true }
        function finder(r0, c0) {
          for (var r = -1; r < 8; r++) for (var c = -1; c < 8; c++) {
            var rr = r0 + r, cc = c0 + c
            if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue
            var inner = r >= 0 && r < 7 && c >= 0 && c < 7
            var dark = inner && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4))
            set(rr, cc, dark ? 1 : 0, true)
          }
        }
        finder(0, 0)
        finder(0, size - 7)
        finder(size - 7, 0)
        for (var i = 8; i < size - 8; i++) { set(i, 6, i % 2 === 0 ? 1 : 0, true); set(6, i, i % 2 === 0 ? 1 : 0, true) }
        var pos = ALIGN[version - 1]
        for (var a = 0; a < pos.length; a++) for (var b = 0; b < pos.length; b++) {
          var r0 = pos[a], c0 = pos[b]
          if (m[r0][c0] !== -1) continue
          for (var dr = -2; dr <= 2; dr++) for (var dc = -2; dc <= 2; dc++) {
            set(r0 + dr, c0 + dc, (Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0)) ? 1 : 0, true)
          }
        }
        set(size - 8, 8, 1, true)
        var fmt = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
          [8, size - 1], [8, size - 2], [8, size - 3], [8, size - 4], [8, size - 5], [8, size - 6], [8, size - 7], [8, size - 8],
          [size - 8, 8], [size - 7, 8], [size - 6, 8], [size - 5, 8], [size - 4, 8], [size - 3, 8], [size - 2, 8], [size - 1, 8]]
        for (var i = 0; i < fmt.length; i++) set(fmt[i][0], fmt[i][1], 0, true)
        return { m: m, isFunc: isFunc, size: size }
      }
      function placeData(m, size, bits) {
        var bi = 0
        var upward = true
        for (var col = size - 1; col > 0; col -= 2) {
          if (col === 6) col = col - 1
          for (var i = 0; i < size; i++) {
            var row = upward ? size - 1 - i : i
            for (var k = 0; k < 2; k++) {
              var c = col - k
              if (m[row][c] === -1) { m[row][c] = bi < bits.length ? bits[bi] : 0; bi++ }
            }
          }
          upward = !upward
        }
      }
      function placeFormat(m, size, bits) {
        var topLeft = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]]
        var topRight = [[8, size - 1], [8, size - 2], [8, size - 3], [8, size - 4], [8, size - 5], [8, size - 6], [8, size - 7], [8, size - 8]]
        var bottomLeft = [[size - 8, 8], [size - 7, 8], [size - 6, 8], [size - 5, 8], [size - 4, 8], [size - 3, 8], [size - 2, 8], [size - 1, 8]]
        for (var i = 0; i < 15; i++) m[topLeft[i][0]][topLeft[i][1]] = (bits >> (14 - i)) & 1
        for (var i = 0; i < 8; i++) m[topRight[i][0]][topRight[i][1]] = (bits >> (7 - i)) & 1
        for (var i = 0; i < 8; i++) m[bottomLeft[i][0]][bottomLeft[i][1]] = (bits >> (7 + i)) & 1
      }
      function penalty(m, size) {
        var score = 0
        for (var r = 0; r < size; r++) {
          var run = 1
          for (var c = 1; c <= size; c++) {
            if (c < size && m[r][c] === m[r][c - 1]) run++
            else { if (run >= 5) score += 3 + (run - 5); run = 1 }
          }
        }
        for (var c = 0; c < size; c++) {
          var run = 1
          for (var r = 1; r <= size; r++) {
            if (r < size && m[r][c] === m[r - 1][c]) run++
            else { if (run >= 5) score += 3 + (run - 5); run = 1 }
          }
        }
        for (var r = 0; r < size - 1; r++) for (var c = 0; c < size - 1; c++) {
          var v = m[r][c]
          if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3
        }
        var pat = [1, 0, 1, 1, 1, 0, 1]
        function patCheck(get, r, c) {
          var found = 0
          var ok = true
          for (var i = 0; i < 7; i++) if (get(r, c + i + 2) !== pat[i]) { ok = false; break }
          if (ok && get(r, c) === 0 && get(r, c + 1) === 0 && get(r, c + 9) === 0 && get(r, c + 10) === 0) found++
          var ok2 = true
          for (var i = 0; i < 7; i++) if (get(r, c + i + 2) !== pat[6 - i]) { ok2 = false; break }
          if (ok2 && get(r, c) === 0 && get(r, c + 1) === 0 && get(r, c + 9) === 0 && get(r, c + 10) === 0) found++
          return found * 40
        }
        for (var r = 0; r < size; r++) for (var c = 0; c <= size - 11; c++) {
          score += patCheck(function (rr, cc) { return m[rr][cc] }, r, c)
        }
        for (var c = 0; c < size; c++) for (var r = 0; r <= size - 11; r++) {
          score += patCheck(function (rr, cc) { return m[cc][rr] }, c, r)
        }
        var dark = 0
        for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) if (m[r][c] === 1) dark++
        score += Math.floor(Math.abs(dark / (size * size) - 0.5) * 20) * 10
        return score
      }
      function bytesOf(text) {
        var bytes = []
        for (var i = 0; i < text.length; i++) {
          var c = text.charCodeAt(i)
          if (c < 0x80) bytes.push(c)
          else if (c < 0x800) { bytes.push(0xC0 | (c >> 6)); bytes.push(0x80 | (c & 0x3F)) }
          else { bytes.push(0xE0 | (c >> 12)); bytes.push(0x80 | ((c >> 6) & 0x3F)); bytes.push(0x80 | (c & 0x3F)) }
        }
        return bytes
      }
      function qrMatrix(text) {
        var bytes = bytesOf(text)
        var version = 0
        for (var v = 0; v < CAP.length; v++) {
          if (12 + bytes.length * 8 <= CAP[v] * 8) { version = v + 1; break }
        }
        if (!version) return null
        var capacity = CAP[version - 1]
        var bits = []
        function push(v, n) { for (var i = n - 1; i >= 0; i--) bits.push((v >> i) & 1) }
        push(4, 4)
        push(bytes.length, 8)
        for (var i = 0; i < bytes.length; i++) push(bytes[i], 8)
        while (bits.length % 8 !== 0) bits.push(0)
        var data = []
        for (var i = 0; i < bits.length; i += 8) data.push(bits[i] * 128 + bits[i + 1] * 64 + bits[i + 2] * 32 + bits[i + 3] * 16 + bits[i + 4] * 8 + bits[i + 5] * 4 + bits[i + 6] * 2 + bits[i + 7])
        var pad = 0xEC
        while (data.length < capacity) { data.push(pad); pad = pad === 0xEC ? 0x11 : 0xEC }
        var degree = ECC[version - 1]
        var blocks = version === 6 ? [data.slice(0, 68), data.slice(68)] : [data]
        var codewords = []
        var eccAll = []
        for (var b = 0; b < blocks.length; b++) {
          var ecc = rsEncode(blocks[b], degree)
          codewords.push(blocks[b])
          eccAll.push(ecc)
        }
        var final = []
        var maxLen = 0
        for (var b = 0; b < codewords.length; b++) if (codewords[b].length > maxLen) maxLen = codewords[b].length
        for (var i = 0; i < maxLen; i++) for (var b = 0; b < codewords.length; b++) if (i < codewords[b].length) final.push(codewords[b][i])
        for (var i = 0; i < degree; i++) for (var b = 0; b < eccAll.length; b++) final.push(eccAll[b][i])
        var allBits = []
        for (var i = 0; i < final.length; i++) for (var n = 7; n >= 0; n--) allBits.push((final[i] >> n) & 1)
        var base = baseMatrix(version)
        var best = null
        for (var mask = 0; mask < 8; mask++) {
          var m = []
          for (var r = 0; r < base.size; r++) m.push(base.m[r].slice())
          placeData(m, base.size, allBits)
          for (var r = 0; r < base.size; r++) {
            for (var c = 0; c < base.size; c++) {
              if (!base.isFunc[r][c]) m[r][c] = m[r][c] ^ (maskFn(mask, r, c) ? 1 : 0)
            }
          }
          placeFormat(m, base.size, bch15((1 << 3) | mask))
          var p = penalty(m, base.size)
          if (best === null || p < best.p) best = { m: m, p: p, version: version, mask: mask }
        }
        return best
      }
      function render(canvas, text) {
        var q = qrMatrix(text)
        if (!q) return false
        var size = q.m.length
        var scale = 4
        var quiet = 4
        var dim = (size + quiet * 2) * scale
        canvas.width = dim
        canvas.height = dim
        var g = canvas.getContext('2d')
        g.fillStyle = '#ffffff'
        g.fillRect(0, 0, dim, dim)
        g.fillStyle = '#000000'
        for (var r = 0; r < size; r++) for (var c = 0; c < size; c++) {
          if (q.m[r][c] === 1) g.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale)
        }
        return true
      }
      return { matrix: qrMatrix, render: render, bch15: bch15 }
    })()

    const h = React.createElement
    const NS = 'dsh-mobile-access'
    const STYLE_ID = 'dshm-client-style'
    const MOBILE_RE = /Android|iPhone|iPad|iPod|Mobile/i

    const CSS = `
.dshm2-pop{position:fixed;right:22px;bottom:152px;z-index:61;width:396px;max-width:calc(100vw - 36px)}
.dshm2-card{border:1px solid var(--dsw-alias-border-subtle,rgba(15,23,42,.12));border-radius:14px;background:var(--dsw-alias-bg-elevated,#fff);color:var(--dsw-alias-label-primary,#0f172a);box-shadow:0 18px 50px rgba(15,23,42,.22);padding:14px 14px 12px}
.dshm2-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.dshm2-title{font-size:14px;font-weight:600;margin:0}
.dshm2-close{border:none;background:transparent;color:var(--dsw-alias-label-secondary,#64748b);font-size:15px;cursor:pointer;padding:2px 6px;border-radius:6px}
.dshm2-close:hover{background:rgba(148,163,184,.15)}
.dshm2-row{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;font-size:12.5px;line-height:1.55;padding:3px 0}
.dshm2-k{color:var(--dsw-alias-label-secondary,#64748b);flex:0 0 auto}
.dshm2-v{text-align:right;word-break:break-all;font-weight:500}
.dshm2-url{display:block;font:12px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace;background:rgba(148,163,184,.13);border-radius:8px;padding:7px 9px;margin:7px 0;user-select:all}
.dshm2-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.dshm2-btn{border:1px solid var(--dsw-alias-border-subtle,rgba(15,23,42,.14));background:var(--dsw-alias-bg-base,#f8fafc);color:var(--dsw-alias-label-primary,#0f172a);border-radius:9px;padding:6px 11px;font-size:12.5px;cursor:pointer;line-height:1.4}
.dshm2-btn:hover{filter:brightness(.97)}
.dshm2-btn:disabled{opacity:.55;cursor:default}
.dshm2-btn.primary{border-color:transparent;background:linear-gradient(135deg,#1e3a8a,#3b82f6);color:#fff}
.dshm2-btn.danger{color:#b91c1c}
.dshm2-note{font-size:12px;line-height:1.65;color:var(--dsw-alias-label-secondary,#64748b);margin:8px 0 0}
.dshm2-ok{font-size:12px;color:#059669;margin:8px 0 0}
.dshm2-err{font-size:12px;color:#dc2626;margin:8px 0 0}
.dshm2-btn.small{padding:4px 9px;font-size:11.5px}
.dshm2-dev{border-top:1px dashed var(--dsw-alias-border-subtle,rgba(15,23,42,.12));margin-top:12px;padding-top:10px}
.dshm2-devhead{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600}
.dshm2-badge{min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#dc2626;color:#fff;font-size:11px;line-height:18px;text-align:center}
.dshm2-devlist{list-style:none;margin:6px 0 0;padding:0}
.dshm2-devitem{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--dsw-alias-border-subtle,rgba(15,23,42,.08));font-size:12.5px}
.dshm2-devitem:last-child{border-bottom:none}
.dshm2-devname{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dshm2-devtip{color:var(--dsw-alias-label-secondary,#64748b);font-size:11.5px}
.dshm2-devacts{display:flex;gap:6px;flex:0 0 auto}
.dshm2-devdone{margin-top:10px}
.dshm2-devdone summary{cursor:pointer;font-size:12px;color:var(--dsw-alias-label-secondary,#64748b)}

.dshm2-qr{display:flex;gap:12px;align-items:center;margin-top:8px}
.dshm2-qr canvas{width:132px;height:132px;border-radius:8px;background:#fff;border:1px solid rgba(15,23,42,.1);flex:0 0 auto}
.dshm2-qr .dshm2-note{margin:0}
.dshm2-page{max-width:880px;margin:0 auto;padding:26px 30px 56px;box-sizing:border-box}
.dshm2-page h1{font-size:19px;font-weight:600;margin:0 0 6px}
.dshm2-page .dshm2-lead{font-size:13px;line-height:1.7;color:var(--dsw-alias-label-secondary,#64748b);margin:0 0 16px}
.dshm2-page .dshm2-card{border-radius:12px;box-shadow:0 10px 30px rgba(15,23,42,.08)}
.dshm2-sec{max-width:760px;padding:4px 2px 20px}
.dshm2-sec .dshm2-h2{font-size:16px;font-weight:600;margin:0 0 4px}
.dshm2-sec .dshm2-intro{font-size:12.5px;line-height:1.65;color:var(--dsw-alias-label-secondary,#64748b);margin:0 0 14px}
.dshm2-sec .dshm2-card{box-shadow:none}
.dshm2-sec .dshm2-row{font-size:13px}
.dshm2-hint{font-size:11.5px;color:var(--dsw-alias-label-secondary,#94a3b8);margin-top:10px}

/* ── 移动端设置页：窄屏下设置标签栏换行，避免后面的标签被横向裁掉（v2.2.1） ── */
@media (max-width: 720px) {
  [role="dialog"]:has(nav [class*="_navList"]){grid-template-rows:auto auto minmax(0,1fr) !important}
  [role="dialog"]:has(nav [class*="_navList"]) nav{height:auto !important}
  [role="dialog"]:has(nav [class*="_navList"]) nav > div[class*="_navList"]{flex-wrap:wrap !important;overflow-x:visible !important;height:auto !important;padding:4px 12px 10px !important;gap:6px 8px !important}
  [role="dialog"]:has(nav [class*="_navList"]) nav > div[class*="_navList"] > button{flex:0 0 auto !important}
}

/* ── iOS 主屏幕 App（standalone）：全屏设置页避让刘海/状态栏与 Home 指示条（v2.2.2） ── */
@media (max-width: 720px) {
  body.dshm-standalone [role="dialog"]:has(nav [class*="_navList"]){position:fixed !important;inset:0 !important;width:100vw !important;height:100dvh !important;box-sizing:border-box !important;padding-top:env(safe-area-inset-top,0px) !important;padding-bottom:env(safe-area-inset-bottom,0px) !important;display:grid !important;grid-template-rows:48px auto minmax(0,1fr) !important;overflow:hidden !important;z-index:2147483647 !important}
  body.dshm-standalone [role="dialog"]:has(nav [class*="_navList"]) > nav{grid-row:2 !important}
  body.dshm-standalone [role="dialog"]:has(nav [class*="_navList"]) > *:last-child{grid-row:3 !important;min-height:0 !important;overflow:auto !important}
}

/* ── iOS 主屏幕 App（standalone）：全屏设置页避让刘海/状态栏与 Home 指示条（v2.2.2） ── */
@media (max-width: 720px) {
  body.dshm-standalone [role="dialog"]:has(nav [class*="_navList"]){position:fixed !important;inset:0 !important;width:100vw !important;height:100dvh !important;box-sizing:border-box !important;padding-top:env(safe-area-inset-top,0px) !important;padding-bottom:env(safe-area-inset-bottom,0px) !important;display:grid !important;grid-template-rows:48px auto minmax(0,1fr) !important;overflow:hidden !important;z-index:2147483647 !important}
  body.dshm-standalone [role="dialog"]:has(nav [class*="_navList"]) > nav{grid-row:2 !important}
  body.dshm-standalone [role="dialog"]:has(nav [class*="_navList"]) > *:last-child{grid-row:3 !important;min-height:0 !important;overflow:auto !important}
}
`.trim()

    function ensureStyle() {
      if (typeof document === 'undefined') return
      if (document.querySelector(`style[data-plugin-css="${STYLE_ID}"]`)) return
      const tag = document.createElement('style')
      tag.dataset.pluginCss = STYLE_ID
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    function isMobileUA() {
      try {
        return MOBILE_RE.test(navigator.userAgent || '')
      } catch {
        return false
      }
    }

    async function fetchState(token) {
      const headers = { accept: 'application/json' }
      if (token) headers['x-dshm-admin-token'] = token
      const res = await fetch('/dsh-mobile/api/state', {
        headers,
        cache: 'no-store',
        credentials: 'same-origin',
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.json()
    }

    async function adminOp(token, op, extra) {
      const res = await fetch('/dsh-mobile/api/admin', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          'x-dshm-admin-token': token || '',
        },
        body: JSON.stringify(Object.assign({ op }, extra || {})),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data && data.error ? String(data.error) : `HTTP ${res.status}`)
      return data
    }

    async function copyText(text) {
      try {
        await navigator.clipboard.writeText(text)
        return true
      } catch {
        try {
          const ta = document.createElement('textarea')
          ta.value = text
          ta.style.position = 'fixed'
          ta.style.opacity = '0'
          document.body.appendChild(ta)
          ta.select()
          const ok = document.execCommand('copy')
          document.body.removeChild(ta)
          return ok
        } catch {
          return false
        }
      }
    }

    function useRemoteSnapshot(active) {
      const [snap, setSnap] = React.useState(null)
      const [error, setError] = React.useState('')
      const reload = React.useCallback(async () => {
        try {
          const first = await fetchState()
          const next = first && first.adminToken ? await fetchState(first.adminToken) : first
          setSnap(next)
          setError('')
          return next
        } catch (e) {
          setError(String((e && e.message) || e))
          return null
        }
      }, [])
      React.useEffect(() => {
        if (!active) return undefined
        let alive = true
        const tick = async () => {
          const next = await reload()
          if (alive && next === null) setSnap((prev) => prev)
        }
        tick()
        const timer = setInterval(tick, 5000)
        return () => {
          alive = false
          clearInterval(timer)
        }
      }, [active, reload])
      return { snap, error, reload }
    }

    function tailscaleLabel(ts) {
      if (!ts) return '读取中…'
      if (ts.installed === false) return '未安装'
      if (ts.state === 'Running') return '已连接'
      if (ts.state === 'NeedsLogin') return '需登录'
      if (ts.state === 'Stopped') return '已停止'
      if (ts.state === 'NoState') return '正在启动'
      return ts.state ? String(ts.state) : '未知'
    }

    function QrCode({ text }) {
      const ref = React.useRef(null)
      React.useEffect(() => {
        const canvas = ref.current
        if (!canvas || !text) return
        try {
          if (typeof dshmQR !== 'undefined') dshmQR.render(canvas, text)
        } catch {
          /* QR is a convenience — never break the panel over it */
        }
      }, [text])
      return h('canvas', { ref, width: 148, height: 148, 'aria-label': '远程访问地址二维码' })
    }

    function RemotePanel({ mode, onClose }) {
      const { snap, error, reload } = useRemoteSnapshot(true)
      const [busy, setBusy] = React.useState('')
      const [notice, setNotice] = React.useState(null)
      const [copied, setCopied] = React.useState(false)

      const ts = snap && snap.remote && snap.remote.tailscale ? snap.remote.tailscale : null
      const serveUrl = ts && ts.serveOn && ts.serveUrl ? ts.serveUrl : ''
      const proxyRunning = !!(snap && snap.proxy && snap.proxy.running)
      const remoteOn = !!(serveUrl && proxyRunning)
      const serveStale = !!(serveUrl && !proxyRunning)
      const lanUrl = snap && snap.urls && Array.isArray(snap.urls.lan) && snap.urls.lan.length ? snap.urls.lan[0] : ''
      const adminReady = !!(snap && snap.adminToken)
      const devices = Array.isArray(snap && snap.devices) ? snap.devices : []
      const pendingDevices = devices.filter((d) => d.status === 'pending')
      const approvedDevices = devices.filter((d) => d.status === 'approved')

      const run = async (op) => {
        setNotice(null)
        setBusy(op)
        try {
          if (!adminReady) throw new Error('面板没有管理凭据：请在电脑上的 DSH 窗口或本机浏览器中操作。')
          const out = await adminOp(snap.adminToken, op)
          if (out && out.ok === false) throw new Error(String(out.error || '操作失败'))
          setNotice({
            kind: 'ok',
            text:
              op === 'remote-start'
                ? `已开启远程访问：${(out && out.url) || serveUrl || ''}`
                : op === 'remote-stop'
                  ? '已关闭远程访问（tailscale serve 已重置）'
                  : 'Tailscale 已启动',
          })
          await reload()
        } catch (e) {
          setNotice({ kind: 'err', text: String((e && e.message) || e) })
        } finally {
          setBusy('')
        }
      }

      const doCopy = async () => {
        const ok = await copyText(serveUrl || lanUrl)
        setCopied(ok)
        setTimeout(() => setCopied(false), 1800)
      }

      const runDevice = async (op, deviceId, name) => {
        setNotice(null)
        setBusy('dev:' + deviceId)
        try {
          if (!adminReady) throw new Error('面板没有管理凭据：请在电脑上的 DSH 窗口或本机浏览器中操作。')
          const out = await adminOp(snap.adminToken, op, { deviceId })
          if (out && out.ok === false) throw new Error(String(out.error || '操作失败'))
          const labels = {
            approve: `已批准「${name || '设备'}」，手机端约 3 秒内自动进入`,
            reject: `已拒绝「${name || '设备'}」`,
            revoke: `已撤销「${name || '设备'}」的授权`,
            'revoke-forget': `已取消授权并删除「${name || '设备'}」`,
          }
          setNotice({ kind: 'ok', text: labels[op] || '操作完成' })
          await reload()
        } catch (e) {
          setNotice({ kind: 'err', text: String((e && e.message) || e) })
        } finally {
          setBusy('')
        }
      }

      const deviceRow = (d, actions) =>
        h('li', { key: d.id, className: 'dshm2-devitem', 'data-dshm-device': d.id },
          h('div', { className: 'dshm2-devname' },
            d.name || '未命名设备',
            h('span', { className: 'dshm2-devtip' },
              ` · ${d.mode === 'vpn' ? 'Tailscale/VPN' : d.mode === 'lan' ? '局域网' : '公网'}${d.ip ? ' · ' + d.ip : ''}`)),
          h('div', { className: 'dshm2-devacts' }, actions))

      const header =
        mode === 'popover'
          ? h('div', { className: 'dshm2-head' },
              h('h3', { className: 'dshm2-title' }, '📱 手机远程访问'),
              h('button', { className: 'dshm2-close', type: 'button', title: '收起', onClick: onClose }, '✕'))
          : null

      const row = (k, v) => h('div', { className: 'dshm2-row' }, h('span', { className: 'dshm2-k' }, k), h('span', { className: 'dshm2-v' }, v))

      return h('div', { className: 'dshm2-card', 'data-dshm-panel': mode },
        header,
        error ? h('p', { className: 'dshm2-err' }, `读取状态失败：${error}`) : null,
        row('Tailscale', tailscaleLabel(ts)),
        ts && ts.state === 'Running' && ts.hostname ? row('本机域名', ts.hostname) : null,
        ts && ts.state === 'Running' && ts.ip ? row('Tailscale IP', ts.ip) : null,
        row('远程访问', remoteOn ? '已开启' : serveStale ? '已就绪，网关未运行' : proxyRunning ? '网关已启动，远程未开启' : '未开启'),
        serveUrl ? h('div', null, h('code', { className: 'dshm2-url' }, serveUrl)) : null,
        serveUrl
          ? h('div', { className: 'dshm2-qr' },
              h(QrCode, { text: serveUrl }),
              h('p', { className: 'dshm2-note' },
                '手机装上 Tailscale 并登录同一账号，用相机/浏览器扫码打开这个地址；首次访问需要在电脑上批准设备。'))
          : null,
        !serveUrl && lanUrl ? h('p', { className: 'dshm2-note' }, `同一 Wi-Fi 下可直接用：${lanUrl}`) : null,
        serveStale
          ? h('p', { className: 'dshm2-note' }, '远程入口已配置，但本机网关未运行（重启 DSH 后需要重新开启）。点「启动远程访问」即可恢复，不用重新配置 Tailscale。')
          : null,
        ts && ts.installed === false
          ? h('p', { className: 'dshm2-note' }, '未检测到 Tailscale。请先安装 Tailscale 并登录与电脑相同的账号，再回来开启远程访问。')
          : null,
        ts && ts.installed !== false && ts.state !== 'Running'
          ? h('p', { className: 'dshm2-note' }, `Tailscale 当前状态：${tailscaleLabel(ts)}。点下方「启动 Tailscale」后稍等几秒再试。`)
          : null,
        h('div', { className: 'dshm2-actions' },
          ts && ts.installed !== false && ts.state !== 'Running'
            ? h('button', { className: 'dshm2-btn primary', type: 'button', disabled: !!busy, onClick: () => run('tailscale-start') },
                busy === 'tailscale-start' ? '正在启动…' : '启动 Tailscale')
            : null,
          serveUrl && !proxyRunning
            ? h('button', { className: 'dshm2-btn primary', type: 'button', disabled: !!busy, onClick: () => run('remote-start') },
                busy === 'remote-start' ? '正在启动…' : '启动远程访问')
            : null,
          serveUrl
            ? h('button', { className: 'dshm2-btn', type: 'button', disabled: !!busy, onClick: doCopy }, copied ? '已复制 ✓' : '复制链接')
            : null,
          serveUrl
            ? h('button', { className: 'dshm2-btn danger', type: 'button', disabled: !!busy, onClick: () => run('remote-stop') },
                busy === 'remote-stop' ? '正在关闭…' : '关闭远程访问')
            : h('button', { className: 'dshm2-btn primary', type: 'button', disabled: !!busy || !ts || ts.state !== 'Running', onClick: () => run('remote-start') },
                busy === 'remote-start' ? '正在开启…' : '开启远程访问'),
          h('button', { className: 'dshm2-btn', type: 'button', disabled: !!busy, onClick: () => reload() }, '刷新')),
        notice ? h('p', { className: notice.kind === 'ok' ? 'dshm2-ok' : 'dshm2-err' }, notice.text) : null,
        adminReady
          ? h('div', { className: 'dshm2-dev' },
              h('div', { className: 'dshm2-devhead' },
                h('span', null, '设备审批'),
                pendingDevices.length ? h('span', { className: 'dshm2-badge' }, String(pendingDevices.length)) : null),
              pendingDevices.length
                ? h('ul', { className: 'dshm2-devlist' }, pendingDevices.map((d) =>
                    deviceRow(d, [
                      h('button', { key: 'a', className: 'dshm2-btn primary small', type: 'button', disabled: !!busy, onClick: () => runDevice('approve', d.id, d.name) }, '批准'),
                      h('button', { key: 'r', className: 'dshm2-btn small', type: 'button', disabled: !!busy, onClick: () => runDevice('reject', d.id, d.name) }, '拒绝'),
                    ])))
                : h('p', { className: 'dshm2-note' }, '暂无待审批设备。手机打开上面的地址后，这里会出现请求，点「批准」即可放行。'),
              approvedDevices.length
                ? h('details', { className: 'dshm2-devdone' },
                    h('summary', null, `已授权设备（${approvedDevices.length}）`),
                    h('ul', { className: 'dshm2-devlist' }, approvedDevices.slice(0, 20).map((d) =>
                      deviceRow(d, [
                        h('button', { key: 'v', className: 'dshm2-btn small', type: 'button', disabled: !!busy, onClick: () => runDevice('revoke', d.id, d.name) }, '撤销'),
                        h('button', { key: 'f', className: 'dshm2-btn danger small', type: 'button', disabled: !!busy, onClick: () => runDevice('revoke-forget', d.id, d.name) }, '取消授权并删除'),
                      ]))))
                : null)
          : null,
        !adminReady && snap ? h('p', { className: 'dshm2-note' }, '提示：通过远程地址打开的页面没有管理凭据，开启/关闭远程访问请在本机 DSH 窗口操作。') : null,
        h('p', { className: 'dshm2-hint' },
          '手机首次连接：装 Tailscale → 打开上面的地址 → 电脑批准设备 → 浏览器「添加到主屏幕」即可像 App 一样使用。'))
    }

    function MobileAccessPanelIcon({ size }) {
      const s = size || 18
      return h('svg', {
        width: s, height: s, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
        h('rect', { key: 'r', x: 6.5, y: 2.5, width: 11, height: 19, rx: 2.6 }),
        h('path', { key: 'l', d: 'M10.4 18.4h3.2' }))
    }

    function MobileAccessPage() {
      return h('div', { className: 'dshm2-page', 'data-dshm-page': 'client' },
        h('h1', null, '手机远程访问'),
        h('p', { className: 'dshm2-lead' },
          '出差、通勤或躺沙发上也能继续用这台电脑上的 DSH：通过 Tailscale 加密隧道把本机 DSH 暴露为 HTTPS 地址，手机/平板装 Tailscale 后即可访问，并「添加到主屏幕」当 App 用。'),
        h(RemotePanel, { mode: 'page' }))
    }

    function MobileAccessSettings() {
      return h('section', { className: 'dshm2-sec', 'data-dshm-section': 'client' },
        h('h2', { className: 'dshm2-h2' }, '手机远程访问'),
        h('p', { className: 'dshm2-intro' },
          '出差、通勤或躺沙发上也能继续用这台电脑上的 DSH：通过 Tailscale 加密隧道把本机 DSH 暴露为 HTTPS 地址，手机/平板装 Tailscale 后即可访问，并「添加到主屏幕」当 App 用。'),
        h(RemotePanel, { mode: 'section' }))
    }

    const inject = ['slots']

    function apply(ctx) {
      ensureStyle()
      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register({ name: 'sidebar.panellist', id: NS, order: 5, label: () => '手机远程访问' }, MobileAccessPanelIcon))
      ctx.slots.inject('main', () =>
        ctx.slots.register({ name: 'main', key: NS, label: () => '手机远程访问' }, MobileAccessPage))
      ctx.slots.inject('settings.section', () =>
        ctx.slots.register({ name: 'settings.section', id: NS, order: 50, label: () => '手机远程访问' }, MobileAccessSettings))
    }

    return { inject, apply }
  },
})
