import { voiceBox, audioButton } from './voice.mjs'
import { keep } from './keepsakes.mjs'
import { cache, save } from './resume.mjs'
const $ = (id) => document.getElementById(id)
function add(parent, tag, text) {
  const n = document.createElement(tag)
  n.textContent = text
  parent.append(n)
  return n
}
let unread = 0,
  timer,
  context
export function focusTurn(s) {
  const item = s.log?.at(-1)
  if (item)
    context = {
      turn: item.turn || s.log.length,
      question: item.question,
      answer: item.answer,
    }
}
export function chat(send) {
  if ($('talk')) return
  document.body.classList.add('playing')
  const toggle = add(document.querySelector('header .row'), 'button', 'Sohbet')
  toggle.id = 'talk'
  const box = add(document.body, 'dialog', '')
  box.id = 'chat'
  box.setAttribute('aria-label', 'Masa sohbeti')
  box.innerHTML =
    '<div class="row"><strong>Masa sohbeti</strong><button type="button">Kapat</button></div><div id="lines" role="log"></div><small id="replyTo"></small><div id="reactions"></div><form><input id="note" maxlength="240" autocomplete="off" placeholder="Mesaj yaz…" aria-label="Mesaj"><button class="hot">Gönder</button></form><small>Masadaki herkes görür. Son 50 mesaj bu sekmede kalır.</small>'
  const toast = add(document.body, 'div', '')
  toast.id = 'bubble'
  toast.setAttribute('role', 'status')
  box.querySelector('button').onclick = () => box.close()
  toggle.onclick = () => {
    unread = 0
    toggle.textContent = 'Sohbet'
    $('replyTo').textContent = context
      ? '↩ ' + context.turn + '. tur · ' + context.answer
      : 'Masaya yaz'
    box.showModal()
    $('lines').scrollTop = $('lines').scrollHeight
  }
  const fav = add(box, 'button', '♡ Son soruyu bu cihazda sakla')
  fav.onclick = () => {
    fav.textContent = keep(context?.question)
  }
  box.addEventListener(
    'close',
    () => (fav.textContent = '♡ Son soruyu bu cihazda sakla'),
  )
  const submit = (text) => {
    if (text.trim()) send({ text, turn: context?.turn })
  }
  for (const emoji of ['❤️', '🔥', '😂', '😏', '🫠', '💋'])
    add($('reactions'), 'button', emoji).onclick = () => submit(emoji)
  box.querySelector('form').onsubmit = (e) => {
    e.preventDefault()
    submit($('note').value)
    $('note').value = ''
  }
  if (!cache.room.open && cache.room.cap === 2)
    voiceBox(box, (voice) =>
      send({ voice, text: 'Sesli not', turn: context?.turn }),
    )
  for (const m of cache.messages) draw(m)
}
function draw(m) {
  const list = $('lines')
  const row = add(list, 'div', '')
  add(row, 'small', m.name + (m.turn ? ' · ' + m.turn + '. tur' : ''))
  add(row, 'b', m.text)
  if (typeof m.voice === 'string' && !cache.room.open && cache.room.cap === 2)
    audioButton(row, m.voice)
  if (list.children.length > 50) list.firstChild.remove()
  list.scrollTop = list.scrollHeight
}
export function deliver(m) {
  if (
    !m ||
    typeof m.name !== 'string' ||
    typeof m.text !== 'string' ||
    !$('talk')
  )
    return
  cache.messages.push(m)
  if (cache.messages.length > 50) cache.messages.shift()
  save()
  draw(m)
  if (!$('chat').open) {
    $('talk').textContent = 'Sohbet · ' + ++unread
    const n = $('bubble')
    n.textContent = m.name + '  ' + m.text.slice(0, 55)
    clearTimeout(timer)
    timer = setTimeout(() => (n.textContent = ''), 2600)
  }
}
