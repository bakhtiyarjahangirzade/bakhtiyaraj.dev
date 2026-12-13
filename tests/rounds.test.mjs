import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startGame } from '../public/drop-questions/rounds.mjs'
function table(game, draw = 0, n = 2, extra = false) {
  const views = []
  const play = startGame(
    game,
    Array.from({ length: n }, (_, i) => 'p' + i),
    extra,
    (i, s) => (views[i] = structuredClone(s)),
    () => draw,
  )
  return {
    views,
    act: (p, type, data = {}) =>
      play(p, { type, ...data, turn: views[0].turn }),
  }
}
test('wheel normal, reverse and pass rotate without leaking a private category', () => {
  for (let i = 0; i < 10; i++) {
    const { views, act } = table('wheel', i / 10)
    act(1, 'spin')
    assert.equal(views[1].phase, 'spin')
    act(0, 'spin')
    let s = views[0]
    assert.equal(s.segment, i)
    assert.equal(s.labels.length, 10)
    assert.ok(!s.labels.includes('Mahrem'))
    if (i === 8) {
      assert.equal(s.phase, 'reveal')
      assert.ok(!s.question)
    } else {
      assert.equal(s.answerer, i === 9 ? 0 : 1)
      assert.ok(s.question)
      act(1 - s.answerer, 'reply', { text: 'no' })
      assert.equal(views[0].phase, 'answer')
      act(s.answerer, 'reply', { text: 'evet' })
      assert.equal(views[1].log[0].answer, 'evet')
    }
    act(0, 'next')
    assert.equal(views[1].actor, 1)
  }
})
test('all eight players rotate, no duplicate questions', () => {
  const { views, act } = table('wheel', 0, 8, true)
  let seen = new Set()
  for (let i = 0; i < 16; i++) {
    act(i % 8, 'spin')
    seen.add(views[0].question)
    act((i + 1) % 8, 'pass')
    act(i % 8, 'next')
  }
  assert.equal(seen.size, 16)
  assert.ok(views[0].labels.includes('Mahrem'))
})
test('bluff keeps the lie and other votes hidden until last vote', () => {
  const { views, act } = table('bluff', 0, 3)
  act(0, 'submit', { cards: ['a', 'a', 'c'], lie: 1 })
  assert.equal(views[0].phase, 'write')
  act(0, 'submit', { cards: ['a', 'b', 'c'], lie: 1 })
  assert.equal(views[1].lie, undefined)
  act(1, 'vote', { choice: views[1].cards.indexOf('b') })
  assert.equal(views[2].choice, undefined)
  assert.equal(views[2].lie, undefined)
  act(2, 'vote', { choice: views[2].cards.indexOf('c') })
  assert.equal(views[1].cards[views[1].lie], 'b')
  assert.deepEqual(views[1].scores, [1, 2, 0])
})
test('risk rejects overspending and allows a free pass', () => {
  const { views, act } = table('risk', 0, 4)
  act(0, 'stake', { amount: 200 })
  assert.equal(views[0].phase, 'stake')
  act(0, 'stake', { amount: 3 })
  assert.equal(views[0].phase, 'answer')
  act(0, 'pass')
  assert.equal(views[0].scores[0], 5)
  act(0, 'next')
  act(1, 'stake', { amount: 2 })
  act(1, 'reply', { text: 'hello' })
  assert.equal(views[1].scores[1], 3)
})
import { wheelDeck, wheelLabels } from '../public/drop-questions/wheel-deck.mjs'
import { library } from '../public/drop-questions/questions.mjs'
test('wheel deck is exclusive, complete and unique', () => {
  const all = Object.values(wheelDeck).flat(),
    other = new Set(Object.values(library).flat())
  assert.equal(new Set(all).size, 180)
  assert.equal(all.length, 180)
  for (const set of Object.values(wheelDeck)) assert.equal(set.length, 20)
  assert.ok(all.every((x) => x.endsWith('?') && !other.has(x)))
})
test('selected subjects only including reverse and mutual consent', () => {
  for (const allow of [false, true]) {
    const labels = wheelLabels(['Çekim', 'Mahrem'], allow)
    assert.equal(labels.length, 10)
    assert.equal(labels.includes('Mahrem'), allow)
    assert.deepEqual(labels.slice(-2), ['Pas', 'Reverse'])
    assert.throws(() => wheelLabels([], allow))
    for (let i = 0; i < 10; i++) {
      let state
      const play = startGame(
        'wheel',
        ['A', 'B'],
        allow,
        (_, s) => (state = s),
        () => i / 10,
        ['Çekim'],
      )
      play(0, { type: 'spin', turn: 0 })
      if (i !== 8) {
        assert.equal(state.category, 'Çekim')
        assert.ok(wheelDeck.Çekim.includes(state.question))
        play(state.answerer, { type: 'reply', turn: 0, text: 'yanıt' })
        assert.equal(state.log[0].category, 'Çekim')
        assert.equal(state.log[0].reverse, i === 9)
        assert.equal(state.log[0].turn, 1)
      }
    }
  }
})
