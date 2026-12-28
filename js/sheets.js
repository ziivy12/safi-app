// النوافذ: تسجيل عملية، فتح الراتب، تفاصيل بند، تحويلات، إعدادات.
import { html, useState, useEffect, useRef, Icon, Money, Bar, Sheet, Seg, AmountField, TextField, DateField, SelectField, IconPicker, toast, usePrefs, setPrefs } from './ui.js'
import * as C from './core.js'
import { act, leftover, newId } from './model.js'
import { KIND, PICK_ICONS, HIJRI_MONTHS } from './data.js'
import { store, saveFile } from './store.js'

const Btn = ({ kind = '', icon, children, ...p }) => html`<button type="button" class=${'btn ' + kind} ...${p}>${icon && html`<${Icon} n=${icon} size="20" />`}<span>${children}</span></button>`
export { Btn }

const srcName = { salary: 'من الراتب', sweep: 'فائض الراتب السابق', extra: 'دخل إضافي', deposit: 'إيداع' }
export function txTitle(t, v) {
  const b = v.byId[t.b], from = v.byId[t.from]
  if (t.t === 'move') return `نقل من ${from?.name ?? 'بند محذوف'} إلى ${b?.name ?? 'بند محذوف'}`
  if (t.s) return v.plan.seasons.find(s => s.id === t.s)?.name ?? b?.name
  return b?.name ?? 'بند محذوف'
}
export const txSub = t => t.n || (t.t === 'in' ? srcName[t.src] : '')

export function TxRow({ t, v, onOpen, date }) {
  const b = v.byId[t.b]
  const sub = [date && C.relDay(t.d, v.today), txSub(t)].filter(Boolean).join(' · ')
  return html`<li><button type="button" class="tx" onClick=${() => onOpen({ s: 'tx', id: t.id })}>
    <span class=${'chip-i k-' + (b?.kind || 'daily')}><${Icon} n=${t.t === 'move' ? 'b:arrows-left-right' : b?.icon} size="22" /></span>
    <span class="grow"><b>${txTitle(t, v)}</b>${sub && html`<small>${sub}</small>`}</span>
    <${Money} v=${t.t === 'out' ? -t.a : t.a} sign=${t.t === 'in'} unit=${false} full /></button></li>`
}

// ───────── تسجيل عملية ─────────
export function TxSheet({ v, id, preset = {}, onClose }) {
  const old = id && v.st.tx.find(t => t.id === id)
  const lastB = v.st.tx.find(t => t.t === 'out' && v.byId[t.b]?.kind === 'daily' && !v.byId[t.b].gone)?.b
  const buckets = C.live(v.plan), daily = buckets.filter(b => b.kind === 'daily'), rest = buckets.filter(b => b.kind !== 'daily')
  const firstSave = buckets.find(b => b.kind === 'save')
  const [mode, setMode] = useState(old?.t || preset.t || 'out')
  const [amt, setAmt] = useState(old || preset.a ? C.plain(old?.a ?? preset.a).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') : '')
  const [b, setB] = useState(old?.b || preset.b || (preset.t === 'in' ? firstSave?.id : lastB || daily[0]?.id) || buckets[0]?.id)
  const [from, setFrom] = useState(old?.from || preset.from || daily.find(x => x.id !== b)?.id || buckets.find(x => x.id !== b)?.id)
  const [season, setSeason] = useState(old?.s || preset.s || '')
  const [note, setNote] = useState(old?.n || '')
  const [d, setD] = useState(old?.d || v.today)
  const [more, setMore] = useState(false)
  const picked = useRef(false)
  const a = C.parseAmount(amt || '0') || 0
  const B = v.byId[b]

  const press = k => {
    if (k === 'del') return setAmt(s => s.slice(0, -1))
    setAmt(s => {
      if (k === '.') return s.includes('.') ? s : (s || '0') + '.'
      const t = (s === '0' ? '' : s) + k, [i, f = ''] = t.split('.')
      return f.length > 3 || i.length > 6 ? s : t
    })
  }
  const switchMode = m => {
    setMode(m)
    if (picked.current || old) return
    if (m === 'in' && firstSave) setB(firstSave.id)
    if (m === 'out') setB(lastB || daily[0]?.id || buckets[0]?.id)
  }
  const ok = a > 0 && B && (mode !== 'move' || (from && from !== b))
  const save = () => {
    if (!ok) return
    const doc = { t: mode, a, b, d, n: note.trim(), ts: old?.ts || Date.now() }
    if (mode === 'move') doc.from = from
    if (mode === 'in') doc.src = old?.t === 'in' ? old.src : 'extra'
    if (mode === 'out' && B.kind === 'season' && season) doc.s = season
    const undo = act.saveTx(id, doc)
    toast(old ? 'حُفظ التعديل.' : mode === 'out' ? `سُجّل ${C.money(a)} ر.ع من ${B.name}.` : mode === 'in' ? `أُضيف ${C.money(a)} ر.ع إلى ${B.name}.` : `نُقل ${C.money(a)} ر.ع إلى ${B.name}.`, undo)
    onClose()
  }
  const onKey = e => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); save() } return }
    const k = C.toLatinDigits(e.key)
    if (/^\d$/.test(k)) { e.preventDefault(); press(k) }
    else if (k === '.' || e.key === ',') { e.preventDefault(); press('.') }
    else if (e.key === 'Backspace') { e.preventDefault(); press('del') }
    else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); save() }
  }
  // الباقي بعد العملية
  const back = old ? -C.effect(old, b) : 0
  const base = B && (C.accumulates(B.kind) ? v.bal[b] : v.cyc ? v.env[b].left : null)
  const after = base == null || !B ? null : base + back + (mode === 'out' ? -a : a)
  const grid = (list, val, set, name) => html`<div class="pick" role="radiogroup" aria-label=${name}>${list.map(x => html`<button type="button" role="radio" aria-checked=${x.id === val} class=${'k-' + x.kind} onClick=${() => { picked.current = true; set(x.id) }}><${Icon} n=${x.icon} size="26" /><span>${x.name}</span></button>`)}</div>`
  const [i, f] = (amt || '0').split('.')

  return html`<${Sheet} title=${old ? 'تعديل العملية' : 'عملية جديدة'} onClose=${onClose} onKey=${onKey} wide foot=${html`
      ${old && html`<${Btn} kind="ghost danger" icon="b:trash" onClick=${() => { const u = act.delTx(id); toast('حُذفت العملية.', u); onClose() }}>حذف<//>`}
      <${Btn} kind="main grow" disabled=${!ok} onClick=${save}>${a > 0 ? html`${old ? 'احفظ' : mode === 'out' ? 'سجّل' : mode === 'in' ? 'أضف' : 'انقل'} ${C.money(a)} ر.ع` : 'اكتب المبلغ'}<//>`}>
    <div class="txs" tabindex="-1" data-focus>
      <div class="tx-a">
        <${Seg} label="نوع العملية" value=${mode} onInput=${switchMode} options=${[['out', 'مصروف'], ['in', 'دخل إضافي'], ['move', 'نقل']]} />
        <output class=${'amount' + (a ? '' : ' zero')} aria-label="المبلغ"><bdi dir="ltr">${i.replace(/\B(?=(\d{3})+$)/g, ',')}${amt.includes('.') && html`<i>.${f}</i>`}</bdi><small>ر.ع</small></output>
        <div class="keys" dir="ltr">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'del'].map(k => html`<button type="button" aria-label=${k === 'del' ? 'امسح رقمًا' : k === '.' ? 'فاصلة عشرية' : k} onClick=${() => press(k)}>${k === 'del' ? html`<${Icon} n="b:backspace" size="24" />` : k}</button>`)}</div>
      </div>
      <div class="tx-b">
        ${mode === 'move' && html`<h3>من</h3>${grid(buckets.filter(x => x.id !== b), from, setFrom, 'من أي بند')}<h3>إلى</h3>`}
        ${grid(mode === 'out' ? daily : mode === 'in' ? [...buckets.filter(x => C.accumulates(x.kind)), ...daily] : buckets.filter(x => x.id !== from), b, setB, 'البند')}
        ${mode === 'out' && rest.length > 0 && (more || rest.some(x => x.id === b)
          ? html`<h3>من الالتزامات أو الادخار</h3>${grid(rest, b, setB, 'بنود أخرى')}`
          : html`<button type="button" class="link" onClick=${() => setMore(true)}>من الالتزامات أو الادخار<${Icon} n="b:caret-down" size="16" /></button>`)}
        ${mode === 'out' && B?.kind === 'season' && html`<${SelectField} id="tx-season" label="لأي موسم؟" value=${season} onInput=${setSeason} options=${[['', 'غير محدد'], ...v.plan.seasons.map(s => [s.id, s.name])]} />`}
        ${after != null && a > 0 && html`<p class=${'after' + (after < 0 ? ' bad' : '')}>${after < 0 ? html`يتجاوز ${B.name} بمقدار <${Money} v=${-after} />` : html`يبقى في ${B.name} <${Money} v=${after} />`}</p>`}
        <div class="two"><${TextField} id="tx-note" label="ملاحظة" value=${note} onInput=${setNote} placeholder="اختيارية" max="60" />
        <${DateField} id="tx-date" label="التاريخ" value=${d} onInput=${setD} max=${C.addDays(v.today, 31)} /></div>
      </div>
    </div>
  <//>`
}

// ───────── فتح الراتب ─────────
export function OpenSheet({ v, onClose, onOpened }) {
  const early = !v.info.pending
  const [amount, setAmount] = useState(v.plan.salary)
  const start0 = early ? v.today : v.info.first ? v.info.start : C.paydayOnOrBefore(v.today, v.plan.payday)
  const [start, setStart] = useState(start0)
  const saves = C.ofKind(v.plan, 'save'), all = C.live(v.plan)
  const [to, setTo] = useState((saves[0] || all[0])?.id)
  const left = leftover(v)
  const [sweep, setSweep] = useState(saves[0]?.id || '')
  const planned = C.sum(all, b => b.amt), diff = (amount ?? 0) - planned
  const taken = v.st.cycles.some(c => c.start === start) || (v.cyc && start <= v.cyc.start)
  const ok = amount > 0 && !taken
  const next = C.nextPay(start, v.plan.payday)
  return html`<${Sheet} title=${early ? 'وصل الراتب مبكرًا' : `راتب ${C.monthLabel(start)}`} onClose=${onClose} foot=${html`<${Btn} kind="main grow" icon="squares-four" disabled=${!ok} onClick=${() => {
      const undo = act.openCycle(v, { amount, start, diffTo: to, sweepTo: left > 0 ? sweep : '' })
      onOpened(undo)
    }}>وزّع الراتب<//>`}>
    <${AmountField} id="op-amt" label="المبلغ الذي وصلك" value=${amount} onInput=${setAmount} allowZero=${false} />
    <${DateField} id="op-date" label="تاريخ الوصول" value=${start} onInput=${setStart} max=${v.today} min=${v.cyc ? C.addDays(v.cyc.start, 1) : undefined}
      hint=${taken ? null : `الراتب التالي متوقع ${C.dateLabel(next, { weekday: true })}.`} />
    ${taken && html`<p class="after bad">اختر تاريخًا بعد الراتب السابق.</p>`}
    ${amount > 0 && diff !== 0 && html`<${SelectField} id="op-to" label=${diff > 0 ? `الزيادة ${C.money(diff)} ر.ع تذهب إلى` : `النقص ${C.money(-diff)} ر.ع يُخصم من`} value=${to} onInput=${setTo} options=${all.map(b => [b.id, b.name])} />`}
    ${left > 0 && html`<${SelectField} id="op-sweep" label=${`بقي من الراتب السابق ${C.money(left)} ر.ع`} value=${sweep} onInput=${setSweep}
      options=${[...saves.map(b => [b.id, 'انقله إلى ' + b.name]), ['', 'أبقه خارج التوزيع']]} />`}
  <//>`
}

// ───────── تحويلات الادخار ─────────
export function TransferSheet({ v, onClose }) {
  const list = C.live(v.plan).filter(b => v.due[b.id] > 0)
  useEffect(() => { if (!list.length) onClose() }, [list.length])
  const total = C.sum(list, b => v.due[b.id])
  return html`<${Sheet} title="حوّل ادخارك" onClose=${onClose} foot=${html`<${Btn} kind="main grow" icon="b:check" onClick=${() => { const u = act.deposit(v, list.map(b => b.id)); toast(`سُجّل تحويل ${C.money(total)} ر.ع.`, u); onClose() }}>حوّلتها كلها<//>`}>
    <p class="lead">افتح تطبيق البنك وحوّل <${Money} v=${total} /> إلى حساب الادخار، ثم أكّد هنا. لا ينقل الموقع أي مال بنفسه.</p>
    <ul class="rows">${list.map(b => html`<li class="row"><span class=${'chip-i k-' + b.kind}><${Icon} n=${b.icon} size="22" /></span><span class="grow"><b>${b.name}</b></span><${Money} v=${v.due[b.id]} />
      <button type="button" class="btn small" onClick=${() => { const u = act.deposit(v, [b.id]); toast(`سُجّل تحويل ${b.name}.`, u) }}>تم</button></li>`)}</ul>
  <//>`
}

// ───────── تفاصيل بند ─────────
export function BucketSheet({ v, id, onClose, open }) {
  const b = v.byId[id]
  const acc = b && C.accumulates(b.kind)
  const [m, setM] = useState(b?.amt || 0)
  if (!b) return null
  const e = v.env[id], bal = v.bal[id]
  const mine = (acc ? v.st.tx : v.now).filter(t => t.b === id || t.from === id)
  const eta = b.kind === 'save' && C.goalEta(b.target, bal, m, v.info, v.plan.payday, v.due[id])
  const etaNow = b.kind === 'save' && C.goalEta(b.target, bal, b.amt, v.info, v.plan.payday, v.due[id])
  const etaText = x => !x ? null : x.done ? 'اكتمل الهدف.' : x.never ? 'لا يكتمل بهذا المبلغ.' : `يكتمل في ${C.monthLabel(x.date)}، بعد ${C.count(x.n, 'salary', true)}.`
  return html`<${Sheet} title=${b.name} onClose=${onClose} foot=${html`
      <${Btn} kind="ghost" icon="b:pencil-simple" onClick=${() => open({ s: 'edit', id })}>تعديل<//>
      ${acc ? html`<${Btn} kind="ghost" icon="b:minus" onClick=${() => open({ s: 'tx', preset: { t: 'out', b: id } })}>سحب<//><${Btn} kind="main grow" icon="b:plus" onClick=${() => open({ s: 'tx', preset: { t: 'in', b: id } })}>إيداع<//>`
        : b.kind === 'fixed' && e.left > 0 && v.cyc ? html`<${Btn} kind="main grow" icon="b:check" onClick=${() => { const u = act.pay(v, b); toast(`سُجّل دفع ${b.name}.`, u); onClose() }}>دُفع كاملًا<//>`
        : html`<${Btn} kind="main grow" icon="b:plus" onClick=${() => open({ s: 'tx', preset: { t: 'out', b: id } })}>سجّل مصروفًا<//>`}`}>
    ${acc ? html`<div class="stat"><span>الرصيد</span><${Money} v=${bal} big /></div>` : html`<div class="stat"><span>${e.left < 0 ? 'تجاوزت المخصص بمقدار' : 'الباقي هذا الشهر'}</span><${Money} v=${Math.abs(e.left)} big /></div>`}
    ${acc ? b.target > 0 && html`<${Bar} v=${bal} max=${b.target} tone="save" label=${`${Math.round(bal / b.target * 100)}% من الهدف`} /><p class="sub">${Math.min(100, Math.max(0, Math.floor(bal / b.target * 100)))}% من <${Money} v=${b.target} /></p>`
      : html`<${Bar} v=${e.spent} max=${e.total} tone=${e.left < 0 ? 'bad' : b.kind} label=${`صُرف ${C.money(e.spent)} من ${C.money(e.total)}`} /><p class="sub">صُرف <${Money} v=${e.spent} /> من <${Money} v=${e.total} /></p>`}
    ${b.kind === 'save' && b.target > 0 && !etaNow?.done && html`<div class="whatif"><label for="wi">لو ادخرت كل شهر</label><${Money} v=${m} />
      <input id="wi" class="range save" type="range" min="0" max=${Math.max(300000, b.amt * 3)} step="5000" value=${m} style=${{ '--p': `${m / Math.max(300000, b.amt * 3) * 100}%` }} onInput=${ev => setM(+ev.target.value)} />
      <p>${etaText(eta)}</p>
      ${m !== b.amt && html`<button type="button" class="link" onClick=${() => open({ s: 'close', go: 'split', draftAmt: [id, m] })}>اعتمد هذا المبلغ في التوزيع<${Icon} n="b:caret-left" size="16" /></button>`}</div>`}
    <h3>${acc ? 'الحركة' : 'عمليات هذا الشهر'}</h3>
    ${mine.length ? html`<ul class="rows">${mine.slice(0, 30).map(t => html`<${TxRow} t=${t} v=${v} date onOpen=${open} />`)}</ul>` : html`<p class="sub">لا توجد عمليات بعد.</p>`}
  <//>`
}

// ───────── إضافة بند أو تعديله ─────────
export function EditSheet({ v, id, kind = 'daily', onClose, base, onSave }) {
  const plan = base || v.plan
  const old = plan.buckets.find(b => b.id === id)
  const k = old?.kind || kind, acc = C.accumulates(k)
  const [name, setName] = useState(old?.name || '')
  const [icon, setIcon] = useState(old?.icon || { save: 'piggy-bank', fixed: 'receipt', daily: 'shopping-bag', season: 'moon-stars' }[k])
  const [amt, setAmt] = useState(old ? old.amt : 0)
  const [target, setTarget] = useState(old?.target ?? null)
  const bal0 = old && acc ? v.bal[id] ?? old.start ?? 0 : 0
  const [bal, setBal] = useState(bal0)
  const [day, setDay] = useState(old?.day ? String(old.day) : '')
  const [sure, setSure] = useState(false)
  const others = plan.buckets.filter(b => !b.gone && b.kind === 'save' && b.id !== id)
  const [moveTo, setMoveTo] = useState(others[0]?.id || '')
  const ok = name.trim() && amt != null && (!acc || bal != null)
  const save = () => {
    const nb = { ...(old || { id: newId('b').slice(2), kind: k }), name: name.trim(), icon, amt }
    if (acc) nb.start = (old?.start || 0) + bal - bal0
    if (k === 'save') nb.target = target || 0
    if (k === 'fixed') nb.day = day ? +day : null
    onSave({ ...plan, buckets: old ? plan.buckets.map(b => b.id === id ? nb : b) : [...plan.buckets, nb] }, old ? 'حُفظ البند.' : `أُضيف ${nb.name}.`)
    onClose()
  }
  const remove = () => {
    if (bal0 > 0 && !others.length) return
    const next = { ...plan, buckets: plan.buckets.map(b => b.id === id ? { ...b, gone: true, amt: 0 } : b) }
    onSave(next, `حُذف ${old.name}.`, bal0 > 0 ? { t: 'move', a: bal0, from: id, b: moveTo, d: v.today, n: '', ts: Date.now() } : null)
    onClose()
  }
  if (sure) return html`<${Sheet} title=${`حذف ${old.name}؟`} onClose=${() => setSure(false)} foot=${html`<${Btn} kind="ghost" onClick=${() => setSure(false)}>تراجع<//><${Btn} kind="danger grow" icon="b:trash" onClick=${remove} disabled=${bal0 > 0 && !others.length}>احذف البند<//>`}>
    <p class="lead">يختفي البند من التوزيع، وتبقى عملياته السابقة في السجل.</p>
    ${bal0 > 0 && (others.length ? html`<${SelectField} id="ed-move" label=${`رصيده ${C.money(bal0)} ر.ع ينتقل إلى`} value=${moveTo} onInput=${setMoveTo} options=${others.map(b => [b.id, b.name])} />` : html`<p class="after bad">فيه رصيد، ولا يوجد هدف آخر ينتقل إليه. أضف هدفًا آخر أولًا.</p>`)}
  <//>`
  return html`<${Sheet} title=${old ? 'تعديل البند' : `${KIND[k].one} جديد`} onClose=${onClose} foot=${html`${old && k !== 'season' && html`<${Btn} kind="ghost danger" icon="b:trash" onClick=${() => setSure(true)}>حذف<//>`}<${Btn} kind="main grow" disabled=${!ok} onClick=${save}>${old ? 'احفظ' : 'أضف'}<//>`}>
    <${TextField} id="ed-name" label="الاسم" value=${name} onInput=${setName} max="28" placeholder=${{ save: 'سيارة جديدة', fixed: 'قسط أو إيجار', daily: 'النادي' }[k]} />
    <${AmountField} id="ed-amt" label="كل شهر" value=${amt} onInput=${setAmt} />
    ${k === 'save' && html`<${AmountField} id="ed-target" label="المبلغ المستهدف" value=${target} onInput=${setTarget} hint="اتركه فارغًا إن كان ادخارًا بلا سقف." />`}
    ${acc && html`<${AmountField} id="ed-bal" label="الرصيد الموجود الآن" value=${bal} onInput=${setBal} hint="المبلغ الذي جمعته فعلًا لهذا الغرض." />`}
    ${k === 'fixed' && html`<${SelectField} id="ed-day" label="يوم الدفع من الشهر" value=${day} onInput=${setDay} options=${[['', 'غير محدد'], ...Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1)])]} />`}
    <${IconPicker} value=${icon} onInput=${setIcon} icons=${PICK_ICONS} />
  <//>`
}

// ───────── موسم ─────────
export function SeasonSheet({ v, id, onClose }) {
  const old = v.plan.seasons.find(s => s.id === id)
  const [name, setName] = useState(old?.name || ''), [cost, setCost] = useState(old?.cost ?? null), [icon, setIcon] = useState(old?.icon || 'gift')
  const [type, setType] = useState(old ? old.when?.h ? 'h' : old.when?.g ? 'g' : 'x' : 'g')
  const w = (old?.when?.h || old?.when?.g || '1-1').split('-').map(Number)
  const [m, setMo] = useState(String(w[0])), [d, setDa] = useState(String(w[1]))
  const ok = name.trim() && cost > 0
  const names = type === 'h' ? HIJRI_MONTHS : C.MONTHS, days = type === 'h' ? 30 : new Date(2024, +m, 0).getDate()
  const when = type === 'x' ? null : type === 'h' ? { h: `${m}-${Math.min(+d, 29)}` } : { g: `${m.padStart(2, '0')}-${String(Math.min(+d, days)).padStart(2, '0')}` }
  const save = () => {
    const s = { ...(old || { id: newId('s').slice(2) }), name: name.trim(), cost, icon, when }
    const u = act.savePlan(v, { ...v.plan, seasons: old ? v.plan.seasons.map(x => x.id === id ? s : x) : [...v.plan.seasons, s] })
    toast(old ? 'حُفظ الموسم.' : `أُضيف ${s.name}.`, u); onClose()
  }
  const occ = when && C.occurrence(when, C.addDays(v.today, -1))
  return html`<${Sheet} title=${old ? 'تعديل الموسم' : 'موسم جديد'} onClose=${onClose} foot=${html`${old && html`<${Btn} kind="ghost danger" icon="b:trash" onClick=${() => { const u = act.savePlan(v, { ...v.plan, seasons: v.plan.seasons.filter(s => s.id !== id) }); toast(`حُذف ${old.name}.`, u); onClose() }}>حذف<//>`}<${Btn} kind="main grow" disabled=${!ok} onClick=${save}>${old ? 'احفظ' : 'أضف'}<//>`}>
    <${TextField} id="se-name" label="الاسم" value=${name} onInput=${setName} max="28" placeholder="العودة إلى المدارس" />
    <${AmountField} id="se-cost" label="التكلفة المتوقعة" value=${cost} onInput=${setCost} allowZero=${false} />
    <div class="field"><span>الموعد</span><${Seg} label="نوع الموعد" value=${type} onInput=${setType} options=${[['g', 'ميلادي'], ['h', 'هجري'], ['x', 'غير محدد']]} /></div>
    ${type !== 'x' && html`<div class="two"><${SelectField} id="se-m" label="الشهر" value=${m} onInput=${setMo} options=${names.map((n, i) => [String(i + 1), n])} />
      <${SelectField} id="se-d" label="اليوم" value=${String(Math.min(+d, days))} onInput=${setDa} options=${Array.from({ length: type === 'h' ? 29 : days }, (_, i) => [String(i + 1), String(i + 1)])} /></div>`}
    <p class="sub">${type === 'x' ? 'يُوزَّع على اثني عشر شهرًا حتى تحدد موعده.' : occ ? `الموعد القادم ${C.dateLabel(occ, { year: true })}${type === 'h' ? ' تقريبًا، حسب رؤية الهلال' : ''}.` : ''}</p>
    <${IconPicker} value=${icon} onInput=${setIcon} icons=${PICK_ICONS} />
  <//>`
}

// ───────── قبل أن تشتري ─────────
export function WishSheet({ v, onClose }) {
  const [name, setName] = useState(''), [price, setPrice] = useState(null)
  const goals = C.ofKind(v.plan, 'save').filter(b => b.amt > 0)
  const [g, setG] = useState((goals.find(b => b.id === 'travel') || goals[0])?.id)
  const goal = v.byId[g]
  const share = v.safe.share || Math.floor(C.sum(C.ofKind(v.plan, 'daily'), b => b.amt) / 30)
  const x = price > 0 && C.purchaseImpact(price, { share, salary: v.plan.salary, goal })
  return html`<${Sheet} title="قبل أن تشتري" onClose=${onClose} foot=${html`<${Btn} kind="main grow" icon="hourglass-medium" disabled=${!name.trim() || !(price > 0)} onClick=${() => { const u = act.saveWish(null, { name: name.trim(), price, ts: Date.now(), status: 'wait' }); toast('وُضع في الانتظار ثلاثة أيام.', u); onClose() }}>انتظر ثلاثة أيام<//>`}>
    <${TextField} id="wi-name" label="ماذا تريد أن تشتري؟" value=${name} onInput=${setName} placeholder="سماعة جديدة" />
    <${AmountField} id="wi-price" label="السعر" value=${price} onInput=${setPrice} allowZero=${false} />
    ${goals.length > 1 && html`<${SelectField} id="wi-goal" label="قارنه بهدف" value=${g} onInput=${setG} options=${goals.map(b => [b.id, b.name])} />`}
    ${x && html`<ul class="impact">
      <li><b>${x.pct < 1 ? 'أقل من 1' : x.pct}%</b><span>من راتبك الشهري</span></li>
      ${x.days && html`<li><b>${C.count(x.days, 'day')}</b><span>من مصروفك اليومي</span></li>`}
      ${x.delay && html`<li><b>${C.count(x.delay, 'day')}</b><span>تأخير عن هدف ${goal.name}</span></li>`}
    </ul>`}
  <//>`
}

// ───────── الإعدادات ─────────
export const SYNC = {
  local: ['cloud-slash', 'محفوظ على هذا الجهاز فقط', 'نزّل نسخة احتياطية من حين إلى آخر.'],
  loading: ['cloud-check', 'جارٍ الوصول إلى بياناتك', ''],
  saving: ['cloud-check', 'جارٍ الحفظ', ''],
  ok: ['cloud-check', 'محفوظ في حسابك', 'تجد البيانات نفسها على كل جهاز تفتح منه الموقع بحسابك.'],
  late: ['cloud-slash', 'تأخر الاتصال', 'ما تسجله الآن محفوظ على هذا الجهاز ويُرفع عند عودة الاتصال.'],
  error: ['cloud-slash', 'تعذّر الحفظ في حسابك', 'تعديلاتك محفوظة على هذا الجهاز. أعد فتح الموقع لاحقًا لرفعها.'],
}
export function PrefsSheet({ v, onClose, open }) {
  const prefs = usePrefs()
  const [salary, setSalary] = useState(v.plan.salary), [day, setDay] = useState(String(v.plan.payday))
  const [sure, setSure] = useState(false), [msg, setMsg] = useState(null), file = useRef()
  const dirty = salary > 0 && (salary !== v.plan.salary || +day !== v.plan.payday)
  const [ic, t, s] = SYNC[v.st.status] || SYNC.local
  const doExport = async () => { setMsg(await saveFile(`safi-${v.today}.json`, JSON.stringify({ app: 'safi', v: 1, date: v.today, docs: store.docs() }, null, 1)) ? null : 'لم يُحفظ الملف. يمكنك نسخ النص بدلًا منه.') }
  const doCopy = async () => { try { await navigator.clipboard.writeText(JSON.stringify({ app: 'safi', v: 1, date: v.today, docs: store.docs() })); toast('نُسخت كل البيانات.') } catch { setMsg('منع المتصفح النسخ.') } }
  const doImport = async e => {
    const f = e.target.files[0]; e.target.value = ''
    if (!f) return
    let o; try { o = JSON.parse(await f.text()) } catch { return setMsg('تعذّرت قراءة الملف.') }
    const bad = C.validBackup(o)
    if (bad) return setMsg(bad)
    const u = store.replaceAll(o.docs); toast('استُعيدت النسخة الاحتياطية.', u); onClose()
  }
  if (sure) return html`<${Sheet} title="مسح كل البيانات؟" onClose=${() => setSure(false)} foot=${html`<${Btn} kind="ghost" onClick=${() => setSure(false)}>تراجع<//><${Btn} kind="danger grow" icon="b:trash" onClick=${() => { const u = store.replaceAll({}); toast('مُسحت البيانات.', u); onClose() }}>امسح كل شيء<//>`}>
    <p class="lead">يُحذف التوزيع والأهداف وكل العمليات، ويعود الموقع كأول مرة. نزّل نسخة احتياطية قبل ذلك إن احتجت إليها.</p><//>`
  return html`<${Sheet} title="الإعدادات" onClose=${onClose} foot=${dirty && html`<${Btn} kind="main grow" onClick=${() => { const u = act.savePlan(v, { ...v.plan, salary, payday: +day }); toast('حُفظت الإعدادات.', u); onClose(); if (salary !== v.plan.salary) open({ s: 'close', go: 'split' }) }}>احفظ<//>`}>
    <div class="two"><${AmountField} id="pr-sal" label="الراتب الشهري" value=${salary} onInput=${setSalary} allowZero=${false} />
    <${SelectField} id="pr-day" label="يوم الراتب" value=${day} onInput=${setDay} options=${Array.from({ length: 31 }, (_, i) => [String(i + 1), i === 30 ? 'آخر الشهر' : String(i + 1)])} /></div>
    <p class="sub">إن وافق الجمعة أو السبت حُسب من الخميس الذي قبله.</p>
    ${v.cyc && !v.info.pending && v.info.daysLeft <= 14 && html`<${Btn} kind="ghost" icon="wallet" onClick=${() => open({ s: 'open' })}>وصل الراتب مبكرًا<//>`}
    <h3>المظهر</h3>
    <${Seg} label="المظهر" value=${prefs.theme} onInput=${x => setPrefs({ theme: x })} options=${[['auto', 'تلقائي', 'b:circle-half'], ['light', 'نهار', 'b:sun'], ['dark', 'ليل', 'b:moon']]} />
    <h3>البيانات</h3>
    <p class="sync"><${Icon} n=${ic} size="28" /><span><b>${t}</b>${s && html`<small>${s}</small>`}</span></p>
    ${store.saveFailed && html`<p class="after bad">ذاكرة المتصفح ممتلئة أو مغلقة، ولم يُحفظ آخر تعديل على هذا الجهاز.</p>`}
    <div class="btns"><${Btn} kind="ghost" icon="b:download-simple" onClick=${doExport}>نسخة احتياطية<//><${Btn} kind="ghost" icon="b:upload-simple" onClick=${() => file.current.click()}>استعادة<//><${Btn} kind="ghost" icon="b:copy" onClick=${doCopy}>نسخ النص<//></div>
    <input ref=${file} id="pr-file" type="file" accept=".json,application/json" hidden onChange=${doImport} />
    ${msg && html`<p class="after bad" role="alert">${msg}</p>`}
    <button type="button" class="link danger" onClick=${() => setSure(true)}>مسح كل البيانات</button>
  <//>`
}
