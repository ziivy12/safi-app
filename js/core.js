// منطق «صافي» الخالص: لا يلمس الصفحة ولا التخزين، وكل المبالغ أعداد صحيحة بالبيسة (1 ر.ع = 1000).

// ───────────── المبالغ ─────────────
export const OMR = 1000

export function toLatinDigits(s) {
  return String(s)
    .replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660)
    .replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6f0)
    .replace(/٫/g, '.')
    .replace(/[٬،,\s\u200e\u200f]/g, '')
}

/** نص يكتبه المستخدم ← بيسة، أو null إن لم يكن مبلغًا صالحًا. */
export function parseAmount(s) {
  const t = toLatinDigits(s)
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(t)) return null
  const [i, d = ''] = t.split('.')
  const v = Number(i || 0) * OMR + Number((d + '000').slice(0, 3))
  return Number.isSafeInteger(v) && v <= 1e9 ? v : null
}

const group = n => String(n).replace(/\B(?=(\d{3})+$)/g, ',')

export function parts(b) {
  const a = Math.abs(Math.round(b))
  return { neg: b < 0 && a > 0, int: group(Math.floor(a / OMR)), dec: String(a % OMR).padStart(3, '0') }
}
/** 110 أو 2.500 — الكسر يظهر فقط حين يوجد. */
export function money(b, full = false) {
  const p = parts(b)
  return (p.neg ? '−' : '') + p.int + (full || p.dec !== '000' ? '.' + p.dec : '')
}
/** قيمة قابلة للتحرير داخل حقل إدخال. */
export const plain = b => money(b).replace(/,/g, '').replace('−', '-')

// ───────────── العدد والمعدود ─────────────
// forms: [مفرد، مثنى مرفوع، مثنى مجرور، جمع، مفرد منصوب، مفرد مجرور]
export const W = {
  day: ['يوم واحد', 'يومان', 'يومين', 'أيام', 'يومًا', 'يوم'],
  month: ['شهر واحد', 'شهران', 'شهرين', 'أشهر', 'شهرًا', 'شهر'],
  salary: ['راتب واحد', 'راتبان', 'راتبين', 'رواتب', 'راتبًا', 'راتب'],
  op: ['عملية واحدة', 'عمليتان', 'عمليتين', 'عمليات', 'عملية', 'عملية'],
  hour: ['ساعة واحدة', 'ساعتان', 'ساعتين', 'ساعات', 'ساعة', 'ساعة'],
}
export function count(n, w, genitive = false) {
  const f = typeof w === 'string' ? W[w] : w
  if (n === 1) return f[0]
  if (n === 2) return genitive ? f[2] : f[1]
  const r = n % 100
  const noun = r >= 3 && r <= 10 ? f[3] : r >= 11 ? f[4] : f[5]
  return `${group(n)} ${noun}`
}

// ───────────── التواريخ (نص محلي YYYY-MM-DD) ─────────────
const p2 = n => String(n).padStart(2, '0')
export const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
export const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) }
export const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(parseD(s)) === s
export const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return iso(d) }
const utc = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) }
export const diffDays = (a, b) => Math.round((utc(b) - utc(a)) / 864e5)
export const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
export const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
export function dateLabel(s, { year = false, weekday = false } = {}) {
  const d = parseD(s)
  return (weekday ? WEEKDAYS[d.getDay()] + ' ' : '') + `${d.getDate()} ${MONTHS[d.getMonth()]}` + (year ? ` ${d.getFullYear()}` : '')
}
export const monthLabel = s => { const d = parseD(s); return `${MONTHS[d.getMonth()]} ${d.getFullYear()}` }
export function relDay(s, today) {
  const n = diffDays(today, s)
  if (n === 0) return 'اليوم'
  if (n === -1) return 'أمس'
  if (n === 1) return 'غدًا'
  if (n === 2) return 'بعد غد'
  return dateLabel(s, { weekday: true, year: s.slice(0, 4) !== today.slice(0, 4) && Math.abs(n) > 200 })
}

// ───────────── يوم الراتب ─────────────
/** موعد الراتب في شهر معيّن: يُقدَّم إلى الخميس إن وافق الجمعة أو السبت. */
export function paydayIn(y, m, day) {
  const last = new Date(y, m + 1, 0).getDate()
  const d = new Date(y, m, Math.min(day, last), 12)
  if (d.getDay() === 5) d.setDate(d.getDate() - 1)
  else if (d.getDay() === 6) d.setDate(d.getDate() - 2)
  return iso(d)
}
export function paydayAfter(s, day) {
  const d = parseD(s)
  for (let i = 0; i < 4; i++) {
    const p = paydayIn(d.getFullYear(), d.getMonth() + i, day)
    if (p > s) return p
  }
}
export function paydayOnOrBefore(s, day) {
  const d = parseD(s)
  for (let i = 1; i > -3; i--) {
    const p = paydayIn(d.getFullYear(), d.getMonth() + i, day)
    if (p <= s) return p
  }
}
/** الراتب التالي لدورة بدأت في start. الهامش 12 يومًا يستوعب راتبًا نزل مبكرًا. */
export const nextPay = (start, day) => paydayAfter(addDays(start, 12), day)

/** حالة الدورة الحالية: المفتوحة، وموعد الراتب القادم، وهل حان ولم يُفتح. */
export function cycleInfo(cycles, plan, today) {
  const sorted = [...cycles].sort((a, b) => a.start < b.start ? -1 : 1)
  const last = sorted.at(-1)
  if (!last) {
    const start = paydayOnOrBefore(today, plan.payday)
    return { first: true, pending: true, cycle: null, start, next: nextPay(start, plan.payday), daysLeft: 0, daysTotal: 0, daysGone: 0 }
  }
  const next = nextPay(last.start, plan.payday)
  const pending = today >= next
  return {
    first: false, pending, cycle: last, start: last.start, next,
    daysLeft: Math.max(0, diffDays(today, next)),
    daysTotal: diffDays(last.start, next),
    daysGone: Math.max(0, Math.min(diffDays(last.start, today), diffDays(last.start, next))),
  }
}
/** الدورة التي يقع فيها تاريخ ما (ما قبل أول دورة يُحسب عليها). */
export function cycleOf(cycles, date) {
  const s = [...cycles].sort((a, b) => a.start < b.start ? -1 : 1)
  let hit = s[0] || null
  for (const c of s) if (c.start <= date) hit = c
  return hit
}

// ───────────── البنود ─────────────
export const KINDS = ['save', 'season', 'fixed', 'daily']
export const accumulates = k => k === 'save' || k === 'season'
export const live = plan => plan.buckets.filter(b => !b.gone)
export const ofKind = (plan, k) => live(plan).filter(b => b.kind === k)
export const sum = (xs, f = x => x) => xs.reduce((a, x) => a + f(x), 0)

/** الأثر الصافي لعملية على بند: موجب إذا زادته. */
export function effect(t, id) {
  if (t.t === 'out') return t.b === id ? -t.a : 0
  if (t.t === 'in') return t.b === id ? t.a : 0
  if (t.t === 'move') return (t.b === id ? t.a : 0) - (t.from === id ? t.a : 0)
  return 0
}

/** رصيد بند متراكم (ادخار أو مواسم) منذ البداية. */
export const balance = (b, tx) => (b.start || 0) + sum(tx, t => effect(t, b.id))

/** وضع بند داخل دورة: المخصص، والمضاف، والمصروف، والباقي. */
export function envelope(b, cycle, cycles, tx) {
  const alloc = cycle?.alloc?.[b.id] ?? 0
  let added = 0, spent = 0
  for (const t of tx) {
    if (cycleOf(cycles, t.d) !== cycle) continue
    if (t.t === 'out') { if (t.b === b.id) spent += t.a } else added += effect(t, b.id)
  }
  return { alloc, added, spent, total: alloc + added, left: alloc + added - spent }
}
/** ما أودعته فعلًا من راتب هذه الدورة في بند متراكم. */
export function funded(b, cycle, cycles, tx) {
  return sum(tx.filter(t => t.t === 'in' && t.src === 'salary' && t.b === b.id && cycleOf(cycles, t.d) === cycle), t => t.a)
}

/** حد الصرف الآمن اليوم من البنود اليومية. */
export function safeToday(plan, info, cycles, tx, today) {
  const { cycle, daysLeft } = info
  const ds = plan.buckets.filter(b => b.kind === 'daily' && (!b.gone || (cycle?.alloc?.[b.id] ?? 0) > 0))
  const left = sum(ds, b => envelope(b, cycle, cycles, tx).left)
  const ids = new Set(ds.map(b => b.id))
  const spent = sum(tx.filter(t => t.t === 'out' && t.d === today && ids.has(t.b)), t => t.a)
  if (!cycle || daysLeft < 1) return { left, spent, share: 0, safe: 0, tomorrow: 0 }
  const share = Math.max(0, Math.floor((left + spent) / daysLeft))
  return {
    left, spent, share, safe: share - spent,
    tomorrow: daysLeft > 1 ? Math.max(0, Math.floor(left / (daysLeft - 1))) : 0,
  }
}

// ───────────── التوزيع ─────────────
/** يوزّع total على أوزان بوحدة صحيحة دون أن يضيع أو يزيد شيء. */
export function distribute(total, weights, unit = OMR) {
  const w = sum(weights)
  if (!weights.length) return []
  const units = Math.floor(total / unit)
  const raw = weights.map(x => (w ? x / w : 1 / weights.length) * units)
  const out = raw.map(Math.floor)
  let rest = units - sum(out)
  const order = raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  for (let i = 0; rest > 0; i++, rest--) out[order[i % order.length][1]]++
  const res = out.map(x => x * unit)
  res[weights.indexOf(Math.max(...weights))] += total - units * unit
  return res
}

/** يضبط مجموع الادخار ويترك الباقي للمصروف اليومي، دون المساس بالالتزامات والمواسم. */
export function setSaving(buckets, salary, saveTotal) {
  const act = buckets.filter(b => !b.gone)
  const rest = sum(act.filter(b => b.kind === 'season' || b.kind === 'fixed'), b => b.amt)
  const saves = act.filter(b => b.kind === 'save'), days = act.filter(b => b.kind === 'daily')
  const room = Math.max(0, salary - rest)
  const s = !saves.length ? 0 : !days.length ? room : Math.max(0, Math.min(room, saveTotal))
  const a = distribute(s, saves.map(b => b.amt)), d = distribute(room - s, days.map(b => b.amt))
  const next = new Map([...saves.map((b, i) => [b.id, a[i]]), ...days.map((b, i) => [b.id, d[i]])])
  return buckets.map(b => next.has(b.id) ? { ...b, amt: next.get(b.id) } : b)
}

/** يوائم التوزيع مع مبلغ وصل أكثر أو أقل من المعتاد. */
export function fitAlloc(plan, amount, targetId) {
  const bs = live(plan)
  const alloc = Object.fromEntries(bs.map(b => [b.id, b.amt]))
  let diff = amount - sum(bs, b => b.amt)
  if (diff >= 0) { if (diff && alloc[targetId] != null) alloc[targetId] += diff; return alloc }
  const order = [targetId, ...['save', 'daily', 'season', 'fixed'].flatMap(k => bs.filter(b => b.kind === k).map(b => b.id))]
  for (const id of order) {
    if (diff >= 0) break
    const cut = Math.min(alloc[id] ?? 0, -diff)
    alloc[id] -= cut; diff += cut
  }
  return alloc
}

// ───────────── الأهداف ─────────────
/** عدد الرواتب حتى يكتمل الهدف وتاريخ اكتماله. */
export function goalEta(target, bal, monthly, info, payday, pendingNow = 0) {
  const need = target - bal
  if (!target) return null
  if (need <= 0) return { done: true, n: 0 }
  if (monthly <= 0) return { never: true }
  let rem = need - pendingNow, n = pendingNow > 0 ? 1 : 0, d = info.start
  if (rem > 0) {
    const more = Math.ceil(rem / monthly)
    n += more
    if (n > 600) return { never: true }
    d = info.first ? info.start : info.next
    for (let i = 1; i < more; i++) d = nextPay(d, payday)
  }
  return { n, date: d }
}

export function projection(startBal, monthly, months) {
  return Array.from({ length: months + 1 }, (_, i) => startBal + monthly * i)
}

// ───────────── المواسم ─────────────
const hijriFmt = (() => {
  try { return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', day: 'numeric', timeZone: 'UTC' }) } catch { return null }
})()
const hijriCache = new Map()
/** أول موافقة ميلادية (تقريبية) لتاريخ هجري بعد تاريخ معيّن. */
export function hijriAfter(hm, hd, after) {
  if (!hijriFmt) return null
  const key = `${hm}/${hd}/${after}`
  if (hijriCache.has(key)) return hijriCache.get(key)
  let res = null
  for (let i = 1; i <= 390 && !res; i++) {
    const s = addDays(after, i)
    const ps = hijriFmt.formatToParts(new Date(utc(s)))
    const m = +ps.find(p => p.type === 'month')?.value, d = +ps.find(p => p.type === 'day')?.value
    if (m === hm && d === hd) res = s
  }
  hijriCache.set(key, res)
  return res
}
/** الموعد القادم لموسم بعد تاريخ معيّن. when: {g:'MM-DD'} أو {h:'M-D'} أو null */
export function occurrence(when, after) {
  if (when?.h) { const [m, d] = when.h.split('-').map(Number); return hijriAfter(m, d, after) }
  if (when?.g) {
    const y = +after.slice(0, 4)
    for (const yy of [y, y + 1]) {
      const last = new Date(yy, +when.g.slice(0, 2), 0).getDate()
      const s = `${yy}-${when.g.slice(0, 2)}-${p2(Math.min(+when.g.slice(3), last))}`
      if (s > after) return s
    }
  }
  return null
}

/**
 * خطة صندوق المواسم: مواعيد السنة القادمة، وما يكفيه الرصيد مع التحويل الحالي،
 * وأقل مبلغ شهري يغطيها كلها في وقتها.
 */
export function seasonPlan({ seasons, bal, monthly, pendingNow = 0, tx, today, payday, next }) {
  const horizon = addDays(today, 365)
  const events = []
  for (const s of seasons) {
    const paid = tx.filter(t => t.s === s.id && t.t === 'out').map(t => t.d).sort().at(-1)
    let date
    if (s.when) {
      date = occurrence(s.when, addDays(today, -1))
      // دُفع قريبًا من هذا الموعد؟ انتقل إلى الذي يليه
      if (paid && date && Math.abs(diffDays(paid, date)) <= 60) date = occurrence(s.when, date)
    } else date = paid ? addDays(paid, 365) : horizon
    if (date) events.push({ id: s.id, name: s.name, icon: s.icon, cost: s.cost, when: s.when, date, paid: paid || null, soft: !s.when })
  }
  events.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0)
  const inYear = events.filter(e => e.date <= horizon)
  const pays = []
  for (let d = next; d && d <= addDays(horizon, 1) && pays.length < 14; d = nextPay(d, payday)) pays.push(d)
  // محاكاة بالمبلغ الحالي
  let cash = bal + pendingNow, i = 0
  for (const e of events) {
    while (i < pays.length && pays[i] <= e.date) { cash += monthly; i++ }
    e.short = e.date <= horizon ? Math.max(0, e.cost - Math.max(0, cash)) : 0
    cash = Math.max(0, cash - e.cost)
  }
  // أقل مبلغ شهري كافٍ
  let need = 0, cum = 0, now = 0
  for (const e of inYear) {
    cum += e.cost
    const n = pays.filter(p => p <= e.date).length
    const gap = cum - bal - pendingNow
    if (gap <= 0) continue
    if (n) need = Math.max(need, gap / n); else now = Math.max(now, gap)
  }
  const yearly = sum(seasons, s => s.cost)
  return { events, need: Math.ceil(need / OMR) * OMR, now, yearly, average: Math.ceil(yearly / 12 / OMR) * OMR }
}

// ───────────── لوحة المربعات ─────────────
/**
 * يصفّ البنود في صفوف مرتبة بمساحات تتناسب مع مبالغها.
 * items: [{id, w}] ← [{id, x, y, w, h}] من اليمين إلى اليسار ومن الأعلى إلى الأسفل.
 */
export function layoutFields(items, W_, H_, { gap = 8, min = 0.026 } = {}) {
  const xs = items.filter(i => i.w > 0)
  if (!xs.length || W_ <= 0 || H_ <= 0) return []
  const tot = sum(xs, i => i.w)
  const v = xs.map(i => Math.max(i.w / tot, min)), vt = sum(v)
  const area = v.map(x => x / vt * W_ * H_)
  const worst = (from, to) => {
    const s = sum(area.slice(from, to)), h = s / W_
    return Math.max(...area.slice(from, to).map(a => { const w = a / h; return Math.max(w / h, h / w * 1.25) }))
  }
  // برمجة ديناميكية: أفضل تقسيم للصفوف مع الحفاظ على الترتيب
  const n = xs.length, best = Array(n + 1).fill(Infinity), cut = Array(n + 1).fill(0)
  best[0] = 0
  for (let j = 1; j <= n; j++) for (let i = 0; i < j; i++) {
    const c = Math.max(best[i], worst(i, j))
    if (c < best[j] - 1e-9) { best[j] = c; cut[j] = i }
  }
  const rows = []
  for (let j = n; j > 0; j = cut[j]) rows.unshift([cut[j], j])
  const out = []
  let y = 0
  for (const [a, b] of rows) {
    const s = sum(area.slice(a, b)), h = s / W_
    let x = W_
    for (let i = a; i < b; i++) {
      const w = area[i] / h
      x -= w
      out.push({ id: xs[i].id, x: x + gap / 2, y: y + gap / 2, w: w - gap, h: h - gap, row: rows.findIndex(r => r[0] === a) })
    }
    y += h
  }
  return out
}

// ───────────── ملاحظات ─────────────
/** أهم ملاحظة واحدة تستحق أن تظهر الآن. */
export function insight(plan, info, cycles, tx, today) {
  if (!info.cycle || info.pending) return null
  const elapsed = info.daysTotal ? Math.min(1, (info.daysGone + 1) / info.daysTotal) : 0
  const ds = ofKind(plan, 'daily').map(b => ({ b, e: envelope(b, info.cycle, cycles, tx) }))
  const over = ds.filter(x => x.e.left < 0).sort((a, b) => a.e.left - b.e.left)[0]
  if (over) return { type: 'over', b: over.b, over: -over.e.left }
  const fast = ds.filter(x => x.e.total > 0 && x.e.spent >= 5 * OMR)
    .map(x => ({ ...x, r: x.e.spent / x.e.total }))
    .filter(x => x.r > elapsed + 0.2).sort((a, b) => (b.r - elapsed) - (a.r - elapsed))[0]
  if (fast) return { type: 'fast', b: fast.b, spent: Math.round(fast.r * 100), time: Math.round(elapsed * 100) }
  const total = sum(ds, x => x.e.total), spent = sum(ds, x => x.e.spent)
  if (info.daysGone >= 5 && total > 0 && tx.filter(t => t.t === 'out').length >= 5) {
    const ahead = Math.round(total * elapsed - spent)
    if (ahead > 5 * OMR) return { type: 'ahead', amount: ahead }
  }
  return null
}

/** أثر شراء محتمل: كم يومًا من المصروف، وكم يؤخر هدفًا. */
export function purchaseImpact(price, { share, salary, goal }) {
  return {
    days: share > 0 ? Math.ceil(price / share) : null,
    pct: salary > 0 ? Math.round(price / salary * 100) : null,
    delay: goal && goal.amt > 0 ? Math.max(1, Math.round(price / goal.amt * 30)) : null,
  }
}

// ───────────── التحقق من نسخة احتياطية ─────────────
export function validBackup(o) {
  if (!o || o.app !== 'safi' || typeof o.docs !== 'object' || !o.docs) return 'هذا الملف ليس نسخة احتياطية من صافي.'
  const int = n => Number.isSafeInteger(n) && n >= 0
  for (const [id, d] of Object.entries(o.docs)) {
    if (!/^(plan|c-\d{4}-\d\d-\d\d|[tw]-[\w-]{4,40})$/.test(id) || !d || typeof d !== 'object') return 'الملف يحتوي على سجلات غير معروفة.'
    const ok = d.k === 'plan' ? id === 'plan' && int(d.salary) && d.payday >= 1 && d.payday <= 31 && Array.isArray(d.buckets) && Array.isArray(d.seasons) &&
        d.buckets.every(b => b && typeof b.id === 'string' && typeof b.name === 'string' && KINDS.includes(b.kind) && int(b.amt)) &&
        d.seasons.every(s => s && typeof s.id === 'string' && typeof s.name === 'string' && int(s.cost))
      : d.k === 'cycle' ? isDate(d.start) && int(d.salary) && d.alloc && typeof d.alloc === 'object' && Object.values(d.alloc).every(int)
      : d.k === 'tx' ? ['in', 'out', 'move'].includes(d.t) && int(d.a) && isDate(d.d) && typeof d.b === 'string'
      : d.k === 'wish' ? typeof d.name === 'string' && int(d.price) && Number.isFinite(d.ts) : false
    if (!ok) return 'في الملف سجل تالف، ولم يُستورد شيء.'
  }
  if (!o.docs.plan) return 'الملف لا يحتوي على التوزيع.'
  return null
}

export const csvCell = v => {
  let s = String(v ?? '')
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
