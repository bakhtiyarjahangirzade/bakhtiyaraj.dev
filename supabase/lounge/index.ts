import { create, apply, view } from './engine.mjs'
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'content-type, apikey, authorization, x-client-info',
  'Cache-Control': 'no-store',
}
const reply = (obj, status = 200) => Response.json(obj, { status, headers })
async function hash(v) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(v),
  )
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers })
  if (req.method !== 'POST') return reply({}, 405)
  try {
    const raw = await req.text()
    if (raw.length > 9000) return reply({}, 413)
    const { id, key, cmd, rev } = JSON.parse(raw)
    if (
      ![id, key].every(
        (x) => typeof x === 'string' && /^[\w-]{32,64}$/.test(x),
      ) ||
      !cmd ||
      typeof cmd.type !== 'string'
    )
      return reply({}, 400)
    const k = await hash('room' + id),
      secret = await hash('seat' + key)
    const source_hash = await hash(
      'night' + (req.headers.get('x-forwarded-for') || '').split(',')[0],
    )
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    async function store(version, payload = null) {
      const res = await fetch(
        Deno.env.get('SUPABASE_URL') + '/rest/v1/rpc/dq_store',
        {
          method: 'POST',
          headers: {
            apikey: service,
            authorization: 'Bearer ' + service,
            'content-type': 'application/json',
          },
          body: JSON.stringify({ k, rev: version, payload, source_hash }),
        },
      )
      if (!res.ok) throw Error('db')
      return res.json()
    }
    let r = await store(-1)
    if (r?.busy) return reply({}, 429)
    if (!r && cmd.type === 'create') {
      const data = create(cmd)
      r = await store(0, { keys: [secret], data })
    }
    if (!r || r.busy) return reply({}, r?.busy ? 429 : 404)
    const { keys, data } = r.body
    let seat = keys.indexOf(secret)
    const result = () =>
      reply({ rev: r.rev, expires: r.expires, seat, state: view(data, seat) })
    if (seat < 0) {
      if (keys.length !== 1 || cmd.type !== 'join') return reply({}, 403)
      seat = 1
      apply(data, seat, cmd)
      keys.push(secret)
    } else {
      if (['create', 'join', 'sync'].includes(cmd.type)) return result()
      if (rev !== r.rev) {
        const same =
          cmd.round === data.round &&
          cmd.turn === data.turn &&
          cmd.phase === data.phase
        if (
          !same ||
          ![
            'lock',
            'bid',
            'duel',
            'prepare',
            'letter',
            'both',
            'mirror',
            'answer',
            'change',
            'chat',
          ].includes(cmd.type)
        )
          return result()
      }
      if (cmd.type === 'delete') {
        if (!(await store(rev))) return reply({}, 409)
        return reply({ deleted: true })
      }
      apply(data, seat, cmd)
    }
    r = await store(r.rev, { keys, data })
    if (!r) return reply({}, 409)
    return result()
  } catch (e) {
    return reply(
      { error: e.message === 'db' ? 'storage' : 'invalid' },
      e.message === 'db' ? 503 : 400,
    )
  }
})
