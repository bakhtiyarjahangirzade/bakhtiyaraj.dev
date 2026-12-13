import { duet } from './duet.mjs'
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
import { wheelView } from './wheel.mjs'
export function gameView(root, send, fx, onComplete) {
  let draft, draftTurn
  let wheel,
    board,
    controls,
    log,
    score,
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
  }
  return async function show(s) {
    if (s.game === 'wheel') {
      wheel ??= wheelView(root, send, fx, onComplete)
      return wheel(s)
    }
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
    board.replaceChildren()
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
    if (game === 'pulse' || game === 'aces') {
      if (draftTurn !== turn) {
        draftTurn = turn
        draft =
          game === 'pulse'
            ? { choice: 50, prediction: 50, stake: 1 }
            : { stake: 1 }
      }
      duet(s, board, controls, act, fx, draft)
      if (phase === 'reveal') {
        if (mine)
          go(turn + 1 === s.max ? 'Sonuçları gör' : 'Sonraki tur', 'next')
        else note(who(actor) + ' turu kapatacak.')
        fx('send')
      }
      return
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
        s.lie !== undefined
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
