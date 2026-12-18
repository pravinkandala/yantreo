import { checkKeys } from './index.js'
import { json } from './http.js'

export function ollama(model) {
  if (typeof model !== 'string' || !model.trim()) throw new Error('Expected an installed model')
  return async ({ prompt, actions }) => {
    const format = {
      type: 'object', additionalProperties: false, required: ['action'],
      properties: { action: { type: 'string', enum: ['', ...actions.map(a => a.id)] } }
    }
    const messages = [
      { role: 'system', content: 'Select one exact action ID. Return {"action":""} for unclear or unsupported requests. Actions: ' + JSON.stringify(actions) },
      { role: 'user', content: prompt }
    ]
    const result = await json('http://127.0.0.1:11434/api/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, format, stream: false, options: { temperature: 0 } })
    }, 60000)
    return JSON.parse(result.message.content)
  }
}

export function planner(home, { select, allow, clock = () => performance.now() }) {
  const catalog = new Map(home.catalog().map(({ id, label }) => [id, label]))
  const choices = new Map(allow.map(id => {
    if (!catalog.has(id)) throw new Error('Unknown planner action')
    return [id, catalog.get(id)]
  }))

  return async function propose(prompt) {
    if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1000) throw new Error('Invalid prompt')
    const actions = Array.from(choices, ([id, label]) => ({ id, label }))
    const result = await select({ prompt, actions })
    checkKeys(result, ['action'])
    const { action } = result
    if (action === '') return null
    if (!choices.has(action)) throw new Error('Invalid selection')

    const expires = clock() + 30000
    let used = false
    return Object.freeze({
      action, label: choices.get(action),
      async approve() {
        if (used || !(clock() < expires)) throw new Error('Proposal unavailable')
        used = true
        await home.run(action)
      }
    })
  }
}
