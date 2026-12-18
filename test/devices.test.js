import { test } from 'node:test'
import assert from 'node:assert/strict'
import { homeAssistant } from 'yantreo/home-assistant'
import { scanTag, bluetoothCharacteristic } from 'yantreo/radios'

const config = { url: 'https://hub.example', token: 'fixture', entities: ['light.gym', 'camera.mat', 'lock.door'] }
test('rejects insecure origins, paths, non-power domains and unknown devices', async () => {
  for (const url of ['http://hub.local', 'https://user@hub.local', 'https://hub.local/a']) {
    assert.throws(() => homeAssistant({ ...config, url }))
  }
  const hub = homeAssistant(config)
  assert.throws(() => hub.power('light.hall', true))
  assert.throws(() => hub.power('lock.door', true))
  await assert.rejects(hub.snapshot('camera.unknown'))
  await assert.rejects(hub.state('../secrets'))
})

test('sends constrained service calls and reads states and images', async t => {
  const hub = homeAssistant(config)
  const mock = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.redirect, 'error')
    assert.equal(options.headers.Authorization, 'Bearer fixture')
    if (url.endsWith('/states/light.gym')) return Response.json({ state: 'on' })
    if (url.endsWith('/camera_proxy/camera.mat')) return new Response('frame', { headers: { 'Content-Type': 'image/jpeg' } })
    assert.equal(url, 'https://hub.example/api/services/light/turn_off')
    assert.deepEqual(JSON.parse(options.body), { entity_id: 'light.gym' })
    return Response.json([])
  })
  await hub.power('light.gym', false)()
  assert.equal(await hub.state('light.gym'), 'on')
  assert.equal((await hub.snapshot('camera.mat')).size, 5)
  mock.mock.mockImplementation(async () => new Response('x'.repeat(65537)))
  await assert.rejects(hub.state('light.gym'), /too large/)
})

test('NFC filters tag content and stops on abort', async t => {
  class Reader extends EventTarget { async scan() {} }
  const reader = new Reader()
  globalThis.NDEFReader = class { constructor() { return reader } }
  t.after(() => { delete globalThis.NDEFReader })
  const stop = new AbortController()
  let taps = 0
  await scanTag('mat', () => taps++, stop.signal)
  function tap(value) {
    const record = { recordType: 'text', encoding: 'utf-8', data: new TextEncoder().encode(value) }
    reader.dispatchEvent(Object.assign(new Event('reading'), { message: { records: [record] } }))
  }
  tap('desk')
  tap('mat')
  stop.abort()
  tap('mat')
  assert.equal(taps, 1)
})

test('BLE disconnects if service lookup fails', async t => {
  const disconnect = t.mock.fn()
  const server = { disconnect, async getPrimaryService() { throw Error('missing') } }
  navigator.bluetooth = { requestDevice: async () => ({ gatt: { connect: async () => server } }) }
  t.after(() => { delete navigator.bluetooth })
  await assert.rejects(bluetoothCharacteristic(1, 2), /missing/)
  assert.equal(disconnect.mock.callCount(), 1)
})
