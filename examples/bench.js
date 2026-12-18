import { createHome } from 'yantreo'

for (const size of [10, 1000, 10000]) {
  const rules = Array.from({ length: size }, (_, i) => ({
    id: 'rule.' + i, when: { source: 'motion.' + i, value: true }, then: 'on'
  }))
  const home = createHome({ rules, actions: { on: { label: 'Light', run() {} } } })
  const source = 'motion.' + (size - 1)
  for (let i = 0; i < 2000; i++) await home.emit(source, true)
  const times = []
  for (let batch = 0; batch < 50; batch++) {
    const start = performance.now()
    for (let i = 0; i < 1000; i++) await home.emit(source, true)
    times.push(performance.now() - start)
  }
  times.sort((a, b) => a - b)
  console.log(size, 'rules | ms / 1000 events | median', times[25].toFixed(2), 'p95', times[47].toFixed(2))
}
