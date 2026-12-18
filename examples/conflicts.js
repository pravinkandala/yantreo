import { createHome } from 'yantreo'
import { studio } from './studio.js'

const actions = studio(false)
const readings = { motion: true, lux: 12, peak: true }
function office(occupancyPriority) {
  return createHome({
    actions,
    rules: [
      {
        id: 'occupancy', priority: occupancyPriority,
        when: { source: 'motion', value: true },
        all: [{ source: 'lux', op: 'lt', value: 40, maxAgeMs: 30000 }],
        then: 'studio.on', cooldownMs: 10000
      },
      {
        id: 'save.energy', priority: 10,
        when: { source: 'peak', value: true }, then: 'studio.off'
      }
    ]
  })
}

console.log('Equal priorities, no winner')
console.dir(office(10).preview(readings), { depth: null })
const home = office(20)
console.log('Prioritize occupancy, preview only')
console.dir(home.preview(readings), { depth: null })
console.log('Dispatch the same readings to simulated devices')
console.log((await home.emitBatch(readings)).outcomes)
console.log('Repeat during cooldown')
console.log(home.preview(readings).decisions[0].status)
