import { topics } from './wheel-deck.mjs'
const paths = {
  Birlikte: 'M18 7L6 24L18 41M30 7L42 24L30 41M15 24H33',
  Ayna: 'M24 3V45M18 12L4 24L18 36ZM30 12L44 24L30 36Z',
  Gizli: 'M5 19H43V42H5ZM13 19V12A11 10 0 0 1 35 12V19M24 27V34',
  Seç: 'M24 4L29 18L44 23L29 28L24 43L19 28L4 23L19 18Z',
  Ödül: 'M7 16H41V41H7ZM24 16V41M4 23H44M24 16Q2 12 13 5Q21 2 24 16Q26 2 36 6Q43 13 24 16Z',
  Görev: 'M5 24L18 37L43 9',
  Çal: 'M4 18H42L34 10M44 30H6L14 38',
  Kör: 'M4 25Q24 -2 44 25Q24 47 4 25M8 6L40 42',
  Dondur: 'M24 3V45M3 24H45M8 8L40 40M8 40L40 8',
  İlkler:
    'M21 3C22 17 26 21 38 23C26 24 22 29 21 43C19 29 15 24 4 23C16 20 19 17 21 3ZM37 3V15M31 9H43M8 32V40M4 36H12',
  Çekim:
    'M24 41C18 36 4 27 4 15C4 5 17 1 24 13C30 1 44 5 44 15C44 27 30 36 24 41ZM10 17Q10 10 16 11M5 38L17 26M30 19L43 6M34 6H43V15',
  Sırlar:
    'M6 17L24 5L42 17V39H6ZM6 17L19 25M42 17L29 25M7 38L17 29M41 38L31 29M29 26A5 5 0 1 1 19 26A5 5 0 1 1 29 26ZM16 17H32',
  Özlem:
    'M38 31A18 18 0 0 1 21 5A19 19 0 1 0 38 31ZM34 5L36 12L43 14L36 16L34 23L32 16L25 14L32 12ZM12 25Q13 31 18 33',
  Hayal:
    'M38 23A14 14 0 1 1 10 23A14 14 0 1 1 38 23ZM9 24Q-2 33 4 35C15 39 48 18 44 12Q42 10 37 12M16 20Q17 16 22 15M8 4V12M4 8H12M39 34V42M35 38H43',
  Anılar:
    'M5 10H14L18 5H30L34 10H43V39H5ZM34 25A10 10 0 1 1 14 25A10 10 0 1 1 34 25ZM19 25Q19 20 24 20M36 15H39M9 15H12',
  Cesaret:
    'M29 3L7 28H20L16 45L41 17H27ZM8 10L13 14M39 37L35 33M15 5L17 9M30 40L29 37',
  Uyum: 'M22 30C19 34 12 35 8 31C2 25 9 14 15 10C18 8 22 9 25 12L29 16Q34 22 28 28L24 32M26 18C29 14 36 13 40 17C46 23 39 34 33 38C30 40 26 39 23 36L19 32Q14 26 20 20L24 16',
  Mahrem:
    'M5 16Q12 8 24 17Q36 8 43 16L40 30Q37 39 29 34L24 29L19 34Q11 39 8 30ZM11 21Q18 19 21 26Q14 29 11 21ZM37 21Q30 19 27 26Q34 29 37 21ZM24 3V10M15 5L18 10M33 5L30 10',
  Pas: 'M7 11L24 24L7 37ZM24 11L40 24L24 37ZM43 10V38',
  Reverse:
    'M41 22A17 17 0 0 0 10 14L6 19M6 7V19H18M7 26A17 17 0 0 0 38 34L42 29M42 41V29H30',
}
function sign(label) {
  return (
    '<path d="' +
    paths[label] +
    '" stroke="currentColor" stroke-width="2.65" fill="none" stroke-linejoin="round" stroke-linecap="round"/>'
  )
}
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 48 48">' + sign(k) + '</svg>'
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const add = (root, tag, text = '', cls = '') => {
  let e = document.createElement(tag)
  e.className = cls
  e.textContent = text
  root.append(e)
  return e
}
const btn = (root, t, fn, cls = 'hot') => {
  let b = add(root, 'button', t, cls)
  b.type = 'button'
  b.onclick = fn
  return b
}
export function topicPicker(root, extra, create) {
  const set = topics.filter((t) => t !== 'Mahrem')
  const top = add(root, 'div', '', 'wp-top')
  add(top, 'b', 'Çarkın konuları')
  const all = btn(
    top,
    'Temizle',
    () => {
      let on = value().length !== set.length
      options.forEach((b) => b.setAttribute('aria-pressed', String(on)))
      sync()
    },
    '',
  )
  const grid = add(root, 'div', '', 'wp-grid')
  const options = set.map((t) => {
    const b = btn(
      grid,
      t,
      () => {
        b.setAttribute('aria-pressed', String(!active(b)))
        sync()
      },
      '',
    )
    b.insertAdjacentHTML('afterbegin', icon(t))
    b.setAttribute('aria-pressed', 'true')
    return b
  })
  const desc = add(root, 'small')
  desc.setAttribute('aria-live', 'polite')
  const active = (b) => b.getAttribute('aria-pressed') === 'true'
  const value = () => set.filter((_, i) => active(options[i]))
  function sync() {
    const n = value().length
    create.disabled = !root.hidden && !n
    all.textContent = n === 8 ? 'Temizle' : 'Tümünü seç'
    desc.textContent = n
      ? n +
        ' konu · Pas ve Reverse sabit.' +
        (n < 8 ? ' Seçimlerin sekiz dilime dağıtılır.' : '') +
        (extra.checked
          ? ' Herkes onaylarsa Mahrem ' +
            (n === 8 ? 'Uyum yerine gelir.' : 'eklenir.')
          : '')
      : 'Başlamak için en az bir konu seç.'
  }
  extra.addEventListener('change', sync)
  return {
    value,
    toggle(on) {
      root.hidden = !on
      sync()
    },
  }
}
function metal(id, stops, radial = false, attributes = '') {
  let tag = radial ? 'radialGradient' : 'linearGradient'
  return (
    '<' +
    tag +
    ' id="' +
    id +
    '" ' +
    attributes +
    '>' +
    stops
      .split(' ')
      .map(
        (color, i, arr) =>
          '<stop offset="' +
          i / (arr.length - 1) +
          '" stop-color="#' +
          color +
          '"/>',
      )
      .join('') +
    '</' +
    tag +
    '>'
  )
}
const ring = (r, fill, stroke = 'none', width = 1) =>
  '<circle r="' +
  r +
  '" fill="' +
  fill +
  '" stroke="' +
  stroke +
  '" stroke-width="' +
  width +
  '"/>'
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const rot = (angle, html) =>
  '<g transform="rotate(' + angle + ')">' + html + '</g>'
const svg = (body, cls) =>
  '<svg class="' +
  cls +
  '" viewBox="-320 -320 640 640" aria-hidden="true">' +
  body +
  '</svg>'
export function dial(board, labels) {
  const shell = add(board, 'div', '', 'roulette')
  const defs =
    '<defs>' +
    metal(
      'gold',
      '572907 fce7b0 b56d32 ffe6ac 8c441a f6c581 fff0cb 8c4c28',
      false,
      'x2=".83" y2="1"',
    ) +
    metal(
      'bevel',
      'fff6cb d1974f 4d200f 180b09 754126 ffdf9d',
      false,
      'x2="0" y2="1"',
    ) +
    metal(
      'pin',
      'ffffec fce5a2 b46d39 5a2f20',
      true,
      'cx=".35" cy=".29" r=".7"',
    ) +
    metal('lamp', 'ffffff fff9d8 ffd583 ff9828 663115', true) +
    metal(
      'wine',
      '420416 811331 ac173d 730b2b 3c0618',
      true,
      'cx=".5" cy=".5" r=".51"',
    ) +
    metal('onyx', '0a090f 19121c 36222a 26151e 0b080e', true) +
    metal('rose', '3b0d1b 822144 b84862 8f2748 3d1223', true) +
    metal('copper', '3d1c16 804321 b9743b 8b4526 4c1c18', true) +
    '<pattern id="silk" width="12" height="12" patternUnits="userSpaceOnUse"><path d="M0 6L6 0 12 6 6 12Z" stroke="#ffe8b1" stroke-width=".65" opacity=".12" fill="none"/></pattern></defs>'
  const frame =
    defs +
    ring(318, '#10090c') +
    ring(314, 'url(#bevel)', '#eab977', 1.6) +
    ring(309, 'url(#gold)') +
    ring(305, '#25151a') +
    ring(302, '#372022', 'url(#bevel)', 3) +
    ring(277, 'url(#gold)') +
    ring(269, '#301419', '#feeac8', 2) +
    many(50, (i) =>
      rot(
        i * 7.2,
        '<g class="bulb b' +
          (i % 5) +
          '" transform="translate(0,-289)">' +
          ring(9, '#321518', '#bd854c', 1.4) +
          ring(6.6, 'url(#lamp)') +
          '</g>',
      ),
    )
  const segments = many(10, (i) => {
    const label = labels[i]
    if (!Object.hasOwn(paths, label)) throw Error('Bilinmeyen konu')
    let fill = i === 9 ? 'copper' : i === 8 ? 'rose' : i % 2 ? 'onyx' : 'wine'
    return rot(
      i * 36,
      '<path d="M0 0L-82.51 -253.93A267 267 0 0 1 82.51 -253.93Z" fill="url(#' +
        fill +
        ')"/>',
    )
  })
  const details = many(10, (i) =>
    rot(
      i * 36,
      '<path d="M-78.8 -242.5 A255 255 0 0 1 78.8 -242.5" stroke="#ffdaa3" stroke-width="1" fill="none" opacity=".55"/>' +
        '<g transform="rotate(-18)"><path d="M0 -265V-62" stroke="#2b0d10" stroke-width="6"/><path d="M0 -265V-62" stroke="url(#gold)" stroke-width="3"/><g transform="translate(0,-260)">' +
        ring(9, '#2c1714') +
        ring(7.5, 'url(#pin)') +
        '</g></g>' +
        '<g class="crest" transform="translate(-28 -236) scale(1.1667)">' +
        sign(labels[i]) +
        '</g>' +
        '<text y="-149" text-anchor="middle" fill="#fff1d9" font-size="' +
        (labels[i].length > 6 ? 20 : 22) +
        '" font-weight="650">' +
        labels[i] +
        '</text>' +
        '<path d="M-19 -128H-7M19 -128H7" stroke="#ddb483" opacity=".75"/><path d="M0 -133L5 -128 0 -123 -5 -128Z" fill="#e1ae76"/>',
    ),
  )
  const rotor =
    segments +
    ring(265, 'url(#silk)') +
    details +
    ring(93, '#14080b', 'url(#gold)', 2) +
    ring(89, 'url(#bevel)') +
    ring(84, '#211011') +
    many(24, (i) => rot(i * 15, '<circle cy="-79" r="2" fill="url(#pin)"/>'))
  shell.innerHTML =
    svg(frame, 'ring') +
    svg(rotor, 'rotor') +
    '<div class="polish"></div><svg class="flipper" viewBox="0 0 80 103" aria-hidden="true"><path d="M4 19Q40 -11 76 19L40 98Z" stroke="#371412" stroke-width="4" fill="url(#gold)"/><path d="M12 21L40 88 68 21Q40 1 12 21Z" fill="#6d1031" stroke="#ffe6aa" stroke-width="2"/><path d="M40 77L18 23 40 31Z" fill="#df365b"/><circle cx="40" cy="27" r="13" fill="url(#pin)" stroke="#4f2417" stroke-width="3"/></svg>'
  let hub = btn(shell, 'Çevir', null, 'hub')
  return {
    hub,
    shell,
    rotor: shell.querySelector('.rotor'),
    pointer: shell.querySelector('.flipper'),
  }
}
export function spin(d, segment, from, to, fx, valid) {
  d.shell.classList.add('rolling')
  const duration = reduce.matches ? 0 : 4150
  let tick = -1
  const delta = to - from
  const start = performance.now()
  return new Promise((resolve) => {
    function frame(now) {
      if (!valid()) {
        resolve()
        return
      }
      const u = duration
        ? Math.min(1, Math.max(0, (now - start) / duration))
        : 1
      // Accelerate for the initial flick and coast with continuous velocity at the join.
      const a = 0.092,
        velocity = 1 / (a / 2 + (1 - a) / 3)
      const progress =
        u < a
          ? (velocity * u * u) / (2 * a)
          : 1 - (1 - (velocity * a) / 2) * Math.pow((1 - u) / (1 - a), 3)
      const angle = from + delta * progress
      d.rotor.style.transform = 'rotate(' + angle + 'deg)'
      const peg = Math.floor((angle + 18) / 36)
      if (peg !== tick && u < 1) {
        if (tick !== -1) {
          fx('tick')
          d.pointer.getAnimations().forEach((x) => x.cancel())
          d.pointer.animate(
            [
              { transform: 'rotate(0)' },
              { transform: 'rotate(-19deg)', offset: 0.21 },
              { transform: 'rotate(6deg)', offset: 0.59 },
              { transform: 'rotate(0)' },
            ],
            { duration: 138 },
          )
        }
        tick = peg
      }
      if (u < 1) requestAnimationFrame(frame)
      else {
        d.shell.classList.remove('rolling')
        d.shell.classList.add('landed')
        d.rotor.style.transform = 'rotate(' + -segment * 36 + 'deg)'
        fx('win')
        resolve()
      }
    }
    frame(start)
  })
}
export function wheelView(root, send, fx, onComplete) {
  root.replaceChildren()
  root.className = 'arena wheel-mode'
  const bar = add(root, 'div', '', 'wheel-bar')
  add(bar, 'h2', 'Çark')
  const round = add(bar, 'span', '', 'round')
  const history = add(bar, 'dialog', '', 'w-history')
  history.setAttribute('aria-label', 'Tur geçmişi')
  const htop = add(history, 'div', '', 'row')
  add(htop, 'h2', 'Tur geçmişi')
  const close = btn(htop, 'Kapat', () => history.close(), '')
  const search = add(history, 'input')
  search.type = 'search'
  search.placeholder = 'Soru, cevap veya oyuncu ara'
  search.setAttribute('aria-label', search.placeholder)
  const archive = add(history, 'div', '', 'stream')
  archive.remove()
  history.onclose = () => archive.remove()
  const open = () => {
    history.append(archive)
    search.value = ''
    filter()
    history.showModal()
    archive.scrollTop = 0
    close.focus()
  }
  const hist = btn(bar, 'Geçmiş · 0', open, 'archive')
  const grid = add(root, 'div', '', 'wheel-grid')
  const board = add(grid, 'section', '', 'wheel-board')
  const right = add(grid, 'section', '', 'panel')
  const scores = add(right, 'div', '', 'w-scores')
  const prompt = add(right, 'section', '', 'w-prompt')
  prompt.setAttribute('aria-live', 'polite')
  const head = add(right, 'div', '', 'row w-listhead')
  add(head, 'h3', 'Son turlar')
  const more = btn(head, 'Tümünü gör', open, '')
  const log = add(right, 'div', '', 'journal stream')
  let d,
    seen = -1,
    rot = 0,
    generation = 0,
    busy = false,
    complete = false
  function filter() {
    const query = search.value.toLocaleLowerCase('tr').trim()
    let matches = 0
    for (const a of archive.querySelectorAll('article')) {
      a.hidden = !a.textContent.toLocaleLowerCase('tr').includes(query)
      if (!a.hidden) matches++
    }
    archive.querySelector('.no-results').hidden = matches > 0
  }
  search.oninput = filter
  function historyRows(s) {
    if (log.dataset.entries === String(s.log.length)) return
    log.dataset.entries = s.log.length
    hist.textContent = 'Geçmiş · ' + s.log.length
    more.hidden = !s.log.length
    log.replaceChildren()
    archive.replaceChildren()
    if (!s.log.length)
      add(log, 'p', 'İlk cevaptan sonra sorular ve yanıtlar burada görünür.')
    for (const item of [...s.log].reverse()) {
      const row = add(archive, 'article', '', 'turn-item')
      const info = add(row, 'small')
      add(
        info,
        'span',
        item.turn +
          '. tur · ' +
          (item.reverse ? 'Reverse / ' : '') +
          item.category,
      )
      add(info, 'b', s.names[item.who])
      if (item.question !== 'Pas') add(row, 'strong', item.question)
      add(row, 'blockquote', item.answer)
      if (log.childElementCount < 3) log.append(row.cloneNode(true))
    }
    add(
      archive,
      'p',
      s.log.length ? 'Eşleşen tur yok.' : 'Henüz tamamlanmış tur yok.',
      'no-results',
    )
    filter()
    log.scrollTop = 0
  }
  function act(s, type, text) {
    if (busy) return
    busy = true
    send({ type, turn: s.turn, text })
  }
  return async (s) => {
    const seq = ++generation
    busy = false
    if (!d) d = dial(board, s.labels)
    const mine = s.actor === s.seat,
      respond = s.answerer === s.seat
    const who = (i) => (i === s.seat ? 'Sen' : s.names[i])
    round.textContent =
      s.phase === 'done' ? 'Final' : 'Tur ' + (s.turn + 1) + ' / ' + s.max
    scores.replaceChildren()
    const actor = s.phase === 'answer' ? s.answerer : s.actor
    s.names.forEach((name, i) => {
      const chip = add(
        scores,
        'div',
        '',
        'w-player' + (i === actor ? ' active' : ''),
      )
      add(chip, 'span', who(i))
      add(chip, 'b', String(s.scores[i]))
    })
    const title = (t) => add(prompt, 'h2', t)
    const note = (t) => add(prompt, 'p', t)
    const stamp = (t) => add(prompt, 'small', t, 'w-stamp')
    const go = (t, type, cls = 'hot') => btn(prompt, t, () => act(s, type), cls)
    d.hub.disabled = s.phase !== 'spin' || !mine
    d.hub.onclick = () => act(s, 'spin')
    d.hub.textContent =
      s.phase === 'spin'
        ? 'Çevir'
        : s.phase === 'done'
          ? 'Final'
          : String(s.turn + 1).padStart(2, '0')
    d.hub.setAttribute(
      'aria-label',
      d.hub.disabled ? 'Tur ' + (s.turn + 1) : 'Çevir',
    )
    prompt.replaceChildren()
    if (s.phase === 'spin') {
      window.scrollTo(0, 0)
      d.shell.classList.remove('landed', 'rolling')
      root.dataset.mode = 'spin'
      stamp('Dönüş sırası')
      title(mine ? 'Çarkı çevir.' : who(s.actor) + ' çevirecek.')
      const next = (s.actor + 1) % s.names.length
      note(
        (s.seat === next
          ? 'Soruyu sen cevaplayacaksın.'
          : 'Soruyu ' + who(next) + ' cevaplayacak.') +
          ' Reverse gelirse çeviren cevaplar.',
      )
      if (mine) go('Çevir', 'spin')
    }
    if (s.segment !== undefined && seen !== s.turn) {
      seen = s.turn
      root.dataset.mode = 'rolling'
      title('Çark dönüyor…')
      const from = rot
      rot = from + 1440 + ((360 - ((from + 36 * s.segment) % 360)) % 360)
      await spin(d, s.segment, from, rot, fx, () => seq === generation)
      if (seq !== generation) return
      prompt.replaceChildren()
    }
    historyRows(s)
    if (s.phase === 'spin') return
    root.dataset.mode = s.phase
    if (s.phase === 'answer') {
      stamp(
        (s.segment === 9 ? 'Reverse · ' : '') +
          s.category +
          ' · ' +
          (respond ? 'Cevap sende' : who(s.answerer) + ' cevaplıyor'),
      )
      title(s.question)
      if (respond) {
        const t = add(prompt, 'textarea')
        t.placeholder = 'Cevabını buraya yaz…'
        t.maxLength = 400
        t.rows = 3
        t.setAttribute('aria-label', 'Cevabın')
        const actions = add(prompt, 'div', '', 'row')
        btn(actions, 'Pas geç', () => act(s, 'pass'), 'pass-it')
        const sendAnswer = () => {
          if (!t.value.trim()) return
          act(s, 'reply', t.value.trim())
        }
        const submit = btn(actions, 'Gönder', sendAnswer)
        submit.disabled = true
        t.oninput = () => {
          submit.disabled = !t.value.trim()
        }
        t.onkeydown = (e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') sendAnswer()
        }
        t.onfocus = () => {
          if (matchMedia('(max-width:800px)').matches)
            setTimeout(() => actions.scrollIntoView({ block: 'nearest' }), 300)
        }
        if (!history.open && matchMedia('(min-width:801px)').matches)
          t.focus({ preventScroll: true })
      } else note('Yanıt gönderildiğinde ikiniz de burada göreceksiniz.')
    } else if (s.phase === 'reveal') {
      d.shell.classList.remove('rolling')
      d.shell.classList.add('landed')
      d.rotor.style.transform = 'rotate(' + -s.segment * 36 + 'deg)'
      const item = s.log.at(-1)
      stamp(
        s.segment === 8
          ? 'Sıra geçiyor'
          : item.category +
              ' · ' +
              who(item.who) +
              (s.delta ? ' +3' : ' · Pas'),
      )
      title(s.labels[s.segment])
      if (s.segment === 8) note('Bu tur soru yok.')
      if (mine)
        go(s.turn + 1 === s.max ? 'Sonuçları gör' : 'Sonraki tur', 'next')
      else note(who(s.actor) + ' turu kapatacak.')
      fx('send')
    } else if (s.phase === 'done') {
      const best = Math.max(...s.scores)
      stamp('Final · ' + best + ' puan')
      title(s.names.filter((n, i) => s.scores[i] === best).join(' · '))
      btn(prompt, 'Geçmişi aç', open, '')
      btn(prompt, 'Lobiye dön', () => location.assign('/drop-questions/'))
      if (!complete) {
        complete = true
        onComplete()
      }
    }
    if (!history.open) window.scrollTo(0, 0)
  }
}
