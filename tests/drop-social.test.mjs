import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs/promises'
test('friendship requires acceptance, two players and unique match days', async () => {
  const sql = await fs.readFile(
    new URL('../supabase/drop-questions.sql', import.meta.url),
    'utf8',
  )
  const db = new PGlite()
  try {
    await db.exec(
      "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;",
    )
    await db.exec(sql)
    await db.exec(
      await fs.readFile(
        new URL('../supabase/drop-pair.sql', import.meta.url),
        'utf8',
      ),
    )
    await db.exec(
      (
        await fs.readFile(
          new URL('../supabase/lounge-social.sql', import.meta.url),
          'utf8',
        )
      ).split('select cron.schedule')[0],
    )
    const ids = ['1', '2', '3'].map(
      (d) => d.repeat(8) + '-1111-4111-8111-111111111111',
    )
    for (const id of ids)
      await db.query('insert into auth.users values($1)', [id])
    async function api(p, op = 'list', arg = '') {
      await db.query("select set_config('test.uid',$1,false)", [ids[p]])
      return (
        await db.query('select public.dropq_social($1,$2) as data', [op, arg])
      ).rows[0].data
    }
    await db.exec('set role anon')
    await assert.rejects(api(0))
    await db.exec('reset role;set role authenticated')
    await assert.rejects(db.query('select * from dq_private.players'))
    const a = await api(0, 'profile', 'Deniz'),
      b = await api(1, 'profile', 'Ada')
    await api(2, 'profile', 'Can')
    await api(0, 'invite', b.code)
    await assert.rejects(api(0, 'accept', b.code))
    await assert.rejects(api(2, 'accept', a.code))
    assert.equal((await api(2)).friends.length, 0)
    await api(1, 'accept', a.code)
    const ticket = 'a'.repeat(22)
    assert.equal((await api(0, 'play', ticket)).friends[0].days, 0)
    assert.equal((await api(1, 'play', ticket)).friends[0].days, 1)
    assert.equal((await api(1, 'play', ticket)).friends[0].days, 1)
    await db.exec(
      "reset role;update dq_private.links set last_day=(now() at time zone 'Asia/Baku')::date-1;set role authenticated",
    )
    await api(0, 'play', 'b'.repeat(22))
    assert.equal((await api(1, 'play', 'b'.repeat(22))).friends[0].days, 2)
    assert.equal((await api(1)).friends[0].matches, 2)
    assert.equal((await api(0)).friends[0].best, 2)
    await api(0, 'play', 'c'.repeat(22))
    await api(1, 'play', 'c'.repeat(22))
    await api(0, 'play', 'c'.repeat(22))
    assert.equal((await api(1)).friends[0].matches, 3)
    assert.equal((await api(2)).friends.length, 0)
    async function pair(p, code, op = 'list', text = '', n = 0) {
      await api(p)
      return (
        await db.query('select public.drop_pair($1,$2,$3,$4) as r', [
          code,
          op,
          text,
          n,
        ])
      ).rows[0].r
    }
    await assert.rejects(pair(2, b.code))
    await pair(0, b.code, 'daily', 'hidden')
    assert.equal((await pair(1, a.code)).items[0].text, null)
    assert.equal((await pair(1, a.code, 'daily', 'also')).both, true)
    await pair(0, b.code, 'letter', 'surprise', 2)
    assert.equal((await pair(1, a.code)).items[0].text, null)
    const memory = (await pair(0, b.code, 'memory', 'hello')).items[0].id
    assert.equal(
      (await pair(0, b.code, 'approve', '', memory)).items[0].ok,
      false,
    )
    assert.equal(
      (await pair(1, a.code, 'approve', '', memory)).items[0].ok,
      true,
    )
    await api(0, 'remove', b.code)
    await assert.rejects(pair(1, a.code))
    assert.equal((await api(1)).friends.length, 0)
  } finally {
    await db.close()
  }
})
