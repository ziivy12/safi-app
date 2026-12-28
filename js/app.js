import { html, useState, useEffect, useRef, Icon, Toasts, toast, useStore, usePrefs, setPrefs, applyTheme } from './ui.js'
import { render } from '../vendor/preact-htm.js'
import * as C from './core.js'
import { derive, act } from './model.js'
import { store, connect } from './store.js'
import { Home, Split, Save, Log } from './views.js'
import { TxSheet, OpenSheet, TransferSheet, BucketSheet, EditSheet, SeasonSheet, WishSheet, PrefsSheet, SYNC } from './sheets.js'

const VIEWS = [['home', 'الرئيسية', 'house-simple'], ['split', 'التوزيع', 'squares-four'], ['save', 'الادخار', 'chart-line-up'], ['log', 'المصاريف', 'receipt']]
const route = () => { const h = location.hash.slice(1); return VIEWS.some(x => x[0] === h) ? h : 'home' }
const hot = globalThis.claude?.hot
let boot = {}

const Logo = () => html`<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><rect width="27" height="27" rx="8" x="21" fill="#2f5bff"/><rect width="17" height="17" rx="6" fill="#f05ba6"/><rect y="21" width="17" height="27" rx="7" fill="#0fa27a"/><rect x="21" y="31" width="27" height="17" rx="6" fill="#f59a1b"/></svg>`

function App() {
  const st = useStore(), prefs = usePrefs()
  const [today, setToday] = useState(() => C.iso(new Date()))
  const [view, setView] = useState(route), [sheet, setSheet] = useState(null), [draft, setDraft] = useState(boot.draft || null), [burst, setBurst] = useState(0)
  const main = useRef()
  useEffect(() => {
    const h = () => {
      const swap = () => { setView(route()); scrollTo(0, 0) }
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.querySelector('dialog[open]')) document.startViewTransition(() => { swap(); return new Promise(r => setTimeout(r)) }).finished.catch(() => {})
      else swap()
    }
    const tick = () => setToday(C.iso(new Date()))
    addEventListener('hashchange', h); document.addEventListener('visibilitychange', tick)
    const t = setInterval(tick, 30000)
    return () => { removeEventListener('hashchange', h); document.removeEventListener('visibilitychange', tick); clearInterval(t) }
  }, [])
  useEffect(() => { document.title = 'صافي' }, [])
  useEffect(() => { document.documentElement.dataset.hide = prefs.hide ? '1' : '' }, [prefs.hide])
  useEffect(() => { hot?.snapshot?.(() => ({ draft })) }, [draft])
  const go = x => { if (route() !== x) location.hash = x; else scrollTo({ top: 0, behavior: 'smooth' }) }
  const v = derive(st, today)
  const open = s => {
    if (s.draftAmt) { const [id, a] = s.draftAmt; setDraft({ ...(draft || v.plan), buckets: (draft || v.plan).buckets.map(b => b.id === id ? { ...b, amt: a } : b) }) }
    if (s.go) go(s.go)
    setSheet(s.s === 'close' ? null : { ...s, k: Math.random() })
  }
  const close = () => setSheet(null)

  if (!store.skipped && st.empty && (st.status === 'loading' || st.status === 'late')) return html`<div class="boot"><${Logo} /><p>${st.status === 'late' ? 'تأخر الوصول إلى بياناتك. المحاولة مستمرة.' : 'جارٍ فتح صافي'}</p>${st.status === 'late' && html`<button type="button" class="btn main" onClick=${() => store.goLocal()}>تابع على هذا الجهاز</button>`}</div>`

  const add = () => v.info.first ? open({ s: 'open' }) : open({ s: 'tx' })
  const S = sheet, key = S?.k
  const trouble = ['late', 'error'].includes(st.status)
  return html`
    <header class="top"><a class="brand" href="#home"><${Logo} /><span>صافي</span></a><span class="grow"></span>
      ${trouble && html`<button type="button" class="ib" aria-label=${SYNC[st.status][1]} title=${SYNC[st.status][1]} onClick=${() => open({ s: 'prefs' })}><${Icon} n="cloud-slash" size="22" /></button>`}
      <button type="button" class="ib" aria-pressed=${prefs.hide} aria-label=${prefs.hide ? 'أظهر المبالغ' : 'أخفِ المبالغ'} onClick=${() => setPrefs({ hide: !prefs.hide })}><${Icon} n=${prefs.hide ? 'b:eye-slash' : 'b:eye'} size="22" /></button>
      <button type="button" class="ib" aria-label="الإعدادات" onClick=${() => open({ s: 'prefs' })}><${Icon} n="b:gear-six" size="22" /></button></header>
    <nav class="nav" aria-label="التنقل">${VIEWS.map(([id, name, ic], i) => html`${i === 2 && html`<button type="button" class="add" aria-label="عملية جديدة" onClick=${add}><${Icon} n="b:plus" size="26" /><span>عملية</span></button>`}<a href=${'#' + id} aria-current=${view === id ? 'page' : undefined}><${Icon} n=${view === id ? ic : 'b:' + ic} size="24" /><span>${name}</span></a>`)}</nav>
    <main ref=${main} class=${'v-' + view}>
      ${view === 'home' && html`<${Home} v=${v} open=${open} go=${go} burst=${burst} onDone=${() => setBurst(0)} />`}
      ${view === 'split' && html`<${Split} v=${v} draft=${draft} setDraft=${setDraft} />`}
      ${view === 'save' && html`<${Save} v=${v} open=${open} />`}
      ${view === 'log' && html`<${Log} v=${v} open=${open} />`}
    </main>
    ${S?.s === 'tx' && html`<${TxSheet} key=${key} v=${v} id=${S.id} preset=${S.preset} onClose=${close} />`}
    ${S?.s === 'open' && html`<${OpenSheet} key=${key} v=${v} onClose=${close} onOpened=${undo => { close(); go('home'); scrollTo({ top: 0 }); setBurst(Date.now()); setTimeout(() => toast('وُزّع راتبك.', undo), 2100) }} />`}
    ${S?.s === 'transfer' && html`<${TransferSheet} key=${key} v=${v} onClose=${close} />`}
    ${S?.s === 'bucket' && html`<${BucketSheet} key=${key} v=${v} id=${S.id} open=${open} onClose=${close} />`}
    ${S?.s === 'edit' && html`<${EditSheet} key=${key} v=${v} id=${S.id} kind=${S.kind} onClose=${close} onSave=${(plan, text, move) => { const a = act.savePlan(v, plan), b = move && act.saveTx(null, move); toast(text, () => { b?.(); a() }); if (C.sum(C.live(plan), x => x.amt) !== plan.salary) go('split') }} />`}
    ${S?.s === 'season' && html`<${SeasonSheet} key=${key} v=${v} id=${S.id} onClose=${close} />`}
    ${S?.s === 'wish' && html`<${WishSheet} key=${key} v=${v} onClose=${close} />`}
    ${S?.s === 'prefs' && html`<${PrefsSheet} key=${key} v=${v} open=${open} onClose=${close} />`}
    <${Toasts} />`
}

// لا تكبير بالضغط مرتين. اللمس في CSS يكفي معظم الأجهزة، وهذا لسفاري حين يتجاهله خارج الأزرار
let lastTap = 0
document.addEventListener('touchend', e => {
  const quick = e.timeStamp - lastTap < 350
  lastTap = e.timeStamp
  if (quick && e.cancelable && !e.target.closest?.('button,a,input,select,label,summary')) e.preventDefault()
}, { passive: false })

applyTheme()
const start = data => { boot = data || {}; const root = document.getElementById('app'); root.textContent = ''; render(html`<${App} />`, root); connect() }
hot?.ready ? hot.ready(start) : start(hot?.data)
