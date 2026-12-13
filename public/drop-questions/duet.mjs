const add = (root, tag, text = '', cls = '') => {
  const n = document.createElement(tag)
  n.textContent = text
  n.className = cls
  root.append(n)
  return n
}
export function dial() {
  const line = (i, length, width, color) =>
    '<path d="M170 27v' +
    length +
    '" stroke="' +
    color +
    '" stroke-width="' +
    width +
    '" transform="rotate(' +
    (i * 3 - 120) +
    ' 170 170)"/>'
  return (
    '<svg viewBox="0 0 340 340" class="dial" aria-hidden="true"><defs><radialGradient id="glass"><stop stop-color="#39212a"/><stop offset="1" stop-color="#100e13"/></radialGradient><linearGradient id="bezel" x2="1" y2="1"><stop stop-color="#815d45"/><stop offset=".27" stop-color="#fff1d2"/><stop offset=".58" stop-color="#78513e"/><stop offset="1" stop-color="#efc49a"/></linearGradient></defs><circle cx="170" cy="170" r="152" fill="url(#glass)" stroke="url(#bezel)" stroke-width="4"/>' +
    Array.from({ length: 81 }, (_, i) =>
      line(i, i % 8 ? 8 : 21, i % 8 ? 1.6 : 3, i < 54 ? '#f0d7b6' : '#f35071'),
    ).join('') +
    '<circle cx="170" cy="170" r="106" fill="none" stroke="#674045" stroke-dasharray="1 4"/><g stroke-linecap="round"><path class="hand" stroke="#ff587d" stroke-width="5" d="M170 60V184"/><path class="hand" stroke="#ffe0a6" stroke-width="3" d="M170 53V184"/></g><circle cx="170" cy="170" r="10" fill="url(#bezel)"/><text x="170" y="214" text-anchor="middle" fill="#e9b894" font-size="10" letter-spacing="3">FREKANS</text><text x="170" y="253" text-anchor="middle" font-size="28" fill="#ffefdb" class="meter">50 · 50</text></svg>'
  )
}
export function duet(s, board, controls, act, fx, draft) {
  const { game, seat, phase, options } = s
  const locked = s.choice !== undefined,
    end = phase === 'reveal',
    pulse = game === 'pulse'
  const v = locked ? s : draft
  const target = 1 - seat
  const show = !!s.picks
  const other = s.names[target]
  const field = add(board, 'div', '', 'duet')
  if (end && !show) {
    add(field, 'h2', 'Pas')
    return
  }
  if (!end) add(controls, 'h2', s.question)
  const prompt = add(controls, 'small')
  let paint = () => {}
  if (pulse) {
    field.innerHTML = dial()
    paint = () => {
      const values = show
        ? [s.picks[seat].prediction, s.picks[target].choice]
        : [v.choice, v.prediction]
      field
        .querySelectorAll('.hand')
        .forEach(
          (el, i) =>
            (el.style.transform = 'rotate(' + (values[i] * 2.4 - 120) + 'deg)'),
        )
      field.querySelector('.meter').textContent = values.join(' · ')
    }
    if (!locked && !end)
      for (const [key, name] of [
        ['choice', 'Sen'],
        ['prediction', other + ' için tahminin'],
      ]) {
        const label = add(controls, 'label', '', 'tune'),
          caption = add(label, 'span', name),
          input = add(label, 'input')
        input.type = 'range'
        input.min = 0
        input.max = 100
        input.value = v[key]
        input.oninput = () => {
          v[key] = Number(input.value)
          caption.textContent = name + ' · ' + v[key]
          paint()
        }
        input.oninput()
      }
  } else {
    field.classList.add('four')
    let choosing = 'choice'
    const cards = options.map((text, i) => {
      const b = add(field, 'button', '', 'ace')
      add(b, 'b', 'A' + '♥♠♦♣'[i])
      add(b, 'span', text)
      add(b, 'small')
      b.disabled = end || locked
      b.onclick = () => {
        v[choosing] = i
        choosing = choosing === 'choice' ? 'prediction' : 'choice'
        paint()
        fx('flip')
      }
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        b.animate(
          [
            {
              transform: 'perspective(600px) rotateY(90deg) translateY(28px)',
              opacity: 0,
            },
            { transform: 'none', opacity: 1 },
          ],
          { duration: 420, delay: i * 65, fill: 'backwards' },
        )
      return b
    })
    if (!end && !locked) {
      const switches = add(controls, 'div', '', 'choicebar')
      for (const [key, label] of [
        ['choice', 'Benim kartım'],
        ['prediction', 'Tahminim'],
      ]) {
        const b = add(switches, 'button', label)
        b.dataset.key = key
        b.onclick = () => {
          choosing = key
          paint()
        }
      }
      add(controls, 'small', 'Bahis · Doğru tahmin ×3, yanlış tahmin −bahis')
      for (const n of [1, 2, 3]) {
        const b = add(controls, 'button', n + ' puan', 'bet')
        b.onclick = () => {
          v.stake = n
          paint()
        }
      }
      add(controls, 'div')
    }
    paint = () => {
      const a = v.choice,
        b = show ? s.picks[target].choice : v.prediction
      cards.forEach((card, i) => {
        card.classList.toggle('picked', i === a || i === b)
        card.querySelector('small').textContent = [
          i === a ? 'Sen' : '',
          i === b ? (show ? other : 'Tahminin') : '',
        ]
          .filter(Boolean)
          .join(' + ')
      })
      if (!locked && !end) {
        prompt.textContent =
          choosing === 'choice'
            ? 'Kendi kartını seç.'
            : other + ' hangi kartı seçecek?'
        controls
          .querySelectorAll('[data-key]')
          .forEach((n) =>
            n.setAttribute('aria-pressed', n.dataset.key === choosing),
          )
        controls
          .querySelectorAll('.bet')
          .forEach((n, i) => n.setAttribute('aria-pressed', i + 1 === v.stake))
        controls.querySelector('.commit').disabled = a == null || b == null
      }
    }
  }
  if (show) {
    const gap = Math.abs(s.picks[seat].prediction - s.picks[target].choice)
    add(
      controls,
      'h2',
      pulse ? 'Tahmin farkın · ' + gap : gap ? 'Ters köşe!' : 'Bildin!',
    )
    add(controls, 'p', s.question)
    const text = (n) => (pulse ? n + '/100' : options[n])
    s.picks.forEach((p, i) =>
      add(
        controls,
        'p',
        s.names[i] +
          ' · ' +
          text(p.choice) +
          ' → Tahmin ' +
          text(p.prediction) +
          ' · ' +
          (s.gains[i] > 0 ? '+' : '') +
          s.gains[i] +
          ' puan',
      ),
    )
  } else if (locked)
    prompt.textContent = 'Seçimin kilitli. ' + other + ' bekleniyor…'
  else {
    const confirm = add(controls, 'button', 'Kilitle', 'hot commit')
    confirm.onclick = () => act(s, 'lock', { ...draft })
    add(controls, 'button', 'Pas geç').onclick = () => act(s, 'pass')
  }
  paint()
}
