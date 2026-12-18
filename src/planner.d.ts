import type { Action, Home } from './index.js'
export type Selector = (request: { prompt: string, actions: Action[] }) => unknown
export interface Proposal extends Omit<Action, 'id'> {
  action: string
  approve(): Promise<void>
}
export function ollama(model: string): Selector
export function planner(home: Home, options: {
  select: Selector
  allow: string[]
  clock?: () => number
}): (prompt: string) => Promise<Proposal | null>
