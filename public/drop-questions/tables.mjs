import { getClient } from '/games/shared/net.js'
import { connectRoom, makeCode } from './room.mjs'
import { games, startGame } from './rounds.mjs'
import { cache, save } from './resume.mjs'
import { draw } from './season.mjs'
import { chat, deliver, focusTurn } from './talk.mjs'
const ids = Object.keys(games)
const enc = new TextEncoder()
const digest = async (s) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))
const short = (b) =>
  btoa(String.fromCharCode(...b.slice(0, 16)))
    .replaceAll('/', '_')
    .replaceAll('+', '-')
    .slice(0, 22)
export function makeInvite(game, cap, open) {
  return (open ? 'A' : 'P') + ids.indexOf(game) + cap + '-' + makeCode()
}
export function parseInvite(raw) {
  const code = raw.trim().split('#').pop()
  if (/^[a-zA-Z0-9_-]{22}$/.test(code))
    return { code, game: 'seal', open: false, cap: 2 }
  const m = /^([AP])([0-5])([2-8])-([\w-]{22})$/.exec(code)
  if (!m || Number(m[3]) > games[ids[m[2]]].max) return null
  return { code, open: m[1] === 'A', game: ids[m[2]], cap: Number(m[3]) }
}
export async function directory(render) {
  const client = await getClient()
  const lobby = client.channel('drop:public:v2', {
    config: { presence: { key: makeCode() } },
  })
  let listing = null,
    online = false
  function sync() {
    const rooms = new Map()
    for (const item of Object.values(lobby.presenceState()).flat()) {
      if (typeof item.code !== 'string' || typeof item.nick !== 'string')
        continue
      const info = parseInvite(item.code)
      if (
        info?.open &&
        Number.isInteger(item.count) &&
        item.count >= 1 &&
        item.count < info.cap
      )
        rooms.set(item.code, {
          ...info,
          nick: item.nick.slice(0, 20),
          count: item.count,
        })
    }
    render([...rooms.values()])
  }
  lobby.on('presence', { event: 'sync' }, sync).subscribe((st) => {
    online = st === 'SUBSCRIBED'
    if (online) {
      sync()
      if (listing) lobby.track(listing)
    } else render(null)
  })
  return (item) => {
    if (item && !parseInvite(item.code)?.open) return
    listing = item
    if (online) {
      if (item) lobby.track(item)
      else lobby.untrack()
    }
  }
}
export async function seatRoom(
  { game, open, cap, code },
  host,
  profile,
  { announce, status, wait, begin, seal, denied },
) {
  const peers = [{ ...profile }],
    links = [],
    ready = new Set()
  let started = false,
    action,
    local
  const secret =
    code.length === 22 ? code : short(await digest('drop-pair-' + code))
  const lastSent = []
  function relay(i, data) {
    if (
      typeof data?.text !== 'string' ||
      !data.text.trim() ||
      Date.now() - lastSent[i] < 250
    )
      return
    lastSent[i] = Date.now()
    const note = {
      name: peers[i].nick,
      ...(!open &&
      cap === 2 &&
      typeof data.voice === 'string' &&
      data.voice.length <= 37000 &&
      /^[\w+/=]+$/.test(data.voice)
        ? { voice: data.voice }
        : {}),
      text: data.text.trim().slice(0, 240),
      turn:
        Number.isInteger(data.turn) && data.turn > 0 && data.turn <= 16
          ? data.turn
          : null,
    }
    deliver(note)
    for (const tx of links) if (tx) tx({ note })
  }
  function launch() {
    if (started || peers.length < 2) return
    started = true
    chat((m) => relay(0, m))
    if (open) announce(null)
    const names = peers.map((p) => p.nick)
    const extra = !open && peers.every((p) => p.extra)
    const ticket = (cache.ticket ??= makeCode())
    cache.size = peers.length
    save()
    if (game === 'seal') {
      local = seal(names, extra, links[1], ticket)
      return
    }
    local = begin((msg) => action(0, msg), ticket)
    let selected
    if (game === 'wheel' && profile.topics) {
      selected = [...profile.topics]
      if (extra) selected = [...selected.slice(0, 7), 'Mahrem']
    }
    action = startGame(
      game,
      names,
      extra,
      (i, view) => {
        if (i === 0) {
          focusTurn(view)
          local(view)
        } else links[i]({ view, ticket })
      },
      Math.random,
      selected,
      {
        draw,
        read: cache.round,
        write(data) {
          cache.round = data
          save()
        },
      },
    )
  }
  function showSeats() {
    if (started) return
    if (open) announce({ code, nick: profile.nick, count: peers.length })
    const names = peers.map((p) => p.nick)
    wait(names, peers.length > 1 ? launch : null)
    for (const tx of links) if (tx) tx({ waiting: names })
    if (peers.length === (cache.size || cap)) launch()
  }
  function peerJoined(peer, tx) {
    if (started || peers.length >= cap) {
      tx({ full: true })
      return () => {}
    }
    const i = peers.length
    peers.push(peer)
    links[i] = tx
    showSeats()
    return (msg) => {
      if (!started || !msg || typeof msg !== 'object') return
      if (msg.note) return relay(i, msg.note)
      if (game === 'seal') local(msg)
      else action(i, msg)
    }
  }
  function guestJoined(peer, tx) {
    chat((note) => tx({ note }))
    if (game === 'seal') {
      const play = seal([peer.nick, profile.nick], false, tx)
      return (data) => (data.note ? deliver(data.note) : play(data))
    }
    let render
    function receive(packet) {
      if (packet.note) return deliver(packet.note)
      if (packet.full) return denied()
      if (packet.waiting) return wait(packet.waiting, null)
      if (packet.view) {
        if (!render) render = begin(tx, packet.ticket)
        focusTurn(packet.view)
        cache.lastView = packet
        save()
        render(packet.view)
      }
    }
    if (cache.lastView) receive(cache.lastView)
    return receive
  }
  if (host) showSeats()
  if (cap === 2)
    return connectRoom(
      secret,
      host,
      profile,
      status,
      host ? peerJoined : guestJoined,
    )
  // Only random join identifiers appear in presence. Each player gets a separate encrypted channel.
  const client = await getClient(),
    nonce = (cache.nonce ??= makeCode())
  save()
  const linkKey = async (id) =>
    short(await digest('drop-seat-' + code + ':' + id))
  const lobby = client.channel('drop:join:' + short(await digest(secret)), {
    config: { presence: { key: nonce } },
  })
  if (host)
    for (const key of [...(cache.order || [])]) {
      ready.add(key)
      await connectRoom(await linkKey(key), true, profile, status, peerJoined)
    }
  if (host)
    lobby.on('presence', { event: 'sync' }, () => {
      for (const { id } of Object.values(lobby.presenceState()).flat()) {
        if (
          typeof id !== 'string' ||
          !/^[\w-]{22}$/.test(id) ||
          ready.has(id) ||
          ready.size >= 16
        )
          continue
        ready.add(id)
        linkKey(id)
          .then((key) =>
            connectRoom(key, true, profile, status, (p, t) => {
              if (!started) (cache.order ??= []).push(id)
              return peerJoined(p, t)
            }),
          )
          .catch(() => status('offline'))
      }
    })
  lobby.subscribe((st) => {
    if (st === 'SUBSCRIBED' && !host) lobby.track({ id: nonce })
  })
  if (!host)
    await connectRoom(await linkKey(nonce), false, profile, status, guestJoined)
}
