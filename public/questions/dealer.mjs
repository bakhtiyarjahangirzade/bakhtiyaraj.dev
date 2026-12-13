import { drawSet } from './questions.mjs'
function dealer() {
  let extra = false
  let seats = [],
    letters = [],
    deck = [],
    joker,
    bad,
    turn = 0,
    active = -1,
    scores = [0, 0],
    phase = 'letters',
    loser,
    used = new Set()
  function shuffle(a) {
    for (let i = a.length - 1; i; i--) {
      let j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  function send(x) {
    seats.forEach((p) => p.postMessage(x))
  }
  function handle(p, { type, i, text }) {
    let clean = typeof text === 'string' ? text.trim().slice(0, 400) : ''
    if (type === 'letter' && phase === 'letters' && !letters[p] && clean) {
      letters[p] = clean
      if (!letters[0] || !letters[1]) return
      shuffle(letters)
      deck = drawSet(extra)
      bad = Math.floor(Math.random() * 9)
      deck.splice(bad, 0, null)
      joker = (bad + 1 + Math.floor(Math.random() * 8)) % 9
      phase = 'dealing'
      send({ type: 'deal' })
      setTimeout(() => {
        phase = 'select'
        send({ type: 'ready' })
      }, 3500)
      return
    }
    if (
      type === 'draw' &&
      phase === 'select' &&
      p === turn % 2 &&
      Number.isInteger(i) &&
      i >= 0 &&
      i < 9 &&
      !used.has(i)
    ) {
      phase = 'answer'
      active = i
      seats.forEach((s, n) =>
        s.postMessage({
          type: 'question',
          i,
          p,
          q: deck[i],
          hint:
            p === n && i === joker
              ? used.has(bad)
                ? 'Kara kart çıktı. Kalan kartlar güvenli.'
                : 'Ben olsam ' +
                  ['en üst', 'orta', 'en alt'][Math.floor(bad / 3)] +
                  ' sıradan uzak dururdum.'
              : null,
        }),
      )
      if (i === bad) setTimeout(() => finish(-5, ''), 2150)
      return
    }
    if (phase === 'answer' && active !== bad && p === turn % 2) {
      if (type === 'reply' && clean) finish(3, clean)
      else if (type === 'skip') finish(0, '')
      return
    }
    if (
      phase === 'pick' &&
      p === loser &&
      type === 'pick' &&
      (i === 0 || i === 1)
    ) {
      phase = 'end'
      send({ type: 'open', text: letters[i], i, loser })
      letters = []
      return
    }
    if (phase === 'end' && p === loser && type === 'end') {
      phase = 'done'
      send({ type: 'done', stop: !!i })
    }
  }
  function finish(n, text) {
    let p = turn % 2
    scores[p] += n
    used.add(active)
    turn++
    phase = turn === 9 ? 'pick' : 'select'
    loser = scores[0] < scores[1] ? 0 : 1
    send({
      type: 'result',
      p,
      n,
      text,
      scores,
      turn,
      loser,
      i: active,
      q: deck[active],
    })
    active = -1
  }
  self.onmessage = (e) => {
    extra = e.data === true
    if (seats.length === 2) return
    let p = seats.length,
      port = e.ports[0]
    seats.push(port)
    port.onmessage = (ev) => handle(p, ev.data)
    port.postMessage({ type: 'seat', p })
  }
}

dealer()
