import { cards3 } from '../../public/drop-questions/cards3.mjs'
import {
  deck,
  question,
  shuffle,
  pick,
  topics,
  sets,
  situations,
  events,
  venues,
  lots,
  dimensions,
  tasks,
  challenges,
  stakes,
} from './packs.mjs'
const ids = [
  'wheel',
  'seal',
  'bluff',
  'pulse',
  'aces',
  'risk',
  'vault',
  'roles',
  'mission',
  'road',
  'auction',
  'quiz',
]
const valid = (i, n) => Number.isInteger(i) && i >= 0 && i < n
const str = (v, n = 320) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
const list = (v, n) =>
  Array.isArray(v) &&
  v.length === n &&
  v.every((t) => str(t, 120)) &&
  new Set(v.map((t) => str(t, 120))).size === n
function profile(c) {
  if (c.adult !== true || !str(c.nick, 18) || !valid(c.level - 1, 5))
    throw Error('profile')
  return { name: str(c.nick, 18), limit: Number(c.level) }
}
export function create(c) {
  if (!ids.includes(c.game)) throw Error('game')
  const p = profile(c)
  const duration = [10, 20, 45, 60, 0].includes(c.duration) ? c.duration : 20
  return {
    names: [p.name],
    limits: [p.limit],
    level: 1,
    game: c.game,
    duration,
    theme: valid(c.theme, 6) ? c.theme : 0,
    mood: valid(c.mood, 6) ? c.mood : 0,
    started: Date.now(),
    round: 0,
    turn: 0,
    seen: Array.isArray(c.recent)
      ? [...new Set(c.recent.filter((x) => valid(x, deck.length)))].slice(
          -deck.length,
        )
      : [],
    families: [],
    side: 0,
    publicSeen: [],
    msgs: [],
    results: [],
    history: [],
    scores: [0, 0],
    phase: 'wait',
    board: {},
    hidden: {},
    custom: Array.isArray(c.custom)
      ? c.custom
          .slice(0, 20)
          .map((x) => str(x, 140))
          .filter(Boolean)
      : [],
    pack: c.custom?.length > 0,
    plan: [],
  }
}
export function view(s, p) {
  const {
    game,
    names,
    level,
    duration,
    theme,
    mood,
    started,
    round,
    turn,
    phase,
    scores,
    history,
    results,
    msgs,
    board,
    offer,
    plan,
    pack,
    claim,
    ticket,
  } = s
  const h = s.hidden
  return {
    side: s.side || 0,
    publicSeen: s.publicSeen || [],
    game,
    names,
    level,
    duration,
    theme,
    mood,
    started,
    round,
    turn,
    phase,
    scores,
    history,
    results,
    msgs,
    offer,
    plan,
    pack,
    claim,
    ticket,
    ...board,
    possible: h.tasks ? tasks : [],
    task: h.tasks?.[p],
    mine: h.own?.[p],
    locked: !!h.votes?.[p],
    ready: !!h.prepare?.[p],
    ...(h.secret && p === board.actor ? { privateQuestion: h.secret } : {}),
    ...(h.hint?.[p] ? { hint: h.hint[p] } : {}),
  }
}
function start(s, g) {
  s.game = g
  s.phase = 'play'
  s.offer = null
  s.claim = null
  s.ticket = null
  s.turn = 0
  s.round++
  s.hidden = {
    tasks: shuffle(tasks).slice(0, 2),
    own: [{}, {}],
    votes: [null, null],
    prepare: [null, null],
    hint: [],
  }
  s.board = {
    actor: 0,
    max: s.duration === 10 ? 3 : s.duration === 20 ? 5 : 10,
  }
  s.scores = [0, 0]
  const b = s.board,
    h = s.hidden
  if (g === 'wheel') {
    b.pot = 1
    b.frozen = []
    h.own.forEach((o) => (o.powers = ['Değiştir', 'Reverse', 'Birlikte']))
  }
  if (g === 'seal') {
    b.max = 9
    b.used = []
    b.effects = []
    h.bad = pick([0, 1, 2, 3, 4, 5, 6, 7, 8])
    h.map = shuffle([
      'joker',
      'gold',
      'steal',
      'curse',
      'swap',
      'plain',
      'plain',
      'plain',
    ])
    h.map.splice(h.bad, 0, 'black')
    h.own.forEach((o) => {
      o.shield = true
      o.spy = true
      o.swap = true
    })
  }
  if (g === 'risk') s.scores = [5, 5]
  if (g === 'aces') {
    b.hearts = 0
    b.mode = 0
    b.chain = 0
    h.order = shuffle(sets)
  }
  if (g === 'pulse') {
    b.analysis = []
    h.order = shuffle(situations)
  }
  if (g === 'vault') {
    b.keys = [1, 1]
    b.opened = []
    b.max = 12
  }
  if (g === 'roles') {
    b.venue = pick(venues)
    b.max = 8
    const role = pick([
      [
        'Bir gezi yazarı. Karşındakini yarınki rotana ikna et.',
        'Gizli bir müzisyen. Adını söylemeden bir düet teklif et.',
      ],
      [
        'Bir yabancıyı güldürmeye çalışan ciddi bir dedektif.',
        'Bir günlüğüne kaçmış bir film yıldızı. Kimliğini gizle.',
      ],
      [
        'Şehirden bu gece ayrılıyorsun. Kalman için bir neden bul.',
        'Buraya ilk kez geldin. Karşındakinden bir hatıra iste.',
      ],
    ])
    h.own.forEach((v, i) => (v.role = role[i]))
  }
  if (g === 'road') {
    b.position = [0, 0]
    b.max = 20
  }
  if (g === 'auction') {
    b.money = [1000, 1000]
    b.max = 8
    h.order = shuffle(lots)
  }
  step(s)
}
function step(s) {
  const b = s.board,
    h = s.hidden
  b.actor = s.turn % 2
  b.note = ''
  b.question = ''
  b.options = null
  b.die = null
  b.revealed = null
  b.segment = null
  b.selected = null
  b.effect = null
  b.spyText = null
  b.ask = null
  b.card = null
  h.votes = [null, null]
  h.secret = null
  h.hint = []
  h.own.forEach((o) => delete o.pending)
  if (s.turn >= b.max) {
    if (s.game === 'seal' && s.scores[0] !== s.scores[1]) {
      b.actor = s.scores[0] < s.scores[1] ? 0 : 1
      s.phase = 'envelope'
      return
    }
    return end(s)
  }
  const g = s.game
  s.phase = {
    wheel: 'spin',
    seal: h.letters ? 'draw' : 'prepare',
    bluff: 'write',
    quiz: 'write',
    pulse: 'choose',
    aces: 'choose',
    risk: 'case',
    roles: 'scene',
    mission: 'answer',
    vault: h.boxes ? 'key' : 'prepare',
    auction: 'bid',
    road: 'roll',
  }[g]
  if (g === 'wheel')
    b.labels = [
      ...shuffle([
        'Birlikte',
        'Ayna',
        'Gizli',
        'Seç',
        'Ödül',
        'Görev',
        'Çal',
        'Kör',
        'Dondur',
      ]).slice(0, 8),
      'Pas',
      'Reverse',
    ]
  if (g === 'bluff')
    b.question = pick([
      'Çocukluğuma dair üç olay',
      'İlk izlenimlerim',
      'Garip alışkanlıklarım',
      'Gitmek istediğim yerler',
      'Hiç söylemediğim üç düşünce',
    ])
  if (g === 'quiz') b.question = question(s)
  if (g === 'roles') b.question = events[s.turn]
  if (g === 'mission') b.question = question(s)
  if (g === 'auction')
    b.question =
      s.turn % 3 === 2 ? 'Kapalı lot · Sonuçta açılır' : h.order[s.turn]
  if (g === 'pulse') {
    b.dimension = dimensions[s.turn % dimensions.length]
    b.question = h.order[s.turn]
  }
  if (g === 'aces') {
    ;[b.question, ...b.options] = h.order[s.turn]
  }
  if (g === 'risk') {
    b.cases = stakes.slice(0, s.level)
    b.offered = false
  }
}
function end(s) {
  s.phase = 'end'
  s.ticket = crypto.randomUUID().replaceAll('-', '').slice(0, 22)
  s.results.push({ id: s.game, scores: [...s.scores], turn: s.turn })
  s.results = s.results.slice(-30)
  s.hidden = {}
  s.claim = null
}
function line(s, text, q = s.board.question) {
  const index = deck.findIndex((x) => x.q === q)
  if (index >= 0) (s.publicSeen ??= []).push(index)
  s.history.push({
    game: s.game,
    turn: s.turn + 1,
    q: q || 'Tur ' + (s.turn + 1),
    text,
  })
  s.history = s.history.slice(-36)
}
function finish(s, text) {
  line(s, text)
  s.board.note = text
  s.phase = 'result'
}
function ask(s, c, max = s.level) {
  const b = s.board
  b.question =
    s.level === 5 && s.custom.length && Math.random() < 0.25
      ? s.custom.shift()
      : question(s, c, max)
  s.phase = 'answer'
}
function wheel(s, p, c) {
  const b = s.board,
    h = s.hidden,
    o = h.own[p]
  if (s.phase === 'spin' && p === b.actor && c.type === 'spin') {
    b.segment = Math.floor(Math.random() * 10)
    b.effect = b.labels[b.segment]
    b.pot++
    if (b.effect === 'Pas') return finish(s, 'Pas')
    if (b.effect === 'Reverse') b.effect = 'Reverse'
    else b.actor = 1 - p
    if (b.effect === 'Seç') {
      s.phase = 'wild'
      return
    }
    if (b.effect === 'Görev') {
      b.question = pick(challenges)
      s.phase = 'answer'
      return
    }
    if (b.effect === 'Ayna') {
      b.question = pick(situations)
      s.phase = 'mirror'
      return
    }
    ask(s)
    if (b.effect === 'Gizli') {
      h.secret = b.question
      b.question = 'Soru yalnızca cevaplayanda.'
    }
    if (b.effect === 'Dondur') {
      b.frozen.push(b.question)
      finish(s, 'Finale saklandı')
    }
    if (b.effect === 'Birlikte') s.phase = 'both'
  } else if (
    s.phase === 'wild' &&
    c.type === 'wild' &&
    p === b.actor &&
    topics.includes(c.topic)
  )
    ask(s, c.topic)
  else if (
    s.phase === 'answer' &&
    c.type === 'power' &&
    p === b.actor &&
    o.powers.includes(c.power)
  ) {
    o.powers = o.powers.filter((x) => x !== c.power)
    if (c.power === 'Değiştir') {
      h.secret = null
      ask(s)
    } else if (c.power === 'Reverse') b.actor = 1 - p
    else if (!h.secret) s.phase = 'both'
  } else if (
    s.phase === 'both' &&
    c.type === 'answer' &&
    str(c.text) &&
    !h.votes[p]
  ) {
    h.votes[p] = str(c.text)
    if (h.votes.every(Boolean)) {
      s.scores = s.scores.map((n) => n + 3)
      finish(s, h.votes.map((x, i) => s.names[i] + ' · ' + x).join('\n'))
    }
  } else if (
    s.phase === 'mirror' &&
    c.type === 'mirror' &&
    valid(c.i, 2) &&
    !h.votes[p]
  ) {
    h.votes[p] = { i: c.i }
    if (h.votes.every(Boolean)) {
      const same = h.votes[0].i === h.votes[1].i
      if (same) s.scores[1 - b.actor] += 3
      finish(s, same ? 'Tahmin doğru · +3' : 'Tahmin farklı')
    }
  }
}
export function apply(s, p, c) {
  if (!valid(p, 2)) throw Error('seat')
  const b = s.board,
    h = s.hidden,
    t = c.type,
    a = b.actor,
    mine = p === a,
    text = str(c.text),
    i = c.i
  if (s.phase === 'wait') {
    if (t === 'join' && p === 1) {
      const u = profile(c)
      s.names.push(u.name)
      s.limits.push(u.limit)
      s.level = Math.min(...s.limits)
      s.started = Date.now()
      s.plan = [
        ...new Set([
          s.game,
          ...[
            ['pulse', 'quiz', 'aces'],
            ['pulse', 'roles', 'seal'],
            ['auction', 'road', 'bluff'],
            ['aces', 'wheel', 'vault'],
            ['risk', 'vault', 'seal'],
            shuffle(ids),
          ][s.mood],
        ]),
      ].slice(
        0,
        s.duration === 10
          ? 2
          : s.duration === 20
            ? 3
            : s.duration === 45
              ? 5
              : 8,
      )
      start(s, s.game)
    }
    return
  }
  if (t === 'side') {
    s.side = ((s.side || 0) + 1) % cards3.length
    return
  }
  if (t === 'stop' && s.phase !== 'end') {
    s.phase = 'end'
    s.hidden = {}
    s.board = { note: 'Oyun durduruldu.' }
    s.claim = null
    s.offer = null
    return
  }
  if (t === 'offer' && ids.includes(c.game)) {
    s.offer = { p, game: c.game }
    return
  }
  if (t === 'agree' && s.offer && s.offer.p !== p) {
    start(s, s.offer.game)
    return
  }
  if (t === 'cancel') {
    s.offer = null
    return
  }
  if (t === 'chat' && text) {
    s.msgs.push({ p, text })
    s.msgs = s.msgs.slice(-30)
    return
  }
  if (s.phase === 'end') return
  if (t === 'guessTask' && valid(i, tasks.length) && !h.own[p].tried) {
    h.own[p].tried = true
    const right = tasks[i] === h.tasks[1 - p]
    if (right) {
      s.scores[p] += 2
      h.tasks[1 - p] = pick(tasks.filter((x) => x !== tasks[i]))
      s.claim = null
    }
    h.own[p].guessText = right ? 'Görevi yakaladın! +2' : 'Görevi bulamadın.'
    return
  }
  if (t === 'claim' && s.claim === null) {
    s.claim = p
    return
  }
  if (s.claim === 1 - p && ['confirm', 'reject'].includes(t)) {
    if (t === 'confirm') {
      s.scores[1 - p] += 2
      line(s, s.names[1 - p] + ' +2', h.tasks[1 - p])
      h.tasks[1 - p] = pick(tasks)
    }
    s.claim = null
    return
  }
  if (t === 'next' && s.phase === 'result') {
    if (s.game === 'wheel' && s.turn + 1 >= b.max && b.frozen.length) {
      b.question = b.frozen.shift()
      s.phase = 'both'
      h.votes = [null, null]
      return
    }
    s.turn++
    step(s)
    return
  }
  if (
    t === 'pass' &&
    !['prepare', 'draw', 'envelope', 'sentence', 'result'].includes(s.phase)
  ) {
    if (s.game === 'seal' && s.phase === 'answer') {
      if (!mine) return
      line(s, 'Pas')
      s.turn++
      step(s)
    } else finish(s, 'Pas')
    return
  }
  if (t === 'answer' && s.phase === 'answer' && mine && text) {
    let gain = 3
    if (b.effect === 'Ödül') {
      gain = b.pot
      b.pot = 1
    }
    if (b.effect === 'Çal') {
      const n = Math.max(0, Math.min(2, s.scores[1 - p]))
      gain += n
      s.scores[1 - p] -= n
    }
    if (s.game === 'seal') {
      gain = b.value
      if (b.cursed === p) {
        gain = Math.max(0, gain - 2)
        b.cursed = null
      }
    }
    if (s.game === 'risk') {
      b.die = 1 + Math.floor(Math.random() * 6)
      gain = b.die <= 2 ? -b.amount : b.die === 6 ? b.amount * 2 : b.amount
    }
    s.scores[p] += gain
    finish(
      s,
      s.names[p] + ' · ' + text + ' (' + (gain >= 0 ? '+' : '') + gain + ')',
    )
    return
  }
  if (s.game === 'wheel') return wheel(s, p, c)
  other(s, p, c)
}
function other(s, p, c) {
  const b = s.board,
    h = s.hidden,
    t = c.type,
    a = b.actor,
    mine = p === a,
    text = str(c.text),
    i = c.i,
    o = h.own[p],
    phase = s.phase
  if (s.game === 'seal') {
    if (phase === 'prepare' && t === 'letter' && text && !h.prepare[p]) {
      h.prepare[p] = text
      if (h.prepare.every(Boolean)) {
        h.letters = shuffle(h.prepare)
        step(s)
      }
    }
    if (mine && phase === 'draw') {
      if (t === 'shield' && o.shield) {
        o.armed = !o.armed
        return
      }
      if (!valid(i, 9) || b.used.includes(i)) return
      if (t === 'spy' && o.spy) {
        o.spy = false
        h.hint[p] =
          i + 1 + '. kart ' + (h.bad === i ? 'kara kart.' : 'güvenli.')
        return
      }
      if (
        t === 'swap' &&
        o.swap &&
        valid(c.j, 9) &&
        !b.used.includes(c.j) &&
        i !== c.j
      ) {
        o.swap = false
        ;[h.map[i], h.map[c.j]] = [h.map[c.j], h.map[i]]
        h.bad = h.map.indexOf('black')
        b.note = 'İki kart yer değiştirdi.'
        return
      }
      if (t !== 'pick') return
      b.used.push(i)
      const card = h.map[i]
      b.card = card
      if (o.armed) {
        o.armed = false
        o.shield = false
        if (card === 'black') {
          line(s, 'Kalkan korudu', 'Kara kart')
          s.turn++
          step(s)
          b.note = 'Kalkan korudu.'
          return
        }
      }
      if (card === 'black') {
        s.scores[p] -= 5
        line(s, s.names[p] + ' −5', 'Kara kart')
        s.turn++
        step(s)
        b.note = 'Kara kart · −5'
        return
      }
      if (card === 'joker')
        o.clue = b.used.includes(h.bad)
          ? 'Kara kart çıktı.'
          : 'Krupiye · ' + (Math.floor(h.bad / 3) + 1) + '. sıraya dikkat.'
      if (card === 'steal') {
        const n = Math.max(0, Math.min(2, s.scores[1 - p]))
        s.scores[p] += n
        s.scores[1 - p] -= n
      }
      if (card === 'curse') b.cursed = 1 - p
      if (card === 'swap') o.swap = true
      b.value = card === 'gold' ? 6 : 3
      ask(s)
    }
    if (phase === 'envelope' && mine && t === 'pick' && valid(i, 2)) {
      b.question = h.letters[i]
      s.phase = 'sentence'
    }
    if (phase === 'sentence' && mine && t === 'close') end(s)
    return
  }
  if (s.game === 'risk' && mine && phase === 'case') {
    if (t === 'offerCase' && !b.offered) {
      b.actor = 1 - p
      b.offered = true
      return
    }
    if (t === 'case' && valid(i, s.level)) {
      b.selected = i
      b.amount = i + 1
      return
    }
    if (t === 'open' && valid(b.selected, s.level)) {
      const cat = ['Anılar', 'Hayal', 'Sırlar', 'Çekim', 'Mahrem'][b.selected]
      ask(s, cat, b.amount)
    }
  }
  if (['bluff', 'quiz'].includes(s.game)) {
    const quiz = s.game === 'quiz',
      n = quiz ? 4 : 3
    if (
      mine &&
      phase === 'write' &&
      t === 'write' &&
      list(c.texts, n) &&
      valid(i, n) &&
      (!quiz || text)
    ) {
      const pairs = shuffle(
        c.texts.map((v, j) => ({ v: str(v, 120), trueAnswer: i === j })),
      )
      if (quiz) b.question = text
      b.options = pairs.map((v) => v.v)
      h.correct = pairs.findIndex((x) => x.trueAnswer)
      b.eliminated = null
      b.detail = ''
      s.phase = 'guess'
    }
    if (
      phase === 'guess' &&
      !mine &&
      t === 'inspect' &&
      !quiz &&
      !b.detail &&
      valid(i, 3)
    ) {
      b.ask = i
      s.phase = 'detail'
    }
    if (phase === 'detail' && mine && t === 'detail' && text) {
      b.detail = text
      s.phase = 'guess'
    }
    if (
      phase === 'guess' &&
      !mine &&
      t === 'remove' &&
      !quiz &&
      b.eliminated === null
    ) {
      b.eliminated = pick([0, 1, 2].filter((j) => j !== h.correct))
    }
    if (
      phase === 'guess' &&
      !mine &&
      t === 'guess' &&
      valid(i, n) &&
      i !== b.eliminated
    ) {
      const win = i === h.correct,
        gain = !quiz && c.double ? 4 : 3
      if (win) s.scores[p] += gain
      else {
        s.scores[1 - p] += 1
        if (c.double && !quiz) s.scores[p]--
      }
      finish(
        s,
        (win ? 'Bildin! ' : 'Bunu seçmene ne sebep oldu? ') +
          (quiz ? 'Doğru cevap' : 'Yalan') +
          ' · ' +
          b.options[h.correct],
      )
    }
  }
  if (s.game === 'aces' || s.game === 'pulse') {
    const aces = s.game === 'aces',
      n = aces ? 4 : 101
    if (
      aces &&
      phase === 'choose' &&
      p === 0 &&
      t === 'mode' &&
      !h.votes.some(Boolean) &&
      valid(i, 3)
    ) {
      b.mode = i
      return
    }
    if (
      phase === 'choose' &&
      t === 'lock' &&
      !h.votes[p] &&
      valid(c.choice, n) &&
      valid(c.guess, n)
    ) {
      h.votes[p] = { choice: c.choice, guess: c.guess }
      if (!h.votes.every(Boolean)) return
      if (aces && b.mode === 2) {
        s.phase = 'change'
        h.first = h.votes
        h.votes = [null, null]
        return
      }
    } else if (
      phase === 'change' &&
      t === 'change' &&
      !h.votes[p] &&
      valid(i, 4)
    ) {
      h.votes[p] = { choice: i, guess: h.first[p].guess }
      if (!h.votes.every(Boolean)) return
    } else return
    b.revealed = h.votes
    if (aces && b.mode !== 1) {
      const same = h.votes[0].choice === h.votes[1].choice
      b.chain = same ? b.chain + 1 : 0
      b.hearts += same ? 3 : -1
      if (b.chain === 3) {
        b.hearts += 3
        b.chain = 0
        b.bonus = pick(challenges)
      } else b.bonus = ''
    } else {
      const gaps = h.votes.map((v, j) =>
        Math.abs(v.guess - h.votes[1 - j].choice),
      )
      gaps.forEach(
        (v, j) =>
          (s.scores[j] += aces
            ? v === 0
              ? 3
              : 0
            : v <= 5
              ? 3
              : v <= 15
                ? 2
                : v <= 25
                  ? 1
                  : 0),
      )
      if (!aces)
        b.analysis.push({
          label: b.dimension,
          q: b.question,
          diff: Math.round((gaps[0] + gaps[1]) / 2),
        })
    }
    finish(
      s,
      h.votes
        .map(
          ({ choice, guess }, j) =>
            s.names[j] +
            ' · ' +
            (aces ? b.options[choice] : choice) +
            (aces && b.mode !== 1
              ? ''
              : ' / Tahmin ' + (aces ? b.options[guess] : guess)),
        )
        .join('\n'),
    )
  }
  extended(s, p, c)
}
function extended(s, p, c) {
  const b = s.board,
    h = s.hidden,
    t = c.type,
    a = b.actor,
    mine = p === a,
    text = str(c.text),
    i = c.i,
    phase = s.phase
  if (s.game === 'vault') {
    if (
      phase === 'prepare' &&
      t === 'prepare' &&
      !h.prepare[p] &&
      list(c.texts, 3)
    ) {
      h.prepare[p] = c.texts.map((x) => str(x, 120))
      if (h.prepare.every(Boolean)) {
        h.boxes = shuffle(
          h.prepare.flatMap((xs, owner) =>
            xs.map((v, j) => ({
              v,
              owner,
              kind: ['İtiraf', 'İstek', 'Soru'][j],
            })),
          ),
        )
        b.boxes = h.boxes.map(({ kind, owner }) => ({ kind, owner }))
        step(s)
      }
    }
    if (phase === 'key' && t === 'duel' && valid(i, 3) && !h.votes[p]) {
      h.votes[p] = { i }
      if (h.votes.every(Boolean)) {
        const diff = (h.votes[0].i - h.votes[1].i + 3) % 3
        if (!diff) {
          b.note = 'Berabere. Tekrar!'
          h.votes = [null, null]
          return
        }
        const win = diff === 1 ? 0 : 1
        b.keys[win]++
        b.actor = win
        s.phase = 'unlock'
        b.note = s.names[win] + ' kazandı · +1 anahtar'
        if (
          !b.boxes.some((box, j) => box.owner !== win && !b.opened.includes(j))
        ) {
          b.actor = 1 - win
          b.keys[win]--
          b.keys[b.actor]++
          b.note = 'Kalan kasa için anahtar el değiştirdi.'
        }
      }
    }
    if (
      ['key', 'unlock'].includes(phase) &&
      mine &&
      t === 'unlock' &&
      valid(i, 6) &&
      h.boxes[i].owner !== p &&
      b.keys[p] > 0 &&
      !b.opened.includes(i)
    ) {
      b.opened.push(i)
      b.keys[p]--
      b.question = h.boxes[i].kind
      s.scores[p] += 2
      if (b.opened.length === 6) b.max = s.turn + 1
      finish(s, h.boxes[i].v)
    }
  }
  if (
    s.game === 'roles' &&
    phase === 'scene' &&
    t === 'speak' &&
    text &&
    mine
  ) {
    s.scores[p]++
    line(s, s.names[p] + ' · ' + text, b.venue)
    s.turn++
    step(s)
  }
  if (s.game === 'road' && phase === 'roll' && mine && t === 'roll') {
    b.die = 1 + Math.floor(Math.random() * 6)
    const pos = (b.position[p] = Math.min(24, b.position[p] + b.die))
    b.space = [
      'Final',
      'İtiraf',
      'Görev',
      'Şans',
      'Ortak karar',
      'Ödül',
      'Partnerine sor',
      'Gizli görev',
    ][pos % 8]
    if (pos === 24) {
      s.scores[p] += 8
      b.max = s.turn + 1
      b.space = 'Final'
    }
    if (b.space === 'Şans' || b.space === 'Ödül') {
      s.scores[p] += 2
      finish(s, b.space + ' · +2')
    } else if (b.space === 'Ortak karar') {
      s.phase = 'both'
      b.question = pick(challenges)
    } else if (b.space === 'Partnerine sor') {
      s.phase = 'askPartner'
      b.question = 'Bir soru yaz.'
    } else if (b.space === 'Gizli görev') {
      s.phase = 'answer'
      b.question = 'Gizli görevin için bir ipucu ver.'
    } else if (b.space === 'Görev') {
      s.phase = 'answer'
      b.question = pick(challenges)
    } else ask(s, 'Sırlar')
  }
  if (
    s.game === 'road' &&
    phase === 'askPartner' &&
    mine &&
    t === 'askPartner' &&
    text
  ) {
    b.question = text
    b.actor = 1 - p
    s.phase = 'answer'
  }
  if (s.game === 'road' && phase === 'both') wheel(s, p, c)
  if (
    s.game === 'auction' &&
    phase === 'bid' &&
    t === 'bid' &&
    valid(c.n, b.money[p] + 1) &&
    !h.votes[p]
  ) {
    h.votes[p] = { bid: c.n }
    if (h.votes.every(Boolean)) {
      const [x, y] = h.votes.map((v) => v.bid)
      const winner = x > y ? 0 : 1
      if (x !== y) {
        b.money[winner] -= Math.max(x, y)
        s.scores[winner] += 1
      }
      b.question = h.order[s.turn]
      finish(
        s,
        x +
          ' / ' +
          y +
          ' · ' +
          (x === y
            ? 'Eşit teklif, jetonlar sizde kaldı.'
            : s.names[winner] + ' kazandı.'),
      )
    }
  }
}
