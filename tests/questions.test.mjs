import test from 'node:test'
import assert from 'node:assert/strict'
import { library, drawSet } from '../public/drop-questions/questions.mjs'
test('questions are complete and distinct', () => {
  const all = Object.values(library).flat()
  assert.equal(Object.keys(library).length, 9)
  for (const set of Object.values(library)) assert.equal(set.length, 36)
  assert.equal(new Set(all).size, 324)
  assert.equal(all.length, 324)
  assert.ok(all.every((s) => s.endsWith('?') && s.length < 92))
})
test('8 unique questions per hand and mutual opt in', () => {
  for (let i = 0; i < 100; i++) {
    const mild = drawSet(false),
      full = drawSet(true)
    for (const cards of [mild, full]) assert.equal(new Set(cards).size, 8)
    assert.ok(!mild.some((q) => library.Mahrem.includes(q)))
    assert.equal(full.filter((q) => library.Mahrem.includes(q)).length, 2)
  }
})
