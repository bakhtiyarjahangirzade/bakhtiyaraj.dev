import { topicPicker } from './wheel.mjs'
const art =
  '<svg viewBox="0 0 160 222" fill="none" stroke="currentColor">' +
  Array.from(
    { length: 16 },
    (_, i) =>
      '<ellipse cx="80" cy="111" rx="33" ry="76" transform="rotate(' +
      i * 11.25 +
      ' 80 111)"/>',
  ).join('') +
  '<path d="M80 5L150 111 80 217 10 111Z"/><circle cx="80" cy="111" r="31" fill="#69132a"/><text x="80" y="126" text-anchor="middle" fill="currentColor" font-size="46">♥</text></svg>'
const $ = (id) => document.getElementById(id),
  one = (s) => document.querySelector(s),
  entry = $('entry'),
  grid = $('grid'),
  aside = one('aside'),
  current = $('current'),
  feed = $('feed'),
  mobile = matchMedia('(max-width:770px)'),
  reduce = matchMedia('(prefers-reduced-motion:reduce)'),
  back = '<span class="back">' + art + '</span>',
  env = $('letter').innerHTML
let ctx,
  noise,
  enabled = true,
  port,
  me,
  turn = 0,
  points = [0, 0],
  phase = ''
function unlock() {
  if (!enabled) return
  if (!ctx) {
    ctx = new AudioContext()
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    let a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume()
}
document.addEventListener('pointerdown', unlock)
document.addEventListener('keydown', unlock)
$('sound').onclick = () => {
  enabled = !enabled
  $('sound').textContent = enabled ? 'Ses açık' : 'Ses kapalı'
  $('sound').setAttribute('aria-pressed', enabled)
  if (enabled) {
    unlock()
    fx('tap')
  } else ctx?.suspend()
}
let ambientTimer, ambientGain
function ambience(on) {
  clearInterval(ambientTimer)
  if (ambientGain && ctx)
    ambientGain.gain.setTargetAtTime(0, ctx.currentTime, 0.25)
  if (!on || !enabled) return
  unlock()
  const gain = (ambientGain = ctx.createGain())
  gain.gain.value = 0.028
  gain.connect(ctx.destination)
  let index = 0
  function chord() {
    const time = ctx.currentTime
    for (const [j, hz] of [
      [110, 164.81, 246.94, 329.63],
      [87.31, 130.81, 220, 329.63],
      [98, 146.83, 196, 293.66],
      [82.41, 123.47, 196, 246.94],
    ][index++ % 4].entries()) {
      const osc = ctx.createOscillator(),
        level = ctx.createGain()
      const at = time + j * 0.72
      osc.frequency.value = hz
      level.gain.setValueAtTime(0, at)
      level.gain.linearRampToValueAtTime(0.64, at + 1)
      level.gain.exponentialRampToValueAtTime(0.001, at + 7)
      osc.connect(level)
      level.connect(gain)
      osc.start(at)
      osc.stop(at + 7.2)
    }
  }
  chord()
  ambientTimer = setInterval(chord, 5200)
}
function fx(name, pan = 0) {
  if (!enabled || !ctx) return
  const t = ctx.currentTime,
    bal = ctx.createStereoPanner()
  bal.pan.value = pan
  bal.connect(ctx.destination)
  function grain(delay, dur, hz, vol, tone = false) {
    let s = tone ? ctx.createOscillator() : ctx.createBufferSource(),
      g = ctx.createGain(),
      f = ctx.createBiquadFilter(),
      at = t + delay
    if (tone) {
      s.frequency.value = hz
      s.frequency.exponentialRampToValueAtTime(hz * 0.56, at + dur)
    } else {
      s.buffer = noise
      f.type = 'bandpass'
      f.Q.value = 0.74
      f.frequency.value = hz
      f.frequency.exponentialRampToValueAtTime(hz * 0.48, at + dur)
    }
    g.gain.setValueAtTime(0.0001, at)
    g.gain.linearRampToValueAtTime(vol, at + Math.min(0.014, dur * 0.13))
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    s.connect(tone ? g : f)
    if (!tone) f.connect(g)
    g.connect(bal)
    s.start(at, tone ? 0 : Math.random() * 0.4)
    s.stop(at + dur)
  }
  if (name === 'coin')
    for (const [i, t] of [0, 0.068, 0.129, 0.17].entries())
      grain(t, 0.29 - i * 0.033, 2060 + i * 172, 0.05, true)
  if (name === 'tumbler')
    for (const [i, t] of [0, 0.14, 0.245, 0.31, 0.355, 0.395].entries()) {
      grain(t, 0.075, 940 + i * 164, 0.085)
      grain(t, 0.084, 460 + i * 35, 0.045, true)
    }
  if (name === 'wood')
    for (const [i, t] of [0, 0.12, 0.205, 0.26, 0.298].entries()) {
      grain(t, 0.084, 260 + i * 45, 0.08 - i * 0.012, true)
      grain(t, 0.058, 1820, 0.052 - i * 0.008)
    }
  if (name === 'tick') {
    grain(0, 0.041, 1450, 0.078)
    grain(0.003, 0.051, 620, 0.034, true)
  }
  if (name === 'win') {
    ;[392, 493.88, 587.33, 783.99].forEach((hz, i) =>
      grain(0.074 * i, 0.36, hz, 0.054, true),
    )
  }
  if (name === 'slide' || name === 'flip') {
    grain(0, 0.24, 3100, 0.095)
    grain(0.045, 0.15, 7400, 0.04)
    if (name === 'flip') grain(0.18, 0.17, 1700, 0.14)
  }
  if (name === 'tap' || name === 'land') {
    grain(0, 0.087, 340 + Math.random() * 80, 0.082, true)
    grain(0.002, 0.086, 1700, 0.17)
    grain(0.014, 0.049, 5300, 0.056)
  }
  if (name === 'paper') {
    for (let i = 0; i < 14; i++)
      grain(
        i * 0.032,
        0.078 + Math.random() * 0.12,
        1650 + Math.random() * 5200,
        0.04 + Math.random() * 0.055,
      )
  }
  if (name === 'shuffle')
    for (let i = 0; i < 15; i++) grain(i * 0.026, 0.057, 1200 + i * 190, 0.082)
  if (name === 'send') {
    grain(0, 0.095, 620, 0.04, true)
    grain(0.055, 0.105, 970, 0.034, true)
  }
}
const wait = (t) => new Promise((r) => setTimeout(r, t))
function anim(el, k, d, delay = 0) {
  if (!reduce.matches)
    return el.animate(k, {
      duration: d,
      delay,
      easing: 'cubic-bezier(.22,.7,.25,1)',
      fill: 'backwards',
    })
}
function send(type, i, text) {
  if (type === 'letter') {
    cache.sealed = true
    save()
  }
  port.postMessage({ type, i, text })
}
function el(tag, root, txt, cls = '') {
  let e = document.createElement(tag)
  e.className = cls
  e.textContent = txt
  root.append(e)
  return e
}
function btn(root, txt, cb, cls = 'hot') {
  let b = el('button', root, txt, cls)
  b.onclick = cb
  return b
}
function input(root, label, max) {
  let t = el('textarea', root, '')
  t.placeholder = label
  t.setAttribute('aria-label', label)
  t.maxLength = max
  t.autocomplete = 'off'
  t.spellcheck = false
  return t
}
let names = []
const safe = (value) => {
  let e = document.createElement('span')
  e.textContent = value
  return e.innerHTML
}
function name(n) {
  return n === me ? 'Sen' : names[n]
}
import { games } from './rounds.mjs'
import { makeInvite, parseInvite, directory, seatRoom } from './tables.mjs'
import { gameView } from './view.mjs'
import { social, complete } from './social.mjs'
const rules = {
  pulse:
    'İkiniz de kendi heyecan seviyenizi ve diğerinin değerini gizlice işaretleyin. Tahminin 5 puan yakınsa +3, 15 için +2, 25 için +1.',
  aces: 'Kendi asını seç, diğerinin asını tahmin et. Doğruysa bahsinin üç katını kazanırsın. Yanlışsa bahsin kadar puan kaybedersin.',
  wheel:
    'Çark’a özel 3.240 soru ve sahne. Sekiz soru dilimi, Pas ve Reverse. Normalde sıradaki oyuncu cevaplar. Reverse gelirse soruyu çeviren cevaplar. Her yanıt +3, pas 0.',
  seal: 'İki gizli ceza zarfı, dokuz kart. Yanıt +3, pas 0, kara kart −5. Joker sadece sana ipucu verir. Düşük puanlı oyuncu bir zarf açar.',
  bluff:
    'İki doğru ve bir yalan yaz. Yalanı bulan +2, her yanlış tahmin için anlatan +1 alır. Herkes iki kez anlatır.',
  risk: 'Beş puanla başla. Soruyu görmeden 0–3 puan seç. Cevaptan sonra zar sonucu belirler. Pas ücretsiz.',
}
import { lounge } from './lounge.mjs'
const lobby = $('lobby'),
  arena = $('arena')
import { focusTurn } from './talk.mjs'
import { dealer } from './dealer.mjs'
import { previous, remember, clearRoom, cache, save } from './resume.mjs'
let joining = false,
  room = null,
  matchTicket,
  inPlay = false
$('network').onclick = () => {
  if (inPlay && $('network').textContent) location.reload()
}
function endRound(ticket) {
  inPlay = false
  clearRoom()
  if (room.cap === 2 && !room.open && ticket) {
    const root =
      room.game === 'seal'
        ? current
        : arena.querySelector('.panel>div') || arena.querySelector('.w-prompt')
    const panel =
      room.game === 'wheel' ? arena.querySelector('.w-prompt') : root
    if (panel) {
      let extra
      if (['seal', 'risk', 'wheel'].includes(room.game)) {
        const label = el('label', panel, '')
        extra = el('input', label, '')
        extra.type = 'checkbox'
        el('span', label, 'Rövanşta Mahrem’e izin ver')
      }
      const again = btn(
        panel,
        'Rövanş',
        async () => {
          again.disabled = true
          try {
            const data = new TextEncoder().encode(
              'duo-rematch:' + room.code + ':' + ticket,
            )
            const bits = new Uint8Array(
              await crypto.subtle.digest('SHA-256', data),
            )
            const token = btoa(String.fromCharCode(...bits.slice(0, 16)))
              .slice(0, 22)
              .replaceAll('/', '_')
              .replaceAll('+', '-')
            const next = parseInvite(
              makeInvite(room.game, 2, false).slice(0, 4) + token,
            )
            sessionStorage.setItem(
              'dq.again',
              JSON.stringify({
                room: next,
                profile: { ...cache.profile, extra: !!extra?.checked },
                host: cache.host,
              }),
            )
            location.reload()
          } catch {
            again.textContent = 'Yeni oda kur'
            again.disabled = false
            again.onclick = () => location.assign('/drop-questions/')
          }
        },
        '',
      )
    }
  }
  return complete(ticket)
}
window.addEventListener('hashchange', () => {
  if (parseInvite(location.hash)) location.reload()
})
const nightLink = /^#night-[\w-]{36}$/.test(location.hash)
const invited =
  location.hash.includes('=') || nightLink ? '' : location.hash.slice(1)
lounge({ fx, unlock, complete, ambience })
if (invited) history.replaceState(null, '', location.pathname)
import { dial as gauge } from './duet.mjs'
function cover(node, id) {
  const photo = el('span', node, '', 'photo ' + id)
  photo.setAttribute('aria-hidden', 'true')
  if (id === 'pulse')
    photo.innerHTML = gauge()
      .replaceAll('id="glass"', 'id="glassCover"')
      .replaceAll('id="bezel"', 'id="bezelCover"')
      .replaceAll('#glass)', '#glassCover)')
      .replaceAll('#bezel)', '#bezelCover)')
      .replace('50 · 50', '72 · 91')
  if (id === 'seal') photo.innerHTML = '<i class="wax"><b>♥</b></i>'
  if (id === 'aces')
    for (const suit of '♣♦♠♥') {
      const card = el('i', photo, 'A')
      el('em', card, suit)
      el('b', card, suit)
    }
}
for (const button of [$('openRooms'), $('allGames')])
  button.onclick = () => {
    const rooms = button.id === 'openRooms'
    $('shelf').hidden = rooms
    $('openRooms').setAttribute('aria-pressed', rooms)
    $('allGames').setAttribute('aria-pressed', !rooms)
  }
for (const [id, g] of Object.entries(games)) {
  const tile = btn($('games'), '', () => form(id), 'tile')
  tile.dataset.game = id
  cover(tile, id)
  if (['pulse', 'aces'].includes(id)) tile.classList.add('premiere')
  el('strong', tile, g.title)
  el('small', tile, g.label)
  const opt = el('option', $('game'), g.title)
  opt.value = id
}
const picker = topicPicker($('wheelTopics'), $('extra'), $('create'))
function details() {
  const id = joining ? room?.game : $('game').value
  const open = joining ? room?.open : $('kind').value === 'open'
  $('create').textContent = joining ? 'Katıl' : 'Oda kur'
  $('joinTitle').textContent = joining
    ? id
      ? games[id].title + ' · Katıl'
      : 'Kodla katıl'
    : 'Oda kur'
  $('rules').textContent =
    rules[id] || 'Davet bağlantısını veya oda kodunu yapıştır.'
  $('opt').hidden = open || !id || ['bluff', 'pulse', 'aces'].includes(id)
  if ($('opt').hidden) $('extra').checked = false
  picker.toggle(!joining && id === 'wheel')
  $('safety').textContent = open
    ? 'Takma adın odada görünür. Mahrem kategori kapalıdır. Kişisel bilgilerini paylaşma.'
    : ($('opt').hidden ? '' : 'Mahrem sorular sadece herkes seçerse gelir. ') +
      'Kurucunun sekmesi açık kalmalı.'
}
function limit() {
  const g = games[$('game').value]
  $('limit').replaceChildren()
  for (let n = 2; n <= g.max; n++) {
    const o = el('option', $('limit'), n + ' kişi')
    o.value = n
  }
  $('limitWrap').hidden = g.max === 2
  details()
}
function form(game = 'wheel', code = '', manual = false) {
  joining = !!code || manual
  room = code ? parseInvite(code) : null
  lobby.hidden = true
  entry.hidden = false
  $('letter').hidden = true
  $('settings').hidden = joining
  $('code').hidden = !manual
  $('code').value = code
  $('game').value = game
  $('extra').checked = false
  $('helper').textContent = ''
  $('account').hidden = $('register').hidden = true
  $('sound').hidden = false
  limit()
  window.scrollTo(0, 0)
}
$('game').onchange = limit
$('kind').onchange = details
$('code').oninput = () => {
  const match = $('code')
    .value.trim()
    .match(/(?:^|#)night-([\w-]{36})$/)
  if (match) {
    location.hash = 'night-' + match[1]
    return
  }
  room = parseInvite($('code').value)
  details()
}
$('new').onclick = () => form()
$('bycode').onclick = () => form('wheel', '', true)
$('back').onclick = () => location.assign('/drop-questions/')
$('dismiss').onclick = () => $('modal').close()
$('guide').onclick = () => {
  $('modalTitle').textContent = 'Nasıl oynanır?'
  $('inside').replaceChildren()
  for (let [key, g] of Object.entries(games)) {
    el('h3', $('inside'), g.title)
    el('p', $('inside'), rules[key])
  }
  el(
    'small',
    $('inside'),
    '504 sabit soru ve 6.800 sahne kombinasyonu. Aynı kurucunun tarayıcısında her deste bitene kadar aynı metin tekrarlanmaz. · Odayı kuran oyuncunun cihazı oyunu yönetir. Sekme yenilenirse masaya otomatik dönersin. Geçici veriler oyun bitince temizlenir. Yalnızca güvendiğiniz kişilerle özel içerik paylaşın.',
  )
  $('modal').showModal()
}
if (invited) form('wheel', invited, !parseInvite(invited))
import { moderate } from './postcards.mjs'
function renderRooms(list) {
  let muted = []
  try {
    muted = JSON.parse(localStorage.getItem('dq.muted') || '[]')
  } catch {}
  if (list) list = list.filter((i) => !muted.includes(i.nick))
  $('rooms').replaceChildren()
  $('activeCount').textContent = list?.length || ''
  $('count').textContent = list ? list.length + ' oda' : ''
  if (muted.length)
    btn(
      $('rooms'),
      'Gizlenen adları göster',
      () => {
        localStorage.removeItem('dq.muted')
        location.reload()
      },
      '',
    )
  if (!list || !list.length) {
    el(
      'p',
      $('rooms'),
      list ? 'Şu an açık oda yok. İlk masayı sen kur.' : 'Lobiye bağlanılıyor…',
    )
    return
  }
  for (let info of list) {
    const row = el('div', $('rooms'), '', 'row room')
    cover(row, info.game)
    const text = el('div', row)
    el('strong', text, games[info.game].title)
    el('small', text, info.nick + ' · ' + info.count + '/' + info.cap)
    btn(row, 'Katıl', () => form(info.game, info.code))
    moderate(row, info)
  }
}
const directoryReady = directory(renderRooms).catch(() => {
  renderRooms(null)
  return null
})
social()
let again
try {
  again = JSON.parse(sessionStorage.getItem('dq.again'))
  sessionStorage.removeItem('dq.again')
} catch {}
const old = again || previous()
if (old && !invited && !nightLink) {
  form(old.room.game, old.host ? '' : old.room.code)
  resumeRoom(old.room, old.host, old.profile, again ? undefined : old)
}
$('join').onsubmit = async (e) => {
  e.preventDefault()
  const profile = { nick: $('nick').value.trim(), extra: $('extra').checked }
  if (!profile.nick) {
    $('helper').textContent = 'Takma adını yaz.'
    return
  }
  const host = !joining
  if (host)
    room = parseInvite(
      makeInvite(
        $('game').value,
        Number($('limit').value),
        $('kind').value === 'open',
      ),
    )
  else room = parseInvite($('code').value)
  if (!room) {
    $('helper').textContent = 'Geçerli bir oda kodu gir.'
    return
  }
  if (room.open || room.game === 'bluff') profile.extra = false
  if (host && room.game === 'wheel') {
    profile.topics = picker.value()
    if (!profile.topics.length) return
  }
  unlock()
  fx('paper')
  $('create').disabled = true
  return resumeRoom(room, host, profile)
}
async function resumeRoom(currentRoom, host, profile, old) {
  room = currentRoom
  remember(room, host, profile, old)
  const announce = await directoryReady
  if (!announce) {
    $('helper').textContent = 'Bağlantı kurulamadı. Yeniden dene.'
    $('create').disabled = false
    return
  }
  const { game, code } = room
  const url = location.origin + '/drop-questions/#' + code
  entry.replaceChildren()
  el('h1', entry, games[game].title)
  if (host) {
    el(
      'p',
      entry,
      room.open
        ? 'Masan lobide açık.'
        : 'Bağlantıyı sadece davet etmek istediğin kişilerle paylaş.',
    )
    el('code', entry, code, 'copy')
    const copy = btn(entry, 'Davet bağlantısını kopyala', async () => {
      try {
        await navigator.clipboard.writeText(url)
        copy.textContent = 'Bağlantı kopyalandı'
      } catch {
        el('small', entry, url, 'copy')
      }
    })
  }
  const info = el('p', entry, 'Masaya bağlanılıyor…'),
    waiting = el('div', entry)
  btn(entry, 'Lobiye dön', () => location.assign('/drop-questions/'), '')
  let joined = false
  setTimeout(() => {
    if (!joined && !host)
      info.textContent = 'Oda dolu veya kapalı olabilir. Kodu kontrol et.'
  }, 14000)
  try {
    await seatRoom(room, host, profile, {
      announce,
      status: (s) => {
        $('network').textContent =
          s === 'offline' ? 'Bağlantı bekleniyor · Yeniden bağlan ↻' : ''
      },
      denied: () => {
        info.textContent = 'Masa dolu veya oyun başladı.'
      },
      wait: (players, launch) => {
        joined = true
        info.textContent =
          players.join(' · ') + ' (' + players.length + '/' + room.cap + ')'
        waiting.replaceChildren()
        if (launch) btn(waiting, 'Oyunu başlat', launch)
        else
          el(
            'p',
            waiting,
            host ? 'Oyuncu bekleniyor…' : 'Kurucunun başlatması bekleniyor…',
          )
      },
      begin: (tx, ticket) => {
        inPlay = true
        joined = true
        entry.hidden = true
        arena.hidden = false
        window.scrollTo(0, 0)
        return gameView(arena, tx, fx, () => endRound(ticket))
      },
      seal: (players, extra, tx, ticket) => {
        inPlay = true
        joined = true
        names = players
        matchTicket = ticket || cache.sealTicket
        const recorded = (data) => {
          if (!data.type) return
          if (data.ticket) cache.sealTicket = matchTicket = data.ticket
          cache.history.push(structuredClone(data))
          save()
          receive(data)
        }
        if (cache.history.length) {
          const last = cache.history.at(-1)
          me = cache.history.find((x) => x.type === 'seat').p
          if (last.type === 'seat') {
            if (cache.sealed)
              entry.textContent = 'Zarfın mühürlendi. Partnerin bekleniyor…'
            else write()
          } else {
            deal(true)
            ready()
            for (const msg of cache.history)
              if (msg.type === 'result') result(msg)
            if (last.type === 'question' || last.type === 'open') receive(last)
          }
        }
        if (!host) {
          port = { postMessage: tx }
          return recorded
        }
        const act = dealer(
          extra,
          (i, msg) => (i ? tx({ ...msg, ticket }) : recorded(msg)),
          cache.dealer,
          (data) => {
            cache.dealer = data
            save()
          },
        )
        port = { postMessage: (msg) => act(0, msg) }
        return (data) => act(1, data)
      },
    })
  } catch {
    info.textContent = 'Bağlanılamadı. Lobiye dönüp tekrar dene.'
  }
}
function write() {
  document.title = me + 1 + '. oyuncu · Kızıl Mühür'
  entry.innerHTML = '<div class="env writing">' + env + '</div>'
  el('h1', entry, names[me] + ', zarfın hazır.')
  el(
    'p',
    entry,
    'İkinizin de kabul edeceği bir ceza yaz. Sadece seçilen zarf finalde açılacak.',
  )
  let t = input(entry, 'Gizli cezanı yaz…', 200),
    b = btn(entry, 'Zarfı mühürle', async () => {
      let v = t.value.trim()
      if (!v) return
      b.disabled = t.disabled = true
      fx('paper')
      let l = one('.writing')
      anim(
        l.querySelector('em'),
        [{ transform: 'translateY(-28%)' }, { transform: 'none' }],
        340,
      )
      await wait(300)
      l.classList.remove('writing')
      anim(
        l.querySelector('i'),
        [
          { transform: 'rotateX(170deg)' },
          { transform: 'rotateX(-8deg)' },
          { transform: 'none' },
        ],
        410,
      )
      anim(
        l.querySelector('b'),
        [
          { opacity: 0, transform: 'scale(1.7)' },
          { opacity: 1, transform: 'scale(.88)' },
          { transform: 'scale(1)' },
        ],
        275,
        290,
      )
      t.value = ''
      t.hidden = true
      await wait(350)
      fx('land')
      await wait(285)
      one('#entry h1').textContent = 'Zarfın mühürlendi.'
      one('#entry p').textContent = 'İkiniz de hazır olunca krupiye başlayacak.'
      b.hidden = true
      send('letter', 0, v)
    })
  b.disabled = true
  t.addEventListener('input', () => (b.disabled = !t.value.trim()))
  el('small', entry, 'Bu ekranı sen kullan. Diğer pencere partnerin için.')
}
function score() {
  for (let i = 0; i < 2; i++) {
    let p = $('p' + i)
    p.textContent = name(i) + ' '
    el('b', p, points[i])
    p.className = turn < 9 && turn % 2 === i ? 'active' : ''
  }
  $('round').textContent = turn < 9 ? 'Tur ' + (turn + 1) + ' / 9' : 'Final'
}
function deal(restoring = false) {
  entry.hidden = true
  entry.replaceChildren()
  one('main').hidden = false
  $('history').hidden = false
  score()
  $('status').textContent = 'Krupiye desteyi kesiyor…'
  let shoe = $('shoe')
  shoe.innerHTML = back.repeat(3)
  fx('shuffle')
  Array.from(shoe.children).forEach((a, i) => {
    let x = (i - 1) * 65
    anim(
      a,
      [
        { transform: 'translateY(-40px) rotate(-18deg)' },
        { transform: 'translate(' + x + 'px,-5px) rotate(' + x / 4 + 'deg)' },
        {
          transform:
            'translate(' + -x * 0.28 + 'px,2px) rotate(' + -x / 12 + 'deg)',
        },
        { transform: 'none' },
      ],
      880,
      45 * i,
    )
  })
  let origin = shoe.getBoundingClientRect()
  for (let i = 0; i < 9; i++) {
    let b = btn(
      grid,
      '',
      () => {
        if (phase === 'ready' && me === turn % 2) {
          phase = 'lock'
          lock()
          send('draw', i)
        }
      },
      'card',
    )
    b.disabled = true
    b.setAttribute('aria-label', i + 1 + '. kapalı kart')
    b.innerHTML = back
    b.style.visibility = 'hidden'
  }
  if (restoring) {
    for (const b of grid.children) b.style.visibility = 'visible'
    return
  }
  let order = [6, 7, 8, 3, 4, 5, 0, 1, 2]
  order.forEach((i, k) => {
    let b = grid.children[i],
      pan = ((i % 3) - 1) * 0.52
    setTimeout(
      () => {
        if (!k) $('status').textContent = 'Kartlar dağıtılıyor…'
        let r = b.getBoundingClientRect(),
          dx = origin.left + origin.width / 2 - r.left - r.width / 2,
          dy = origin.top + origin.height / 2 - r.top - r.height / 2
        let side = i % 3 === 0 ? -1 : 1,
          off = side * (21 + 6 * (k % 3))
        function pos(x, y, z, a, s) {
          return (
            'translate3d(' +
            x +
            'px,' +
            y +
            'px,' +
            z +
            'px) rotate(' +
            a +
            'deg) scale(' +
            s +
            ')'
          )
        }
        b.style.visibility = 'visible'
        b.style.zIndex = String(20 + k)
        fx('slide', pan)
        let a = anim(
          b,
          [
            {
              transform: pos(dx, dy, 0, side * 6, origin.width / r.width),
              offset: 0,
            },
            {
              transform: pos(dx * 0.66 + off, dy * 0.67, 70, side * 17, 0.89),
              offset: 0.28,
            },
            {
              transform: pos(
                dx * 0.12 + side * 7,
                dy * 0.14,
                42,
                -side * 5,
                1.02,
              ),
              offset: 0.61,
            },
            { transform: pos(-side * 2, 4, 0, side * 1.6, 1), offset: 0.82 },
            { transform: 'none' },
          ],
          580,
        )
        if (a) a.effect.updateTiming({ easing: 'linear' })
        setTimeout(() => {
          fx('land', pan)
          b.style.zIndex = ''
        }, 480)
      },
      950 + k * 224,
    )
  })
}
function lock() {
  for (let c of grid.children) c.disabled = true
}
function ready() {
  phase = 'ready'
  let mine = turn % 2 === me
  $('status').textContent = mine
    ? 'Sıra sende. Bir kart seç.'
    : name(1 - me) + ' kart seçiyor…'
  $('felt').className = mine ? 'live' : ''
  for (let c of grid.children)
    c.disabled = !mine || c.classList.contains('played')
}
function face(i, q, tag) {
  let s = '♥♠♦♣'[i % 4],
    corner = '<i>' + 'AKQJ98765'[i] + '<br>' + s + '</i>'
  return (
    '<span class="face">' +
    corner +
    '<span class="pip">' +
    s +
    '</span><strong>' +
    safe(q) +
    '</strong><span class="role">' +
    safe(tag) +
    '</span>' +
    corner +
    '</span>'
  )
}
function panel(focus) {
  aside.classList.add('show')
  aside.classList.toggle('focus', focus)
  $('close').textContent = focus ? 'Masaya dön' : 'Kapat'
}
$('history').onclick = () => panel(false)
$('close').onclick = () => aside.classList.remove('show')
function question({ p, i, q, hint }) {
  phase = 'question'
  lock()
  panel(true)
  current.replaceChildren()
  let mine = p === me,
    r = grid.children[i].getBoundingClientRect()
  $('status').textContent = q
    ? mine
      ? 'Cevap sırası sende.'
      : name(p) + ' cevaplıyor…'
    : 'Kara kart · −5'
  $('history').textContent = 'Kartı gör'
  el('small', current, name(p) + ' · ' + (turn + 1) + '. tur')
  let b = el('div', current, '', 'card big ' + (i % 2 ? '' : 'red'))
  b.innerHTML = face(i, q || '−5 puan', q ? 'SORU' : 'KARA KART') + back
  if (hint) el('div', current, 'Sadece sana · ' + hint, 'hint')
  if (q && mine) {
    let t = input(current, 'Cevabını buraya yaz…', 400),
      actions = el('div', current, '', 'row')
    let act = (kind) => {
      if (phase !== 'question') return
      if (kind === 'reply' && !t.value.trim()) return
      phase = 'lock'
      pass.disabled = reply.disabled = t.disabled = true
      send(kind, i, t.value)
    }
    let pass = btn(actions, 'Pas · 0', () => act('skip'), ''),
      reply = btn(actions, 'Gönder · +3', () => act('reply'))
    reply.disabled = true
    t.addEventListener('input', () => (reply.disabled = !t.value.trim()))
    t.onkeydown = (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) act('reply')
    }
  } else
    el(
      'p',
      current,
      q
        ? 'Yanıt gönderildiğinde burada görünecek.'
        : 'Soru yok. Bu elde 5 puan düşer.',
      'center',
    )
  grid.children[i].style.visibility = 'hidden'
  let target = b.getBoundingClientRect(),
    x = r.left + r.width / 2 - target.left - target.width / 2,
    y = r.top + r.height / 2 - target.top - target.height / 2
  if (!reduce.matches) {
    let copy = b.cloneNode(true)
    Object.assign(copy.style, {
      position: 'fixed',
      left: target.left + 'px',
      top: target.top + 'px',
      margin: '0',
      width: target.width + 'px',
      zIndex: '30',
      pointerEvents: 'none',
    })
    document.body.append(copy)
    b.style.visibility = 'hidden'
    let flip = anim(
      copy,
      [
        {
          transform:
            'perspective(1100px) translate(' +
            x +
            'px,' +
            y +
            'px) scale(' +
            r.width / target.width +
            ') rotateY(180deg)',
        },
        {
          transform:
            'perspective(1100px) translate(' +
            x * 0.35 +
            'px,' +
            (y * 0.3 - 18) +
            'px) rotateY(105deg) rotateZ(-9deg)',
        },
        { transform: 'perspective(1100px) rotateY(-7deg) scale(1.035)' },
        { transform: 'none' },
      ],
      780,
    )
    flip.onfinish = () => {
      copy.remove()
      b.style.visibility = 'visible'
    }
  }
  fx('flip')
  feed.scrollTop = feed.scrollHeight
  current.scrollTop = 0
}
function result({ p, i, n, text, scores, q, loser, turn: t }) {
  focusTurn({ log: [{ turn: t, question: q, answer: text || 'Pas' }] })
  turn = t
  points = scores
  score()
  current.replaceChildren()
  $('history').textContent = 'Akış'
  $('welcome').hidden = true
  let card = grid.children[i],
    v = n === 3 ? '+3' : n === 0 ? 'Pas' : '−5'
  card.className = 'card played ' + (i % 2 ? '' : 'red')
  card.style.visibility = 'visible'
  card.innerHTML = face(i, v, p + 1 + '. OYUNCU')
  card.setAttribute('aria-label', name(p) + ' ' + v)
  anim(
    card,
    [
      { transform: 'scale(.82) rotate(-5deg)' },
      { transform: 'scale(1.03)' },
      { transform: 'none' },
    ],
    430,
  )
  let a = el('article', feed, '', p === me ? 'mine' : '')
  el('small', a, t + '. tur · ' + name(p) + ' · ' + v)
  el('strong', a, q || 'Kara kart')
  if (text) el('div', a, text)
  fx(n === 3 ? 'send' : 'tap')
  anim(
    a,
    [
      { opacity: 0, transform: 'translateY(14px)' },
      { opacity: 1, transform: 'none' },
    ],
    350,
  )
  panel(false)
  feed.scrollTop = feed.scrollHeight
  if (turn === 9) {
    finale(loser)
    return
  }
  ready()
  btn(
    current,
    me === turn % 2 ? 'Kart seçmeye dön' : 'Masaya dön',
    () => aside.classList.remove('show'),
    'compact hot',
  )
}
function finale(loser) {
  phase = 'final'
  let mine = me === loser
  $('status').textContent = mine
    ? 'Bir zarf seç.'
    : name(loser) + ' zarf seçiyor…'
  el('h2', current, $('status').textContent)
  let pair = el('div', current, '', 'pair')
  fx('paper')
  for (let i = 0; i < 2; i++) {
    let b = btn(
      pair,
      '',
      () => {
        if (phase === 'final') {
          phase = 'lock'
          send('pick', i)
        }
      },
      'env',
    )
    b.innerHTML = env
    b.disabled = !mine
    b.setAttribute('aria-label', i + 1 + '. zarf')
    anim(
      b,
      [
        { transform: 'translateX(' + (i ? -53 : 53) + '%)' },
        {
          transform:
            'translateX(' +
            (i ? -100 : 100) +
            '%) rotate(' +
            (i ? 8 : -8) +
            'deg)',
        },
        { transform: 'none' },
      ],
      840,
    )
  }
  feed.scrollTop = feed.scrollHeight
}
async function openLetter({ text, i, loser }) {
  panel(true)
  phase = 'open'
  let pair = one('.pair'),
    b = pair.children[i]
  for (let x of pair.children) x.disabled = true
  fx('paper')
  pair.children[1 - i].style.visibility = 'hidden'
  b.querySelector('b').style.opacity = 0
  anim(
    b.querySelector('i'),
    [{ transform: 'none' }, { transform: 'rotateX(170deg)' }],
    450,
  )
  await wait(395)
  b.querySelector('i').hidden = true
  anim(
    b.querySelector('em'),
    [{ transform: 'none' }, { transform: 'translateY(-40%)' }],
    380,
  )
  await wait(340)
  current.replaceChildren()
  el('h2', current, me === loser ? 'Cezan' : name(loser) + ' için ceza')
  el('blockquote', current, text)
  if (me === loser) {
    btn(current, 'Yaptım · Bitir', () => send('end', 0))
    btn(current, 'Durdur', () => send('end', 1), '')
  } else el('p', current, 'Partnerin bitirdiğinde oyun kapanacak.')
}
function receive(data) {
  switch (data.type) {
    case 'seat':
      me = data.p
      write()
      break
    case 'deal':
      deal()
      break
    case 'ready':
      ready()
      break
    case 'question':
      question(data)
      break
    case 'result':
      result(data)
      break
    case 'open':
      openLetter(data)
      break
    case 'done':
      phase = 'done'
      current.replaceChildren()
      panel(false)
      $('status').textContent = 'Oyun bitti.'
      el('h2', current, data.stop ? 'Oyun durduruldu.' : 'Ceza tamamlandı.')
      feed.scrollTop = feed.scrollHeight
      fx('send')
      btn(current, 'Yeni oyun', () => {
        location.replace('/drop-questions/?new=' + Date.now())
      })
      endRound(matchTicket)
  }
}
