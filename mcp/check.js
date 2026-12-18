import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createHome } from '../src/index.js'
import { gateway } from '../src/gateway.js'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { confirmations } from './tools.js'

const path = fileURLToPath(new URL('./server.js', import.meta.url))
const list = 'yantreo_list_actions'
const run = 'yantreo_run_action'

async function connect(t, args, answer, env = {}, mode = 'legacy') {
  const client = new Client({ name: 'yantreo-tests', version: '1.0.0' }, {
    versionNegotiation: { mode },
    capabilities: answer ? { elicitation: { form: {} } } : {}
  })
  if (answer) client.setRequestHandler('elicitation/create', answer)
  const transport = new StdioClientTransport({ command: process.execPath, args: [path, ...args], env })
  t.after(() => client.close())
  await client.connect(transport)
  return client
}

test('stdio advertises only catalog access by default', async t => {
  const client = await connect(t, ['--demo'])
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(tool => tool.name), [list])
  assert.equal(tools[0].annotations.readOnlyHint, true)
  const result = await client.callTool({ name: list, arguments: {} })
  assert.equal(result.structuredContent.demo, true)
  assert.deepEqual(result.structuredContent.actions.map(a => a.writeEnabled), [false, false])
})

test('a host without interactive forms cannot run an enabled action', async t => {
  const client = await connect(t, ['--demo', '--allow', 'studio.on'])
  await client.listTools()
  const result = await client.callTool({ name: run, arguments: { id: 'studio.on' } })
  assert.equal(result.isError, true)
  assert.match(result.content[0].text, /interactive form/)
})

test('modern MCP requests reach the scoped gateway only after explicit consent', async t => {
  const token = randomBytes(32).toString('hex')
  const write = t.mock.fn()
  const home = createHome({ actions: {
    on: { label: 'Desk light on', run: write },
    off: { label: 'Desk light off', run: write },
    hidden: { label: 'Private action', run: write }
  } })
  const server = gateway(home, [{ token, allow: ['on', 'off'] }])
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const env = { YANTREO_URL: 'http://127.0.0.1:' + server.address().port, YANTREO_TOKEN: token }
  const decisions = [
    { action: 'decline' }, { action: 'cancel' },
    { action: 'accept', content: { confirm: false } },
    { action: 'accept', content: { confirm: true } }
  ]
  const client = await connect(t, ['--allow', 'on', '--allow', 'hidden'], request => {
    assert.match(request.params.message, /Desk light on/)
    return decisions.shift()
  }, env, { pin: '2026-07-28' })
  const { tools } = await client.listTools()
  assert.equal(tools.find(tool => tool.name === run).annotations.destructiveHint, true)
  const catalog = await client.callTool({ name: list, arguments: {} })
  assert.deepEqual(catalog.structuredContent.actions.map(a => [a.id, a.writeEnabled]), [['on', true], ['off', false]])
  const call = id => client.callTool({ name: run, arguments: { id } })
  for (const id of ['hidden', 'off', 'on', 'on', 'on']) {
    assert.equal((await call(id)).isError, true)
    assert.equal(write.mock.callCount(), 0)
  }
  const result = await call('on')
  assert.deepEqual(result.structuredContent, { id: 'on', ok: true, demo: false }, JSON.stringify(result))
  assert.equal(write.mock.callCount(), 1)
  assert.equal(decisions.length, 0)

  const invalid = await connect(t, [], null, { ...env, YANTREO_TOKEN: randomBytes(32).toString('hex') })
  await invalid.listTools()
  const error = await invalid.callTool({ name: list, arguments: {} })
  assert.equal(error.isError, true)
  assert.equal(JSON.stringify(error).includes('Desk light'), false)
  assert.equal(JSON.stringify(error).includes(token), false)
})

test('stdio requires interactive confirmation and rejects model-supplied consent', async t => {
  const prompts = []
  const client = await connect(t, ['--demo', '--allow', 'studio.on'], request => {
    prompts.push(request.params.message)
    return { action: 'accept', content: { confirm: true } }
  })
  const call = args => client.callTool({ name: run, arguments: args })
  await client.listTools()
  assert.equal((await call({ id: 'studio.off' })).isError, true)
  assert.equal((await call({ id: 'studio.on', confirm: true })).isError, true)
  assert.equal(prompts.length, 0)
  const result = await call({ id: 'studio.on' })
  assert.deepEqual(result.structuredContent, { demo: true, id: 'studio.on', ok: true }, JSON.stringify(result))
  assert.match(prompts[0], /studio.on/)
})

test('one-time challenges reject replay, substitution, supersession and expiry', () => {
  let clock = 0
  const pending = confirmations(() => clock)
  const first = pending.begin('a', 'A')
  const second = pending.begin('b', 'B')
  assert.throws(() => pending.verify(first))
  assert.equal(pending.consume(second, 'a'), null)
  assert.throws(() => pending.verify(second))
  const third = pending.begin('c', 'C')
  assert.equal(pending.consume(third, 'c').label, 'C')
  assert.equal(pending.consume(third, 'c'), null)
  const fourth = pending.begin('d', 'D')
  clock = 30000
  assert.throws(() => pending.verify(fourth))
})

test('agent passes only enabled IDs to its selector and keeps consent separate', async t => {
  const { openAgent } = await import('./agent.js')
  const prompts = []
  const agent = await openAgent({
    demo: true, allow: ['studio.on'],
    select({ prompt, actions }) {
      assert.deepEqual(actions, [{ id: 'studio.on', label: 'Turn studio lights on' }])
      return JSON.parse(prompt)
    },
    confirm({ message }) {
      prompts.push(message)
      return prompts.length === 2
    }
  })
  t.after(() => agent.close())
  assert.equal((await agent.catalog()).length, 2)
  assert.deepEqual(await agent.ask('{"action":""}'), { status: 'no-match' })
  await assert.rejects(agent.ask('{"action":"studio.off"}'), /Unknown selection/)
  await assert.rejects(agent.ask('{"action":"studio.on","confirm":true}'))
  assert.equal(prompts.length, 0)
  assert.equal((await agent.ask('{"action":"studio.on"}')).status, 'declined')
  assert.deepEqual(await agent.ask('{"action":"studio.on"}'), { status: 'completed', id: 'studio.on', demo: true })
  assert.equal(prompts.length, 2)
  assert.match(prompts[0], /Simulation/)
})

test('Ollama sees only permitted choices and the agent confirms the suggested action', async t => {
  const { ollama } = await import('../src/planner.js')
  const { openAgent } = await import('./agent.js')
  let approvals = 0
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/chat')
    const body = JSON.parse(options.body)
    assert.deepEqual(body.format.properties.action.enum, ['', 'studio.on'])
    assert.equal(body.messages[1].content, 'Light up the room')
    assert.doesNotMatch(options.body, /sensitive-token|studio.off/)
    return Response.json({ message: { content: '{"action":"studio.on"}' } })
  })
  const agent = await openAgent({
    demo: true, token: 'sensitive-token', allow: ['studio.on'], select: ollama('fixture'),
    confirm: ({ id }) => {
      assert.equal(id, 'studio.on')
      approvals++
      return true
    }
  })
  t.after(() => agent.close())
  assert.equal((await agent.ask('Light up the room')).status, 'completed')
  assert.equal(approvals, 1)
})
