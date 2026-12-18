import { createInterface } from 'node:readline/promises'
import { createHome } from 'yantreo'
import { ollama, planner } from 'yantreo/planner'
import { studio } from './studio.js'

const live = process.argv[2] === '--live'
const actions = studio(live)
const propose = planner(createHome({ actions }), {
  select: ollama(process.env.OLLAMA_MODEL), allow: ['studio.on', 'studio.off']
})
const proposal = await propose(process.argv.slice(live ? 3 : 2).join(' '))
if (!proposal) {
  console.log('No matching action')
} else {
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  try {
    const mode = live ? '[live] ' + process.env.HA_LIGHT : '[demo]'
    if (await terminal.question(mode + ' ' + proposal.label + '? Type yes to run: ') === 'yes') {
      await proposal.approve()
    }
  } finally {
    terminal.close()
  }
}
