import { wheelDeck, wheelLabels } from './wheel-deck.mjs'
import { library } from './questions.mjs'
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
}
export function startGame(
  game,
  names,
  extra,
  emit,
  random = Math.random,
  selected,
) {
  const count = names.length
  if (
    !['wheel', 'bluff', 'risk'].includes(game) ||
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
    if (!bags[cat]?.length)
      bags[cat] = [...(game === 'wheel' ? wheelDeck : library)[cat]]
    return bags[cat].splice(pick(bags[cat].length), 1)[0]
  }
  function reset() {
    actor = turn % count
    votes = new Map()
    lie = undefined
    state = {
      phase:
        turn >= max
          ? 'done'
          : { wheel: 'spin', bluff: 'write', risk: 'stake' }[game],
    }
  }
  function publish() {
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
        ...(votes.has(i) ? { choice: votes.get(i) } : {}),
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
  reset()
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
