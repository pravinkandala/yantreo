import { parseArgs } from 'node:util'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { client } from '../src/client.js'
import { createHome } from '../src/index.js'
import { createTools } from './tools.js'

function simulator() {
  let on = false
  const home = createHome({ actions: {
    'studio.on': { label: 'Turn studio lights on', run() { on = true } },
    'studio.off': { label: 'Turn studio lights off', run() { on = false } }
  } })
  return {
    catalog: home.catalog,
    async run(id) {
      await home.run(id)
      return { ok: on === (id === 'studio.on') }
    }
  }
}

try {
  const { values } = parseArgs({
    options: {
      demo: { type: 'boolean', default: false },
      allow: { type: 'string', multiple: true, default: [] }
    }
  })
  const api = values.demo ? simulator() : client({
    url: process.env.YANTREO_URL ?? 'http://127.0.0.1:7171',
    token: process.env.YANTREO_TOKEN
  })
  const server = createTools(api, values.allow, values.demo)
  serveStdio(() => server)
} catch {
  console.error('Check YANTREO_URL, YANTREO_TOKEN and --allow IDs, or use --demo.')
  process.exitCode = 1
}
