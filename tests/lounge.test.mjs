import test from 'node:test'
import assert from 'node:assert/strict'
import { create, apply, view } from '../supabase/lounge/engine.mjs'
const pair = (game, level = 5) => {
  const s = create({ nick: 'A', level: 5, game, duration: 20, adult: true })
  const act = (p, type, args = {}) => apply(s, p, { type, ...args })
  act(1, 'join', { nick: 'B', level, adult: true })
  return { s, act, v: (p) => view(s, p) }
}
test('privacy, consent, game change and ending', () => {
  const { s, v, act } = pair('vault', 1)
  assert.equal(v(0).level, 1)
  act(0, 'prepare', { texts: ['SECRET', 'TWO', 'THREE'] })
  assert(!JSON.stringify(v(1)).includes('SECRET'))
  act(0, 'offer', { game: 'pulse' })
  assert.equal(v(1).game, 'vault')
  act(1, 'agree')
  assert.equal(v(1).game, 'pulse')
  assert(!JSON.stringify(s).includes('SECRET'))
  act(0, 'lock', { choice: 81, guess: 9 })
  assert(!JSON.stringify(v(1)).includes('"choice":81'))
  act(1, 'lock', { choice: 9, guess: 81 })
  assert.deepEqual(v(1).scores, [3, 3])
  act(0, 'stop')
  assert.equal(v(0).phase, 'end')
})
test('sealed letters and playable counter to bad card', () => {
  const { s, v, act } = pair('seal')
  act(0, 'letter', { text: 'private one' })
  act(1, 'letter', { text: 'private two' })
  assert(!JSON.stringify(v(1)).includes('private one'))
  act(0, 'shield')
  act(0, 'pick', { i: s.hidden.bad })
  assert.equal(v(1).scores[0], 0)
  assert.equal(v(0).turn, 1)
})
test('auction escrow and private quiz', () => {
  const { v, act } = pair('auction')
  act(0, 'bid', { n: 777 })
  assert(!JSON.stringify(v(1)).includes('777'))
  act(1, 'bid', { n: 44 })
  assert.deepEqual(v(0).money, [223, 1000])
  const q = pair('quiz')
  q.act(0, 'write', {
    text: 'Neyi severim?',
    texts: ['a', 'b', 'c', 'd'],
    i: 2,
  })
  assert.equal(q.v(1).correct, undefined)
  q.act(1, 'guess', { i: q.v(1).options.indexOf('c') })
  assert.equal(q.v(1).scores[1], 3)
})
test('mutual aces, no early leak, task approval is peer only', () => {
  const { v, act } = pair('aces')
  act(0, 'lock', { choice: 1, guess: 2 })
  assert(!v(1).revealed)
  act(1, 'lock', { choice: 1, guess: 3 })
  assert.equal(v(0).hearts, 3)
  act(0, 'claim')
  act(0, 'confirm')
  assert.equal(v(0).scores[0], 0)
  act(1, 'confirm')
  assert.equal(v(0).scores[0], 2)
})
import { deck, question } from '../supabase/lounge/packs.mjs'
test('31 nights of distinct questions and consent filters', () => {
  const s = { level: 5, seen: [], families: [] }
  const texts = Array.from({ length: 310 }, () => question(s))
  assert.equal(new Set(texts).size, 310)
  assert.equal(new Set(deck.map((x) => x.q)).size, deck.length)
  const low = { level: 1, seen: [], families: [] }
  for (let i = 0; i < 60; i++) {
    const q = question(low)
    assert.equal(deck.find((x) => x.q === q).level, 1)
  }
})
test('vault seal and key duel', () => {
  const { v, act } = pair('vault')
  act(0, 'prepare', { texts: ['A1', 'A2', 'A3'] })
  act(1, 'prepare', { texts: ['B1', 'B2', 'B3'] })
  assert(!JSON.stringify(v(0)).includes('B2'))
  act(0, 'duel', { i: 1 })
  act(1, 'duel', { i: 0 })
  assert.equal(v(0).keys[0], 2)
  act(0, 'unlock', { i: v(0).boxes.findIndex((b) => b.owner === 1) })
  assert.equal(v(1).opened.length, 1)
})
test('private roles and safe movement', () => {
  const { v, act } = pair('roles')
  assert(!JSON.stringify(v(0)).includes(v(1).mine.role))
  act(1, 'speak', { text: 'no' })
  assert.equal(v(0).turn, 0)
  act(0, 'speak', { text: 'yes' })
  assert.equal(v(1).turn, 1)
  const r = pair('road')
  r.act(1, 'roll')
  assert.deepEqual(r.v(0).position, [0, 0])
  r.act(0, 'roll')
  assert(r.v(0).position[0] > 0)
})
for (const game of [
  'wheel',
  'seal',
  'pulse',
  'aces',
  'quiz',
  'risk',
  'roles',
  'auction',
  'bluff',
  'mission',
  'road',
  'vault',
]) {
  test(game + ' complete match with legal choices', () => {
    const { s, v, act } = pair(game)
    for (let j = 0; j < 90 && s.phase !== 'end'; j++) {
      const p = s.board.actor
      const send = (type, args) => act(p, type, args)
      const both = (type, args) => {
        for (const n of [0, 1]) act(n, type, args(n))
      }
      switch (s.phase) {
        case 'spin':
          send('spin')
          break
        case 'both':
          both('answer', (n) => ({ text: 'ok' + n }))
          break
        case 'mirror':
          both('mirror', (n) => ({ i: n }))
          break
        case 'wild':
          send('wild', { topic: 'Anılar' })
          break
        case 'answer':
          send('answer', { text: 'ok' })
          break
        case 'prepare':
          both(game === 'seal' ? 'letter' : 'prepare', (n) => ({
            text: 'no' + n,
            texts: ['one', 'two', 'three'],
          }))
          break
        case 'draw':
          send('pick', { i: s.turn })
          break
        case 'envelope':
          send('pick', { i: 0 })
          break
        case 'sentence':
          send('close')
          break
        case 'choose':
          both('lock', (n) => ({ choice: n, guess: 1 - n }))
          break
        case 'bid':
          both('bid', (n) => ({ n: 1 + n }))
          break
        case 'scene':
          send('speak', { text: 'yes' })
          break
        case 'case':
          send('case', { i: 0 })
          send('open')
          break
        case 'write':
          send('write', {
            text: 'ok',
            i: 0,
            texts: ['1', '2', '3', '4'].slice(0, game === 'quiz' ? 4 : 3),
          })
          break
        case 'guess':
          act(1 - p, 'guess', { i: 1 })
          break
        case 'roll':
          send('roll')
          break
        case 'askPartner':
          send('askPartner', { text: 'Q' })
          break
        case 'key':
        case 'unlock': {
          const i = s.board.boxes.findIndex(
            (x, k) => x.owner !== p && !s.board.opened.includes(k),
          )
          if (s.board.keys[p] && i >= 0) send('unlock', { i })
          else if (s.phase === 'key') {
            const winner = i >= 0 ? p : 1 - p
            both('duel', (n) => ({ i: n === winner ? 1 : 0 }))
          } else send('pass')
          break
        }
        case 'result':
          send('next')
          break
        default:
          assert.fail(s.phase)
      }
    }
    assert.equal(s.phase, 'end')
    assert.equal(v(0).ticket.length, 22)
    assert.deepEqual(v(0).scores, v(1).scores)
  })
}
