import test from 'node:test'
import assert from 'node:assert/strict'
import { startGame } from '../public/drop-questions/rounds.mjs'
import { pools, rotation } from '../public/drop-questions/season.mjs'
test('31 nights, 10 draws per category, single device, fresh instance per night', () => {
  const values = new Map(),
    storage = {
      getItem: (k) => values.get(k),
      setItem: (k, v) => values.set(k, v),
    }
  const total = new Set()
  for (const [key, pool] of Object.entries(pools)) {
    const all = pool.map((x) => (typeof x === 'string' ? x : x.question))
    assert.equal(new Set(all).size, all.length, key)
    for (const q of all) {
      assert(!total.has(q), q)
      total.add(q)
    }
    let seen = new Set()
    for (let day = 0; day < 31; day++) {
      const next = rotation(storage)
      for (let i = 0; i < 10; i++) {
        const q = next(key)
        assert(!seen.has(q), key)
        seen.add(q)
      }
    }
  }
  console.log(total.size, 'distinct texts')
})
for (const game of ['pulse', 'aces'])
  test(game + ' simultaneous choices and scoring', () => {
    let v = []
    const send = startGame(
      game,
      ['A', 'B'],
      false,
      (i, s) => (v[i] = structuredClone(s)),
    )
    const act = (i, choice, prediction, stake = 1) =>
      send(i, { type: 'lock', turn: 0, choice, prediction, stake })
    act(0, 123, 3)
    assert.equal(v[1].votes, 0)
    act(0, 1, 3)
    assert.equal(v[1].choice, undefined)
    assert.equal(v[1].picks, undefined)
    act(0, 2, 2)
    assert.equal(v[0].choice, 1)
    act(1, 3, 1)
    assert.equal(v[1].phase, 'reveal')
    assert.deepEqual(v[1].scores, [3, 3])
    assert.equal(v[0].log.length, 1)
    send(0, { type: 'next', turn: 0 })
    send(1, { type: 'pass', turn: 1 })
    assert.equal(v[0].phase, 'reveal')
    assert.equal(v[0].picks, undefined)
  })
