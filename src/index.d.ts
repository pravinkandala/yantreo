export type Reading = string | number | boolean
export type Condition = { source: string } & (
  { op?: 'eq', value: Reading } | { op: 'gt' | 'lt', value: number }
)
export interface Rule {
  id: string
  when: Condition
  all?: Array<Condition & { maxAgeMs: number }>
  then: string
  priority?: number
  cooldownMs?: number
}
export interface Candidate { action: string, priority: number, rules: string[] }
export interface Decision {
  resource: string
  candidates: Candidate[]
  action: string | null
  rules: string[]
  status: 'ready' | 'conflict' | 'cooldown' | 'busy'
}
export interface Preview {
  decisions: Decision[]
  skipped: Array<{ rule: string, source: string, reason: 'trigger' | 'missing' | 'stale' | 'condition' }>
}
export interface Action { id: string, label: string }
export interface Outcome { action: string, rules: string[], ok: boolean }
export interface Home {
  run(id: string): Promise<void>
  emit(source: string, value: Reading): Promise<Outcome[]>
  preview(readings: Record<string, Reading>): Preview
  emitBatch(readings: Record<string, Reading>): Promise<Preview & { outcomes: Outcome[] }>
  catalog(): Action[]
}
export function createHome(config: {
  actions: Record<string, { label: string, resource?: string, run(): unknown }>
  rules?: Rule[]
  clock?: () => number
}): Home
export function identifier(value: unknown): string
export function checkKeys(object: unknown, allowed: string[]): void
