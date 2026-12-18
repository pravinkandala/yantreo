import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

function replay(input) {
  const script = fileURLToPath(new URL('../examples/replay.js', import.meta.url))
  return spawnSync(process.execPath, [script], { input, encoding: 'utf8' })
}

test('the offline replay respects freshness and exact cooldown boundaries', () => {
  const run = replay(readFileSync(new URL('../examples/events.ndjson', import.meta.url)))
  assert.equal(run.status, 0, run.stderr)
  const events = run.stdout.trim().split('\n').map(line => JSON.parse(line))
  assert.deepEqual(events.filter(e => e.outcomes.length).map(e => e.ms), [10, 10010])
})

test('replay rejects a clock moving backwards', () => {
  const run = replay('{"ms":1,"source":"a","value":0}\n{"ms":0,"source":"a","value":0}')
  assert.notEqual(run.status, 0)
  assert.match(run.stderr, /nondecreasing/)
})
