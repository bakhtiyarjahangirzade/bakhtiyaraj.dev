import { wheelDeck, wheelLabels } from './wheel-deck.mjs'
import { library } from './questions.mjs'
import { draw } from './season.mjs'
export const games = {
  wheel: {
    title: 'Çark',
    max: 8,
    label: 'Çevir. Soruyu kimin cevaplayacağını çark belirlesin.',
  },
  seal: {
    title: 'Kızıl Mühür',
    max: 2,
    label: 'İki zarf, dokuz kart. Kara karttan kaçın.',
  },
  bluff: {
    title: 'Blöf',
    max: 8,
    label: 'İki doğru ve bir yalan. Hangisi uydurma?',
  },
  risk: {
    title: 'Risk Al',
    max: 4,
    label: 'Puanını seç, soruyu yanıtla ve zarı at.',
  },
  pulse: {
    title: 'Frekans',
    max: 2,
    label: 'Onun nabzını tahmin et. İki ibre, tek ritim.',
  },
  aces: {
    title: 'Dört As',
    max: 2,
    label: 'Bir kart seç, onun seçimini oku. Kaç puanına güveniyorsun?',
  },
}
export function startGame(
  game,
  names,
  extra,
  emit,
  random = Math.random,
  selected,
  recovery = {},
) {
  const count = names.length
  if (
    !['wheel', 'bluff', 'risk', 'pulse', 'aces'].includes(game) ||
    count < 2 ||
    count > games[game].max
  )
    throw Error('Invalid seats')
  const categories = Object.keys(library).filter(
    (x) => x !== (extra ? 'Uyum' : 'Mahrem'),
  )
  const labels =
    game === 'wheel'
      ? wheelLabels(selected, extra)
      : [...categories, 'Pas', 'Reverse']
  const scores = names.map(() => (game === 'risk' ? 5 : 0)),
    log = [],
    bags = {}
  const max =
    game === 'bluff' ? count * 2 : count * Math.max(2, Math.ceil(10 / count))
  let turn = 0,
    state,
    actor,
    lie,
    votes
  function pick(n) {
    return Math.floor(random() * n)
  }
  function take(cat) {
    if (recovery.draw)
      return recovery.draw((game === 'wheel' ? 'wheel/' : 'cards/') + cat)
    if (!bags[cat]?.length)
      bags[cat] = [...(game === 'wheel' ? wheelDeck : library)[cat]]
    return bags[cat].splice(pick(bags[cat].length), 1)[0]
  }
  function reset() {
    actor = turn % count
    votes = new Map()
    lie = undefined
    if (turn < max && (game === 'pulse' || game === 'aces')) {
      state = {
        phase: 'choose',
        category: games[game].title,
        ...(recovery.draw || draw)(game),
      }
      return
    }
    state = {
      phase:
        turn >= max
          ? 'done'
          : { wheel: 'spin', bluff: 'write', risk: 'stake' }[game],
    }
  }
  function publish() {
    recovery.write?.({
      turn,
      state,
      actor,
      lie,
      votes: [...votes],
      scores,
      log,
      bags,
    })
    names.forEach((_, i) =>
      emit(i, {
        ...state,
        game,
        names,
        labels,
        scores,
        turn,
        max,
        actor,
        log,
        seat: i,
        ...(votes.has(i)
          ? state.phase === 'choose'
            ? votes.get(i)
            : { choice: votes.get(i) }
          : {}),
        votes: votes.size,
        ...(state.phase === 'reveal' && lie !== undefined ? { lie } : {}),
      }),
    )
  }
  function finish(answer, who = actor) {
    log.push({
      turn: turn + 1,
      actor,
      reverse: state.segment === 9,
      category: state.category || 'Pas',
      who,
      question: state.question || 'Pas',
      answer,
    })
    state.phase = 'reveal'
  }
  const before = recovery.read
  if (before) {
    ;({ turn, state, actor, lie } = before)
    votes = new Map(before.votes)
    scores.splice(0, scores.length, ...before.scores)
    log.push(...before.log)
    Object.assign(bags, before.bags)
  } else reset()
  publish()
  return (p, msg) => {
    if (
      !msg ||
      !Number.isInteger(p) ||
      p < 0 ||
      p >= count ||
      msg.turn !== turn
    )
      return
    const { type, amount, cards, choice } = msg
    if (state.phase === 'reveal' && type === 'next' && p === actor) {
      turn++
      reset()
    } else if (state.phase === 'choose' && !votes.has(p)) {
      if (type === 'pass') {
        votes.clear()
        finish('Pas', p)
      } else {
        const { prediction, stake } = msg
        const limit = game === 'pulse' ? 100 : 3
        if (
          type !== 'lock' ||
          ![prediction, choice].every(
            (n) => Number.isInteger(n) && n >= 0 && n <= limit,
          ) ||
          ![1, 2, 3].includes(stake) ||
          (game === 'pulse' && stake !== 1)
        )
          return
        votes.set(p, { choice, prediction, stake })
        if (votes.size === 2) {
          state.picks = names.map((_, i) => votes.get(i))
          state.gains = state.picks.map(({ choice, prediction, stake }, i) => {
            const gap = Math.abs(prediction - state.picks[1 - i].choice)
            const gain =
              game === 'pulse'
                ? gap <= 5
                  ? 3
                  : gap <= 15
                    ? 2
                    : gap <= 25
                      ? 1
                      : 0
                : gap === 0
                  ? stake * 3
                  : -stake
            scores[i] += gain
            return gain
          })
          const label = (n) =>
            game === 'pulse' ? n + '/100' : state.options[n]
          finish(
            state.picks
              .map(
                (v, i) =>
                  names[i] +
                  ' · ' +
                  label(v.choice) +
                  ' (tahmini ' +
                  label(v.prediction) +
                  ')',
              )
              .join(' / '),
          )
        }
      }
    } else if (state.phase === 'spin' && p === actor && type === 'spin') {
      const segment = pick(10)
      state.segment = segment
      if (segment === 8) finish('Çark pas geldi.')
      else {
        state.category = labels[segment === 9 ? pick(8) : segment]
        state.question = take(state.category)
        state.answerer = segment === 9 ? actor : (actor + 1) % count
        state.phase = 'answer'
      }
    } else if (
      state.phase === 'stake' &&
      p === actor &&
      type === 'stake' &&
      Number.isInteger(amount) &&
      amount >= 0 &&
      amount <= Math.min(scores[p], 3)
    ) {
      state.amount = amount
      state.category = categories[pick(8)]
      state.question = take(state.category)
      state.answerer = p
      state.phase = 'answer'
    } else if (state.phase === 'answer' && p === state.answerer) {
      if (type === 'pass') finish('Pas', p)
      else if (
        type === 'reply' &&
        typeof msg.text === 'string' &&
        msg.text.trim()
      ) {
        if (game === 'risk') {
          state.die = pick(6) + 1
          state.delta =
            state.amount === 0
              ? 1
              : state.die <= 2
                ? -state.amount
                : state.die === 6
                  ? 2 * state.amount
                  : state.amount
        } else state.delta = 3
        scores[p] += state.delta
        finish(msg.text.trim().slice(0, 400), p)
      } else return
    } else if (state.phase === 'write' && p === actor) {
      if (type === 'pass') finish('Pas')
      else if (
        type === 'submit' &&
        Array.isArray(cards) &&
        cards.length === 3 &&
        cards.every(
          (x) => typeof x === 'string' && x.trim() && x.length <= 160,
        ) &&
        new Set(cards.map((s) => s.trim().toLocaleLowerCase('tr'))).size ===
          3 &&
        [0, 1, 2].includes(msg.lie)
      ) {
        const order = [0, 1, 2]
        for (let i = 2; i >= 1; i--) {
          let j = pick(i + 1)
          ;[order[i], order[j]] = [order[j], order[i]]
        }
        state.cards = order.map((i) => cards[i].trim())
        lie = order.indexOf(msg.lie)
        state.phase = 'vote'
      } else return
    } else if (
      state.phase === 'vote' &&
      p !== actor &&
      !votes.has(p) &&
      type === 'vote' &&
      [-1, 0, 1, 2].includes(choice)
    ) {
      votes.set(p, choice)
      if (votes.size === count - 1) {
        for (const [seat, v] of votes)
          if (v === lie) scores[seat] += 2
          else if (v !== -1) scores[actor]++
        state.question = 'Blöf · ' + names[actor]
        finish('Yalan: ' + state.cards[lie])
      }
    } else return
    publish()
  }
}
