import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHome } from 'yantreo'
import { ollama, planner } from 'yantreo/planner'

test('only a reviewed, unexpired selection can execute once', async t => {
  const run = t.mock.fn()
  const home = createHome({ actions: { on: { label: 'Lights', run }, private: { label: 'Private', run } } })
  let now = 0
  const propose = planner(home, {
    select: ({ actions, prompt }) => {
      assert.deepEqual(actions, [{ id: 'on', label: 'Lights' }])
      return JSON.parse(prompt)
    }, allow: ['on'], clock: () => now
  })
  for (const result of [{ action: 'private' }, { action: 'on', url: 'unsafe' }, {}, null]) {
    await assert.rejects(propose(JSON.stringify(result)))
  }
  assert.equal(await propose('{"action":""}'), null)
  const expired = await propose('{"action":"on"}')
  now = 30000
  await assert.rejects(expired.approve())
  const valid = await propose('{"action":"on"}')
  assert.equal(run.mock.callCount(), 0)
  await valid.approve()
  await assert.rejects(valid.approve())
  assert.equal(run.mock.callCount(), 1)
})

test('Ollama receives only the selection schema and prompt on loopback', async t => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/chat')
    assert.deepEqual(JSON.parse(options.body).format.properties.action.enum, ['', 'on'])
    return Response.json({ message: { content: '{"action":"on"}' } })
  })
  assert.deepEqual(await ollama('demo')({ actions: [{ id: 'on', label: 'On' }], prompt: 'light' }), { action: 'on' })
})
