// Each camera supplies a frame and its own estimator. Keep model state per view.
export async function sampleViews(views, estimate) {
  const entries = Object.entries(views)
  if (entries.length < 1 || entries.length > 8) throw new Error('Expected 1–8 views')
  return Promise.all(entries.map(async ([id, capture]) => {
    try {
      const frame = await capture()
      return { id, observation: await estimate(frame, id) }
    } catch {
      return { id, unavailable: true }
    }
  }))
}

function jointAngle(hip, knee, ankle) {
  const angle = p => Math.atan2(p.y - knee.y, p.x - knee.x)
  return Math.acos(Math.cos(angle(hip) - angle(ankle))) * 180 / Math.PI
}

// MediaPipe landmark indices, in pixel coordinates corrected for frame aspect ratio.
export function kneeBend(landmarks, width, height) {
  if (![width, height].every(n => Number.isFinite(n) && n > 0)) return null
  let best = null
  for (const side of [0, 1]) {
    const points = [23, 25, 27].map(i => landmarks?.[i + side])
    if (!points.every(p => p && [p.x, p.y, p.visibility].every(Number.isFinite) &&
        p.visibility >= 0.7 && p.visibility <= 1)) continue
    const [hip, knee, ankle] = points.map(p => ({ x: p.x * width, y: p.y * height }))
    if ([hip, ankle].some(p => Math.hypot(p.x - knee.x, p.y - knee.y) < 2)) continue
    const confidence = Math.min(...points.map(p => p.visibility))
    if (!best || best.confidence < confidence) {
      best = { angle: jointAngle(hip, knee, ankle), confidence, side: side ? 'right' : 'left' }
    }
  }
  return best
}

export function squatCounter() {
  let reps = 0
  let phase = 'waiting'
  let last = -Infinity
  let active = ''
  let sideOfLast
  return function update(views, time = performance.now()) {
    if (!Number.isFinite(time) || time < last) throw new Error('Invalid sample time')
    const candidates = views.filter(({ observation: o }) => o && Number.isFinite(o.angle) &&
      o.angle >= 0 && o.angle <= 180 && o.confidence >= 0.7 && o.confidence <= 1)
    const current = candidates.find(v => v.id === active && v.observation.side === sideOfLast)
      ?? candidates.sort((a, b) => b.observation.confidence - a.observation.confidence)[0]
    if (!current) {
      phase = 'waiting'
      return { reps, phase, cue: 'Keep hip, knee and ankle in view' }
    }
    const { id, observation: { angle, side } } = current
    if (id !== active || side !== sideOfLast || time - last > 1500) phase = 'waiting'
    active = id
    sideOfLast = side
    last = time
    if (angle >= 160) {
      if (phase === 'bent') reps++
      phase = 'standing'
    } else if (phase === 'standing' && angle <= 105) {
      phase = 'bent'
    }
    return { reps, phase, view: id, angle: Math.round(angle) }
  }
}
