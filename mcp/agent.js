import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { checkKeys, identifier } from '../src/index.js'

const script = fileURLToPath(new URL('./server.js', import.meta.url))

export async function openAgent({ demo = false, allow = [], select, confirm, token, url }) {
  if (typeof demo !== 'boolean' || typeof select !== 'function' || typeof confirm !== 'function') {
    throw new Error('Expected a selector and an interactive confirmation handler')
  }
  if (!demo && !token) throw new Error('Missing gateway token')
  const args = [script, ...(demo ? ['--demo'] : []), ...allow.flatMap(id => ['--allow', identifier(id)])]
  const env = demo ? {} : { YANTREO_TOKEN: token, ...(url ? { YANTREO_URL: url } : {}) }
  const client = new Client({ name: 'yantreo-agent', version: '0.1.0-beta.1' }, {
    capabilities: { elicitation: { form: {} } }, versionNegotiation: { mode: { pin: '2026-07-28' } }
  })
  let busy = false
  let awaiting = null
  let declined = false
  client.setRequestHandler('elicitation/create', async ({ params }) => {
    const target = awaiting
    awaiting = null
    if (!target || params.mode === 'url') return { action: 'cancel' }
    const approved = await confirm({ ...target, demo, message: params.message })
    declined = approved !== true
    return approved === true ? { action: 'accept', content: { confirm: true } } : { action: 'decline' }
  })

  try {
    await client.connect(new StdioClientTransport({ command: process.execPath, args, env }))
    await client.listTools()
  } catch (error) {
    await client.close()
    throw error
  }

  async function catalog() {
    const result = await client.callTool({ name: 'yantreo_list_actions', arguments: {} })
    if (result.isError || result.structuredContent?.demo !== demo) throw new Error('Catalog unavailable')
    return result.structuredContent.actions
  }

  async function ask(prompt) {
    if (busy) throw new Error('Another request is active')
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1000) throw new Error('Invalid prompt')
    busy = true
    declined = false
    try {
      const choices = (await catalog()).filter(item => item.writeEnabled)
      if (!choices.length) return { status: 'read-only' }
      const selection = await select({ prompt, actions: choices.map(({ id, label }) => ({ id, label })) })
      checkKeys(selection, ['action'])
      if (selection.action === '') return { status: 'no-match' }
      const choice = choices.find(item => item.id === selection.action)
      if (!choice) throw new Error('Unknown selection')
      awaiting = { id: choice.id, label: choice.label }
      const result = await client.callTool({ name: 'yantreo_run_action', arguments: { id: choice.id } })
      if (result.isError) return { status: declined ? 'declined' : 'unconfirmed', id: choice.id }
      const receipt = result.structuredContent
      if (!receipt?.ok || receipt.id !== choice.id || receipt.demo !== demo) throw new Error('Missing receipt')
      return { status: 'completed', id: receipt.id, demo }
    } finally {
      awaiting = null
      busy = false
    }
  }

  return Object.freeze({ catalog, ask, close: () => client.close() })
}
