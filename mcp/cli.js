import { parseArgs } from 'node:util'
import { createInterface } from 'node:readline/promises'
import { ollama } from '../src/planner.js'
import { openAgent } from './agent.js'

const { values } = parseArgs({
  options: {
    gateway: { type: 'boolean', default: false },
    allow: { type: 'string', multiple: true }
  }
})

function exampleSelector({ prompt }) {
  const phrases = new Map([['turn on the studio lights', 'studio.on'], ['turn off the studio lights', 'studio.off']])
  return { action: phrases.get(prompt.trim().toLowerCase()) ?? '' }
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Use an interactive terminal')
  const model = process.env.OLLAMA_MODEL
  if (values.gateway && !model) throw new Error('Set OLLAMA_MODEL for gateway mode')
  const terminal = createInterface({ input: process.stdin, output: process.stdout })
  let agent
  try {
    const demo = !values.gateway
    const allow = values.allow ?? (demo ? ['studio.on', 'studio.off'] : [])
    console.log(demo ? 'Yantreo simulator' : 'Yantreo gateway')
    console.log(model ? 'Local Ollama selector' : 'Scripted demo. Try “turn on the studio lights”.')
    agent = await openAgent({
      demo, allow, select: model ? ollama(model) : exampleSelector,
      url: process.env.YANTREO_URL, token: process.env.YANTREO_TOKEN,
      confirm: async ({ message }) => (await terminal.question(message + ' Type yes to confirm > ')) === 'yes'
    })
    console.log('Enter a request, /list or /quit.')
    while (true) {
      const prompt = (await terminal.question('yantreo > ')).trim()
      if (prompt === '/quit') break
      if (!prompt) continue
      if (prompt === '/list') {
        console.table(await agent.catalog())
        continue
      }
      try {
        const result = await agent.ask(prompt)
        if (result.status === 'completed') console.log(demo ? 'Simulated' : 'Gateway completed', result.id)
        if (result.status === 'declined') console.log('Cancelled. No action sent.')
        if (result.status === 'unconfirmed') console.log('No completion confirmed. Check the device before retrying.')
        if (result.status === 'no-match') console.log('No clear match. Use /list for available actions.')
        if (result.status === 'read-only') console.log('No actions enabled for writing.')
      } catch {
        console.error('Request failed. Check the model, gateway and device before trying again.')
      }
    }
  } finally {
    terminal.close()
    await agent?.close()
  }
}

main().catch(() => {
  console.error('Start in an interactive terminal. Check model and gateway configuration for gateway mode.')
  process.exitCode = 1
})
