// Build captures in the render callback while WebGL's drawing buffer is still valid.
// Only this composited canvas is recorded. No microphone or remote capture service.
const HOLD_MS = 380, MAX_SECONDS = 45, FPS = 24
const clock = seconds => '00:' + String(seconds).padStart(2, '0')
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-')

function output(w, h, video) {
  const longSide = video ? 1280 : 1920
  const scale = Math.min(longSide / Math.max(w, h),
    Math.sqrt((video ? 1050000 : 2100000) / (w * h)))
  const c = document.createElement('canvas')
  c.width = 2 * Math.max(1, Math.round(w * scale / 2))
  c.height = 2 * Math.max(1, Math.round(h * scale / 2))
  const ctx = c.getContext('2d', {alpha: false})
  if (!ctx) throw Error('Could not open the capture canvas.')
  return ctx
}

function composite(ctx, {video, hall, hallX = 0, hallY = 0, mantle, spirit, fx, w, h}) {
  // The caller explicitly passes null in hallway mode. A missing or stalled
  // camera must never silently substitute the training image.
  const training = video === null
  const media = training ? hall : video
  const mw = training ? hall?.naturalWidth : video?.videoWidth
  const mh = training ? hall?.naturalHeight : video?.videoHeight
  if (!mw || !mh || (!training && !(video.readyState >= 2))) throw Error('The view is still loading. Try again.')
  const cw = ctx.canvas.width, ch = ctx.canvas.height
  // Match object-fit: cover and the training hallway's 4% camera overscan.
  const cover = Math.max(w / mw, h / mh) * (video ? 1 : 1.08)
  const dw = mw * cover, dh = mh * cover
  ctx.setTransform(cw / w, 0, 0, ch / h, 0, 0)
  ctx.drawImage(media, (w - dw) / 2 + (video ? 0 : hallX), (h - dh) / 2 + (video ? 0 : hallY), dw, dh)
  if (mantle) ctx.drawImage(mantle, 0, 0, w, h)
  ctx.drawImage(spirit, 0, 0, w, h)
  ctx.drawImage(fx, 0, 0, w, h)
}

function makeRecorder(stream) {
  // Prefer a Camera Roll compatible container, then the browser's supported codecs.
  const formats = ['video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm', '']
  for (const mimeType of formats) {
    if (mimeType && !MediaRecorder.isTypeSupported?.(mimeType)) continue
    try {
      return new MediaRecorder(stream, mimeType ? {mimeType, videoBitsPerSecond: 4500000} : {})
    } catch {}
  }
  throw Error('Video recording is unavailable here. Tap once for a photo.')
}

export class Shutter {
  constructor({button, counter, source, ready, error, enabled}) {
    Object.assign(this, {button, counter, source, ready, error, enabled})
    this.pointer = null
    button.addEventListener('contextmenu', e => e.preventDefault())
    button.addEventListener('pointerdown', e => {
      if (e.button !== 0 || this.pointer !== null || this.busy || !enabled()) return
      e.preventDefault()
      this.pointer = e.pointerId
      try { button.setPointerCapture(e.pointerId) } catch {}
      this.timer = setTimeout(() => {
        if (this.pointer === null || !enabled()) return
        this.begin()
      }, HOLD_MS)
    })
    button.addEventListener('pointerup', e => {
      if (e.pointerId !== this.pointer) return
      clearTimeout(this.timer)
      this.pointer = null
      if (this.session) this.finish()
      else if (!this.busy && enabled()) this.snap()
    })
    const cancel = e => { if (e.pointerId === this.pointer) this.stop() }
    button.addEventListener('pointercancel', cancel)
    button.addEventListener('lostpointercapture', cancel)
    // VoiceOver and keyboard activation can arrive without a preceding pointer.
    button.addEventListener('click', e => {
      if (!e.detail && !this.busy && this.pointer === null && enabled()) this.snap()
    })
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.stop() })
    window.addEventListener('pagehide', () => this.stop())
  }

  snap() {
    this.busy = this.snapshot = true
    this.photoTimeout = setTimeout(() => {
      if (this.snapshot) this.fail('The view is paused. Resume before taking a photo.')
    }, 2000)
  }

  begin() {
    this.busy = true
    let stream
    try {
      const {w, h, video, audio} = this.source()
      const ctx = output(w, h, true)
      if (!ctx.canvas.captureStream || !window.MediaRecorder) {
        throw Error('This browser cannot record the game. Tap once for a photo.')
      }
      stream = ctx.canvas.captureStream(FPS)
      const gameAudio=audio?.audioTrack?.()
      if(gameAudio)stream.addTrack(gameAudio)
      const recorder = makeRecorder(stream)
      const chunks = []
      const s = this.session = {recorder, stream, ctx, video, audio, start: performance.now(), last: -Infinity, frames: 0}
      recorder.ondataavailable = e => { if (e.data?.size) chunks.push(e.data) }
      recorder.onerror = () => {
        if (this.session === s) this.fail('Recording failed. Try a shorter clip or take a photo.')
      }
      recorder.onstop = () => {
        if (this.session !== s) return
        if (!chunks.length || !s.frames) {
          this.fail('The clip was too short. Hold the shutter longer.')
          return
        }
        const type = (chunks[0].type || recorder.mimeType || 'video/mp4').split(';')[0]
        this.reset()
        this.ready(new File(chunks, 'Ghost-' + stamp() + (type.includes('webm') ? '.webm' : '.mp4'), {type}))
      }
      recorder.start()
      this.button.classList.add('rec')
      this.counter.textContent = clock(0)
      this.counter.hidden = false
      s.limit = setTimeout(() => this.finish(), MAX_SECONDS * 1000)
    } catch (e) {
      if (!this.session) { stream?.getTracks().forEach(track => track.stop()); this.source().audio?.endTape?.() }
      this.fail(e.name === 'Error' ? e.message : 'Video could not start. Tap once for a photo.')
    }
  }

  frame() {
    const s = this.session
    if (!this.snapshot && (!s || s.ending)) return
    try {
      if (this.snapshot) {
        this.snapshot = false
        clearTimeout(this.photoTimeout)
        const src = this.source()
        const ctx = output(src.w, src.h, false)
        composite(ctx, src)
        ctx.canvas.toBlob(blob => {
          ctx.canvas.width = ctx.canvas.height = 1
          if (!blob) return this.fail('Photo failed. Try again.')
          this.reset()
          this.ready(new File([blob], 'Ghost-' + stamp() + '.jpg', {type: blob.type}))
        }, 'image/jpeg', .94)
        return
      }
      const now = performance.now()
      if (now - s.last < 1000 / FPS - 1) return
      const src = this.source()
      // Finish with the last good frames if a stream is replaced or interrupted.
      if (src.video !== s.video || (s.frames && s.video && s.video.readyState < 2)) return this.finish()
      // Keep the recording resolution constant if the phone rotates.
      if ((src.w > src.h) !== (s.ctx.canvas.width > s.ctx.canvas.height)) return this.finish()
      composite(s.ctx, src)
      s.stream.getVideoTracks?.()[0]?.requestFrame?.()
      s.last = now
      s.frames++
      const seconds = Math.floor((now - s.start) / 1000)
      if (seconds !== s.seconds) this.counter.textContent = clock(s.seconds = seconds)
      if (seconds >= MAX_SECONDS) this.finish()
    } catch (e) {
      this.fail(e.name === 'Error' ? e.message : 'Could not capture the scene. Please try again.')
    }
  }

  finish() {
    const s = this.session
    if (!s || s.ending) return
    s.ending = true
    clearTimeout(s.limit)
    this.pointer = null
    this.counter.hidden = true
    this.button.classList.remove('rec')
    try {
      if (s.recorder.state !== 'inactive') s.recorder.stop()
      s.timeout = setTimeout(() => {
        if (this.session === s) this.fail('The clip could not be finalized. Try recording a shorter clip.')
      }, 8000)
    } catch { this.fail('The clip could not be finalized. Please try again.') }
  }

  stop() {
    clearTimeout(this.timer)
    this.pointer = null
    if (this.snapshot) this.reset()
    this.finish()
  }

  reset() {
    clearTimeout(this.photoTimeout)
    clearTimeout(this.timer)
    this.pointer = null
    this.snapshot = this.busy = false
    this.counter.hidden = true
    this.button.classList.remove('rec')
    const s = this.session
    this.session = null
    if (!s) return
    clearTimeout(s.limit)
    clearTimeout(s.timeout)
    s.stream.getTracks().forEach(track => track.stop())
    s.audio?.endTape?.()
    s.ctx.canvas.width = s.ctx.canvas.height = 1
  }

  fail(message) {
    this.reset()
    this.error(message)
  }
}
