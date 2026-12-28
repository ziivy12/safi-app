// الشاشات الأربع: الرئيسية، التوزيع، الادخار، المصاريف.
import { html, useState, useEffect, useLayoutEffect, useRef, Icon, Money, Bar, Range, Seg, LineChart, Roll, Gauge, SalaryCard, Empty, toast, usePrefs } from './ui.js'
import * as C from './core.js'
import { act } from './model.js'
import { KIND, PRESETS } from './data.js'
import { Btn, TxRow, EditSheet, txTitle, txSub } from './sheets.js'
import { saveFile } from './store.js'

// ═════════ الرئيسية ═════════
const SPRING = 'linear(0,.009,.035 2.1%,.141,.281 6.7%,.723 12.9%,.938 16.7%,1.017,1.077,1.121,1.149 24.3%,1.159,1.163,1.161,1.154 29.9%,1.129 32.8%,1.051 39.6%,1.017 43.1%,.991,.977 51%,.974 53.8%,.975 57.1%,.997 69.8%,1.003 76.9%,1.004 83.8%,1)'
const FITS = { l: 16, m: 12, w: 11, two: 9, ic: 9, xs: 6, dot: 4 }

function Blocks({ v, open, burst, onDone }) {
  const box = useRef(), [size, setSize] = useState(null), prefs = usePrefs()
  const waiting = v.info.pending, gap = 6
  useLayoutEffect(() => {
    const measure = () => {
      const w = box.current.clientWidth, h = innerWidth >= 1080 ? Math.max(520, innerHeight - 40) : Math.round(Math.max(430, Math.min(w * 1.2, 600)))
      setSize(o => o && o.w === w && o.h === h ? o : { w, h })
    }
    measure()
    const ro = new ResizeObserver(measure); ro.observe(box.current); addEventListener('resize', measure)
    return () => { ro.disconnect(); removeEventListener('resize', measure) }
  }, [])
  const bs = C.KINDS.flatMap(k => C.ofKind(v.plan, k))
  const rects = size ? C.layoutFields(bs.map(b => ({ id: b.id, w: waiting ? b.amt : v.env[b.id].total })), size.w + gap, size.h + gap, { gap }) : []
  const items = rects.map(r => {
    const b = v.byId[r.id], e = v.env[b.id], acc = C.accumulates(b.kind), due = !waiting && acc && v.due[b.id] > 0
    const f = waiting ? 1 : acc ? (e.alloc ? Math.min(1, 1 - v.due[b.id] / e.alloc) : 1) : e.total > 0 ? Math.max(0, Math.min(1, e.left / e.total)) : 0
    return { ...r, x: r.x - gap / 2, y: r.y - gap / 2, b, e, acc, due, f, val: waiting ? b.amt : acc ? (due ? v.due[b.id] : e.alloc) : e.left, paid: !waiting && b.kind === 'fixed' && e.left <= 0 && e.total > 0, over: !waiting && !acc && e.left < 0 }
  })
  // لكل مربع أكبر عرض يتسع له فعلًا، مقاسًا لا مقدّرًا
  const key = JSON.stringify([size, prefs.hide, items.map(i => [i.b.id, i.w | 0, i.h | 0, i.b.name, i.val, i.due])])
  useLayoutEffect(() => {
    const fit = () => box.current?.querySelectorAll('.blk').forEach(el => {
      const c = el.querySelector('.c'), ic = c.children[0], t = c.children[1], W = el.clientWidth, H = el.clientHeight
      for (const [m, p] of Object.entries(FITS)) {
        el.dataset.fit = m
        const row = m === 'ic', iw = ic.offsetWidth, ih = ic.offsetHeight, tw = t.scrollWidth, th = t.offsetHeight
        if ((row ? iw + tw + 5 : Math.max(iw, tw)) <= W - p * 2 + .5 && (row ? Math.max(ih, th) : ih + th + (ih && th ? 4 : 0)) <= H - p * 2 + .5) break
      }
    })
    fit(); document.fonts?.ready.then(fit)
  }, [key])
  // انفجار البطاقة إلى مربعات
  useLayoutEffect(() => {
    if (!burst || !size) return
    const els = [...box.current.querySelectorAll('.blk')]
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !els.length) { onDone(); return }
    const wide = innerWidth >= 1080, ox = wide ? -90 : size.w / 2, oy = wide ? 160 : -150
    const an = els.map((el, i) => {
      const x = ox - (el.offsetLeft + el.offsetWidth / 2), y = oy - (el.offsetTop + el.offsetHeight / 2)
      el.style.zIndex = els.length - i
      return el.animate([{ transform: `translate(${x}px,${y}px) scale(.12) rotate(${(i % 2 ? 1 : -1) * (14 + i * 3)}deg)`, opacity: 0 }, { opacity: 1, offset: .12 }, { transform: 'none', opacity: 1 }], { duration: 1150, delay: i * 55, easing: CSS.supports('transition-timing-function', SPRING) ? SPRING : 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' })
    })
    const last = an.at(-1); let live = true
    last.finished.then(() => { if (live) { els.forEach(el => { el.style.zIndex = '' }); onDone() } }).catch(() => {})
    return () => { live = false }
  }, [burst, !!size])
  const inner = ({ b, paid, due, val }) => html`<span class="c"><span class="ci"><${Icon} n=${b.icon} size="24" /></span><span class="t"><b>${b.name}</b>${paid ? html`<span class="m paid"><${Icon} n="b:check" size="16" /><span>دُفع</span></span>` : html`<${Money} v=${val} unit=${false} />`}</span></span>`
  return html`<section class=${'blocks' + (waiting ? ' waiting' : '')} ref=${box} aria-label="توزيع الراتب" style=${size && { height: size.h + 'px' }}>${items.map(i => {
    const { b, e } = i
    const say = prefs.hide ? b.name : waiting ? `${b.name}: ${C.money(b.amt)} ريال` : i.acc ? `${b.name}: ${i.due ? 'بانتظار التحويل' : 'محوّل'} ${C.money(i.val)} ريال` : i.paid ? `${b.name}: مدفوع` : `${b.name}: بقي ${C.money(e.left)} من ${C.money(e.total)} ريال`
    return html`<button type="button" key=${b.id} class=${`blk k-${b.kind}${i.due ? ' due' : ''}${i.over ? ' over' : ''}`} aria-label=${say} title=${b.name}
      style=${{ left: i.x + 'px', top: i.y + 'px', width: i.w + 'px', height: i.h + 'px', '--f': i.f }} onClick=${() => open(i.due ? { s: 'transfer' } : { s: 'bucket', id: b.id })}>
      <span class="face">${inner(i)}</span><span class="face on" aria-hidden="true">${inner(i)}</span></button>`
  })}</section>`
}

function Hero({ v, open }) {
  const s = v.safe
  if (v.info.pending) return html`<section class="hero wait"><h1>${v.info.first ? 'راتبك جاهز للتوزيع' : 'حان موعد راتبك'}</h1>
    <${SalaryCard} amount=${v.plan.salary} month=${C.monthLabel(v.info.first ? v.info.start : C.paydayOnOrBefore(v.today, v.plan.payday))} />
    <${Btn} kind="main big" icon="squares-four" onClick=${() => open({ s: 'open' })}>وزّع الراتب<//></section>`
  const over = s.safe < 0
  return html`<section class="hero"><${Gauge} share=${s.share} spent=${s.spent} label=${`صرفت اليوم ${C.money(s.spent)} من ${C.money(s.share)}`} />
    <div class="hero-t"><p>${over ? 'تجاوزت حصة اليوم بمقدار' : 'تستطيع أن تصرف اليوم'}</p><h1 class=${over ? 'bad' : ''}><${Roll} v=${Math.abs(s.safe)} big unit=${false} /></h1><p class="cur">ريال عماني</p></div>
    <dl><div><dt>صرفت اليوم</dt><dd><${Money} v=${s.spent} unit=${false} /></dd></div><div><dt>الباقي للمصروف</dt><dd><${Money} v=${s.left} unit=${false} /></dd></div><div><dt>الراتب بعد</dt><dd>${C.count(v.info.daysLeft, 'day', true)}</dd></div></dl></section>`
}

function Todo({ v, open }) {
  if (v.info.pending) return null
  const items = []
  const dues = C.live(v.plan).filter(b => v.due[b.id] > 0), total = C.sum(dues, b => v.due[b.id])
  if (total > 0) items.push({ key: 'move', icon: 'hand-coins', kind: 'save', sort: '0', title: 'حوّل حصة الادخار', sub: dues.map(b => b.name).join('، '), amt: total, on: () => open({ s: 'transfer' }), cta: 'حوّل' })
  for (const b of C.ofKind(v.plan, 'fixed')) {
    const e = v.env[b.id]
    if (e.left <= 0) continue
    let date = null
    if (b.day) { const p = C.parseD(v.cyc.start); for (let i = 0; i < 3 && !date; i++) { const last = new Date(p.getFullYear(), p.getMonth() + i + 1, 0).getDate(), d = C.iso(new Date(p.getFullYear(), p.getMonth() + i, Math.min(b.day, last), 12)); if (d >= v.cyc.start) date = d } }
    const late = date && date < v.today
    items.push({ key: b.id, icon: b.icon, kind: 'fixed', sort: date || '9', title: b.name, sub: date ? (late ? `فات موعده، ${C.dateLabel(date)}` : C.relDay(date, v.today)) : 'هذا الشهر', late, amt: e.left, on: () => { const u = act.pay(v, b); toast(`سُجّل دفع ${b.name}.`, u) }, cta: 'دُفع', open: () => open({ s: 'bucket', id: b.id }) })
  }
  for (const e of v.seasons?.events || []) if (!e.soft && C.diffDays(v.today, e.date) <= 45) items.push({ key: e.id, icon: e.icon, kind: 'season', sort: e.date, title: e.name, sub: `${C.relDay(e.date, v.today)}${e.when?.h ? ' تقريبًا' : ''} · ${e.short > 0 ? `ينقصه ${prefsHide() ? '••••' : C.money(e.short)} ر.ع` : 'مغطى'}`, amt: e.cost, on: () => open({ s: 'tx', preset: { t: 'out', b: v.seasonB.id, s: e.id, a: e.cost } }), cta: 'صرفته' })
  items.sort((a, b) => a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0)
  return html`<section class="card"><h2>القادم</h2>${items.length ? html`<ul class="rows">${items.map(i => html`<li class="row" key=${i.key}><span class=${'chip-i k-' + i.kind}><${Icon} n=${i.icon} size="22" /></span>
    <span class="grow"><b>${i.title}</b><small class=${i.late ? 'bad' : ''}>${i.sub}</small></span><${Money} v=${i.amt} unit=${false} /><button type="button" class="btn small" aria-label=${`${i.cta}: ${i.title}`} onClick=${i.on}>${i.cta}</button></li>`)}</ul>`
    : html`<p class="sub done"><${Icon} n="b:check" size="18" />دفعت كل التزامات هذا الراتب.</p>`}</section>`
}
const prefsHide = () => document.documentElement.dataset.hide === '1'

function Note({ v, open }) {
  const n = C.insight(v.plan, v.info, v.st.cycles, v.now, v.today)
  if (!n) return null
  const go = { over: () => open({ s: 'tx', preset: { t: 'move', b: n.b.id, a: n.over } }), fast: () => open({ s: 'bucket', id: n.b.id }), ahead: () => open({ s: 'bucket', id: C.ofKind(v.plan, 'save')[0]?.id }) }[n.type]
  return html`<section class=${'note ' + n.type}><${Icon} n=${n.type === 'ahead' ? 'trend-up' : 'warning-circle'} size="30" /><p>${
    n.type === 'over' ? html`<b>${n.b.name}</b> تجاوز المخصص بمقدار <${Money} v=${n.over} />.` : n.type === 'fast' ? html`<b>${n.b.name}</b>: صرفت ${n.spent}% منه، ولم يمضِ من الشهر إلا ${n.time}%.` : html`مصروفك أقل من المتوقع بمقدار <${Money} v=${n.amount} />.`}</p>
    <button type="button" class="btn small" onClick=${go}>${n.type === 'over' ? 'غطِّه' : n.type === 'fast' ? 'راجعه' : 'ادخره'}</button></section>`
}

export function Home({ v, open, burst, onDone, go }) {
  const recent = v.st.tx.slice(0, 6), wait = v.info.pending
  return html`<div class="home"><${Hero} v=${v} open=${open} />
    <div class="board"><${Blocks} v=${v} open=${open} burst=${burst} onDone=${onDone} />
      <p class="legend">${wait ? 'حجم كل مربع بقدر نصيبه من الراتب.' : C.live(v.plan).some(b => v.due[b.id] > 0) ? 'اللون ما بقي لك. المربعات المخططة تنتظر أن تحوّل ادخارها.' : 'اللون ما بقي في كل بند، ويقل كلما صرفت.'}</p></div>
    <div class="aside">
      <${Note} v=${v} open=${open} /><${Todo} v=${v} open=${open} />
      ${!wait && html`<section class="card"><h2>آخر العمليات</h2>${recent.length ? html`<ul class="rows">${recent.map(t => html`<${TxRow} key=${t.id} t=${t} v=${v} date onOpen=${open} />`)}</ul>${v.st.tx.length > 6 && html`<button type="button" class="link" onClick=${() => go('log')}>كل العمليات<${Icon} n="b:caret-left" size="16" /></button>`}`
        : html`<p class="sub">سجّل أول مصروف من زر الإضافة، وسيقل لون مربعه بقدر ما صرفت.</p>`}</section>`}
      ${v.info.first && html`<section class="card steps"><h2>كيف يعمل</h2><ol>
        <li><${Icon} n="squares-four" size="28" /><span><b>وزّع الراتب</b>يوم وصوله، فيأخذ كل بند نصيبه.</span></li>
        <li><${Icon} n="hand-coins" size="28" /><span><b>حوّل ادخارك</b>من تطبيق البنك قبل أي مصروف.</span></li>
        <li><${Icon} n="receipt" size="28" /><span><b>سجّل ما تصرفه</b>ويخبرك الموقع كم بقي لك كل يوم.</span></li></ol>
        <button type="button" class="link" onClick=${() => go('split')}>عدّل التوزيع أولًا<${Icon} n="b:caret-left" size="16" /></button></section>`}
    </div></div>`
}

// ═════════ التوزيع ═════════
export function Split({ v, draft, setDraft }) {
  const plan = draft || v.plan
  const [edit, setEdit] = useState(null)
  const salary = v.plan.salary, bs = C.live(plan)
  const total = C.sum(bs, b => b.amt), rest = salary - total
  const by = k => C.sum(bs.filter(b => b.kind === k), b => b.amt)
  const saveSum = by('save'), pct = salary ? Math.round(saveSum / salary * 100) : 0
  const maxSave = Math.max(0, salary - by('fixed') - by('season'))
  const setB = f => setDraft({ ...plan, buckets: f(plan.buckets) })
  const setAmt = (id, amt) => setB(x => x.map(b => b.id === id ? { ...b, amt: Math.max(0, amt) } : b))
  const saveTotal = s => setB(x => C.setSaving(x, salary, s))
  const commit = () => { const u = act.savePlan(v, plan); setDraft(null); toast('حُفظ التوزيع.', u) }
  // تعديل بند من نافذته يُحفظ مباشرة إن لم تكن هناك مسودة
  const onEdit = (next, text, move) => {
    if (draft && !move) { setDraft(next); return }
    const undoPlan = act.savePlan(v, next); let undoTx
    if (move) undoTx = act.saveTx(null, move)
    setDraft(null); toast(text, () => { undoTx?.(); undoPlan() })
  }
  const absorb = C.live(plan).find(b => b.kind === 'save') || bs[0]
  const top = Math.max(150000, Math.ceil(Math.max(...bs.map(b => b.amt), 0) * 1.35 / 10000) * 10000)
  const preset = PRESETS.find(p => Math.abs(saveSum - Math.min(maxSave, Math.round(salary * p.pct / 100 / 1000) * 1000)) < 500 + salary * .002)
  return html`<div class="page split">
    <div class="in"><header class="ph"><h1>التوزيع</h1><p>اسحب الحد بين اللونين لتقرر كم تدّخر.</p></header>
      <div class="lever" style=${{ '--s': maxSave ? Math.min(saveSum, maxSave) / maxSave : 0 }}>
        <div class="lv" aria-hidden="true"><span class="k-save"><b>${pct}%</b></span><span class="k-daily"></span></div>
        <input id="lever" type="range" min="0" max=${maxSave} step="1000" value=${Math.min(saveSum, maxSave)} aria-label="مقدار الادخار من الراتب" aria-valuetext=${`${C.money(saveSum)} ريال، ${pct}% من الراتب`} onInput=${e => saveTotal(+e.target.value)} />
      </div>
      <div class="lv-t"><span><small>تدّخر</small><${Money} v=${saveSum} /></span><span class="end"><small>للمصروف اليومي</small><${Money} v=${by('daily')} /></span></div>
      <div class="presets">${PRESETS.map(p => html`<button type="button" aria-pressed=${preset?.id === p.id} onClick=${() => saveTotal(Math.round(salary * p.pct / 100 / 1000) * 1000)}>${p.name}<small>${p.pct}%</small></button>`)}</div>
      <div class="stack-bar" role="img" aria-label=${C.KINDS.map(k => `${KIND[k].name} ${C.money(by(k))}`).join('، ')}>${C.KINDS.map(k => by(k) > 0 && html`<span class=${'k-' + k} style=${{ flexGrow: by(k) }}></span>`)}${rest > 0 && html`<span class="rest" style=${{ flexGrow: rest }}></span>`}</div>
      <ul class="keys-l">${C.KINDS.map(k => html`<li class=${'k-' + k}><i></i>${KIND[k].name}<${Money} v=${by(k)} unit=${false} /></li>`)}</ul>
    </div>
    <div class="in groups">${C.KINDS.map(k => { const list = bs.filter(b => b.kind === k); return html`<section class="card g" key=${k}>
      <header><div><h2>${KIND[k].name}</h2><p class="sub">${KIND[k].hint}</p></div>${k !== 'season' && html`<button type="button" class="ib" aria-label=${`إضافة ${KIND[k].one}`} onClick=${() => setEdit({ kind: k })}><${Icon} n="b:plus" size="20" /></button>`}</header>
      ${list.length ? html`<ul class="gates">${list.map(b => html`<li key=${b.id}>
        <button type="button" class="gate-n" onClick=${() => setEdit({ id: b.id, kind: k })} aria-label=${`تعديل ${b.name}`}><span class=${'chip-i k-' + k}><${Icon} n=${b.icon} size="22" /></span><b>${b.name}</b><${Icon} n="b:pencil-simple" size="15" /></button>
        <span class="step"><button type="button" aria-label=${`أنقص ${b.name} خمسة ريالات`} disabled=${b.amt <= 0} onClick=${() => setAmt(b.id, b.amt - 5000)}><${Icon} n="b:minus" size="16" /></button><${Money} v=${b.amt} unit=${false} /><button type="button" aria-label=${`زد ${b.name} خمسة ريالات`} onClick=${() => setAmt(b.id, b.amt + 5000)}><${Icon} n="b:plus" size="16" /></button></span>
        <${Range} id=${'g-' + b.id} label=${b.name} text=${C.money(b.amt) + ' ريال'} value=${b.amt} max=${top} tone=${k} onInput=${x => setAmt(b.id, x)} />
      </li>`)}</ul>` : html`<p class="sub">لا توجد بنود هنا. أضف أول بند من زر الزائد.</p>`}</section>` })}</div>
    ${(draft || rest !== 0) && html`<div class="savebar" role="region" aria-label="حفظ التوزيع"><div>
      ${rest === 0 ? html`<p class="ok"><${Icon} n="b:check" size="18" />وُزّع الراتب كله</p>` : html`<p class=${rest < 0 ? 'bad' : ''}>${rest > 0 ? 'بقي بلا توزيع' : 'التوزيع يزيد عن الراتب بمقدار'} <${Money} v=${Math.abs(rest)} /></p>`}
      <span>${rest !== 0 && absorb && (rest > 0 || absorb.amt + rest >= 0) && html`<${Btn} kind="small" onClick=${() => setAmt(absorb.id, absorb.amt + rest)}>${rest > 0 ? 'أضفه إلى' : 'اخصمه من'} ${absorb.name}<//>`}
      ${draft && html`<${Btn} kind="small ghost" onClick=${() => setDraft(null)}>ألغِ<//><${Btn} kind="small main" disabled=${rest < 0} onClick=${commit}>احفظ<//>`}</span></div></div>`}
    ${edit && html`<${EditSheet} v=${v} base=${plan} id=${edit.id} kind=${edit.kind} onSave=${onEdit} onClose=${() => setEdit(null)} />`}
  </div>`
}

// ═════════ الادخار ═════════
export function Save({ v, open }) {
  const [extra, setExtra] = useState(0), [yrs, setYrs] = useState(5)
  const goals = C.ofKind(v.plan, 'save'), monthly = C.sum(goals, b => b.amt), n = yrs * 12
  const first = C.sum(goals, b => v.due[b.id]), base = v.saved
  const ys = C.projection(base, monthly, n), ys2 = C.projection(base, monthly + extra, n)
  const start = C.parseD(v.today), at = i => C.monthLabel(C.iso(new Date(start.getFullYear(), start.getMonth() + i, 1, 12)))
  const xs = ys.map((_, i) => at(i)), y0 = i => i === 0 ? 'الآن' : C.count(i / 12, ['سنة', 'سنتان', 'سنتين', 'سنوات', 'سنة', 'سنة'])
  const ticks = (yrs === 1 ? [0, 6, 12] : yrs === 3 ? [0, 12, 24, 36] : [0, 24, 60]).map(i => [i, yrs === 1 && i ? C.count(i, 'month') : y0(i)])
  const S = v.seasons, sb = v.seasonB
  const wishes = v.st.wishes.filter(w => w.status === 'wait'), dropped = v.st.wishes.filter(w => w.status === 'drop')
  const ready = w => Date.now() - w.ts >= 72 * 36e5
  return html`<div class="page save">
    <div class="in"><header class="ph total"><div><p>مجموع ادخارك</p><h1 class="huge"><${Roll} v=${v.saved} big /></h1>
      <p>${v.info.pending ? html`تضيف إليه <${Money} v=${monthly} /> من كل راتب.` : first > 0 ? html`بقي أن تحوّل <${Money} v=${first} /> من هذا الراتب.` : html`حوّلت حصة هذا الراتب. القادمة <${Money} v=${monthly} />.`}</p></div>
      ${!v.info.pending && first > 0 && html`<${Btn} kind="main" icon="hand-coins" onClick=${() => open({ s: 'transfer' })}>حوّلها الآن<//>`}</header>
      <section><header class="sec"><h2>أهدافك</h2><button type="button" class="btn small" onClick=${() => open({ s: 'edit', kind: 'save' })}><${Icon} n="b:plus" size="16" /><span>هدف جديد</span></button></header>
      ${goals.length ? html`<ul class="goals">${goals.map(b => { const bal = v.bal[b.id], p = b.target ? Math.max(0, bal / b.target) : null, eta = C.goalEta(b.target, bal, b.amt, v.info, v.plan.payday, v.due[b.id])
        const face = html`<span class="gt"><${Icon} n=${b.icon} size="28" /><b>${b.name}</b></span><span class="gp">${p == null ? html`<${Money} v=${bal} />` : `${Math.min(100, Math.floor(p * 100))}%`}</span>
          <span class="gv">${p == null ? html`<${Money} v=${b.amt} /> كل شهر` : html`<span><${Money} v=${bal} unit=${false} /> من <${Money} v=${b.target} /></span><span>${eta?.done ? 'اكتمل الهدف' : eta?.never ? 'حدد له مبلغًا شهريًا' : C.monthLabel(eta.date)}</span>`}</span>`
        return html`<li key=${b.id}><button type="button" class="goal blk k-save" style=${{ '--f': p == null ? 1 : Math.min(1, p) }} aria-label=${`${b.name}${p == null ? '' : `: ${Math.min(100, Math.floor(p * 100))}%`}`} onClick=${() => open({ s: 'bucket', id: b.id })}><span class="face">${face}</span><span class="face on" aria-hidden="true">${face}</span></button></li>` })}</ul>`
        : html`<${Empty} icon="target" title="أضف أول هدف">حدد مبلغًا وحصة شهرية، ويحسب الموقع موعد اكتماله.<//>`}</section>

      ${goals.length > 0 && html`<section class="card proj"><header class="sec"><div><h2>إلى أين يصل ادخارك</h2><p class="sub">بمبلغك الحالي <${Money} v=${monthly} /> كل شهر، دون أرباح ولا سحب.</p></div>
        <${Seg} label="المدة" value=${yrs} onInput=${setYrs} options=${[[1, 'سنة'], [3, '3 سنوات'], [5, '5 سنوات']]} /></header>
        <div class="pg"><div><${LineChart} title="توقع مجموع الادخار" xs=${xs} xTicks=${ticks} series=${[...(extra > 0 ? [{ name: 'مع الزيادة', cls: 's-more', ys: ys2 }] : []), { name: extra > 0 ? 'الحالي' : 'ادخارك', cls: 's-base', ys, area: true }]} />
          ${extra > 0 && html`<ul class="keys-l"><li class="s-more"><i></i>مع الزيادة</li><li class="s-base"><i></i>الحالي</li></ul>`}</div>
          <div class="pr"><p class="res"><small>بعد ${C.count(yrs, ['سنة', 'سنتان', 'سنتين', 'سنوات', 'سنة', 'سنة'], true)}</small><${Money} v=${ys2.at(-1)} />${extra > 0 && html`<em>أكثر بمقدار <${Money} v=${ys2.at(-1) - ys.at(-1)} /></em>`}</p>
          <label for="extra">لو زدت كل شهر <${Money} v=${extra} /></label><${Range} id="extra" label="زيادة الادخار الشهري" text=${C.money(extra) + ' ريال'} value=${extra} max=${200000} step=${5000} tone="save" onInput=${setExtra} /></div></div>
        <details><summary>عرض الأرقام في جدول</summary><table><thead><tr><th>الموعد</th><th>الحالي</th>${extra > 0 && html`<th>مع الزيادة</th>`}</tr></thead><tbody>${ys.map((y, i) => i % (yrs === 1 ? 3 : 12) === 0 && html`<tr><td>${xs[i]}</td><td><${Money} v=${y} unit=${false} /></td>${extra > 0 && html`<td><${Money} v=${ys2[i]} unit=${false} /></td>`}</tr>`)}</tbody></table></details>
      </section>`}

      ${sb && html`<section class="card seasons"><header class="sec"><div><h2>المواسم</h2><p class="sub">مصاريف تأتي مرة في السنة، تجمع لها قليلًا كل شهر.</p></div><button type="button" class="btn small" onClick=${() => open({ s: 'season' })}><${Icon} n="b:plus" size="16" /><span>موسم</span></button></header>
        <div class="sfund"><button type="button" class="stat" onClick=${() => open({ s: 'bucket', id: sb.id })}><span>في الصندوق</span><${Money} v=${v.bal[sb.id]} /></button><div class="stat"><span>تضيف كل شهر</span><${Money} v=${sb.amt} /></div><div class="stat"><span>مجموع السنة</span><${Money} v=${S.yearly} /></div></div>
        ${S.now > 0 ? html`<p class="after bad">أقرب موسم يحتاج <${Money} v=${S.now} /> قبل راتبك القادم. أودعها الآن أو خفّض تكلفته.</p>` : sb.amt < S.need ? html`<p class="after warn"><span>يلزم <${Money} v=${S.need} /> كل شهر لتغطية كل موسم في وقته.</span><button type="button" class="btn small" onClick=${() => open({ s: 'close', go: 'split', draftAmt: [sb.id, S.need] })}>اضبطه</button></p>` : S.events.length > 0 && html`<p class="after good"><${Icon} n="b:check" size="18" />صندوقك يغطي كل مواسم السنة القادمة في وقتها.</p>`}
        ${S.events.length ? html`<ol class="tl">${S.events.map(e => html`<li key=${e.id}><button type="button" onClick=${() => open({ s: 'season', id: e.id })}><span class="chip-i k-season"><${Icon} n=${e.icon} size="22" /></span>
          <span class="grow"><b>${e.name}</b><small>${e.soft ? 'حدد موعده' : `${C.dateLabel(e.date, { year: e.date.slice(0, 4) !== v.today.slice(0, 4) })}${e.when?.h ? ' تقريبًا' : ''}`}</small></span>
          <span class="ends"><${Money} v=${e.cost} unit=${false} />${!e.soft && html`<small class=${e.short > 0 ? 'bad' : 'good'}>${e.short > 0 ? html`ينقصه <${Money} v=${e.short} unit=${false} />` : 'مغطى'}</small>`}</span></button></li>`)}</ol>` : html`<p class="sub">أضف أول موسم، مثل العيد أو تأمين السيارة.</p>`}
      </section>`}

      <section class="card wishes"><header class="sec"><div><h2>قبل أن تشتري</h2><p class="sub">اكتب ما ترغب فيه، وانتظر ثلاثة أيام قبل القرار.</p></div><button type="button" class="btn small" onClick=${() => open({ s: 'wish' })}><${Icon} n="b:plus" size="16" /><span>رغبة</span></button></header>
        ${wishes.length > 0 && html`<ul class="rows">${wishes.map(w => { const h = Math.max(1, Math.ceil(72 - (Date.now() - w.ts) / 36e5)); return html`<li class="row wish" key=${w.id}><span class="chip-i"><${Icon} n=${ready(w) ? 'shopping-cart' : 'hourglass-medium'} size="22" /></span><span class="grow"><b>${w.name}</b><small>${ready(w) ? 'انتهى الانتظار. هل ما زلت تريده؟' : h > 24 ? `بقي ${C.count(Math.ceil(h / 24), 'day')}` : `بقي ${C.count(h, 'hour')}`}</small></span><${Money} v=${w.price} unit=${false} />
          <span class="wb">${ready(w) && html`<button type="button" class="btn small" onClick=${() => { act.saveWish(w.id, { name: w.name, price: w.price, ts: w.ts, status: 'buy', done: Date.now() }); open({ s: 'tx', preset: { t: 'out', a: w.price } }) }}>اشتره</button>`}<button type="button" class="btn small" onClick=${() => { const u = act.saveWish(w.id, { name: w.name, price: w.price, ts: w.ts, status: 'drop', done: Date.now() }); toast(`وفّرت ${C.money(w.price)} ر.ع.`, u) }}>صرفت النظر</button></span></li>` })}</ul>`}
        ${dropped.length > 0 && html`<p class="after good"><${Icon} n="b:check" size="18" />صرفت النظر عن مشتريات مجموعها <${Money} v=${C.sum(dropped, w => w.price)} />.</p>`}
        ${!wishes.length && !dropped.length && html`<p class="sub">لا توجد رغبات في الانتظار.</p>`}
      </section>
    </div></div>`
}

// ═════════ المصاريف ═════════
export function Log({ v, open }) {
  const cs = v.st.cycles, [key, setKey] = useState(null), [q, setQ] = useState(''), [only, setOnly] = useState('')
  const i = key ? Math.max(0, cs.findIndex(c => c.start === key)) : cs.length - 1, c = cs[i]
  if (!c) return html`<div class="page log"><div class="in"><header class="ph"><h1>المصاريف</h1></header><${Empty} icon="receipt" title="لم توزّع راتبك بعد">وزّعه من الشاشة الرئيسية، ثم سجّل مصاريفك لتظهر هنا.<//></div></div>`
  const isNow = c === v.cyc && !v.info.pending, end = cs[i + 1]?.start || C.nextPay(c.start, v.plan.payday)
  const tx = v.st.tx.filter(t => C.cycleOf(cs, t.d) === c)
  const bs = v.plan.buckets.filter(b => !C.accumulates(b.kind)).map(b => ({ b, e: C.envelope(b, c, cs, tx) })).filter(x => x.e.total > 0 || x.e.spent > 0)
  const daily = bs.filter(x => x.b.kind === 'daily'), ids = new Set(daily.map(x => x.b.id))
  const plan = C.sum(daily, x => x.e.total), spent = C.sum(bs, x => x.e.spent), total = C.sum(bs, x => x.e.total)
  const days = Math.max(1, C.diffDays(c.start, end)), upto = isNow ? Math.min(days - 1, Math.max(0, C.diffDays(c.start, v.today))) : days - 1
  const cum = [], ideal = []; let run = 0
  const out = tx.filter(t => t.t === 'out' && ids.has(t.b))
  for (let d = 0; d < days; d++) { const s = C.addDays(c.start, d); run += C.sum(out.filter(t => t.d === s || (d === 0 && t.d < s)), t => t.a); cum.push(d <= upto ? run : null); ideal.push(Math.round(plan * (d + 1) / days)) }
  const saved = C.sum(tx.filter(t => t.t === 'in' && v.byId[t.b]?.kind === 'save'), t => t.a)
  const term = q.trim().replace(/[أإآ]/g, 'ا')
  const list = tx.filter(t => (!only || t.b === only || t.from === only) && (!term || `${txTitle(t, v)} ${txSub(t)} ${C.money(t.a)}`.replace(/[أإآ]/g, 'ا').includes(term)))
  const groups = []; for (const t of list) { const g = groups.at(-1); if (g?.d === t.d) g.x.push(t); else groups.push({ d: t.d, x: [t] }) }
  const csv = async () => {
    const rows = [['التاريخ', 'النوع', 'البند', 'المبلغ', 'ملاحظة'], ...[...v.st.tx].reverse().map(t => [t.d, { out: 'مصروف', in: 'إضافة', move: 'نقل' }[t.t], txTitle(t, v), (t.t === 'out' ? '-' : '') + (t.a / 1000).toFixed(3), txSub(t)])]
    if (!await saveFile(`safi-${v.today}.csv`, '\ufeff' + rows.map(r => r.map(C.csvCell).join(',')).join('\r\n'))) toast('لم يُحفظ الملف.')
  }
  const past = cs.slice(-6).map(x => { const t = v.st.tx.filter(y => C.cycleOf(cs, y.d) === x); return { x, s: C.sum(t.filter(y => y.t === 'in' && v.byId[y.b]?.kind === 'save'), y => y.a), o: C.sum(t.filter(y => y.t === 'out' && !C.accumulates(v.byId[y.b]?.kind)), y => y.a) } })
  const pm = Math.max(1, ...past.flatMap(p => [p.s, p.o]))
  return html`<div class="page log">
    <div class="in"><header class="ph"><div class="cyc"><button type="button" class="ib" aria-label="الراتب السابق" disabled=${i <= 0} onClick=${() => setKey(cs[i - 1].start)}><${Icon} n="b:caret-right" size="20" /></button><p>راتب ${C.monthLabel(c.start)}</p><button type="button" class="ib" aria-label="الراتب التالي" disabled=${i >= cs.length - 1} onClick=${() => setKey(cs[i + 1].start)}><${Icon} n="b:caret-left" size="20" /></button></div>
      <h1 class="huge"><${Roll} v=${spent} big /></h1><p>صرفتها من <${Money} v=${total} /> للمصروف والالتزامات${saved > 0 ? html`، وادخرت <${Money} v=${saved} />` : ''}.</p></header></div>
    <div class="in two-col">
      <section class="card"><h2>المصروف اليومي مقابل الخطة</h2><p class="sub">ابقَ تحت الخط المتقطع ليكفيك المصروف حتى الراتب التالي.</p>
        <${LineChart} title="المصروف اليومي المتراكم" xs=${cum.map((_, d) => C.addDays(c.start, d))} fmtX=${s => C.dateLabel(s, { weekday: true })} xTicks=${[[0, C.dateLabel(c.start)], [days - 1, C.dateLabel(C.addDays(end, -1))]]}
          series=${[{ name: 'ما صرفته', cls: 's-spent', ys: cum, area: true }, { name: 'الخطة', cls: 's-plan', ys: ideal, dash: true }]} />
        <ul class="keys-l"><li class="s-spent"><i></i>ما صرفته</li><li class="s-plan"><i></i>الخطة</li></ul></section>
      <section class="card"><h2>أين ذهب المال</h2><ul class="bars">${[...bs].sort((a, b) => b.e.spent - a.e.spent).map(({ b, e }) => html`<li key=${b.id}><button type="button" aria-pressed=${only === b.id} title="اعرض عملياته فقط" onClick=${() => setOnly(only === b.id ? '' : b.id)}><span><${Icon} n=${b.icon} size="20" /><b>${b.name}</b></span><span class="n"><${Money} v=${e.spent} unit=${false} /><small>من <${Money} v=${e.total} unit=${false} /></small></span><${Bar} v=${e.spent} max=${e.total} tone=${e.left < 0 ? 'bad' : b.kind} label=${`صُرف ${C.money(e.spent)} من ${C.money(e.total)}`} /></button></li>`)}</ul></section>
      ${past.length > 1 && html`<section class="card span"><h2>الأشهر الأخيرة</h2><ul class="keys-l"><li class="k-save"><i></i>ادخار</li><li class="k-daily"><i></i>صرف</li></ul>
        <ul class="hist">${past.map(p => html`<li key=${p.x.start}><button type="button" aria-label=${`راتب ${C.monthLabel(p.x.start)}: ادخار ${C.money(p.s)}، صرف ${C.money(p.o)}`} aria-pressed=${p.x === c} onClick=${() => setKey(p.x.start)}><span class="cols"><i class="k-save" style=${{ height: p.s / pm * 100 + '%' }}></i><i class="k-daily" style=${{ height: p.o / pm * 100 + '%' }}></i></span><b>${C.MONTHS[C.parseD(p.x.start).getMonth()]}</b><small><${Money} v=${p.s} unit=${false} /> · <${Money} v=${p.o} unit=${false} /></small></button></li>`)}</ul></section>`}
      <section class="card span"><header class="sec"><h2>العمليات</h2><button type="button" class="btn small" onClick=${csv}><${Icon} n="b:table" size="16" /><span>ملف إكسل</span></button></header>
        <div class="filters"><label class="search"><${Icon} n="b:magnifying-glass" size="18" /><input id="log-q" type="search" placeholder="ابحث في العمليات" aria-label="ابحث في العمليات" value=${q} onInput=${e => setQ(e.target.value)} /></label>
          ${only && html`<button type="button" class="btn small" onClick=${() => setOnly('')}><span>${v.byId[only]?.name}</span><${Icon} n="b:x" size="14" /></button>`}</div>
        ${groups.length ? groups.map(g => { const o = C.sum(g.x.filter(t => t.t === 'out'), t => t.a); return html`<div class="dayg" key=${g.d}><h3><span>${C.relDay(g.d, v.today)}</span>${o > 0 && html`<${Money} v=${o} unit=${false} />`}</h3><ul class="rows">${g.x.map(t => html`<${TxRow} key=${t.id} t=${t} v=${v} onOpen=${open} />`)}</ul></div>` })
          : html`<${Empty} icon="receipt" title=${tx.length ? 'لا نتائج' : 'لا توجد عمليات بعد'}>${tx.length ? 'جرّب كلمة أخرى أو أزل التصفية.' : 'سجّل أول مصروف من زر الإضافة.'}<//>`}
      </section>
    </div></div>`
}
