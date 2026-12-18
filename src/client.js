import { identifier } from './index.js'
import { json, origin } from './http.js'

export function client({ url, token }) {
  const path = origin(url) + '/v1/actions'
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) throw new Error('Invalid token')
  const headers = { Authorization: 'Bearer ' + token }
  return Object.freeze({
    catalog: () => json(path, { headers }),
    run: id => json(path + '/' + identifier(id), { method: 'POST', headers })
  })
}
