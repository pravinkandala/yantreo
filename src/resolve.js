// Reduce matching rules to one vote per action, then decide per physical resource.
// Keep cooling votes in the election so a suppressed winner cannot let its opposite run.
export function resolve(matches, pending, time, reserve) {
  const groups = new Map()
  for (const rule of matches) {
    const { resource, then, priority } = rule
    if (!groups.has(resource)) groups.set(resource, new Map())
    const group = groups.get(resource)
    if (!group.has(then)) group.set(then, { action: then, priority, votes: [] })
    const candidate = group.get(then)
    candidate.priority = Math.max(candidate.priority, priority)
    candidate.votes.push(rule)
  }

  const decisions = []
  for (const [resource, group] of groups) {
    let highest = -Infinity
    let winner = null
    const candidates = []
    for (const candidate of group.values()) {
      const { action, priority, votes } = candidate
      candidates.push({ action, priority, rules: votes.map(rule => rule.id) })
      if (priority > highest) {
        highest = priority
        winner = candidate
      } else if (priority === highest) {
        winner = null
      }
    }

    const decision = { resource, candidates, action: winner?.action ?? null, rules: [], status: 'conflict' }
    decisions.push(decision)
    if (!winner) continue
    if (pending.has(resource)) {
      decision.status = 'busy'
      continue
    }
    const ready = winner.votes.filter(rule => rule.next <= time)
    if (!ready.some(rule => rule.priority === highest)) {
      decision.status = 'cooldown'
      continue
    }
    decision.status = 'ready'
    decision.rules = ready.map(rule => rule.id)
    if (reserve) {
      for (const rule of ready) rule.next = time + rule.cooldown
    }
  }
  return decisions
}
