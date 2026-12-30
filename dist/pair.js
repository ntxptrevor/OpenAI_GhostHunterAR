import qrcode from './qr/qrcode.js'
import jsQR from './qr/jsQR.js'

const utf8 = new TextEncoder()
qrcode.stringToBytes = text => utf8.encode(text)

// A four-module quiet zone is part of the bitmap, not dependent on the page theme.
export function drawQR(canvas, text) {
  if (typeof text !== 'string' || !text.length) throw Error('Missing pairing code.')
  if (utf8.encode(text).length > 2300) throw Error('This code is too long. Try a shorter code.')
  const code = qrcode(0, 'M')
  code.addData(text, 'Byte')
  code.make()
  const count = code.getModuleCount()
  const cell = Math.ceil(900 / (count + 8))
  canvas.width = canvas.height = (count + 8) * cell
  canvas.style.imageRendering = 'pixelated'
  const ctx = canvas.getContext('2d', {alpha: false})
  if (!ctx) throw Error('Could not draw the pairing code.')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#000'
  for (let y = 0; y < count; y++) {
    for (let x = 0; x < count; x++) {
      if (code.isDark(y, x)) ctx.fillRect((x + 4) * cell, (y + 4) * cell, cell, cell)
    }
  }
}

// Values are opaque data. The caller validates the pairing format and can return
// false (synchronously or asynchronously) to keep scanning for another code.
export async function scanQR(video, onRead, onError, signal) {
  const sample = document.createElement('canvas')
  const ctx = sample.getContext('2d', {willReadFrequently: true})
  const wasMounted = video.isConnected
  let stream, timer, stopped = false, detector, frames = 0

  function stop() {
    if (stopped) return
    stopped = true
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
    window.removeEventListener('pagehide', stop)
    document.removeEventListener('visibilitychange', background)
    stream?.getTracks().forEach(track => track.stop())
    if (stream && video.srcObject === stream) {
      video.pause()
      video.srcObject = null
    }
    sample.width = sample.height = 1
  }
  function fail(message) {
    if (stopped) return
    stop()
    onError(message)
  }
  function background() {
    if (document.hidden) fail('Scanning paused. Reopen the scanner when ready.')
  }
  function cancelled() {
    return stopped || signal?.aborted || (wasMounted && !video.isConnected)
  }
  function readPixels() {
    const vw = video.videoWidth, vh = video.videoHeight
    // Prefer the middle of the frame for dense codes. Also check the entire view.
    const square = Math.min(vw, vh)
    const wide = frames % 4 === 0
    const sw = wide ? vw : square, sh = wide ? vh : square
    const ratio = Math.min(1, (wide ? 1280 : 1024) / Math.max(sw, sh))
    const w = Math.round(sw * ratio), h = Math.round(sh * ratio)
    if (sample.width !== w || sample.height !== h) {
      sample.width = w
      sample.height = h
    }
    ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h)
    const pixels = ctx.getImageData(0, 0, w, h)
    return jsQR(pixels.data, w, h, {inversionAttempts: 'dontInvert'})?.data
  }
  async function scan() {
    if (cancelled()) return stop()
    if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
      frames++
      let value
      if (detector) {
        try { value = (await detector.detect(video))[0]?.rawValue }
        catch { detector = null }
      }
      if (cancelled()) return stop()
      if (!value && (!detector || frames % 3 === 0)) {
        try { value = readPixels() }
        catch { return fail('The camera frame could not be read. Reopen the scanner.') }
      }
      if (value) {
        try { if (await onRead(value) !== false) return stop() }
        catch { return fail('Could not use this code. Try pairing again.') }
      }
    }
    if (!stopped) timer = setTimeout(scan, 135)
  }

  if (cancelled()) return stop
  if (!ctx || !navigator.mediaDevices?.getUserMedia) {
    fail('Open the game in Safari with camera access to scan a code.')
    return stop
  }
  signal?.addEventListener('abort', stop, {once: true})
  window.addEventListener('pagehide', stop)
  document.addEventListener('visibilitychange', background)
  video.muted = true
  video.playsInline = true
  video.setAttribute('playsinline', '')
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1080}}
    })
    if (cancelled()) {
      stream.getTracks().forEach(track => track.stop())
      stop()
      return stop
    }
    stream.getVideoTracks()[0]?.addEventListener('ended', () => fail('Camera stopped. Reopen the scanner.'), {once: true})
    video.srcObject = stream
    await video.play()
    if (cancelled()) { stop(); return stop }
    if ('BarcodeDetector' in window) {
      try { detector = new window.BarcodeDetector({formats: ['qr_code']}) } catch {}
    }
    timer = setTimeout(scan, 0)
  } catch (e) {
    fail(e.name === 'NotAllowedError'
      ? 'Allow camera access for this site, then reopen the scanner.'
      : 'Camera unavailable. Close other camera views and try again.')
  }
  return stop
}
