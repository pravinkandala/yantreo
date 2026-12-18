import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHome } from 'yantreo'
import { planner } from 'yantreo/planner'
import { studio } from '../examples/studio.js'

test('a reviewed studio request reaches only the configured light', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json([]))
  assert.throws(() => studio(true, {}))
  const home = createHome({ actions: studio(true, {
    HA_URL: 'https://hub.example', HA_TOKEN: 'fixture', HA_LIGHT: 'light.lamp'
  }) })
  const propose = planner(home, { select: () => ({ action: 'studio.on' }), allow: ['studio.on'] })
  const proposal = await propose('Light up my workout area')
  assert.equal(fetch.mock.callCount(), 0)
  await proposal.approve()
  assert.equal(fetch.mock.callCount(), 1)
  const [url, options] = fetch.mock.calls[0].arguments
  assert.equal(url, 'https://hub.example/api/services/light/turn_on')
  assert.equal(JSON.parse(options.body).entity_id, 'light.lamp')
})
