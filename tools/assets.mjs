// One explicit list for offline verification and serving. Unlisted files are private.
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { join, relative, isAbsolute, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../', import.meta.url))
const original = `
  index.html style.css scan.css
  arena.js capture.js controls.js duo.js duofx.js effects.js float.js game.js
  gear.js haunt.js hud.js hunt.js link.js mantle.js optical.js pair.js radar.js
  room.js scan.js sensors.js sound.js specter.js splash.js stream.js survey.js tracking.js xr.js
  cover.webp hall.webp iron.webp pack.webp rod.webp grit.png touch.png mark.svg
  diadem.bin wailer.bin warden.bin
  audio/charge.mp3 audio/warrior.mp3 audio/dragon.mp3 audio/low.mp3
  barlow-condensed.woff bebas-neue.woff dm-mono.woff inter.woff
  barlow-condensed-license.txt bebas-neue-license.txt dm-mono-license.txt inter-license.txt
  qr/NOTICE.txt qr/jsQR-LICENSE.txt qr/qrcode-generator-LICENSE.txt qr/jsQR.js qr/qrcode.js
  vision/Apache-2.0 vision/NOTICE.txt vision/pose.task vision/vision_bundle.mjs
  vision/vision_wasm_internal.js vision/vision_wasm_internal.wasm
  vision/vision_wasm_nosimd_internal.js vision/vision_wasm_nosimd_internal.wasm
`.trim().split(/\s+/)
const names = [...original, 'roster.js','creatures.js','sculpt.js','bestiary.css','trap.js','level.js','solo-level.js','mandonlax.webp','ratchet-maw.webp','midboss.js','midfx.js','shell.js']
// The variant runner writes this list only in its temporary working copy.
try {
  const additions = JSON.parse(readFileSync(new URL('./extra.json', import.meta.url), 'utf8'))
  if (!Array.isArray(additions) || additions.some(name => !/^[-\w]+\.(js|css|webp|bin|mp3|html)$/.test(name))) throw Error('Invalid variant asset list')
  names.splice(0,names.length,...original,...additions)
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}
const types = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.svg':'image/svg+xml', '.webp':'image/webp', '.png':'image/png',
  '.woff':'font/woff', '.wasm':'application/wasm', '.mp3':'audio/mpeg',
  '.bin':'application/octet-stream', '.task':'application/octet-stream'
}

export function inside(parent, file) {
  const rel = relative(parent, file)
  return !isAbsolute(rel) && !/^\.\.(?:[\\/]|$)/.test(rel)
}

function check(name, data, ext) {
  function expect(test, reason) {
    if (!test) throw new Error(name + ' — ' + reason)
  }
  expect(data.length > 0, 'empty file')
  const header = data.toString('latin1', 0, 32)
  expect(!header.startsWith('version https://git-lfs.'), 'Git LFS placeholder')
  if (ext === '.bin') {
    expect(data.length >= 8, 'missing mesh header')
    const v = data.readUInt32LE(0), i = data.readUInt32LE(4)
    expect(v > 0 && v <= 65536 && i > 0 && i % 3 === 0 && data.length === 8 + 28*v + 2*i,
      'invalid mesh counts or file length')
    for (let offset = 8 + 28*v; offset < data.length; offset += 2) {
      expect(data.readUInt16LE(offset) < v, 'mesh index outside vertex array')
    }
  }
  if (ext === '.wasm') expect(data.length > 1000000 && WebAssembly.validate(data), 'invalid WebAssembly')
  if (ext === '.task') expect(data.length > 1000000 && header.includes('PK\x03\x04'), 'missing pose model')
  if (ext === '.woff') expect(header.startsWith('wOFF') && data.readUInt32BE(8) === data.length, 'invalid font')
  if (ext === '.webp') expect(header.startsWith('RIFF') && header.slice(8,12) === 'WEBP' &&
    data.readUInt32LE(4) + 8 === data.length, 'invalid WebP image')
  if (ext === '.png') expect(header.startsWith('\x89PNG\r\n\x1a\n'), 'invalid PNG')
  if (ext === '.mp3') expect(data.length > 10000 &&
    (header.startsWith('ID3') || data[0] === 255 && (data[1] & 224) === 224), 'invalid audio')
  if (name === 'index.html') expect(data.includes('game.js') && data.includes('style.css'), 'entry points missing')
}

// Read a bounded public snapshot once. No request URL is ever used in a filesystem operation.
export function loadAssets(project = root) {
  const dir = join(realpathSync(project), 'dist')
  if (!lstatSync(dir).isDirectory()) throw new Error('Expected a real dist directory')
  const files = new Map()
  for (const name of names) {
    const file = join(dir, name)
    if (!inside(dir, realpathSync(file)) || !lstatSync(file).isFile()) throw new Error('Unsafe asset: ' + name)
    const ext = extname(name)
    const data = readFileSync(file)
    check(name, data, ext)
    files.set('/' + name, { type: types[ext] || 'text/plain; charset=utf-8', data })
  }
  files.set('/', files.get('/index.html'))
  return files
}
