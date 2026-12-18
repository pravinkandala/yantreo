import { createHash, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { checkKeys, identifier } from './index.js'

function digest(value) {
  return createHash('sha256').update(value).digest()
}

export function gateway(home, clients) {
  const catalog = home.catalog()
  const hashes = new Set()
  if (!clients.length) throw new Error('Expected a client')
  const grants = clients.map(client => {
    checkKeys(client, ['token', 'allow'])
    const { token, allow } = client
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || hashes.has(token)) {
      throw new Error('Expected distinct 32-byte hex tokens')
    }
    hashes.add(token)
    if (!Array.isArray(allow) || !allow.length ||
        allow.some(id => !catalog.some(action => action.id === identifier(id)))) {
      throw new Error('Invalid grant')
    }
    return { key: digest('Bearer ' + token), actions: catalog.filter(a => allow.includes(a.id)), times: [] }
  })

  const server = createServer({
    requestTimeout: 10000, headersTimeout: 5000, maxHeaderSize: 8192,
    connectionsCheckingInterval: 2000
  }, async (req, res) => {
    function send(status, body) {
      res.writeHead(status, {
        'Content-Type': 'application/json', 'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff', 'Connection': 'close'
      })
      res.end(JSON.stringify(body))
    }

    if (req.headers['transfer-encoding'] || (req.headers['content-length'] ?? '0') !== '0') {
      return send(413)
    }
    const key = digest(req.headers.authorization ?? '')
    const grant = grants.find(item => timingSafeEqual(item.key, key))
    if (!grant) return send(401)
    const now = performance.now()
    grant.times = grant.times.filter(t => now - t < 60000)
    if (grant.times.length >= 60) return send(429)
    grant.times.push(now)

    if (req.method === 'GET' && req.url === '/v1/actions') return send(200, grant.actions)
    if (req.method !== 'POST') return send(404)
    const choice = grant.actions.find(item => req.url === '/v1/actions/' + item.id)
    if (!choice) return send(404)
    try {
      await home.run(choice.id)
      send(200, { ok: true })
    } catch {
      send(502)
    }
  })
  server.maxConnections = 64
  return server
}
