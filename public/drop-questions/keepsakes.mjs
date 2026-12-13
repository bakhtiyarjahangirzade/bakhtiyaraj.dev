const key = 'dq.keep.1'
function read() {
  try {
    return JSON.parse(localStorage.getItem(key) || '[]')
  } catch {
    return []
  }
}
function put(items) {
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, 200)))
    return true
  } catch {
    return false
  }
}
function item(tag, text, parent) {
  const n = document.createElement(tag)
  n.textContent = text
  parent.append(n)
  return n
}
export function keep(question) {
  const data = read()
  if (!question || question === 'Pas') return 'Bu turda soru yok.'
  if (data.some((x) => x.question === question)) return 'Zaten kayıtlı'
  return put([{ question, date: Date.now() }, ...data])
    ? '♥ Kaydedildi'
    : 'Depolama kapalı'
}
export function book() {
  const box = document.getElementById('modal'),
    root = document.getElementById('inside')
  document.getElementById('modalTitle').textContent = 'Anı defterim'
  root.replaceChildren()
  item(
    'small',
    'Bu tarayıcıya özel · Son 200 kayıt. Aynı cihazı kullananlar görebilir. Cevaplar otomatik kaydedilmez.',
    root,
  )
  const f = item('form', '', root),
    t = item('textarea', '', f)
  t.placeholder = 'Bu geceden hatırlamak istediğin bir an…'
  t.maxLength = 350
  t.required = true
  t.setAttribute('aria-label', 'Anı')
  item('button', 'Anı ekle', f).className = 'hot'
  f.onsubmit = (e) => {
    e.preventDefault()
    if (
      t.value.trim() &&
      put([{ note: t.value.trim(), date: Date.now() }, ...read()])
    )
      book()
  }
  const data = read()
  if (!data.length)
    item(
      'p',
      'Oyunda Sohbet’i açıp sevdiğin soruyu buraya ekleyebilirsin.',
      root,
    )
  data.forEach((v, i) => {
    const row = item('section', '', root)
    item(
      'small',
      (v.question ? '♥ Favori soru' : 'Anı') +
        ' · ' +
        new Date(v.date).toLocaleDateString('tr'),
      row,
    )
    item('p', v.question || v.note, row)
    item('button', 'Sil', row).onclick = () => {
      if (put(data.filter((_, j) => i !== j))) book()
    }
  })
  if (!box.open) box.showModal()
}
