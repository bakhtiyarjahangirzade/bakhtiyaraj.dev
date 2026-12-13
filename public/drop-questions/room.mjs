import { getClient } from '/games/shared/net.js'
import { cache, save } from './resume.mjs'
const encoder = new TextEncoder()
const encode = (x) =>
  btoa(String.fromCharCode(...new Uint8Array(x)))
    .replaceAll('/', '_')
    .replaceAll('+', '-')
    .replaceAll('=', '')
const decode = (x) =>
  Uint8Array.from(atob(x.replaceAll('_', '/').replaceAll('-', '+')), (c) =>
    c.charCodeAt(0),
  )
export const makeCode = () => encode(crypto.getRandomValues(new Uint8Array(16)))
const aes = (raw) =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])

// The invitation authenticates the handshake. Fresh keys protect the two seats' game stream.
export async function connectRoom(code, host, profile, status, start) {
  const saved = cache.channels[code]
  const id = saved?.id || makeCode(),
    other = host ? 'guest' : 'host',
    role = host ? 'host' : 'guest'
  const invite = await aes(decode(code))
  const channelId = encode(await crypto.subtle.digest('SHA-256', decode(code)))
  const alg = { name: 'ECDH', namedCurve: 'P-256' }
  const pair = await crypto.subtle.generateKey(alg, false, ['deriveKey'])
  const pub = encode(await crypto.subtle.exportKey('raw', pair.publicKey))
  const client = await getClient()
  const ch = client.channel('drop:v1:' + channelId, {
    config: { broadcast: { self: false } },
  })
  let peer = saved?.peer,
    key,
    started = !!saved,
    online = false,
    last = Date.now(),
    seq = saved?.seq || 0,
    next = saved?.next || 1,
    receive
  const pending = new Map(saved?.pending),
    buffer = new Map(saved?.buffer)
  if (saved) key = await aes(decode(saved.raw))
  function checkpoint() {
    const data = cache.channels[code]
    if (!data) return
    Object.assign(data, {
      seq,
      next,
      pending: [...pending],
      buffer: [...buffer],
    })
    save()
  }
  async function post(data, hello = false) {
    if (!online) return
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const body = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      hello ? invite : key,
      encoder.encode(JSON.stringify({ id, role, ...data })),
    )
    if (online)
      await ch.send({
        type: 'broadcast',
        event: 'table',
        payload: { iv: encode(iv), body: encode(body), hello },
      })
  }
  function greet() {
    return post({ pub, to: peer || null }, true)
  }
  function transmit(data) {
    const n = ++seq
    pending.set(n, data)
    checkpoint()
    void post({ n, data })
  }
  async function accept({ payload }) {
    if (
      !payload ||
      typeof payload.body !== 'string' ||
      payload.body.length > 56000
    )
      return
    const { iv, body, hello } = payload
    if (!hello && !key) return
    const clear = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: decode(iv) },
      hello ? invite : key,
      decode(body),
    )
    const msg = JSON.parse(new TextDecoder().decode(clear))
    if (
      msg.role !== other ||
      (peer && peer !== msg.id) ||
      (msg.to && msg.to !== id)
    )
      return
    if (hello) {
      if (!peer) {
        const publicKey = await crypto.subtle.importKey(
          'raw',
          decode(msg.pub),
          alg,
          false,
          [],
        )
        key = await crypto.subtle.deriveKey(
          { name: 'ECDH', public: publicKey },
          pair.privateKey,
          { name: 'AES-GCM', length: 256 },
          true,
          ['encrypt', 'decrypt'],
        )
        peer = msg.id
      }
      if (saved) return
      if (!started || !msg.to) await greet()
      if (!started) await post({ profile })
      return
    }
    last = Date.now()
    if (msg.profile && !started) {
      if (typeof msg.profile.nick !== 'string' || !msg.profile.nick.trim())
        return
      const raw = encode(await crypto.subtle.exportKey('raw', key))
      started = true
      cache.channels[code] = {
        id,
        peer,
        raw,
        profile: {
          nick: msg.profile.nick.slice(0, 20),
          extra: msg.profile.extra === true,
        },
      }
      await post({ profile })
      receive = start(
        {
          nick: msg.profile.nick.slice(0, 20),
          extra: msg.profile.extra === true,
        },
        transmit,
      )
      checkpoint()
    }
    if (!started) return
    status('connected')
    if (msg.ack && pending.delete(msg.ack)) checkpoint()
    if (Number.isSafeInteger(msg.n) && msg.n > 0 && msg.n < next + 32) {
      if (msg.n >= next) buffer.set(msg.n, msg.data)
      while (buffer.has(next)) {
        const data = buffer.get(next)
        buffer.delete(next++)
        receive(data)
      }
      checkpoint()
      await post({ ack: msg.n })
    }
  }
  if (saved) receive = start(saved.profile, transmit)
  let chain = Promise.resolve()
  ch.on('broadcast', { event: 'table' }, (packet) => {
    chain = chain.then(() => accept(packet)).catch(() => {})
  }).subscribe((state) => {
    online = state === 'SUBSCRIBED'
    if (online) {
      if (!started) {
        status('waiting')
        void greet()
      } else void post({ ping: true })
    } else status('offline')
  })
  let tick = 0
  const interval = setInterval(() => {
    if (!started) {
      if (online) void greet()
      return
    }
    if (Date.now() - last > 15500) status('offline')
    if (!online) return
    if (++tick % 3 === 0) void post({ ping: true })
    for (const [n, data] of Array.from(pending).slice(0, 3))
      void post({ n, data })
  }, 1800)
  window.addEventListener(
    'pagehide',
    () => {
      clearInterval(interval)
      client.removeChannel(ch)
    },
    { once: true },
  )
}
