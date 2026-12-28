// أدوات الواجهة المشتركة: أيقونات، مبالغ، نوافذ، رسوم.
import { html, useState, useEffect, useLayoutEffect, useRef } from '../vendor/preact-htm.js'
import ICONS from './icons.js'
import * as C from './core.js'
import { store } from './store.js'

export { html, useState, useEffect, useLayoutEffect, useRef }

// ───────── تفضيلات هذا الجهاز ─────────
const PKEY = 'safi.prefs.v1'
let prefs = (() => { try { return { theme: 'auto', hide: false, ...JSON.parse(localStorage.getItem(PKEY)) } } catch { return { theme: 'auto', hide: false } } })()
const prefSubs = new Set()
export const getPrefs = () => prefs
export function setPrefs(p) {
  prefs = { ...prefs, ...p }
  try { localStorage.setItem(PKEY, JSON.stringify(prefs)) } catch {}
  applyTheme(); prefSubs.forEach(f => f())
}
const mq = matchMedia('(prefers-color-scheme: dark)')
const hostTheme = document.documentElement.dataset.theme || ''
export const isNight = () => document.documentElement.dataset.mode === 'night'
export function applyTheme() {
  const host = document.documentElement.dataset.theme || hostTheme
  const dark = prefs.theme === 'dark' || (prefs.theme === 'auto' && (host ? host === 'dark' : mq.matches))
  const mode = dark ? 'night' : 'day'
  if (document.documentElement.dataset.mode !== mode) {
    document.documentElement.dataset.mode = mode
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0b0b0d' : '#ffffff')
    prefSubs.forEach(f => f())
  }
}
mq.addEventListener('change', applyTheme)
new MutationObserver(applyTheme).observe(document.documentElement, { attributeFilter: ['data-theme'] })

// اشتراك متزامن مع الرسم: لو تأخر إلى ما بعده لضاع تحديث يصل بينهما
const useTick = sub => { const [, f] = useState(0); useLayoutEffect(() => sub(() => f(n => n + 1)), []) }
export function usePrefs() { useTick(f => { prefSubs.add(f); return () => prefSubs.delete(f) }); return prefs }
export function useStore() { useTick(f => store.subscribe(f)); return store.get() }

// ───────── أيقونة ومبلغ ─────────
export const Icon = ({ n, size = 24, label }) => html`<svg class="i" width=${size} height=${size} viewBox="0 0 256 256" fill="currentColor"
  role=${label ? 'img' : undefined} aria-label=${label} aria-hidden=${label ? undefined : 'true'}>${(ICONS[n] || ICONS['shopping-bag']).map(([d, soft]) => html`<path d=${d} opacity=${soft ? .24 : undefined} />`)}</svg>`

/** مبلغ بالريال. big: كسر صغير دائم الظهور. */
export function Money({ v, big, unit = true, sign, full }) {
  const { hide } = usePrefs()
  if (hide) return html`<span class="m hid" role="img" aria-label="مبلغ مخفي">••••${unit && html`<small>ر.ع</small>`}</span>`
  const p = C.parts(v), s = p.neg ? '−' : sign && v > 0 ? '+' : ''
  return html`<span class=${'m' + (big ? ' big' : '')}><bdi dir="ltr">${s}${p.int}${big ? html`<i>.${p.dec}</i>` : (full || p.dec !== '000') ? '.' + p.dec : ''}</bdi>${unit && html`<small>ر.ع</small>`}</span>`
}

export const Bar = ({ v, max, tone = '', label }) => html`<span class=${'bar ' + tone} role="img" aria-label=${label}><span style=${{ width: `${Math.max(0, Math.min(100, max > 0 ? v / max * 100 : 0))}%` }}></span></span>`

// ───────── نافذة منبثقة ─────────
export function Sheet({ title, onClose, children, foot, wide, onKey }) {
  const ref = useRef()
  useLayoutEffect(() => {
    const d = ref.current, back = document.activeElement
    d.showModal()
    d.querySelector('[data-focus]')?.focus({ preventScroll: true })
    return () => { if (d.open) d.close(); back?.isConnected && back.focus?.({ preventScroll: true }) }
  }, [])
  return html`<dialog ref=${ref} class=${'sheet' + (wide ? ' wide' : '')} aria-label=${title} onKeyDown=${onKey}
    onCancel=${e => { e.preventDefault(); onClose() }}
    onPointerDown=${e => { ref.current._out = e.target === ref.current }}
    onClick=${e => { if (e.target === ref.current && ref.current._out) onClose() }}>
    <div class="sheet-in">
      <header><h2>${title}</h2><button class="ib" type="button" aria-label="إغلاق" onClick=${onClose}><${Icon} n="b:x" size="20" /></button></header>
      <div class="sheet-body">${children}</div>
      ${foot && html`<footer>${foot}</footer>`}
    </div>
  </dialog>`
}

// ───────── إشعار مع تراجع ─────────
let toastFn = () => {}
export const toast = (text, undo) => toastFn({ text, undo, id: Math.random() })
export function Toasts() {
  const [t, set] = useState(null)
  toastFn = set
  useEffect(() => { if (!t) return; const h = setTimeout(() => set(null), t.undo ? 7000 : 3800); return () => clearTimeout(h) }, [t])
  return html`<div class="toasts" role="status" aria-live="polite">${t && html`<div class="toast" key=${t.id}><span>${t.text}</span>
    ${t.undo && html`<button type="button" onClick=${() => { t.undo(); set(null) }}><${Icon} n="b:arrow-u-up-left" size="16" />تراجع</button>`}</div>`}</div>`
}

// ───────── حقول ─────────
export function AmountField({ id, label, value, onInput, hint, autofocus, allowZero = true }) {
  const [s, set] = useState(value ? C.plain(value) : value === 0 && allowZero ? '0' : '')
  const last = useRef(value)
  useEffect(() => { if (value !== last.current) { last.current = value; set(value == null ? '' : C.plain(value)) } }, [value])
  const bad = s !== '' && C.parseAmount(s) == null
  return html`<label class="field" for=${id}><span>${label}</span>
    <span class="inp"><input id=${id} inputmode="decimal" autocomplete="off" dir="ltr" autofocus=${autofocus} value=${s} aria-invalid=${bad}
      onFocus=${e => e.target.select()}
      onInput=${e => { set(e.target.value); const v = e.target.value.trim() === '' ? null : C.parseAmount(e.target.value); last.current = v; onInput(v) }} /><b>ر.ع</b></span>
    ${bad ? html`<em class="err">اكتب رقمًا مثل 12.500</em>` : hint && html`<em>${hint}</em>`}</label>`
}
export const TextField = ({ id, label, value, onInput, hint, placeholder, max = 40 }) => html`<label class="field" for=${id}><span>${label}</span>
  <span class="inp"><input id=${id} autocomplete="off" maxlength=${max} placeholder=${placeholder} value=${value} onInput=${e => onInput(e.target.value)} /></span>${hint && html`<em>${hint}</em>`}</label>`
export const DateField = ({ id, label, value, onInput, min, max, hint }) => html`<label class="field" for=${id}><span>${label}</span>
  <span class="inp"><input id=${id} type="date" value=${value} min=${min} max=${max} onInput=${e => C.isDate(e.target.value) && onInput(e.target.value)} /></span>${hint && html`<em>${hint}</em>`}</label>`
export const SelectField = ({ id, label, value, onInput, options, hint }) => html`<label class="field" for=${id}><span>${label}</span>
  <span class="inp sel"><select id=${id} value=${value} onChange=${e => onInput(e.target.value)}>${options.map(([v, t]) => html`<option value=${v} selected=${v === value}>${t}</option>`)}</select><${Icon} n="b:caret-down" size="16" /></span>${hint && html`<em>${hint}</em>`}</label>`

export function Seg({ value, onInput, options, label }) {
  return html`<div class="seg" role="radiogroup" aria-label=${label}>${options.map(([v, t, ic]) => html`<button type="button" role="radio" aria-checked=${v === value} onClick=${() => onInput(v)}>${ic && html`<${Icon} n=${ic} size="18" />`}${t}</button>`)}</div>`
}

export function IconPicker({ value, onInput, icons }) {
  return html`<fieldset class="icons"><legend>الأيقونة</legend>${icons.map(n => html`<button type="button" aria-label=${'أيقونة ' + n} aria-pressed=${n === value} onClick=${() => onInput(n)}><${Icon} n=${n} size="24" /></button>`)}</fieldset>`
}

/** شريط تمرير يملأ ما قبله باللون. */
export const Range = ({ id, value, max, step = 1000, onInput, label, tone, text }) => html`<input class=${'range ' + (tone || '')} type="range" id=${id} min="0" max=${max} step=${step} value=${value}
  aria-label=${label} aria-valuetext=${text} style=${{ '--p': `${max ? Math.min(100, value / max * 100) : 0}%` }} onInput=${e => onInput(+e.target.value)} />`

export function Empty({ icon, title, children }) {
  return html`<div class="empty"><${Icon} n=${icon} size="44" /><h3>${title}</h3><p>${children}</p></div>`
}

// ───────── رسم خطي ─────────
/** series: [{name, cls, ys:[...], area, dash}] على محور س مشترك xs (نصوص). */
export function LineChart({ series, xs, xTicks, h = 220, fmtX = x => x, title }) {
  const ref = useRef(), [w, setW] = useState(0), [at, setAt] = useState(null)
  const { hide } = usePrefs()
  useLayoutEffect(() => {
    const ro = new ResizeObserver(es => setW(Math.round(es[0].contentRect.width)))
    ro.observe(ref.current); return () => ro.disconnect()
  }, [])
  const pad = { t: 14, b: 26, l: 50, r: 8 }, n = xs.length
  const max = nice(Math.max(1, ...series.flatMap(s => s.ys.filter(y => y != null))))
  // الزمن من اليسار إلى اليمين: صعود الخط يعني زيادة
  const X = i => pad.l + (n > 1 ? i / (n - 1) : 0) * (w - pad.l - pad.r), Y = v => pad.t + (1 - v / max) * (h - pad.t - pad.b)
  const move = e => {
    const r = ref.current.getBoundingClientRect(), x = e.clientX - r.left
    setAt(Math.max(0, Math.min(n - 1, Math.round((x - pad.l) / Math.max(1, w - pad.l - pad.r) * (n - 1)))))
  }
  const key = e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (d) { e.preventDefault(); setAt(a => Math.max(0, Math.min(n - 1, (a ?? (d > 0 ? -1 : n)) + d))) }
  }
  const path = ys => { let p = ''; ys.forEach((y, i) => { if (y != null) p += (p ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1) }); return p }
  return html`<div class="chart" ref=${ref} tabindex="0" role="group" aria-label=${title + '. استخدم السهمين للتنقل بين القيم.'} onPointerMove=${move} onPointerDown=${move} onPointerLeave=${() => setAt(null)} onBlur=${() => setAt(null)} onKeyDown=${key}>
    ${w > 0 && html`<svg width=${w} height=${h} aria-hidden="true">
      ${[0, .5, 1].map(k => html`<g><line class="grid" x1=${pad.l} x2=${w - pad.r} y1=${Y(max * k)} y2=${Y(max * k)} /><text x=${pad.l - 8} y=${Y(max * k) + 4} class="tick" text-anchor="end" direction="ltr">${hide ? '••' : C.money(max * k)}</text></g>`)}
      ${xTicks.map(([i, t], k) => html`<text class="tick" x=${X(i)} y=${h - 6} direction="rtl" text-anchor=${k === 0 ? 'end' : k === xTicks.length - 1 ? 'start' : 'middle'}>${t}</text>`)}
      ${series.map(s => { const d = path(s.ys), l = s.ys.findLastIndex(y => y != null); return html`<g class=${s.cls}>
        ${s.area && d && html`<path class="area" d=${`${d}L${X(l)} ${Y(0)}L${X(0)} ${Y(0)}Z`} />`}
        <path class="line" d=${d} />${!s.dash && l >= 0 && html`<circle cx=${X(l)} cy=${Y(s.ys[l])} r="4.5" />`}</g>` })}
      ${at != null && html`<line class="cross" x1=${X(at)} x2=${X(at)} y1=${pad.t} y2=${h - pad.b} />`}
      ${at != null && series.map(s => s.ys[at] != null && html`<g class=${s.cls}><circle cx=${X(at)} cy=${Y(s.ys[at])} r="4.5" /></g>`)}
    </svg>`}
    ${at != null && w > 0 && html`<div class="tip" style=${{ left: `${Math.max(76, Math.min(w - 76, X(at)))}px` }}><b>${fmtX(xs[at], at)}</b>${series.map(s => s.ys[at] != null && html`<span class=${s.cls}><i></i>${s.name}<${Money} v=${s.ys[at]} /></span>`)}</div>`}
  </div>`
}
function nice(v) {
  const p = 10 ** Math.floor(Math.log10(v)), m = v / p
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 3 ? 3 : m <= 4 ? 4 : m <= 5 ? 5 : m <= 6 ? 6 : m <= 8 ? 8 : 10) * p
}

// ───────── رقم يعدّ إلى قيمته ─────────
const still = matchMedia('(prefers-reduced-motion: reduce)')
export function useTween(v, ms = 650) {
  const [x, set] = useState(v), cur = useRef(v)
  useEffect(() => {
    const from = cur.current
    if (from === v) return
    if (still.matches || document.hidden) { cur.current = v; set(v); return }
    let raf; const t0 = performance.now()
    const step = t => {
      const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 4
      cur.current = p === 1 ? v : Math.round(from + (v - from) * e); set(cur.current)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [v])
  return x
}
export const Roll = ({ v, ...p }) => html`<${Money} v=${useTween(v)} ...${p} />`

// ───────── مقياس اليوم: شرطات تنطفئ مع الصرف ─────────
export function Gauge({ share, spent, label }) {
  const N = 57, left = share > 0 ? Math.max(0, Math.min(1, 1 - spent / share)) : 0, over = spent > share
  const lit = useTween(Math.round(left * 1000), 900) / 1000 * N
  return html`<svg class=${'gauge' + (over ? ' over' : '')} viewBox="0 0 340 176" role="img" aria-label=${label}>${Array.from({ length: N }, (_, i) => {
    // يبدأ من اليمين: المضاء هو ما بقي من حصة اليوم
    const a = Math.PI * i / (N - 1), c = Math.cos(a), s = Math.sin(a), on = i < lit, tip = on && i + 1 >= lit
    const r1 = 160, r0 = tip ? 128 : on ? 138 : 146
    return html`<line class=${on ? 'on' : ''} x1=${170 + c * r0} y1=${168 - s * r0} x2=${170 + c * r1} y2=${168 - s * r1} />`
  })}</svg>`
}

// ───────── بطاقة الراتب ─────────
export function SalaryCard({ amount, month }) {
  const ref = useRef()
  const move = e => {
    if (still.matches || e.pointerType === 'touch') return
    const r = ref.current.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5
    ref.current.style.setProperty('--rx', `${-y * 16}deg`); ref.current.style.setProperty('--ry', `${x * 20}deg`)
  }
  const rest = () => { ref.current.style.setProperty('--rx', '0deg'); ref.current.style.setProperty('--ry', '0deg') }
  return html`<div class="pay-wrap" onPointerMove=${move} onPointerLeave=${rest}><div class="pay" ref=${ref}>
    <svg viewBox="0 0 340 210" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="340" height="210" fill="#2f5bff"/><circle cx="36" cy="196" r="92" fill="#0fa27a"/><path d="M128 210a74 74 0 0 1 148 0z" fill="#f59a1b"/><path d="M0 0h96v48a48 48 0 0 1-96 0z" fill="#f05ba6"/><path d="M36 104a92 92 0 0 1 91 78 74 74 0 0 0 1 28H0v-99a92 92 0 0 1 36-7z" fill="#0fa27a"/></svg>
    <span class="pay-m">${month}</span><strong><${Money} v=${amount} big /></strong></div></div>`
}
