const key = 'dq.session.3'
let active = false
export let cache = {}
export function save() {
  if (!active) return
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...cache, at: Date.now() }))
  } catch {
    document.getElementById('network').textContent =
      'Oyun açık. Bu sekmede kurtarma alanı yok.'
  }
}
export function clearRoom() {
  active = false
  try {
    sessionStorage.removeItem(key)
  } catch {}
}
export function previous() {
  try {
    const s = JSON.parse(sessionStorage.getItem(key))
    if (
      performance.getEntriesByType('navigation')[0]?.type === 'reload' &&
      s &&
      Date.now() - s.at < 3600000
    )
      return s
  } catch {}
  clearRoom()
}
export function remember(room, host, profile, old) {
  cache = old || {
    room,
    host,
    profile,
    channels: {},
    messages: [],
    history: [],
  }
  active = true
  save()
}
window.addEventListener('pagehide', save)
window.addEventListener('pageshow', (e) => {
  if (e.persisted && active) location.reload()
})
