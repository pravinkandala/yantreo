import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHome } from 'yantreo'

const rule = { id: 'motion', when: { source: 'motion', value: true }, then: 'on' }
const actions = { on: { label: 'Lights on', run() {} } }

test('missing, stale and wrong-type readings fail closed', async () => {
  let now = 0
  const all = [{ source: 'lux', op: 'lt', value: 20, maxAgeMs: 500 }]
  const home = createHome({ actions, rules: [{ ...rule, all, cooldownMs: 50 }], clock: () => now })
  const fire = async () => (await home.emit('motion', true)).length
  assert.equal(await fire(), 0)
  await home.emit('lux', '10')
  assert.equal(await fire(), 0)
  await home.emit('lux', 10)
  assert.equal(await fire(), 1)
  assert.equal(await fire(), 0)
  now = 50
  assert.equal(await fire(), 1)
  now = 501
  assert.equal(await fire(), 0)
})

test('overlapping rules deduplicate writes and reserve cooldown synchronously', async () => {
  const rules = ['first', 'second'].map(id => ({ ...rule, id, cooldownMs: 2000 }))
  const home = createHome({ actions, rules })
  const first = home.emit('motion', true)
  assert.deepEqual(await home.emit('motion', true), [])
  assert.deepEqual(await first, [{ action: 'on', rules: ['first', 'second'], ok: true }])
})

test('configuration typos and unregistered actions cannot run', async () => {
  for (const bad of [{ then: 'constructor' }, { cooldown: 10 }, { all: [rule.when] }, { when: { ...rule.when, op: 'toString' } }]) {
    assert.throws(() => createHome({ actions, rules: [{ ...rule, ...bad }] }))
  }
  const home = createHome({ actions })
  await assert.rejects(home.run('toString'))
  await assert.rejects(home.emit('motion', NaN))
})

test('a failed action clears its lock and hides adapter errors from events', async () => {
  const home = createHome({ actions: { on: { label: 'Lights', run() { throw Error('private') } } }, rules: [rule] })
  assert.deepEqual(await home.emit('motion', true), [{ action: 'on', rules: ['motion'], ok: false }])
  await assert.rejects(home.run('on'), /private/)
})
