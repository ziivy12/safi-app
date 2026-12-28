// التوزيع المقترح لأول استخدام. كله قابل للتعديل من داخل الموقع.
const R = n => n * 1000

export const KIND = {
  save: { name: 'الادخار', one: 'هدف ادخار', hint: 'يُقتطع أولًا، قبل أي مصروف.' },
  season: { name: 'المواسم', one: 'صندوق مواسم', hint: 'مبلغ شهري يغطي مصاريف السنة الكبيرة.' },
  fixed: { name: 'الالتزامات', one: 'التزام شهري', hint: 'مبالغ ثابتة تُدفع مرة كل شهر.' },
  daily: { name: 'المصروف اليومي', one: 'بند يومي', hint: 'منه يُحسب حد الصرف كل يوم.' },
}

export const DEFAULT_PLAN = {
  k: 'plan',
  salary: R(777),
  payday: 24,
  buckets: [
    { id: 'emergency', name: 'صندوق الطوارئ', icon: 'shield-check', kind: 'save', amt: R(125), start: 0, target: R(2331) },
    { id: 'home', name: 'البيت والمستقبل', icon: 'house-line', kind: 'save', amt: R(110), start: 0, target: R(6000) },
    { id: 'travel', name: 'السفر', icon: 'airplane-tilt', kind: 'save', amt: R(45), start: 0, target: R(600) },
    { id: 'seasons', name: 'صندوق المواسم', icon: 'moon-stars', kind: 'season', amt: R(60), start: 0 },
    { id: 'family', name: 'الأهل والبيت', icon: 'users-three', kind: 'fixed', amt: R(80), day: null },
    { id: 'telecom', name: 'الاتصالات', icon: 'device-mobile', kind: 'fixed', amt: R(22), day: null },
    { id: 'charity', name: 'الصدقة', icon: 'hand-heart', kind: 'fixed', amt: R(15), day: null },
    { id: 'food', name: 'الأكل والقهوة', icon: 'fork-knife', kind: 'daily', amt: R(110) },
    { id: 'fuel', name: 'البترول', icon: 'gas-pump', kind: 'daily', amt: R(75) },
    { id: 'self', name: 'شخصي وملابس', icon: 't-shirt', kind: 'daily', amt: R(50) },
    { id: 'fun', name: 'الترفيه', icon: 'popcorn', kind: 'daily', amt: R(40) },
    { id: 'car', name: 'العناية بالسيارة', icon: 'car-profile', kind: 'daily', amt: R(25) },
    { id: 'misc', name: 'متفرقات', icon: 'shopping-bag', kind: 'daily', amt: R(20) },
  ],
  seasons: [
    { id: 'ramadan', name: 'رمضان', icon: 'moon-stars', cost: R(60), when: { h: '9-1' } },
    { id: 'fitr', name: 'عيد الفطر', icon: 'gift', cost: R(90), when: { h: '10-1' } },
    { id: 'adha', name: 'عيد الأضحى', icon: 'cow', cost: R(120), when: { h: '12-10' } },
    { id: 'mulkiya', name: 'تأمين السيارة والملكية', icon: 'car-profile', cost: R(130), when: null },
    { id: 'tires', name: 'إطارات وصيانة كبيرة', icon: 'wrench', cost: R(140), when: null },
  ],
}

/** أنماط جاهزة: نسبة الادخار من الراتب. */
export const PRESETS = [
  { id: 'easy', name: 'مريح', pct: 25 },
  { id: 'even', name: 'متوازن', pct: 36 },
  { id: 'strong', name: 'قوي', pct: 50 },
]

export const PICK_ICONS = [
  'shield-check', 'house-line', 'airplane-tilt', 'car-profile', 'diamond', 'piggy-bank', 'bank', 'graduation-cap', 'baby', 'island', 'mosque', 'buildings',
  'users-three', 'device-mobile', 'wifi-high', 'lightning', 'drop', 'key', 'hand-heart', 'first-aid-kit', 'heartbeat', 'book-open', 'laptop', 'camera',
  'fork-knife', 'coffee', 'gas-pump', 't-shirt', 'popcorn', 'shopping-bag', 'shopping-cart', 'scissors', 'barbell', 'soccer-ball', 'ticket', 'gift',
  'moon-stars', 'cow', 'wrench', 'backpack', 'paw-print', 'armchair', 'watch', 'flower-tulip', 'potted-plant', 'coins', 'wallet',
]

export const HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة']
