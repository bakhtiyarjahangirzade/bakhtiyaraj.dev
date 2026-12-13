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
  phase = '',
  worker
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
  if (name === 'tick') {
    grain(0, 0.041, 1450, 0.078)
    grain(0.003, 0.051, 620, 0.034, true)
  }
  if (name === 'win') {
    ;[392, 493.88, 587.33, 783.99].forEach((hz, i) =>
      grain(0.074 * i, 0.36, hz, 0.054, true),
    )
  }
  if (name === 'key') {
    grain(0, 0.034, 2400 + Math.random() * 2000, 0.036)
    grain(0.006, 0.026, 560 + Math.random() * 80, 0.013, true)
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
  t.oninput = () => fx('key')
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
  wheel:
    'Çark’a özel 180 soru. Sekiz soru dilimi, Pas ve Reverse. Normalde sıradaki oyuncu cevaplar. Reverse gelirse soruyu çeviren cevaplar. Her yanıt +3, pas 0.',
  seal: 'İki gizli ceza zarfı, dokuz kart. Yanıt +3, pas 0, kara kart −5. Joker sadece sana ipucu verir. Düşük puanlı oyuncu bir zarf açar.',
  bluff:
    'İki doğru ve bir yalan yaz. Yalanı bulan +2, her yanlış tahmin için anlatan +1 alır. Herkes iki kez anlatır.',
  risk: 'Beş puanla başla. Soruyu görmeden 0–3 puan seç. Cevaptan sonra zar sonucu belirler. Pas ücretsiz.',
}
const lobby = $('lobby'),
  arena = $('arena')
let joining = false,
  room = null,
  matchTicket,
  inPlay = false
window.addEventListener('beforeunload', (event) => {
  if (!inPlay) return
  event.preventDefault()
  event.returnValue = true
})
function endRound(ticket) {
  inPlay = false
  return complete(ticket)
}
const invited = location.hash.includes('=') ? '' : location.hash.slice(1)
if (invited) history.replaceState(null, '', location.pathname)
for (const [id, g] of Object.entries(games)) {
  const tile = btn($('games'), '', () => form(id), 'tile')
  tile.dataset.game = id
  el('span', tile, '', 'photo ' + id)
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
  $('opt').hidden = open || !id || id === 'bluff'
  if ($('opt').hidden) $('extra').checked = false
  picker.toggle(!joining && id === 'wheel')
  $('safety').textContent = open
    ? 'Takma adın odada görünür. Mahrem kategori kapalıdır. Kişisel bilgilerini paylaşma.'
    : (id === 'bluff' ? '' : 'Mahrem sorular sadece herkes seçerse gelir. ') +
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
    'Çark’a özel 180 soru ve diğer oyunlar için 324 soru · Odayı kuran oyuncunun cihazı oyunu yönetir. Sekmeleri açık tutun, sayfayı yenilemeyin. Yalnızca güvendiğiniz kişilerle özel içerik paylaşın.',
  )
  $('modal').showModal()
}
if (invited) form('wheel', invited, !parseInvite(invited))
function renderRooms(list) {
  $('rooms').replaceChildren()
  $('count').textContent = list ? list.length + ' oda' : ''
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
    el('span', row, '', 'photo ' + info.game)
    const text = el('div', row)
    el('strong', text, games[info.game].title)
    el('small', text, info.nick + ' · ' + info.count + '/' + info.cap)
    btn(row, 'Katıl', () => form(info.game, info.code))
  }
}
const directoryReady = directory(renderRooms).catch(() => {
  renderRooms(null)
  return null
})
social()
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
          s === 'offline' ? 'Bağlantı bekleniyor. Sekmeyi açık tut.' : ''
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
        matchTicket = ticket
        if (!host) {
          port = { postMessage: tx }
          return (data) => {
            if (data.ticket) matchTicket = data.ticket
            receive(data)
          }
        }
        worker = new Worker('/drop-questions/dealer.mjs', { type: 'module' })
        const seats = [new MessageChannel(), new MessageChannel()]
        seats[0].port1.onmessage = (e) => receive(e.data)
        seats[1].port1.onmessage = (e) => tx({ ...e.data, ticket })
        port = seats[0].port1
        for (const c of seats) worker.postMessage(extra, [c.port2])
        return (data) => seats[1].port1.postMessage(data)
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
function deal() {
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
      endRound(matchTicket)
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
  }
}
