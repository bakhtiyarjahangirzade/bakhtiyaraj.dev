import { games } from './rounds.mjs'
const el = (tag, parent, text = '', cls = '') => {
  const n = document.createElement(tag)
  n.textContent = text
  n.className = cls
  parent.append(n)
  return n
}
const button = (root, text, fn, cls = 'hot') => {
  let b = el('button', root, text, cls)
  b.onclick = fn
  return b
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const later = (t) => new Promise((r) => setTimeout(r, reduced.matches ? 0 : t))
function dial(board, labels) {
  const shell = el('div', board, '', 'dial')
  const circle = el('div', shell, '', 'disc')
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '-210 -210 420 420')
  circle.append(svg)
  function shape(tag, attrs, parent = svg) {
    const n = document.createElementNS(svg.namespaceURI, tag)
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v)
    parent.append(n)
    return n
  }
  shape('circle', {
    r: 203,
    fill: '#291c22',
    stroke: '#c99975',
    'stroke-width': 3,
  })
  labels.forEach((text, i) => {
    const g = shape('g', { transform: 'rotate(' + 36 * i + ')' })
    shape(
      'path',
      {
        d: 'M0 0 L-59.33 -182.6 A192 192 0 0 1 59.33 -182.6 Z',
        fill:
          i === 9
            ? '#9b6039'
            : i === 8
              ? '#554149'
              : i % 2
                ? '#241b23'
                : '#841e3c',
        stroke: '#cf9c74',
        'stroke-width': 1,
      },
      g,
    )
    shape('circle', { cx: 0, cy: -178, r: 3.3, fill: '#e8c99a' }, g)
    shape(
      'text',
      {
        x: 0,
        y: -130,
        fill: '#fff3df',
        'text-anchor': 'middle',
        'font-size': 15,
        'font-weight': 600,
      },
      g,
    ).textContent = text
    shape(
      'text',
      {
        x: 0,
        y: -92,
        fill: '#f2cca2',
        'text-anchor': 'middle',
        'font-size': 23,
      },
      g,
    ).textContent = ['✦', '♥', '♠', '☾', '✧', '◆', '♣', '♡', '–', '↺'][i]
  })
  shape('circle', {
    r: 56,
    fill: '#140e14',
    stroke: '#cfa987',
    'stroke-width': 3,
  })
  el('span', shell, '', 'needle')
  return { circle, shell }
}
export function gameView(root, send, fx, onComplete) {
  let spinTurn = -1,
    rot = 0,
    version = 0,
    board,
    controls,
    log,
    score,
    disc,
    hub,
    busy,
    completed = false
  const act = (s, type, fields = {}) => {
    if (busy) return
    busy = true
    send({ type, turn: s.turn, ...fields })
  }
  function setup(s) {
    root.replaceChildren()
    root.className = 'arena'
    let top = el('div', root, '', 'row')
    el('h2', top, games[s.game].title)
    el('small', top, '', 'round')
    score = el('div', root, '', 'scores')
    const layout = el('div', root, '', 'stage')
    board = el('section', layout, '', 'board')
    const right = el('section', layout, '', 'panel')
    controls = el('div', right)
    controls.setAttribute('aria-live', 'polite')
    log = el('div', right, '', 'journal')
    if (s.game === 'wheel') {
      let d = dial(board, s.labels)
      disc = d.circle
      hub = button(d.shell, 'Çevir', () => {}, 'hub')
    }
  }
  return async function show(s) {
    const current = ++version
    busy = false
    if (!board) setup(s)
    const { game, turn, actor, seat, phase } = s
    const mine = actor === seat
    const who = (i) => (i === seat ? 'Sen' : s.names[i])
    root.querySelector('.round').textContent =
      phase === 'done' ? 'Final' : 'Tur ' + (turn + 1) + ' / ' + s.max
    const drawScore = () => {
      score.replaceChildren()
      s.names.forEach((_, i) =>
        el(
          'span',
          score,
          who(i) + ' · ' + s.scores[i],
          i === (s.answerer ?? actor) ? 'active' : '',
        ),
      )
    }
    controls.replaceChildren()
    function title(t) {
      el('h2', controls, t)
    }
    function note(t) {
      el('p', controls, t)
    }
    function go(t, type, fields = {}, cls = 'hot') {
      return button(controls, t, () => act(s, type, fields), cls)
    }
    if (game === 'wheel') {
      hub.disabled = !mine || phase !== 'spin'
      hub.onclick = () => act(s, 'spin')
      hub.textContent = phase === 'spin' ? 'Çevir' : '♥'
      if (s.segment !== undefined && spinTurn !== turn) {
        spinTurn = turn
        const to = rot + 1440 + ((360 - ((rot + 36 * s.segment) % 360)) % 360)
        const ms = reduced.matches ? 0 : 3400
        title('Çark dönüyor…')
        const from = rot
        rot = to
        disc.style.transform = 'rotate(' + to + 'deg)'
        if (ms) {
          const frames = Array.from({ length: 101 }, (_, i) => ({
            transform:
              'rotate(' +
              (from + (to - from) * (1 - (1 - i / 100) ** 3)) +
              'deg)',
          }))
          disc.animate(frames, { duration: ms })
          for (let v = 18; v < to - from; v += 36)
            setTimeout(
              () => {
                if (current === version) fx('key')
              },
              ms * (1 - Math.cbrt(1 - v / (to - from))),
            )
          await later(ms)
        }
        if (version !== current) return
        controls.replaceChildren()
        fx('land')
      }
    } else board.replaceChildren()
    if (game === 'risk') {
      const die = el('div', board, s.die ? '⚀⚁⚂⚃⚄⚅'[s.die - 1] : '⚄', 'die')
      if (s.die && !reduced.matches) {
        die.animate(
          [
            { transform: 'translateY(-42px) rotate(-240deg)' },
            { transform: 'translateY(12px) rotate(15deg)' },
            { transform: 'none' },
          ],
          { duration: 760, easing: 'ease-out' },
        )
        fx('shuffle')
      }
      el(
        'strong',
        board,
        s.amount === undefined ? 'Risk Al' : s.amount + ' puan riskte',
      )
    }
    drawScore()
    log.replaceChildren()
    if (s.log.length) el('h3', log, 'Masada')
    for (const item of [...s.log].reverse()) {
      const row = el('article', log, '', item.who === seat ? 'mine' : '')
      el('small', row, who(item.who))
      el('strong', row, item.question)
      el('div', row, item.answer)
    }
    if (phase === 'done') {
      const best = Math.max(...s.scores)
      title(s.names.filter((_, i) => s.scores[i] === best).join(' · '))
      note('En yüksek skor · ' + best + ' puan')
      button(controls, 'Lobiye dön', () => location.assign('/drop-questions/'))
      if (!completed) {
        completed = true
        onComplete()
      }
      return
    }
    if (phase === 'spin') {
      title(mine ? 'Çarkı çevir.' : who(actor) + ' çevirecek.')
      note(
        'Soruyu sıradaki oyuncu cevaplar. Reverse gelirse çeviren cevaplar. Pas gelirse sıra geçer.',
      )
      if (mine) go('Çevir', 'spin')
    }
    if (phase === 'stake') {
      title(mine ? 'Kaç puan riske edersin?' : who(actor) + ' karar veriyor.')
      note(
        'Yanıttan sonra zar atılır. 1–2 seçtiğin puanı götürür, 3–5 kazandırır, 6 iki katını verir. Risksiz cevap +1, pas 0.',
      )
      if (mine)
        for (let i = 0; i <= Math.min(3, s.scores[actor]); i++)
          go(i ? String(i) : 'Risksiz', 'stake', { amount: i }, i ? 'hot' : '')
    }
    if (phase === 'answer') {
      el('small', controls, (s.segment === 9 ? 'Reverse · ' : '') + s.category)
      title(s.question)
      if (seat === s.answerer) {
        let t = el('textarea', controls)
        t.maxLength = 400
        t.placeholder = 'Cevabını yaz…'
        t.setAttribute('aria-label', 'Cevabın')
        let submit = button(controls, 'Gönder', () => {
          if (t.value.trim()) act(s, 'reply', { text: t.value })
        })
        submit.disabled = true
        t.oninput = () => {
          fx('key')
          submit.disabled = !t.value.trim()
        }
        go('Pas geç', 'pass', {}, '')
      } else note(who(s.answerer) + ' cevaplıyor…')
    }
    if (game === 'bluff') {
      const cards = el('div', board, '', 'claims')
      if (phase === 'write') {
        for (let i = 0; i < 3; i++) el('div', cards, '♥', 'closed')
        title(mine ? 'İki doğru, bir yalan.' : who(actor) + ' yazıyor…')
        note('Yalanı bulan +2 kazanır. Yanılan her oyuncu anlatana +1 verir.')
        if (mine) {
          let inputs = ['Birinci doğru', 'İkinci doğru', 'Yalan'].map(
            (label) => {
              let t = el('textarea', controls)
              t.maxLength = 160
              t.placeholder = label
              t.setAttribute('aria-label', label)
              return t
            },
          )
          let submit = button(controls, 'Karıştır ve dağıt', () =>
            act(s, 'submit', {
              cards: inputs.map((x) => x.value.trim()),
              lie: 2,
            }),
          )
          submit.disabled = true
          inputs.forEach(
            (t) =>
              (t.oninput = () => {
                fx('key')
                submit.disabled =
                  inputs.some((x) => !x.value.trim()) ||
                  new Set(
                    inputs.map((x) => x.value.trim().toLocaleLowerCase('tr')),
                  ).size < 3
              }),
          )
          go('Pas geç', 'pass', {}, '')
        }
      } else if (s.cards) {
        s.cards.forEach((t, i) => {
          let b = button(
            cards,
            t,
            () => act(s, 'vote', { choice: i }),
            s.choice === i ? 'marked' : '',
          )
          b.disabled = phase !== 'vote' || mine || s.choice !== undefined
          if (phase === 'reveal')
            el('small', b, s.lie === i ? 'Yalan' : 'Doğru')
          else if (!reduced.matches && s.votes === 0)
            b.animate(
              [
                { transform: 'perspective(650px) rotateY(100deg)', opacity: 0 },
                { transform: 'none', opacity: 1 },
              ],
              { duration: 520, delay: i * 120, fill: 'backwards' },
            )
        })
        if (phase === 'vote') {
          if (!s.votes) fx('shuffle')
          title(
            !mine && s.choice === undefined
              ? 'Hangisi yalan?'
              : 'Tahminler bekleniyor.',
          )
          note(s.votes + ' / ' + (s.names.length - 1) + ' seçim')
          if (!mine && s.choice === undefined)
            go('Pas geç', 'vote', { choice: -1 }, '')
        }
      }
    }
    if (phase === 'reveal') {
      title(
        game === 'wheel'
          ? s.labels[s.segment]
          : s.lie !== undefined
            ? 'Kartlar açıldı.'
            : s.die
              ? 'Zar · ' + s.die
              : 'Pas',
      )
      if (s.delta)
        note(
          who(s.answerer) +
            ' · ' +
            (s.delta > 0 ? '+' : '') +
            s.delta +
            ' puan',
        )
      if (mine) go(turn + 1 === s.max ? 'Sonuçları gör' : 'Sonraki tur', 'next')
      else note(who(actor) + ' turu kapatacak.')
      fx('send')
    }
  }
}
