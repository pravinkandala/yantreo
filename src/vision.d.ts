export interface Bend { angle: number, confidence: number, side: 'left' | 'right' }
export interface Point { x: number, y: number, visibility: number }
export type View<T> = { id: string, observation: T } | { id: string, unavailable: true }
export function sampleViews<F, T>(
  views: Record<string, () => F | Promise<F>>,
  estimate: (frame: F, id: string) => T | Promise<T>
): Promise<View<T>[]>
export function kneeBend(landmarks: Point[], width: number, height: number): Bend | null
export function squatCounter(): (views: View<Bend | null>[], time?: number) => {
  reps: number, phase: 'waiting' | 'standing' | 'bent', view?: string, angle?: number, cue?: string
}
