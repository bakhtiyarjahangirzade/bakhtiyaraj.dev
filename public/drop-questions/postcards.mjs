import { getClient } from '/games/shared/net.js'
import { library } from './questions.mjs'
const $ = (id) => document.getElementById(id)
const add = (root, tag, text = '') => {
  let el = document.createElement(tag)
  el.textContent = text
  root.append(el)
  return el
}
const btn = (r, label, fn) => {
  const b = add(r, 'button', label)
  b.type = 'button'
  b.onclick = async () => {
    b.disabled = true
    try {
      await fn()
    } catch {
      b.textContent = 'Tekrar dene'
    } finally {
      b.disabled = false
    }
  }
  return b
}
export async function post(code, op = 'list', val = '', n = 0) {
  const { data, error } = await (
    await getClient()
  ).rpc('drop_pair', { peer_code: code, op, val, n })
  if (error) throw error
  return data
}
export async function album(friend, back, op = 'list', val = '', n = 0) {
  const state = await post(friend.code, op, val, n)
  const root = $('inside')
  root.replaceChildren()
  const again = (...args) => album(friend, back, ...args)
  $('modalTitle').textContent = friend.nick + ' & Sen'
  add(
    root,
    'small',
    (state.active ? 'Şu an görünür · ' : '') +
      'Son 7 gün · ' +
      state.week +
      ' oyun' +
      (state.first ? ' · İlk kayıt ' + state.first : ''),
  )
  add(
    root,
    'p',
    [
      friend.matches >= 1 ? '♥ İlk oyun' : '',
      friend.matches >= 10 ? '♠ On oyun' : '',
      friend.days >= 7 ? '✦ Bir hafta' : '',
    ]
      .filter(Boolean)
      .join('   '),
  )
  btn(root, '‹ Arkadaşlar', back)
  btn(root, 'Yenile', () => again())
  btn(root, '5 dk görünür ol', () => again('online'))
  btn(root, 'Gizlen', () => again('offline'))
  const day = Math.floor(Date.parse(state.day) / 86400000)
  const pool = [
    ...library.Anılar,
    ...library.Uyum,
    ...library.Hayal,
    ...library.Kıvılcım,
  ]
  add(root, 'h3', 'Günün sorusu')
  add(root, 'p', pool[day % pool.length])
  const compose = (kind, placeholder, days = false) => {
    const field = add(root, 'textarea')
    field.placeholder = placeholder
    field.maxLength = kind === 'alias' ? 24 : 600
    field.setAttribute('aria-label', placeholder)
    let when
    if (days) {
      when = add(root, 'select')
      when.setAttribute('aria-label', 'Açılış')
      for (const d of [0, 1, 7, 30, 90, 365])
        when.add(new Option(d ? d + ' gün sonra' : 'Hemen', d))
    }
    btn(
      root,
      kind === 'memory'
        ? 'Onaya gönder'
        : kind === 'alias'
          ? 'İmza seç'
          : 'Gönder',
      () => {
        if (field.value.trim())
          return again(kind, field.value, Number(when?.value || 0))
      },
    )
  }
  if (!state.items.some((x) => x.kind === 'daily' && x.mine))
    compose('daily', 'İkiniz de yazınca açılır')
  for (const x of state.items.filter((x) => x.kind === 'daily'))
    add(
      root,
      'p',
      (x.mine ? 'Sen' : friend.nick) + ' · ' + (x.text || 'Cevap kapalı'),
    )
  add(root, 'h3', 'İkinize özel')
  add(
    root,
    'small',
    'Gönderdiğin içerikler hesabında saklanır. Arkadaşlığın sona ermesiyle birlikte silinir.',
  )
  for (const [kind, title, ph] of [
    ['letter', 'Zamanlı mektup', 'Mektubun'],
    ['memory', 'Ortak anı', 'Partnerine onay için görünür'],
    ['alias', 'İmzam', 'Takma adın veya emojin'],
  ]) {
    const fold = add(root, 'details')
    add(fold, 'summary', title)
    compose(kind, ph, kind === 'letter')
  }
  for (const x of state.items.filter((x) => x.kind !== 'daily')) {
    const row = add(root, 'section')
    const alias = state.items.find(
      (i) => i.kind === 'alias' && i.mine === x.mine,
    )?.text
    add(
      row,
      'h3',
      (alias || (x.mine ? 'Sen' : friend.nick)) +
        ' · ' +
        {
          letter: 'Mektup',
          memory: x.ok ? 'Ortak anı' : 'Onay bekliyor',
          invite: 'Gece daveti',
          alias: 'İmza',
        }[x.kind],
    )
    if (x.kind === 'invite' && x.text)
      btn(row, 'Masaya git', () =>
        location.assign('/drop-questions/#night-' + x.text),
      )
    else
      add(
        row,
        'p',
        x.text || 'Mühürlü · ' + new Date(x.date).toLocaleString('tr'),
      )
    if (x.kind === 'memory' && !x.mine && !x.ok)
      btn(row, 'Kabul et', () => again('approve', '', x.id))
    if (x.kind !== 'alias' || x.mine)
      btn(row, 'Sil', () => again('delete', '', x.id))
  }
}
export function moderate(row, info) {
  const group = add(row, 'details')
  add(group, 'summary', '•••')
  btn(group, 'Bu adı gizle', () => {
    let hidden = JSON.parse(localStorage.getItem('dq.muted') || '[]')
    localStorage.setItem(
      'dq.muted',
      JSON.stringify([...new Set([...hidden, info.nick])]),
    )
    row.remove()
  })
  btn(group, 'Bildir', async () => {
    const text = prompt('Hesabınla bildir · Özel içerik ekleme.')
    if (text?.trim().length >= 3) {
      await post(info.nick, 'report', text.slice(0, 300))
      group.textContent = 'Bildirildi'
    }
  })
}
