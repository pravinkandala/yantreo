import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { gateway } from 'yantreo/gateway'
import { client } from 'yantreo/client'
import { createHome } from 'yantreo'

const token = randomBytes(32).toString('hex')
const run = () => {}
const home = createHome({ actions: { on: { label: 'On', run } } })

test('rejects ambiguous or weak grants', () => {
  const grant = { token, allow: ['on'] }
  for (const clients of [[], [grant, grant], [{ ...grant, token: 'weak' }], [{ token, allow: ['off'] }]]) {
    assert.throws(() => gateway(home, clients))
  }
  assert.throws(() => client({ token, url: 'http://example.org' }))
})

test('the SDK and gateway enforce action scopes over real HTTP', async t => {
  const write = t.mock.fn()
  const actions = {
    on: { label: 'On', run: write }, off: { label: 'Off', run: write },
    broken: { label: 'Test', run() { throw Error('secret') } }
  }
  const server = gateway(createHome({ actions }), [{ token, allow: ['on', 'broken'] }])
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port
  const sdk = client({ token, url })
  assert.deepEqual(await sdk.catalog(), [{ id: 'on', label: 'On' }, { id: 'broken', label: 'Test' }])
  await assert.rejects(sdk.run('off'), /404/)
  assert.deepEqual(await sdk.run('on'), { ok: true })
  const send = (id, options = {}) => fetch(url + '/v1/actions/' + id, {
    method: 'POST', headers: { Authorization: 'Bearer ' + token }, ...options
  })
  assert.equal((await send('on', { headers: {} })).status, 401)
  assert.equal((await send('on', { body: '{}' })).status, 413)
  assert.equal((await send('on?extra=true')).status, 404)
  const broken = await send('broken')
  assert.equal(broken.status, 502)
  assert.equal(await broken.text(), '')
  assert.equal(write.mock.callCount(), 1)
  for (let i = 0; i < 55; i++) assert.equal((await send('off')).status, 404)
  assert.equal((await send('on')).status, 429)
})
