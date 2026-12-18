import { readFile } from 'node:fs/promises'
import { createInterface } from 'node:readline'
import { createHome } from 'yantreo'

const file = process.argv[2] ?? new URL('./studio.json', import.meta.url)
const rules = JSON.parse(await readFile(file, 'utf8'))
const actions = Object.fromEntries(rules.map(({ then }) => [then, { label: then, run() {} }]))
let now = 0
const home = createHome({ actions, rules, clock: () => now })

for await (const line of createInterface({ input: process.stdin })) {
  if (!line.trim()) continue
  const { ms, source, value } = JSON.parse(line)
  if (!Number.isSafeInteger(ms) || ms < now) throw new Error('Expected nondecreasing milliseconds')
  now = ms
  const outcomes = await home.emit(source, value)
  console.log(JSON.stringify({ ms, source, outcomes }))
}
