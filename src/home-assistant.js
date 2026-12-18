import { origin, request, json } from './http.js'

function domainOf(id) {
  if (typeof id !== 'string' || !/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(id)) {
    throw new Error('Invalid entity')
  }
  return id.split('.')[0]
}

export function homeAssistant({ url, token, entities }) {
  const api = origin(url) + '/api/'
  if (typeof token !== 'string' || !token.trim()) throw new Error('Missing Home Assistant token')
  const headers = { Authorization: 'Bearer ' + token }
  const allowed = new Map(entities.map(id => [id, domainOf(id)]))

  function power(id, on) {
    const domain = allowed.get(id)
    if (!['light', 'switch', 'fan'].includes(domain) || typeof on !== 'boolean') {
      throw new Error('Power control denied')
    }
    const service = on ? 'turn_on' : 'turn_off'
    return async () => {
      await request(api + 'services/' + domain + '/' + service, {
        method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity_id: id })
      }, 1024 * 1024)
    }
  }

  async function state(id) {
    if (!allowed.has(id)) throw new Error('State access denied')
    return (await json(api + 'states/' + id, { headers })).state
  }

  async function snapshot(id) {
    if (allowed.get(id) !== 'camera') throw new Error('Camera access denied')
    const frame = await request(api + 'camera_proxy/' + id, { headers }, 5 * 1024 * 1024)
    if (!/^image\/(jpeg|png|webp)$/.test(frame.type)) throw new Error('Unsupported snapshot')
    return frame
  }

  return Object.freeze({ power, state, snapshot })
}
