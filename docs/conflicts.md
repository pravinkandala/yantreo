# Decide between competing device commands

An office light has two independent policies. Motion should switch it on. Peak utility rates should switch it off. Labeling the actions with the same resource lets the engine arbitrate between these policies before any callback runs.

```js
import { createHome } from 'yantreo'

const home = createHome({
  actions: {
    on:  { resource: 'desk.light', label: 'Light on',  run: () => console.log('on') },
    off: { resource: 'desk.light', label: 'Light off', run: () => console.log('off') }
  },
  rules: [
    { id: 'occupancy', when: { source: 'motion', value: true }, priority: 20, then: 'on' },
    { id: 'economy',  when: { source: 'peak', value: true }, priority: 10, then: 'off' }
  ]
})

const batch = { motion: true, peak: true }
const preview = home.preview(batch)
console.log(preview.decisions[0].action) // on
const result = await home.emitBatch(batch)
console.log(result.outcomes) // [{ action: 'on', rules: ['occupancy'], ok: true }]
```

## Decision procedure

1. Validate the entire batch. Each source has one scalar reading. All readings share the same timestamp. A guard uses its batch reading first, then the latest stored reading if available.
2. Look up rules indexed by the supplied trigger sources. Each rejected rule records its first failed check in `skipped`. The reasons are `trigger`, `missing`, `stale` and `condition`.
3. Group matching rules by resource and then action. An omitted resource defaults to the action ID. Each action receives the maximum priority among its matching rules. Priorities are integers from 0 to 1000 and default to zero. Adding duplicate low-priority rules cannot outvote a higher priority.
4. Select a unique highest-scoring action for each resource. A tie between distinct leaders blocks that resource. A busy resource or a winner whose top-priority rules are all cooling down also blocks the write. Suppression never promotes a competing command.
5. During dispatch, reserve cooldowns for ready supporters of each winner and lock the winning resources before running any callbacks. Different resources can proceed concurrently. Failures release locks and keep cooldowns, since a device may already have changed state.

The engine examines only rules for sources present in the batch. With average constant-time map operations, work is linear in the batch size, rules visited and guard checks performed. The resolver scans candidates without sorting. The winning action is independent of source order. Reports preserve traversal order.

## Interpret a report

Each decision lists the resource, proposed action (null on conflict), status and all candidates with priorities and rule IDs. The decision's `rules` array lists the ready supporters of the dispatched command. `ready` describes eligibility. Only `outcomes` records callback success or failure.

Use `preview` for a dashboard, policy review or regression test. It reads existing guard history, cooldowns and locks without updating them. A later `emitBatch` evaluates fresh state. A preview neither reserves a device nor authorizes a command.

## Scope

- Group related readings upstream. Sequential calls to `emit` are distinct events. They never wait for a potential competing trigger. Use fresh guards to enforce conditions that should persist between batches.
- The resource lock applies to one home instance. Multiple servers need coordination outside the library. Direct `run` and gateway requests respect busy resources and bypass the rule election.
- One command may succeed while another fails. There is no cross-device transaction or rollback. Keep this logic away from safety-critical equipment.

Run `node examples/conflicts.js` to see a tie, a priority change and a cooldown. The [test suite](../test/conflicts.test.js) compares all 729 combinations of three votes, three actions and three priority levels in both input orders against an independent reference calculation.
