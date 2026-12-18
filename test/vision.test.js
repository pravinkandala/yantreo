import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sampleViews, kneeBend, squatCounter } from 'yantreo/vision'
import { workout } from '../examples/workout.js'

function pose(bent) {
  const points = []
  points[23] = { x: bent ? 0.2 : 0.5, y: bent ? 0.5 : 0.1, visibility: 1 }
  points[25] = { x: 0.5, y: 0.5, visibility: 1 }
  points[27] = { x: 0.5, y: 0.9, visibility: 1 }
  return points
}

test('angle requires visible nondegenerate joints', () => {
  assert.equal(kneeBend(pose(true), 800, 600).angle, 90)
  assert.equal(kneeBend(pose(false), 800, 600).angle, 180)
  const poor = pose(true)
  poor[25].visibility = 0.3
  assert.equal(kneeBend(poor, 800, 600), null)
  assert.equal(kneeBend([], 800, 600), null)
})

test('different cameras and stale samples cannot complete one rep', async () => {
  const update = squatCounter()
  const read = (id, bent, time) => update([{ id, observation: kneeBend(pose(bent), 640, 480) }], time)
  read('a', false, 0)
  read('a', true, 200)
  assert.equal(read('b', false, 500).reps, 0)
  read('b', true, 900)
  assert.equal(read('b', false, 2500).reps, 0)
  assert.equal(update([], 2600).phase, 'waiting')
  await assert.rejects(sampleViews({}, () => null))
})

test('workout tolerates a missing camera and releases every frame', async t => {
  const close = t.mock.fn()
  globalThis.createImageBitmap = async () => ({ width: 800, height: 600, close })
  t.after(() => { delete globalThis.createImageBitmap })
  let bent = false
  const sample = workout({ front() { throw Error() }, side: () => 'frame' },
    { side: { detect: () => ({ landmarks: [pose(bent)] }) } }, 1)
  await sample()
  bent = true
  await sample()
  bent = false
  const result = await sample()
  assert.equal(result.reps, 1)
  assert.match(result.suggestion, /break/)
  assert.equal(close.mock.callCount(), 3)
})
