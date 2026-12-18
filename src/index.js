const operators = {
  eq: (a, b) => a === b,
  gt: (a, b) => typeof a === 'number' && a > b,
  lt: (a, b) => typeof a === 'number' && a < b
}

export function identifier(value) {
  if (typeof value !== 'string' || !/^[a-z][a-z0-9_.-]{0,63}$/.test(value)) {
    throw new TypeError('Invalid identifier')
  }
  return value
}

function scalar(value) {
  return Number.isFinite(value) || typeof value === 'boolean' ||
    (typeof value === 'string' && value.length <= 256)
}

export function checkKeys(object, allowed) {
  if (!object || typeof object !== 'object' || Array.isArray(object) ||
      Object.keys(object).some(key => !allowed.includes(key))) {
    throw new TypeError('Unexpected fields')
  }
}

function duration(ms) {
  if (!Number.isSafeInteger(ms) || ms < 0) throw new TypeError('Invalid duration')
  return ms
}

function condition(input, guard = false) {
  checkKeys(input, guard ? ['source', 'op', 'value', 'maxAgeMs'] : ['source', 'op', 'value'])
  const { source, op = 'eq', value } = input
  if (typeof op !== 'string' || !Object.hasOwn(operators, op) ||
      !scalar(value) || (op !== 'eq' && !Number.isFinite(value))) {
    throw new TypeError('Invalid comparison')
  }
  const ttl = guard ? duration(input.maxAgeMs) : 0
  return {
    source: identifier(source),
    matches: (sample, now) => !!sample && now - sample.time <= ttl && operators[op](sample.value, value)
  }
}

export function createHome({ actions, rules = [], clock = () => performance.now() }) {
  const registry = new Map()
  const index = new Map()
  const latest = new Map()
  const pending = new Set()
  const ids = new Set()

  for (const [id, spec] of Object.entries(actions)) {
    checkKeys(spec, ['label', 'run'])
    const { label, run } = spec
    if (typeof label !== 'string' || !label.trim() || label.length > 120 || typeof run !== 'function') {
      throw new TypeError('Invalid action')
    }
    registry.set(identifier(id), { label, run })
  }

  for (const rule of rules) {
    checkKeys(rule, ['id', 'when', 'all', 'then', 'cooldownMs'])
    const { id, when, all = [], then, cooldownMs = 0 } = rule
    if (ids.has(identifier(id)) || !registry.has(then)) throw new Error('Duplicate rule or unknown action')
    ids.add(id)
    const trigger = condition(when)
    const guards = all.map(item => condition(item, true))
    for (const { source } of guards) latest.set(source, null)
    if (!index.has(trigger.source)) index.set(trigger.source, [])
    index.get(trigger.source).push({
      id, trigger, guards, then, cooldown: duration(cooldownMs), next: -Infinity
    })
  }

  async function run(id) {
    const entry = registry.get(id)
    if (!entry) throw new Error('Unknown action')
    if (pending.has(id)) throw new Error('Action busy')
    pending.add(id)
    try {
      await entry.run()
    } finally {
      pending.delete(id)
    }
  }

  async function emit(source, value) {
    identifier(source)
    if (!scalar(value)) throw new TypeError('Invalid reading')
    const time = clock()
    if (!Number.isFinite(time)) throw new Error('Invalid clock')
    const sample = { time, value }
    if (latest.has(source)) latest.set(source, sample)
    const matched = new Map()
    for (const rule of index.get(source) ?? []) {
      if (time < rule.next || !rule.trigger.matches(sample, time) ||
          !rule.guards.every(g => g.matches(latest.get(g.source), time))) continue
      // Reserve before any asynchronous work. A failed write may still have reached the device.
      rule.next = time + rule.cooldown
      if (!matched.has(rule.then)) matched.set(rule.then, [])
      matched.get(rule.then).push(rule.id)
    }
    return Promise.all(Array.from(matched, async ([action, rules]) => {
      try {
        await run(action)
        return { action, rules, ok: true }
      } catch {
        return { action, rules, ok: false }
      }
    }))
  }

  return Object.freeze({
    run, emit,
    catalog: () => Array.from(registry, ([id, { label }]) => ({ id, label }))
  })
}
