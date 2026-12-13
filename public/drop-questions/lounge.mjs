import { cards3 } from './cards3.mjs'
import { getClient } from '/games/shared/net.js'
import { post } from './postcards.mjs'
import { dial, spin } from './wheel.mjs'
import { dial as gauge } from './duet.mjs'
const $ = (id) => document.getElementById(id)
const titles = {
  wheel: 'Çark 2',
  seal: 'Kızıl Mühür',
  pulse: 'Frekans',
  aces: 'Dört As',
  risk: 'Kırmızı Bölge',
  bluff: 'Blöf',
  vault: 'Kasa 01',
  roles: 'Yabancılar',
  mission: 'Gizli Görev',
  road: 'Bir Adım Daha',
  auction: 'Gece Müzayedesi',
  quiz: 'Beni Tanıyor musun?',
}
const guides = {
  wheel:
    'Pas serbest. Çark kimin cevap vereceğini belirler. Birlikte’de cevaplar aynı anda açılır. Gizli’de yalnızca cevap paylaşılır. Her elindeki gücü bir kez kullanabilirsin.',
  seal: 'Zarfları hazırlayın. Kartı açmadan önce kalkan kurabilir, iki kartı değiştirebilir veya birini inceleyebilirsin. Joker fısıltısı yalnız sana görünür. Kartlar bitince düşük skorlu oyuncu bir zarf açar.',
  pulse:
    'İlk ibre kendi hissin, ikincisi tahminin. Fark 5 veya altıysa +3, 15 için +2, 25 için +1. Bu bir ilişki testi değil.',
  aces: 'Aynı Kalp’te eşleşirseniz +3, ayrılırsanız −1 kalp. Üç eşleşme bir bonus açar. Beni Tanı’da partnerinin seçimini de tahmin et. Pazarlıkta kapalı kartını bir kez değiştirebilirsin.',
  bluff:
    'Anlatan iki doğru ve bir yalan yazar. Diğer oyuncu bir ayrıntı isteyebilir ve bir doğruyu eleyebilir. Yalanı bulursan +3. Riskte doğru +4, yanlış −1.',
  risk: 'Numara hem seviyeyi hem puanı belirler. Karşı tarafa teklif edebilir veya kasanı değiştirebilirsin. Zar sonucunu iki taraf da görür.',
  vault:
    'Birer itiraf, istek ve soru yazın. Bir anahtarla başlarsınız. Aynı anda taş, kâğıt veya makas seçin. Kazanan partnerine ait bir kasa açabilir.',
  roles:
    'Yabancı gibi tanışın. Gizli rolünü yalnız sen görürsün. Birbirinizin repliklerine cevap verin. Her turda sahne değişir.',
  mission:
    'Soruları yanıtlarken gizli görevi fark ettirmeden yap. Görevim bölümünden onay iste. Partnerin doğrularsa +2. Karşı tarafın görevini tahmin edersen sohbetten söyle.',
  road: 'Zar atıp ilerle. Kareler bir itiraf, ortak karar veya sürpriz getirir. 24. kareye varmak +8 verir. Finalde yüksek puan kazanır.',
  auction:
    'İki tarafın da 1.000 oyun jetonu var. Teklifler birlikte açılır. En yüksek teklifi veren jetonunu harcar ve bir puan kazanır. Görevler isteğe bağlıdır.',
  quiz: 'Kendi sorunla başla veya hazır öneriyi kullan. Gerçek yanıt ilk kutuya yazılır. Kartlar karışır. Partnerin seni tanıyor mu?',
}
const themes = [
  'Midnight',
  'Velvet',
  'Black Tie',
  'Secret Garden',
  'Masquerade',
  'After Hours',
]
const looks = ['night', 'velvet', 'tie', 'garden', 'mask', 'after']
const add = (r, t, text = '', c = '') => {
  const x = document.createElement(t)
  x.textContent = text
  x.className = c
  r.append(x)
  return x
}
const btn = (r, t, f, c = '') => {
  const b = add(r, 'button', t, c)
  b.type = 'button'
  b.onclick = f
  return b
}
const bar = (r) => add(r, 'div', '', 'bar')
const input = (r, label, max = 300, multi = false) => {
  const x = add(r, multi ? 'textarea' : 'input')
  x.placeholder = label
  x.setAttribute('aria-label', label)
  x.maxLength = max
  return x
}
function select(r, label, options) {
  const l = add(r, 'label', label),
    x = add(l, 'select')
  x.setAttribute('aria-label', label)
  for (const [k, v] of Object.entries(options)) x.add(new Option(v, k))
  return x
}
const base = '/drop-questions/',
  url = base + '#night-'
function entries() {
  try {
    return JSON.parse(localStorage.getItem('dq.tables') || '[]')
      .filter((x) => Date.parse(x.expires) > Date.now())
      .slice(-6)
  } catch {
    return []
  }
}
function save(id, obj) {
  try {
    localStorage.setItem(
      'dq.tables',
      JSON.stringify([
        ...entries().filter((x) => x.id !== id),
        ...(obj ? [obj] : []),
      ]),
    )
  } catch {}
}
export function lounge({ fx, unlock, complete, ambience }) {
  if ('serviceWorker' in navigator && location.protocol === 'https:')
    navigator.serviceWorker
      .register('/drop-questions/offline.js')
      .catch(() => {})
  let locale = 0
  const recent = () => {
    try {
      return JSON.parse(localStorage.getItem('dq.recent') || '[]')
    } catch {
      return []
    }
  }
  let id = location.hash.match(/^#night-([\w-]{36})$/)?.[1],
    key,
    seat,
    rev = 0,
    s,
    suite,
    stage,
    status,
    channel,
    interval,
    running = false,
    refresh = false,
    nonce = 0
  const record = entries().find((x) => x.id === id)
  const link = () => location.origin + url + id
  const go = (next) => {
    location.href = url + next
  }
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#night-')) location.reload()
  })
  for (const item of entries()) {
    const wrap = add($('resumeList'), 'div')
    btn(wrap, '↻ ' + titles[item.game] + ' · Devam', () => go(item.id))
    btn(wrap, '×', () => {
      save(item.id)
      wrap.remove()
    }).setAttribute('aria-label', 'Masayı bu cihazda unut')
  }
  const home = () => location.assign(base + '?lobby=' + Date.now())
  $('tonight').onclick = () => setup(false)
  const arts = {
    vault: [
      'Altı kilit, iki anahtar',
      'M6 6h36v36H6z M4 14h5M4 33h5M37 18v12 M32 24a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M23 15v6m-8 7 6-3m10 3-6-3',
    ],
    roles: [
      'Yeni bir kimlik seç',
      'M3 15Q12 8 24 16Q36 8 45 15L41 31Q35 41 24 31Q13 41 7 31ZM10 21Q18 19 20 26Q13 28 10 21ZM38 21Q30 19 28 26Q35 28 38 21Z',
    ],
    mission: [
      'Yakalanmadan başar',
      'M4 24Q24 1 44 24Q24 47 4 24ZM31 24a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M24 3V9M24 39V45M3 8l6 6M45 8l-6 6',
    ],
    road: [
      '24 karelik macera',
      'M8 37h24a6 6 0 0 0 0-12H16a6 6 0 0 1 0-12h14M31 22V4l12 5-12 6M9 37a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    ],
    auction: [
      '1.000 jetonla başla',
      'M12 16L24 4l16 16-12 12ZM9 19L27 1M25 35l18-18M21 25L5 41l-3-3 16-16M23 43h21',
    ],
    quiz: [
      'Beni ne kadar tanıyorsun?',
      'M12 4h25v36H12z M8 10H5v35h25v-2 M19 16a6 6 0 1 1 9 5q-4 2-4 6M24 31v1',
    ],
  }
  for (const [g, [line, path]] of Object.entries(arts)) {
    const card = btn($('nightShelf'), '', () => setup(false, g))
    const icon = add(card, 'span')
    icon.innerHTML =
      '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="' +
      path +
      '"/></svg>'
    const txt = add(card, 'span')
    add(txt, 'strong', titles[g])
    add(txt, 'small', line)
  }
  if (id) {
    if (record) {
      key = record.key
      shell()
      send('sync')
    } else setup(true)
  }
  function shell() {
    suite = add(document.body, 'section')
    suite.id = 'suite'
    const nav = add(suite, 'nav')
    btn(nav, '‹ Lobi', home)
    add(nav, 'strong', 'Drop Questions')
    const right = bar(nav)
    let music = false
    const ambient = btn(right, '♫', () => {
      if ($('sound').getAttribute('aria-pressed') === 'false')
        $('sound').click()
      music = !music
      ambience(music)
      ambient.classList.toggle('sel', music)
      ambient.setAttribute('aria-pressed', music)
    })
    ambient.setAttribute('aria-label', 'Ortam müziği')
    const sound = btn(right, 'Ses', () => {
      $('sound').click()
      sound.textContent = $('sound').textContent
    })
    btn(right, 'Güncelle', () => send('sync'))
    status = add(suite, 'small', '')
    status.setAttribute('role', 'status')
    stage = add(suite, 'div')
    window.scrollTo(0, 0)
  }
  function setup(join, initial = 'wheel') {
    shell()
    const main = add(stage, 'div', '', 'layout'),
      intro = add(main, 'div')
    add(intro, 'small', 'DROP QUESTIONS   /   18+', 'kicker')
    add(intro, 'h1', join ? 'Davetin var.' : 'Bu Gece')
    add(
      intro,
      'p',
      'İki kişilik özel masa. Sınırını gizlice seç. İkinizin de kabul ettiği seviyeyi aşmadan birlikte oyun değiştirin.',
    )
    const list = add(intro, 'div', '', 'strip')
    const setup = add(main, 'div', '', 'plate setup')
    const nick = input(setup, 'Takma adın', 18)
    nick.value = $('nick')?.value || ''
    const level = select(setup, 'Benim sınırım', [
      '1 · Hafif',
      '2 · Flört',
      '3 · Cesur',
      '4 · Ateşli',
      '5 · Mahrem',
    ])
    level.value = '1'
    let game, mood, duration, theme, pack
    if (!join) {
      game = select(setup, 'İlk oyun', titles)
      game.value = initial
      const explain = add(intro, 'p', guides[game.value], 'guideText')
      game.onchange = () => (explain.textContent = guides[game.value])
      for (const g of ['vault', 'roles', 'auction', 'road', 'quiz', 'mission'])
        btn(list, titles[g], () => {
          game.value = g
          game.onchange()
        })
      mood = select(setup, 'Gece planı', [
        'Tatlı',
        'Romantik',
        'Rekabetçi',
        'Flörtöz',
        'Cesur',
        'Karışık',
      ])
      duration = select(setup, 'Süre hedefi', {
        10: '10 dakika',
        20: '20 dakika',
        45: '45 dakika',
        60: '1 saat ve üzeri',
        0: 'Süresiz',
      })
      duration.value = '20'
      theme = select(setup, 'Atmosfer', themes)
      theme.onchange = () => (suite.dataset.theme = looks[theme.value])
      const more = add(setup, 'details')
      add(more, 'summary', 'Kendi desteni ekle')
      pack = input(more, 'Her satıra bir soru · En fazla 20', 2800, true)
      add(more, 'small', 'Yalnız ikiniz de 5. seviyeyi seçerseniz çekilebilir.')
    }
    add(
      setup,
      'p',
      'Oyun ve mesajlar en çok 12 saat sunucuda erişilebilir. Süre sonunda 10 dakika içinde silinir. Bu cihazdaki dönüş anahtarını koru. Daveti yalnız partnerinle paylaş.',
    )
    const label = add(setup, 'label')
    const age = add(label, 'input')
    age.type = 'checkbox'
    age.id = 'adult'
    label.append(' 18 yaşını doldurdum, bu masaya katılmayı kabul ediyorum.')
    const submit = btn(
      bar(setup),
      join ? 'Masaya katıl' : 'Geceyi başlat',
      async () => {
        if (!nick.value.trim() || !age.checked) {
          notice.textContent = 'Takma adını yaz ve yaş onayını işaretle.'
          return
        }
        unlock()
        fx('paper')
        id ??= crypto.randomUUID()
        key ??= crypto.randomUUID()
        submit.disabled = true
        await send(join ? 'join' : 'create', {
          adult: true,
          nick: nick.value,
          level: Number(level.value) + 1,
          game: game?.value,
          duration: Number(duration?.value),
          theme: Number(theme?.value),
          mood: Number(mood?.value),
          recent: join ? undefined : recent(),
          custom: pack?.value.split('\n'),
        })
        submit.disabled = false
        if (!s) notice.textContent = status.textContent
      },
      'hot',
    )
    const notice = add(setup, 'small')
  }
  async function listen() {
    if (interval) return
    interval = setInterval(() => {
      if (!document.hidden) send('sync')
    }, 8500)
    window.addEventListener('online', () => send('sync'))
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) send('sync')
    })
    const hash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(id),
    )
    channel = (await getClient()).channel(
      'n3:' + Array.from(new Uint8Array(hash)).join('-'),
    )
    let at = 0
    channel
      .on('broadcast', { event: 'changed' }, () => {
        if (Date.now() - at > 180) {
          at = Date.now()
          send('sync')
        }
      })
      .subscribe((st) => {
        if (st === 'SUBSCRIBED') send('sync')
      })
  }
  async function send(type, fields = {}) {
    if (!id || !key) return
    if (running) {
      if (type === 'sync') refresh = true
      else if (running === 'sync') {
        const before = s
        setTimeout(() => {
          if (
            s?.phase === before?.phase &&
            s?.turn === before?.turn &&
            s?.round === before?.round
          )
            send(type, fields)
        }, 160)
      }
      return
    }
    running = type
    try {
      const cmd = {
        ...fields,
        type,
        phase: s?.phase,
        round: s?.round,
        turn: s?.turn,
      }
      let j
      for (let attempt = 0; attempt < 3; attempt++) {
        const res = await fetch(
          'https://yxiedrrahclzqukfnqrn.supabase.co/functions/v1/drop-lounge',
          {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id, key, cmd, rev }),
            signal: AbortSignal.timeout(10000),
          },
        )
        if (res.status === 409) continue
        if (!res.ok) {
          if (res.status === 404 || res.status === 403) {
            save(id)
            if (type !== 'join' && type !== 'create') {
              stage.replaceChildren()
              clearInterval(interval)
              s = null
              id = null
              key = null
              channel?.unsubscribe()
            }
          }
          throw Error(
            res.status === 403
              ? 'Masa dolu.'
              : res.status === 404
                ? 'Bu masa sona ermiş.'
                : res.status === 429
                  ? 'Biraz bekleyip tekrar dene.'
                  : 'Bağlantı kurulamadı.',
          )
        }
        j = await res.json()
        if (j.deleted) {
          save(id)
          channel?.send({ type: 'broadcast', event: 'changed', payload: {} })
          home()
          return
        }
        break
      }
      if (!j) throw Error('Masa değişti. Güncelle ve tekrar dene.')
      status.textContent = ''
      if (j.rev === rev) return
      const prev = s
      rev = j.rev
      seat = j.seat
      s = j.state
      if (s.publicSeen?.length) {
        const used = new Set(s.publicSeen)
        try {
          localStorage.setItem(
            'dq.recent',
            JSON.stringify(
              [...recent().filter((i) => !used.has(i)), ...used].slice(-480),
            ),
          )
        } catch {}
      }
      history.replaceState(null, '', url + id)
      save(id, { id, key, expires: j.expires, game: s.game })
      if (!interval) listen()
      if (type !== 'sync')
        channel?.send({ type: 'broadcast', event: 'changed', payload: { rev } })
      if (s.ticket && s.ticket !== prev?.ticket) {
        const tag = 'dq.done.' + s.ticket
        try {
          if (!sessionStorage.getItem(tag)) {
            sessionStorage.setItem(tag, '1')
            complete(s.ticket)
          }
        } catch {
          complete(s.ticket)
        }
      }
      render(prev)
    } catch (e) {
      status.textContent =
        e.name === 'Error' ? e.message : 'Bağlantı kesildi. Yeniden deneniyor.'
    } finally {
      running = false
      if (refresh) {
        refresh = false
        send('sync')
      }
    }
  }
  function render(prev) {
    const before = stage.querySelectorAll('input,textarea,select')
    const drafts = [...before].map((x) => [
      x.getAttribute('aria-label'),
      x.value,
    ])
    const open = [...stage.querySelectorAll('details[open]')].map((e) => e.id)
    const focused = document.activeElement
    const idx = [...before].indexOf(focused)
    const cursor = focused?.selectionStart
    const same =
      prev &&
      prev.round === s.round &&
      prev.turn === s.turn &&
      prev.phase === s.phase
    const current = ++nonce
    stage.replaceChildren()
    suite.dataset.theme = looks[s.theme]
    suite.dataset.game = s.game
    suite.dataset.phase = s.phase
    const g = s.game,
      phase = s.phase,
      mine = s.actor === seat
    const top = add(stage, 'div', '', 'band')
    const intro = add(top, 'div')
    add(
      intro,
      'small',
      themes[s.theme] +
        '   /   ' +
        (phase === 'wait'
          ? 'ÖZEL MASA'
          : 'ORTAK SINIR ' +
            s.level +
            ' · ' +
            (s.duration ? s.duration + ' DK' : 'SÜRESİZ')),
      'kicker',
    )
    add(intro, 'h2', titles[g])
    if (phase === 'wait') {
      add(
        stage,
        'p',
        'Masaya ikinci kişi katılınca başlıyoruz. Sekmeyi kapatsan da aynı tarayıcıdan dönebilirsin.',
      )
      const code = add(stage, 'code', link(), 'copy')
      btn(
        bar(stage),
        'Daveti kopyala',
        async (e) => {
          try {
            await navigator.clipboard.writeText(code.textContent)
            e.target.textContent = 'Kopyalandı'
          } catch {
            code.focus()
          }
        },
        'hot',
      )
      const invite = add(stage, 'details')
      add(invite, 'summary', 'Bir arkadaşına davet gönder')
      invite.ontoggle = async () => {
        if (!invite.open || invite.children.length > 1) return
        try {
          const { data } = await (
            await getClient()
          ).rpc('dropq_social', { op: 'list', arg: '' })
          const friends = data?.friends.filter((x) => x.accepted) || []
          if (!friends.length)
            add(invite, 'p', 'Lobide giriş yap ve bir arkadaş ekle.')
          for (const f of friends)
            btn(invite, f.nick, async (e) => {
              try {
                await post(f.code, 'invite', id)
                e.target.textContent = 'Gönderildi'
              } catch {
                e.target.textContent = 'Tekrar dene'
              }
            })
        } catch {
          add(invite, 'p', 'Önce giriş yap.')
        }
      }
      remove(stage)
      return
    }
    add(
      top,
      'strong',
      s.names.map((n, i) => n + '  ' + s.scores[i]).join('　·　'),
      'gold',
    )
    if (s.offer) {
      const proposal = bar(stage)
      add(proposal, 'strong', titles[s.offer.game] + ' önerildi')
      if (s.offer.p !== seat)
        btn(proposal, 'Kabul et', () => send('agree'), 'hot')
      btn(proposal, 'Vazgeç', () => send('cancel'))
    }
    const actions = bar(stage)
    for (const [id, title] of [
      ['nightPlan', 'Oyun değiştir'],
      ['nightChat', 'Sohbet'],
      ['hiddenTask', 'Gizli görevim'],
    ]) {
      if (id === 'hiddenTask' && !s.task) continue
      btn(actions, title, () => {
        const f = $(id)
        f.open = true
        f.scrollIntoView({
          block: 'center',
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
        })
      })
    }
    actions.classList.add('quicklinks')
    const main = add(stage, 'div', '', 'layout')
    const art = add(main, 'div', '', 'piece'),
      control = add(main, 'div', '', 'plate')
    const act = (label, type, args = {}, root = control, cls = 'hot') =>
      btn(
        root,
        label,
        () => send(type, typeof args === 'function' ? args() : args),
        cls,
      )
    const grid = (n, fn, cols = '') => {
      const group = add(art, 'div', '', 'grid ' + cols)
      for (let i = 0; i < n; i++) {
        const card = btn(group, '', () => {}, 'lux')
        fn(card, i)
        if (g === 'vault' || g === 'risk') {
          const words = card.textContent
          card.replaceChildren()
          const lock = add(card, 'span', '', 'lockface')
          lock.setAttribute('aria-hidden', 'true')
          add(lock, 'span', '✦')
          add(card, 'span', words)
        }
        if (!same) {
          card.classList.add('deal')
          card.style.animationDelay = i * 55 + 'ms'
        }
      }
    }
    const story = (t) => add(art, 'div', t, 'story')
    const title = (t) => add(control, 'h2', t)
    const note = (t) => add(control, 'p', t)
    const field = (label, max = 300) => input(control, label, max, true)
    const wait = () => note(s.names[1 - seat] + ' bekleniyor…')
    const barrow = () => bar(control)
    if (phase === 'end') finale()
    else {
      add(
        control,
        'small',
        'TUR ' +
          (s.turn + 1) +
          ' / ' +
          s.max +
          '　·　' +
          (mine ? 'SEN' : s.names[s.actor]),
        'kicker',
      )
      play()
      const row = barrow()
      if (
        !['prepare', 'draw', 'result', 'sentence', 'envelope'].includes(phase)
      )
        act('Pas geç', 'pass', {}, row, '')
      if (!['end'].includes(phase))
        btn(row, 'Durdur', () => {
          if (confirm('Bu oyunu durduralım mı?')) send('stop')
        })
    }
    panel()
    if (same) {
      const after = [...stage.querySelectorAll('input,textarea,select')]
      drafts.forEach(([label, v], i) => {
        if (
          label &&
          label === after[i]?.getAttribute('aria-label') &&
          !typeSent(label)
        )
          after[i].value = v
      })
      function typeSent(label) {
        return (
          label === 'Mesaj' &&
          prev.msgs.length !== s.msgs.length &&
          s.msgs.at(-1)?.p === seat
        )
      }
      if (after[idx]) {
        after[idx].focus({ preventScroll: true })
        if (cursor != null && after[idx].type !== 'range')
          after[idx].setSelectionRange(cursor, cursor)
      }
    } else window.scrollTo(0, 0)
    for (const d of stage.querySelectorAll('details'))
      if (open.includes(d.id)) d.open = true
    if (same) {
      const range = [...stage.querySelectorAll('input[type=range]')][0]
      if (range) range.oninput?.()
      const filter = $('nightLog')?.querySelector('input')
      filter?.oninput?.()
    }
    function remove(parent) {
      btn(bar(parent), 'Masayı sil', () => {
        if (confirm('Bu masa iki kişi için de silinecek. Devam edilsin mi?'))
          send('delete')
      })
    }
    function play() {
      const o = s.mine || {}
      if (g === 'wheel') {
        const d = dial(art, s.labels)
        d.hub.disabled = !mine || phase !== 'spin'
        d.hub.onclick = () => send('spin')
        if (s.segment != null) {
          d.hub.textContent = s.turn + 1
          if (prev?.phase === 'spin' && prev.turn === s.turn) {
            control.classList.add('rolling-panel')
            const end = 1440 + ((360 - s.segment * 36) % 360)
            spin(d, s.segment, 0, end, fx, () => current === nonce).then(() =>
              control.classList.remove('rolling-panel'),
            )
          } else d.rotor.style.transform = 'rotate(' + -s.segment * 36 + 'deg)'
        }
        if (phase === 'spin') {
          title(mine ? 'Çark sende.' : s.names[s.actor] + ' çevirecek.')
          note('Ödül havuzu · ' + s.pot + ' puan. Her dönüşte büyür.')
          if (mine) act('Çarkı çevir', 'spin')
          return
        }
        add(control, 'small', s.effect || '', 'gold')
        if (phase === 'wild') {
          title('Konu seç')
          const row = barrow()
          if (mine)
            for (const topic of [
              'İlkler',
              'Özlem',
              'Anılar',
              'Hayal',
              'Uyum',
              ...(s.level >= 2 ? ['Çekim'] : []),
              ...(s.level >= 3 ? ['Sırlar', 'Cesaret'] : []),
              ...(s.level === 5 ? ['Mahrem'] : []),
            ])
              act(topic, 'wild', { topic }, row, '')
          else wait()
          return
        }
        if (phase === 'mirror') {
          title(s.question)
          note(mine ? 'Bunu ister misin?' : 'Partnerinin cevabını tahmin et.')
          if (!s.locked)
            ['Evet', 'Hayır'].forEach((x, i) =>
              act(x, 'mirror', { i }, control),
            )
          else wait()
          return
        }
      } else if (g === 'seal') {
        if (phase === 'prepare') {
          story('İki zarf. Dokuz kart. Tek bir mühür.')
          title('Zarfına bir görev yaz.')
          note('Sonunda kaybeden bir zarf seçer. Her görev reddedilebilir.')
          if (s.ready) wait()
          else {
            const t = field('Gizli görev')
            act('Mühürle', 'letter', () => ({ text: t.value }))
          }
          return
        }
        if (phase === 'envelope') {
          grid(
            2,
            (b, i) => {
              b.textContent = '✉ ' + (i + 1)
              b.disabled = !mine
              b.onclick = () => send('pick', { i })
            },
            'two',
          )
          title(mine ? 'Bir zarf seç.' : s.names[s.actor] + ' zarf seçiyor.')
          return
        }
        if (phase === 'sentence') {
          add(art, 'div', s.question, 'paper deal')
          title('Mühür açıldı.')
          if (mine) act('Tamamladım', 'close')
          else wait()
          return
        }
        let spy = false,
          swap = false,
          first = null
        grid(9, (b, i) => {
          b.textContent = s.used.includes(i) ? '·' : '✦ ' + (i + 1)
          b.disabled = phase !== 'draw' || !mine || s.used.includes(i)
          b.onclick = () => {
            if (swap) {
              if (first === null) {
                first = i
                b.classList.add('sel')
              } else send('swap', { i, j: first })
            } else send(spy ? 'spy' : 'pick', { i })
          }
        })
        if (o.clue) note(o.clue)
        if (s.hint) note(s.hint)
        if (phase === 'draw') {
          title(mine ? 'Bir kart aç.' : s.names[s.actor] + ' kart seçiyor.')
          note(
            s.note ||
              'Kara kart −5. Altın kart +6. Kalkan bir kart boyunca geçerli.',
          )
          if (mine) {
            const row = barrow()
            if (o.shield)
              act(
                o.armed ? 'Kalkan açık' : 'Kalkan',
                'shield',
                {},
                row,
                o.armed ? 'sel' : '',
              )
            if (o.spy)
              btn(row, 'Casus', (e) => {
                spy = !spy
                swap = false
                e.target.classList.toggle('sel', spy)
                note('İncelemek için karta dokun.')
              })
            if (o.swap)
              btn(row, 'Takas', (e) => {
                swap = !swap
                spy = false
                first = null
                e.target.classList.toggle('sel', swap)
                note('İki kapalı kart seç.')
              })
          }
          return
        }
        if (s.card)
          note(
            {
              joker: 'Joker',
              gold: 'Altın · +6',
              steal: 'Hırsız',
              curse: 'Lanet · Rakibin sonraki cevabı −2',
              swap: 'Takas hakkın yenilendi',
              plain: 'Soru · +3',
            }[s.card],
          )
      } else if (g === 'vault') {
        if (phase === 'prepare') {
          story('Altı sır, iki anahtar.')
          title('Sadece ikinizin bildiği üç şey.')
          note(
            'Her kilit için bir anahtar. Yenilerini taş, kâğıt, makas oynayarak kazan.',
          )
          if (s.ready) wait()
          else {
            const inputs = ['İtiraf', 'İstek', 'Soru'].map((x) =>
              input(control, x, 120),
            )
            act('Kasaları kilitle', 'prepare', () => ({
              texts: inputs.map((x) => x.value),
            }))
          }
          return
        }
        grid(6, (card, i) => {
          card.textContent = s.opened.includes(i) ? '✓' : s.boxes[i].kind
          card.disabled =
            !mine ||
            !['key', 'unlock'].includes(phase) ||
            s.boxes[i].owner === seat ||
            s.opened.includes(i) ||
            !s.keys[seat]
          card.onclick = () => send('unlock', { i })
        })
        if (phase !== 'result') {
          title('Anahtarların · ' + s.keys[seat])
          note(
            s.note ||
              'Sıran geldiğinde partnerinin kasalarından birini aç veya düello yap.',
          )
          if (phase === 'key' && !s.locked) {
            const r = barrow()
            ;['Taş', 'Kâğıt', 'Makas'].forEach((x, i) =>
              act(x, 'duel', { i }, r, ''),
            )
          } else if (!mine || s.locked) wait()
          if (phase === 'unlock') note('Parlak kasalardan birine dokun.')
          return
        }
      } else if (g === 'road') {
        const cells = add(art, 'div', '', 'trail')
        for (let j = 0; j < 25; j++) {
          let i =
            Math.floor(j / 5) % 2 === 1
              ? Math.floor(j / 5) * 5 + 4 - (j % 5)
              : j
          const cell = add(cells, 'div', i === 24 ? '★' : String(i))
          s.position.forEach((v, k) => {
            if (v === i) add(cell, 'b', k ? '◆' : '●')
          })
        }
        title(s.space || '24 adım')
        if (s.die) {
          note('Zar · ' + s.die)
          add(art, 'span', '⚀⚁⚂⚃⚄⚅'[s.die - 1], 'rollDie')
        }
        if (phase === 'roll') {
          if (mine) act('Zarı at', 'roll')
          else wait()
          return
        }
      } else if (g === 'risk') {
        grid(
          s.cases.length,
          (card, i) => {
            card.textContent = '0' + (i + 1) + ' · ' + s.cases[i]
            card.disabled = !mine || phase !== 'case'
            card.classList.toggle('sel', s.selected === i)
            card.onclick = () => send('case', { i })
          },
          'two',
        )
        if (phase === 'case') {
          title('Hangi kasaya güveniyorsun?')
          note(
            'Kasa numarası bahsin. Zar 1–2 kayıp, 3–5 kazanç, 6 iki kat. Bakiyen eksiye düşebilir.',
          )
          if (mine) {
            if (s.selected != null) act('Kasayı aç', 'open')
            if (!s.offered)
              act('Partnerine teklif et', 'offerCase', {}, barrow(), '')
          } else wait()
          return
        }
      } else if (g === 'roles') {
        story(s.venue)
        title(s.question)
        note('Gizli rolün · ' + o.role)
        for (const x of s.history.filter((x) => x.q === s.venue).slice(-3))
          add(control, 'div', x.text, 'line')
        if (mine) {
          const t = field('Karakterin ne söyler?')
          act('Repliği gönder', 'speak', () => ({ text: t.value }))
        } else wait()
        return
      } else if (g === 'mission') {
        story('Kimseye gösterme.')
        note('Görevin · ' + s.task)
      } else if (g === 'auction') {
        story(s.question)
        if (phase === 'bid') {
          title('Bakiyen · ' + s.money[seat] + ' jeton')
          note(
            'Yüksek teklif kazanır. Ödüller isteğe bağlı, jetonlar yalnızca oyun içindir.',
          )
          if (s.locked) wait()
          else {
            const n = input(control, 'Teklifin')
            n.type = 'number'
            n.min = 0
            n.max = s.money[seat]
            n.value = Math.min(100, s.money[seat])
            act('Kapalı teklif ver', 'bid', () => ({ n: Number(n.value) }))
          }
          return
        }
      } else if (g === 'bluff' || g === 'quiz') {
        const quiz = g === 'quiz'
        if (phase === 'write') {
          story(s.question)
          title(quiz ? 'Beni tanıyor musun?' : 'İki doğru, bir yalan.')
          if (!mine) {
            wait()
            return
          }
          const t = quiz ? input(control, 'Kendi sorun') : null
          if (t) t.value = s.question
          const fields = (
            quiz
              ? ['Doğru cevap', 'Yanıltıcı 1', 'Yanıltıcı 2', 'Yanıltıcı 3']
              : ['Doğru 1', 'Doğru 2', 'Yalan']
          ).map((x) => input(control, x, 120))
          act('Karıştır ve dağıt', 'write', () => ({
            text: t?.value,
            texts: fields.map((x) => x.value),
            i: quiz ? 0 : 2,
          }))
          return
        }
        if (s.options) {
          let inspect = false,
            double = false
          grid(
            s.options.length,
            (el, i) => {
              el.textContent = el.title = s.options[i]
              el.classList.add('words')
              el.disabled = mine || phase !== 'guess' || s.eliminated === i
              el.onclick = () =>
                send(inspect ? 'inspect' : 'guess', { i, double })
            },
            'two',
          )
          if (phase === 'detail') {
            title(s.options[s.ask])
            if (mine) {
              const t = field('Bir ayrıntı ver')
              act('Yanıtla', 'detail', () => ({ text: t.value }))
            } else wait()
            return
          }
          if (phase === 'guess') {
            title(quiz ? s.question : 'Hangisi yalan?')
            if (s.detail) note(s.options[s.ask] + ' · ' + s.detail)
            if (!mine && !quiz) {
              const r = barrow()
              if (!s.detail)
                btn(r, 'Sorgula', (e) => {
                  inspect = !inspect
                  e.target.classList.toggle('sel', inspect)
                })
              if (s.eliminated === null) act('Kart ele', 'remove', {}, r, '')
              btn(r, 'Risk +4 / −1', (e) => {
                double = !double
                e.target.classList.toggle('sel', double)
              })
            }
            if (mine) wait()
            else note('Seçmek için karta dokun.')
            return
          }
        }
      } else if (g === 'pulse' || g === 'aces') {
        const pulse = g === 'pulse'
        if (pulse) {
          art.innerHTML = gauge()
          const paint = (x, y) => {
            art
              .querySelectorAll('.hand')
              .forEach(
                (el, i) =>
                  (el.style.transform =
                    'rotate(' + ([x, y][i] * 2.4 - 120) + 'deg)'),
              )
            art.querySelector('.meter').textContent = x + ' · ' + y
          }
          if (s.revealed)
            paint(s.revealed[seat].guess, s.revealed[1 - seat].choice)
          if (phase === 'choose') {
            title(s.dimension + ' · ' + s.question)
            note('Bu duyguyu ne kadar hissedersin? 0 hiç, 100 çok.')
            if (s.locked) {
              wait()
              return
            }
            const sliders = ['Sen', 'Partnerin için tahminin'].map((label) => {
              add(control, 'small', label)
              const r = input(control, label)
              r.type = 'range'
              r.min = 0
              r.max = 100
              r.value = 50
              r.oninput = () => paint(...sliders.map((x) => Number(x.value)))
              return r
            })
            act('Kilitle', 'lock', () => ({
              choice: Number(sliders[0].value),
              guess: Number(sliders[1].value),
            }))
            return
          }
        } else {
          let choice, guess
          grid(
            4,
            (el, i) => {
              el.textContent = 'A' + '♥♠♦♣'[i] + ' ' + s.options[i]
              el.disabled = s.locked || phase === 'result'
              el.onclick = () => {
                if (phase === 'change') return send('change', { i })
                if (s.mode === 1 && choice !== undefined) {
                  guess = i
                  el.classList.add('sel')
                  prompt.textContent = 'Tahmin · ' + s.options[i]
                } else {
                  choice = i
                  el.parentElement
                    .querySelectorAll('button')
                    .forEach((x) => x.classList.toggle('sel', x === el))
                  prompt.textContent =
                    s.mode === 1 ? 'Şimdi onun kartını seç.' : s.options[i]
                }
              }
            },
            'two',
          )
          const prompt = add(control, 'small', '')
          if (phase !== 'result') {
            title(s.question)
            const modes = ['Aynı Kalp', 'Beni tanı', 'Gizli Pazarlık']
            note(modes[s.mode] + ' · Ortak kalp ' + s.hearts)
            if (s.locked) {
              wait()
              return
            }
            if (phase === 'change') {
              note('Son karar. İstersen aynı kartı tekrar seç.')
              return
            }
            if (seat === 0) {
              const r = barrow()
              modes.forEach((m, i) =>
                act(m, 'mode', { i }, r, s.mode === i ? 'sel' : ''),
              )
            }
            prompt.textContent = 'Kendi kartını seç.'
            btn(
              control,
              'Kilitle',
              () => {
                if (
                  choice === undefined ||
                  (s.mode === 1 && guess === undefined)
                ) {
                  prompt.textContent = 'Önce kart seç.'
                  return
                }
                send('lock', { choice, guess: guess ?? choice })
              },
              'hot',
            )
            return
          }
        }
      }
      if (phase === 'result') {
        title(s.question || s.effect || 'Tur sonu')
        add(control, 'div', s.note, 'line')
        if (g === 'aces')
          note('Ortak kalp · ' + s.hearts + ' ' + (s.bonus || ''))
        if (g === 'risk' && s.die) note('Zar · ' + s.die)
        act(s.turn + 1 >= s.max ? 'Final' : 'Sonraki tur', 'next', {}, barrow())
        return
      }
      title(s.privateQuestion || s.question || 'Sıra sende')
      if (phase === 'answer' && g === 'wheel' && mine) {
        const r = barrow()
        for (const power of o.powers)
          if (!(s.privateQuestion && power === 'Birlikte'))
            act(power, 'power', { power }, r, '')
      }
      if (phase === 'both' ? s.locked : !mine) {
        wait()
        return
      }
      const t = field(phase === 'askPartner' ? 'Sorunu yaz' : 'Cevabını yaz…')
      btn(
        control,
        'Gönder',
        () => {
          if (!t.value.trim()) return t.focus()
          send(phase === 'askPartner' ? 'askPartner' : 'answer', {
            text: t.value,
          })
        },
        'hot',
      )
    }
    function finale() {
      const [a, b] = s.scores
      story(
        s.ticket
          ? g === 'aces' && s.mode !== 1
            ? 'Birlikte ' + s.hearts + ' kalp'
            : a === b
              ? 'Berabere'
              : s.names[a > b ? 0 : 1] + ' kazandı'
          : 'Bir mola.',
      )
      title('Gecenin özeti')
      for (const item of s.results.slice(-6))
        add(
          control,
          'div',
          titles[item.id] + '　' + item.scores.join(' / '),
          'line',
        )
      if (s.analysis?.length) {
        const ordered = [...s.analysis].sort((a, b) => b.diff - a.diff)
        note('En büyük sürpriz · ' + ordered[0].q)
        for (const result of ordered)
          add(
            control,
            'small',
            result.label + ' · Tahmin yakınlığı %' + (100 - result.diff) + '　',
          )
      }
      if (s.ticket) act('Rövanş öner', 'offer', { game: g }, barrow())
      const next = s.plan[s.plan.indexOf(g) + 1]
      if (next) act('Sırada · ' + titles[next], 'offer', { game: next })
    }
    function panel() {
      const f = (id, title, opened = false) => {
        const d = add(stage, 'details')
        d.id = id
        d.open = opened
        add(d, 'summary', title)
        return d
      }
      if (s.task) {
        const rules = f('suiteGuide', 'Nasıl oynanır?')
        add(rules, 'p', guides[g])
        const mission = f(
          'hiddenTask',
          '✦　Gizli görevim' +
            (s.claim === 1 - seat ? ' · Onayın bekleniyor' : ''),
        )
        add(mission, 'p', s.task)
        if (s.mine?.tried) add(mission, 'small', s.mine.guessText)
        else if (s.possible?.length) {
          const x = select(
            mission,
            'Partnerinin görevini tahmin et',
            s.possible,
          )
          act(
            'Tahmin et · Tek hak',
            'guessTask',
            () => ({ i: Number(x.value) }),
            bar(mission),
            '',
          )
        }
        if (s.claim == null) act('Başardım', 'claim', {}, mission)
        else if (s.claim === seat)
          add(mission, 'p', 'Partnerinin onayı bekleniyor.')
        else {
          add(
            mission,
            'p',
            'Partnerin görevini tamamladığını söylüyor. Konuşarak kontrol edin.',
          )
          act('Onayla +2', 'confirm', {}, mission)
          act('Henüz değil', 'reject', {}, mission, '')
        }
      }
      const talk = f(
        'nightChat',
        'Sohbet · ' +
          s.msgs.length +
          (s.msgs.length
            ? '　' +
              s.names[s.msgs.at(-1).p] +
              ': ' +
              s.msgs.at(-1).text.slice(0, 30)
            : ''),
      )
      for (const m of s.msgs.slice(-12))
        add(talk, 'div', s.names[m.p] + ' · ' + m.text, 'line')
      const t = input(talk, 'Mesaj', 240),
        reactions = bar(talk)
      for (const text of ['♥', '🔥', '😂', '😏', '💋'])
        act(text, 'chat', { text }, reactions, '')
      const sendText = () => {
        if (t.value.trim()) send('chat', { text: t.value })
      }
      btn(reactions, 'Gönder', sendText, 'hot')
      t.onkeydown = (e) => {
        if (e.key === 'Enter') sendText()
      }
      const flow = f(
        'nightPlan',
        'Oyun değiştir · Bu gecenin planı',
        phase === 'end',
      )
      const elapsed = Math.max(0, Math.floor((Date.now() - s.started) / 60000))
      add(
        flow,
        'small',
        elapsed +
          ' dk geçti' +
          (s.duration
            ? ' · ' + Math.max(0, s.duration - elapsed) + ' dk kaldı'
            : ''),
      )
      add(flow, 'p', s.plan.map((k) => titles[k]).join('   →   '))
      add(
        flow,
        'small',
        'İkiniz de kabul ederseniz yeni oyuna geçersiniz. Önceki turda açılmayan içerikler silinir.',
      )
      const which = select(flow, 'Oyun', titles)
      which.value = g
      btn(bar(flow), 'Öner', () => send('offer', { game: which.value }), 'hot')
      const cards = f('sidecards', 'Sohbet kartı · TR / AZ / EN')
      const caption = add(cards, 'p', cards3[s.side || 0][locale])
      const opts = bar(cards)
      for (const [j, l] of ['TR', 'AZ', 'EN'].entries())
        btn(opts, l, () => {
          locale = j
          caption.textContent = cards3[s.side || 0][locale]
        })
      act('Sonraki kart', 'side', {}, opts)
      const log = f('nightLog', 'Geçmiş · ' + s.history.length)
      const query = input(log, 'Soruda veya cevapta ara')
      const results = add(log, 'div')
      const filter = () => {
        results.replaceChildren()
        for (const x of [...s.history].reverse()) {
          if (
            !(x.q + ' ' + x.text)
              .toLocaleLowerCase('tr')
              .includes(query.value.toLocaleLowerCase('tr'))
          )
            continue
          const item = add(results, 'div', '', 'line')
          add(item, 'small', titles[x.game] + ' · ' + x.turn)
          add(item, 'strong', x.q)
          add(item, 'div', x.text)
        }
      }
      query.oninput = filter
      filter()
      const privacy = f('privacy', 'Gizlilik ve masa ayarları')
      add(
        privacy,
        'p',
        'En son 36 tur ve 30 mesaj. Bu masa 12 saat içinde kapanır. Lobiye dönmek masayı silmez. Paylaşılan bir cihazdaysan işin bitince masayı sil.',
      )
      remove(privacy)
      if (!same)
        fx(
          phase === 'end'
            ? 'win'
            : g === 'auction'
              ? 'coin'
              : g === 'vault'
                ? 'tumbler'
                : phase === 'sentence'
                  ? 'paper'
                  : s.die && ['road', 'risk'].includes(g)
                    ? 'wood'
                    : phase === 'result'
                      ? 'land'
                      : g === 'seal' || g === 'aces'
                        ? 'shuffle'
                        : 'flip',
        )
    }
  }
}
