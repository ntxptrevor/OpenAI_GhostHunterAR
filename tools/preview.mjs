import http from 'node:http'
import https from 'node:https'
import { readFileSync, realpathSync } from 'node:fs'
import { isIPv4 } from 'node:net'
import { X509Certificate } from 'node:crypto'
import { inside, loadAssets, root } from './assets.mjs'

function tlsFile(variable) {
  const path = process.env[variable]
  if (!path) throw new Error('Set ' + variable + ' to a PEM file outside this project.')
  const file = realpathSync(path)
  if (inside(realpathSync(root), file)) throw new Error('Move all TLS files outside the checkout.')
  return readFileSync(file)
}

function start() {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length && args[0] !== '--lan')) throw new Error('Use npm start or npm run lan.')
  const lan = args[0] === '--lan'
  const port = Number(process.env.GHOST_PORT || 4173)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('GHOST_PORT must be 1–65535.')
  const address = lan ? process.env.GHOST_LAN_IP : '127.0.0.1'
  const host = lan ? address : 'localhost'
  let tls
  if (lan) {
    // Bind only the specified private interface. The OS rejects nonlocal addresses.
    if (!isIPv4(address || '') || !/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(address)) {
      throw new Error('Set GHOST_LAN_IP to the private IPv4 address of this computer on your Wi-Fi network.')
    }
    tls = { cert: tlsFile('GHOST_HTTPS_CERT'), key: tlsFile('GHOST_HTTPS_KEY'), minVersion: 'TLSv1.2' }
    if (!new X509Certificate(tls.cert).checkIP(address)) {
      throw new Error('The TLS certificate must include GHOST_LAN_IP as an IP subject alternative name.')
    }
  }

  const files = loadAssets()
  const allowedHosts = new Set([address, host].flatMap(name => {
    const pair = [name + ':' + port]
    if (port === (lan ? 443 : 80)) pair.push(name)
    return pair
  }))
  function serve(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cache-Control', 'no-store')
    if (!allowedHosts.has(req.headers.host?.toLowerCase())) return res.writeHead(403).end()
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    }
    const entry = files.get(req.url.split('?', 1)[0])
    if (!entry) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': entry.type, 'Content-Length': entry.data.length })
    res.end(req.method === 'HEAD' ? undefined : entry.data)
  }
  const server = lan ? https.createServer(tls, serve) : http.createServer(serve)
  server.on('error', error => {
    console.error('Preview failed:', error.code || error.message)
    process.exitCode = 1
  })
  server.listen(port, address, () => {
    console.log('Ghost Scanner ' + (lan ? 'https' : 'http') + '://' + host + ':' + port + '/')
    if (lan) console.log('Anyone able to reach this address can play. Use a trusted LAN and a certificate trusted by the iPhone.')
    console.log('Restart to pick up file changes. Press Ctrl+C to stop.')
  })
}

try { start() } catch (error) {
  console.error('Preview failed:', error.message)
  process.exitCode = 1
}
