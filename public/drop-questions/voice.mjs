export function voiceBox(box, send) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return
  const btn = document.createElement('button')
  btn.type = 'button'
  btn.textContent = 'Sesli not · 6 sn'
  box.append(btn)
  let clip,
    cancelled = false,
    stop
  box.addEventListener('close', () => {
    cancelled = true
    stop?.()
    clip = null
    btn.textContent = 'Sesli not · 6 sn'
  })
  btn.onclick = async () => {
    if (clip) {
      send(clip)
      clip = null
      btn.textContent = 'Sesli not · 6 sn'
      return
    }
    if (stop) {
      stop()
      return
    }
    cancelled = false
    btn.disabled = true
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const release = () => stream.getTracks().forEach((x) => x.stop())
      if (cancelled) return release()
      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 24000 })
      const parts = []
      recorder.ondataavailable = (e) => parts.push(e.data)
      stop = () => {
        if (recorder.state === 'recording') recorder.stop()
        release()
        stop = null
      }
      recorder.onstop = async () => {
        release()
        if (cancelled) return
        const buf = await new Blob(parts).arrayBuffer()
        if (buf.byteLength > 27500 || buf.byteLength < 64) {
          btn.textContent = 'Daha kısa kaydet'
          return
        }
        clip = btoa(String.fromCharCode(...new Uint8Array(buf)))
        btn.textContent = 'Sesli notu gönder'
      }
      recorder.start()
      btn.textContent = 'Kaydı bitir'
      const finish = stop
      setTimeout(() => {
        if (stop === finish) finish()
      }, 6000)
    } catch {
      stream?.getTracks().forEach((x) => x.stop())
      btn.textContent = 'Mikrofon kullanılamadı'
    } finally {
      btn.disabled = false
    }
  }
}
export function audioButton(row, data) {
  const b = document.createElement('button')
  b.textContent = '▶ Dinle'
  row.append(b)
  b.onclick = async () => {
    const context = new AudioContext()
    try {
      await context.resume()
      const buffer = await context.decodeAudioData(
        Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer,
      )
      const src = context.createBufferSource()
      src.buffer = buffer
      src.connect(context.destination)
      src.onended = () => {
        b.disabled = false
        context.close()
      }
      b.disabled = true
      src.start(0, 0, 7)
    } catch {
      b.textContent = 'Bu biçim desteklenmiyor'
      context.close()
    }
  }
}
