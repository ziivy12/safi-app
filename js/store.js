// التخزين: كل سجل مستند مستقل بمعرّف (plan · c-التاريخ · t-… · w-…).
// يُحفظ فورًا على الجهاز، ثم يُزامَن مع مساحة المستخدم الخاصة إن وُجدت (window.claude).
const KEY = 'safi.docs.v1', QKEY = 'safi.queue.v1', SKEY = 'safi.synced.v1'

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true } catch { return false } }

let docs = read(KEY, {})
let queue = read(QKEY, {})        // معرّف ← مستند أو null (حذف) لم يصل بعد
let everSynced = read(SKEY, false)
let col = null, flushing = false, timer = 0, stalled = 0
let status = globalThis.claude?.use ? 'loading' : 'local'   // loading · ok · saving · late · error · local
const subs = new Set()
let view = null

function build() {
  const cycles = [], tx = [], wishes = []
  let plan = null
  for (const [id, d] of Object.entries(docs)) {
    if (!d) continue
    if (d.k === 'plan') plan = d
    else if (d.k === 'cycle') cycles.push(d)
    else if (d.k === 'tx') tx.push({ ...d, id })
    else if (d.k === 'wish') wishes.push({ ...d, id })
  }
  cycles.sort((a, b) => a.start < b.start ? -1 : 1)
  tx.sort((a, b) => a.d !== b.d ? (a.d < b.d ? 1 : -1) : (b.ts || 0) - (a.ts || 0))
  wishes.sort((a, b) => b.ts - a.ts)
  return { plan, cycles, tx, wishes, status, empty: !Object.keys(docs).length }
}
function emit() { view = null; subs.forEach(f => f()) }
function setStatus(s) { if (s !== status) { status = s; emit() } }

export const store = {
  get: () => view ||= build(),
  subscribe(f) { subs.add(f); return () => subs.delete(f) },
  docs: () => docs,
  /** يطبّق تغييرات {معرّف: مستند|null} ويعيد دالة تراجع. */
  apply(ops) {
    const back = {}
    docs = { ...docs }
    for (const [id, d] of Object.entries(ops)) {
      back[id] = docs[id] ?? null
      if (d) docs[id] = d; else delete docs[id]
      if (status !== 'local') queue[id] = d
    }
    store.saveFailed = !write(KEY, docs)
    // نسخة بلا حساب: اطلب من المتصفح ألا يمسح البيانات من تلقاء نفسه
    if (status === 'local' && !kept) { kept = true; navigator.storage?.persist?.().catch(() => {}) }
    write(QKEY, queue)
    emit(); flush()
    return () => store.apply(back)
  },
  replaceAll(next) {
    const ops = { ...next }
    for (const id of Object.keys(docs)) if (!(id in ops)) ops[id] = null
    return store.apply(ops)
  },
  /** تابع على هذا الجهاز رغم تعذّر المزامنة الآن. */
  goLocal() { if (status === 'late' || status === 'loading') { everSkipped = true; emit() } },
  get skipped() { return everSkipped },
  saveFailed: false,
}
let everSkipped = false, kept = false

export const newId = p => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

async function flush() {
  if (!col || flushing || stalled) return
  const ids = Object.keys(queue)
  if (!ids.length) { setStatus('ok'); return }
  flushing = true
  setStatus('saving')
  for (const id of ids) {
    const d = queue[id]
    try {
      await (d ? col.doc(id).set(d) : col.doc(id).delete())
      if (queue[id] === d) { delete queue[id]; write(QKEY, queue) }
    } catch (e) {
      const final = ['invalid_argument', 'quota_exceeded', 'revoked', 'not_granted', 'capability_disabled'].includes(e?.code)
      setStatus('error')
      if (!final) { stalled = setTimeout(() => { stalled = 0; flush() }, 4000 + Math.random() * 3000) }
      flushing = false
      return
    }
  }
  flushing = false
  if (Object.keys(queue).length) flush(); else setStatus('ok')
}

function onServer(snap) {
  // نسخة محفوظة من زيارة سابقة لا تُعتمد لحذف أي شيء
  const sure = !snap.metadata.fromCache
  const server = {}
  for (const s of snap.docs) if (s.exists) server[s.id] = s.data()
  if (sure && !everSynced) {
    // أول اتصال من هذا الجهاز: التوزيع المحفوظ في الحساب يسبق ما بدأ هنا
    if (server.plan) for (const id of Object.keys(queue)) if (id === 'plan' || id.startsWith('c-')) delete queue[id]
    everSynced = true; write(SKEY, true)
  }
  const next = sure ? {} : { ...docs }
  Object.assign(next, server)
  for (const [id, d] of Object.entries(queue)) if (d) next[id] = d; else delete next[id]
  docs = next
  write(KEY, docs); write(QKEY, queue)
  if (sure) { clearTimeout(timer); timer = 0; if (status === 'loading' || status === 'late') status = 'ok'; ready = true }
  emit()
  if (sure) flush()
}
let ready = false

export async function connect() {
  if (!globalThis.claude?.use) return
  timer = setTimeout(() => { if (!ready) setStatus('late') }, 10000)
  try {
    const [db, user] = await Promise.all([globalThis.claude.use('db'), globalThis.claude.use('user')])
    const id = await user?.id()
    if (!db || !id) { clearTimeout(timer); queue = {}; write(QKEY, queue); setStatus('local'); return }
    const c = db.collection('data/users/' + id)
    c.onSnapshot(s => { if (!s.metadata.fromCache) col = c; onServer(s) }, () => { clearTimeout(timer); col = null; setStatus('error') })
  } catch { clearTimeout(timer); setStatus('error') }
}

// نافذتان مفتوحتان على الجهاز نفسه دون مزامنة
addEventListener('storage', e => { if (e.key === KEY && status === 'local') { docs = read(KEY, {}); emit() } })

/** يعرض الملف للحفظ، ويعيد false إن رفضه المستخدم أو تعذّر. */
export async function saveFile(filename, data) {
  if (globalThis.claude?.use) {
    const dl = await globalThis.claude.use('downloads')
    if (!dl) return false
    try { await dl.save({ filename, data }); return true } catch { return false }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }))
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  return true
}
