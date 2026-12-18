import { createInterface } from 'node:readline/promises'
import { createHome } from 'yantreo'
import { ollama, planner } from 'yantreo/planner'

const actions = {
  'studio.on': { label: 'Turn on studio lights', run: () => console.log('Studio on') },
  'studio.off': { label: 'Turn off studio lights', run: () => console.log('Studio off') }
}
const propose = planner(createHome({ actions }), {
  select: ollama(process.env.OLLAMA_MODEL), allow: Object.keys(actions)
})
const proposal = await propose(process.argv.slice(2).join(' '))
if (!proposal) {
  console.log('No matching action')
} else {
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  try {
    if (await terminal.question(proposal.label + '? Type yes to run: ') === 'yes') await proposal.approve()
  } finally {
    terminal.close()
  }
}
