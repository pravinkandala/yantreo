import { resolve } from './resolve.js'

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
    reason(sample, now) {
      if (!sample) return 'missing'
      if (now - sample.time > ttl) return 'stale'
      return operators[op](sample.value, value) ? null : 'condition'
    }
  }
}

export function createHome({ actions, rules = [], clock = () => performance.now() }) {
  const registry = new Map()
  const index = new Map()
  const latest = new Map()
  const pending = new Set()
  const ids = new Set()

  for (const [id, spec] of Object.entries(actions)) {
    checkKeys(spec, ['label', 'run', 'resource'])
    const { label, run, resource = id } = spec
    if (typeof label !== 'string' || !label.trim() || label.length > 120 || typeof run !== 'function') {
      throw new TypeError('Invalid action')
    }
    registry.set(identifier(id), { label, run, resource: identifier(resource) })
  }

  for (const rule of rules) {
    checkKeys(rule, ['id', 'when', 'all', 'then', 'cooldownMs', 'priority'])
    const { id, when, all = [], then, cooldownMs = 0, priority = 0 } = rule
    if (!Number.isSafeInteger(priority) || priority < 0 || priority > 1000) {
      throw new TypeError('Priority must be an integer from 0 to 1000')
    }
    if (ids.has(identifier(id)) || !registry.has(then)) throw new Error('Duplicate rule or unknown action')
    ids.add(id)
    const trigger = condition(when)
    const guards = all.map(item => condition(item, true))
    for (const { source } of guards) latest.set(source, null)
    if (!index.has(trigger.source)) index.set(trigger.source, [])
    index.get(trigger.source).push({
      id, trigger, guards, then, priority, resource: registry.get(then).resource,
      cooldown: duration(cooldownMs), next: -Infinity
    })
  }

  async function run(id) {
    const entry = registry.get(id)
    if (!entry) throw new Error('Unknown action')
    if (pending.has(entry.resource)) throw new Error('Action busy')
    pending.add(entry.resource)
    try {
      // Reserve the entire batch before any callback can emit another event.
      await Promise.resolve()
      await entry.run()
    } finally {
      pending.delete(entry.resource)
    }
  }

  function plan(readings, reserve) {
    if (!readings || typeof readings !== 'object' || Array.isArray(readings)) {
      throw new TypeError('Expected a batch of readings')
    }
    const time = clock()
    if (!Number.isFinite(time)) throw new Error('Invalid clock')
    const batch = new Map()
    for (const [source, value] of Object.entries(readings)) {
      if (!scalar(value)) throw new TypeError('Invalid reading')
      batch.set(identifier(source), { time, value })
    }
    if (!batch.size) throw new TypeError('Empty batch')

    const matches = []
    const skipped = []
    for (const [source, sample] of batch) {
      rules: for (const rule of index.get(source) ?? []) {
        if (rule.trigger.reason(sample, time)) {
          skipped.push({ rule: rule.id, source, reason: 'trigger' })
          continue
        }
        for (const guard of rule.guards) {
          const reading = batch.get(guard.source) ?? latest.get(guard.source)
          const reason = guard.reason(reading, time)
          if (reason) {
            skipped.push({ rule: rule.id, source: guard.source, reason })
            continue rules
          }
        }
        matches.push(rule)
      }
    }
    if (reserve) {
      for (const [source, sample] of batch) {
        if (latest.has(source)) latest.set(source, sample)
      }
    }
    return { decisions: resolve(matches, pending, time, reserve), skipped }
  }

  async function emitBatch(readings) {
    const report = plan(readings, true)
    const ready = report.decisions.filter(d => d.status === 'ready')
    const outcomes = await Promise.all(ready.map(async ({ action, rules }) => {
      try {
        await run(action)
        return { action, rules, ok: true }
      } catch {
        return { action, rules, ok: false }
      }
    }))
    return { ...report, outcomes }
  }

  async function emit(source, value) {
    return (await emitBatch({ [identifier(source)]: value })).outcomes
  }

  return Object.freeze({
    run, emit, emitBatch, preview: readings => plan(readings, false),
    catalog: () => Array.from(registry, ([id, { label }]) => ({ id, label }))
  })
}
