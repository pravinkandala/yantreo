export type Reading = string | number | boolean
export type Condition = { source: string } & (
  { op?: 'eq', value: Reading } | { op: 'gt' | 'lt', value: number }
)
export interface Rule {
  id: string
  when: Condition
  all?: Array<Condition & { maxAgeMs: number }>
  then: string
  cooldownMs?: number
}
export interface Action { id: string, label: string }
export interface Outcome { action: string, rules: string[], ok: boolean }
export interface Home {
  run(id: string): Promise<void>
  emit(source: string, value: Reading): Promise<Outcome[]>
  catalog(): Action[]
}
export function createHome(config: {
  actions: Record<string, { label: string, run(): unknown }>
  rules?: Rule[]
  clock?: () => number
}): Home
export function identifier(value: unknown): string
export function checkKeys(object: unknown, allowed: string[]): void
