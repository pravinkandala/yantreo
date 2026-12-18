import type { Action } from './index.js'
export function client(config: { url: string, token: string }): {
  catalog(): Promise<Action[]>
  run(id: string): Promise<{ ok: true }>
}
