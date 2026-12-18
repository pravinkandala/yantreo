import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHome } from 'yantreo'

function fixture(run = () => {}) {
  return Object.fromEntries(['on', 'off', 'dim', 'fan'].map(id => [id, {
    label: id, resource: id === 'fan' ? 'fan' : 'lamp', run: () => run(id)
  }]))
}

function vote(id, then, priority = 0) {
  return { id, then, when: { source: id, value: true }, priority }
}

test('one batch has one sensor snapshot, including guards listed after their trigger', async t => {
  let now = 0
  const run = t.mock.fn()
  const rules = [
    { ...vote('motion', 'on', 20), cooldownMs: 50,
      all: [{ source: 'lux', op: 'lt', value: 40, maxAgeMs: 100 }] },
    vote('peak', 'off', 10)
  ]
  const home = createHome({ actions: fixture(run), rules, clock: () => now })
  const batch = { motion: true, peak: true, lux: 12 }
  const plan = home.preview(batch)
  assert.equal(plan.decisions[0].action, 'on')
  assert.equal(run.mock.callCount(), 0)
  assert.equal(home.preview({ motion: true }).skipped[0].reason, 'missing')
  assert.throws(() => home.preview({}))
  await assert.rejects(home.emitBatch({ lux: 1, bad: Infinity }))
  assert.equal(home.preview({ motion: true }).skipped[0].reason, 'missing')
  const { outcomes, ...report } = await home.emitBatch(batch)
  assert.deepEqual(report, plan)
  assert.equal(outcomes[0].action, 'on')
  assert.equal(home.preview({ ...batch, lux: 50 }).skipped[0].reason, 'condition')
  assert.equal((await home.emitBatch(batch)).decisions[0].status, 'cooldown')
  assert.equal(run.mock.callCount(), 1)
  now = 50
  assert.equal(home.preview({ motion: true }).decisions[0].status, 'ready')
  now = 101
  assert.equal(home.preview({ motion: true }).skipped[0].reason, 'stale')
})

test('a tie suppresses only its resource, without consuming the tied rules', async () => {
  const sent = []
  const home = createHome({ actions: fixture(id => sent.push(id)), rules: [
    { ...vote('a', 'on'), cooldownMs: 60000 }, vote('b', 'off'), vote('c', 'fan')
  ] })
  const result = await home.emitBatch({ a: true, b: true, c: true })
  assert.deepEqual(sent, ['fan'])
  assert.equal(result.decisions[0].status, 'conflict')
  assert.equal(result.decisions[0].action, null)
  await home.emit('a', true)
  assert.deepEqual(sent, ['fan', 'on'])
})

test('resource locks cover direct commands and reentrant callbacks', async () => {
  let nested
  const actions = fixture()
  actions.fan.run = () => { nested = home.emitBatch({ b: true }) }
  const home = createHome({ actions, rules: [vote('a', 'on'), vote('b', 'off'), vote('c', 'fan')] })
  const first = home.emitBatch({ c: true, a: true })
  await assert.rejects(home.run('off'), /busy/)
  await first
  assert.equal((await nested).decisions[0].status, 'busy')
  await home.run('off')
})

test('configuration validates priorities and resource names', () => {
  for (const n of [-1, 1001, 0.1, '1', null]) {
    assert.throws(() => createHome({ actions: fixture(), rules: [vote('r', 'on', n)] }))
  }
  const actions = fixture()
  actions.on.resource = 'bad/path'
  assert.throws(() => createHome({ actions }))
})

test('all 729 three-rule combinations agree with a reference election in either order', () => {
  const choices = ['on', 'off', 'dim'].flatMap(action => [0, 1, 2].map(priority => ({ action, priority })))
  for (const a of choices) for (const b of choices) for (const c of choices) {
    const votes = [a, b, c]
    const high = Math.max(...votes.map(v => v.priority))
    const leaders = new Set(votes.filter(v => v.priority === high).map(v => v.action))
    const expected = leaders.size === 1 ? [...leaders][0] : null
    const rules = votes.map((v, i) => vote('r' + i, v.action, v.priority))
    for (const order of [rules, [...rules].reverse()]) {
      const home = createHome({ actions: fixture(), rules: order })
      const readings = Object.fromEntries(order.map(r => [r.id, true]))
      const { decisions } = home.preview(readings)
      assert.equal(decisions.length, 1)
      assert.equal(decisions[0].action, expected)
      assert.equal(decisions[0].status, expected ? 'ready' : 'conflict')
    }
  }
})
