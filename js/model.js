// يجمع حالة التخزين في صورة واحدة جاهزة للعرض، ويحوي كل أفعال المستخدم.
import * as C from './core.js'
import { store, newId } from './store.js'
import { DEFAULT_PLAN } from './data.js'

let memo = {}
export function derive(st, today) {
  if (memo.st === st && memo.today === today) return memo.out
  const plan = st.plan || DEFAULT_PLAN
  const info = C.cycleInfo(st.cycles, plan, today)
  const cyc = info.cycle
  const now = cyc ? st.tx.filter(t => C.cycleOf(st.cycles, t.d) === cyc) : []
  const env = {}, bal = {}, due = {}
  for (const b of plan.buckets) {
    env[b.id] = C.envelope(b, cyc, st.cycles, now)
    if (C.accumulates(b.kind)) {
      bal[b.id] = C.balance(b, st.tx)
      due[b.id] = b.gone || !cyc ? 0 : Math.max(0, env[b.id].alloc - C.funded(b, cyc, st.cycles, now))
    }
  }
  const byId = Object.fromEntries(plan.buckets.map(b => [b.id, b]))
  const safe = C.safeToday(plan, info, st.cycles, now, today)
  const seasonB = C.ofKind(plan, 'season')[0]
  const seasons = seasonB && C.seasonPlan({
    seasons: plan.seasons, bal: bal[seasonB.id], monthly: seasonB.amt, pendingNow: due[seasonB.id], tx: st.tx, today,
    payday: plan.payday, next: info.first ? info.start : info.next,
  })
  const out = { st, today, plan, info, cyc, now, env, bal, due, byId, safe, seasonB, seasons, saved: C.sum(plan.buckets.filter(b => b.kind === 'save'), b => bal[b.id]) }
  memo = { st, today, out }
  return out
}

/** ما بقي من الدورة السابقة في البنود الشهرية، ويمكن ترحيله إلى الادخار. */
export const leftover = v => v.cyc ? Math.max(0, C.sum(v.plan.buckets.filter(b => !C.accumulates(b.kind)), b => v.env[b.id].left)) : 0

export const act = {
  openCycle(v, { amount, start, diffTo, sweepTo }) {
    const ops = { plan: v.st.plan || structuredClone(DEFAULT_PLAN) }
    ops['c-' + start] = { k: 'cycle', start, salary: amount, alloc: C.fitAlloc(v.plan, amount, diffTo), ts: Date.now() }
    const left = leftover(v)
    if (sweepTo && left > 0) ops[newId('t')] = { k: 'tx', t: 'in', src: 'sweep', a: left, b: sweepTo, d: start, n: 'فائض الراتب السابق', ts: Date.now() }
    return store.apply(ops)
  },
  /** تأكيد تحويل حصص الادخار والمواسم في البنك. */
  deposit(v, ids) {
    const ops = {}
    ids.forEach((id, i) => { if (v.due[id] > 0) ops[newId('t')] = { k: 'tx', t: 'in', src: 'salary', a: v.due[id], b: id, d: v.today, n: '', ts: Date.now() + i } })
    return store.apply(ops)
  },
  pay(v, b) {
    const left = v.env[b.id].left
    return store.apply({ [newId('t')]: { k: 'tx', t: 'out', a: left, b: b.id, d: v.today, n: '', ts: Date.now() } })
  },
  saveTx: (id, tx) => store.apply({ [id || newId('t')]: { k: 'tx', ...tx } }),
  delTx: id => store.apply({ [id]: null }),
  /** يحفظ التوزيع، ويعدّل الدورة المفتوحة بفرق كل بند. */
  savePlan(v, plan) {
    const ops = { plan }
    if (v.cyc && !v.info.pending) {
      const old = Object.fromEntries(v.plan.buckets.filter(b => !b.gone).map(b => [b.id, b.amt]))
      const alloc = { ...v.cyc.alloc }
      for (const b of plan.buckets) {
        const now = b.gone ? 0 : b.amt, was = old[b.id] ?? 0
        if (now !== was) alloc[b.id] = Math.max(0, (alloc[b.id] ?? 0) + now - was)
      }
      ops['c-' + v.cyc.start] = { ...v.cyc, salary: Math.max(0, v.cyc.salary + plan.salary - v.plan.salary), alloc }
    }
    return store.apply(ops)
  },
  saveWish: (id, w) => store.apply({ [id || newId('w')]: w && { k: 'wish', ...w } }),
}
export { newId }
