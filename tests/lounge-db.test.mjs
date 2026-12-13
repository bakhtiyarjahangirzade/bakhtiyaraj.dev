import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import fs from 'node:fs/promises'
test('private lounge write conflict, expiry and grants', async () => {
  const db = new PGlite()
  try {
    await db.exec(
      'create schema dq_private;create role anon;create role authenticated;create role service_role;',
    )
    const sql = await fs.readFile(
      new URL('../supabase/lounge.sql', import.meta.url),
      'utf8',
    )
    await db.exec(sql.split('select cron.schedule')[0])
    const rpc = async (rev, payload = null) =>
      (
        await db.query("select public.dq_store('a',$1,$2,'ip') as r", [
          rev,
          payload,
        ])
      ).rows[0].r
    await db.exec('set role anon')
    await assert.rejects(rpc(-1))
    await db.exec('set role authenticated')
    await assert.rejects(rpc(-1))
    await db.exec('set role service_role')
    assert.equal((await rpc(0, { one: 1 })).rev, 1)
    assert.equal((await rpc(1, { two: 2 })).rev, 2)
    assert.equal(await rpc(1, { stale: 3 }), null)
    assert.deepEqual((await rpc(-1)).body, { two: 2 })
    await db.exec(
      "reset role;update dq_private.lounges set expires=now()-interval '1 second'",
    )
    assert.equal(await rpc(-1), null)
  } finally {
    await db.close()
  }
})
