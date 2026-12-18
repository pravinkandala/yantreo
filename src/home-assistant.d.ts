export function homeAssistant(config: { url: string, token: string, entities: string[] }): {
  power(id: string, on: boolean): () => Promise<void>
  state(id: string): Promise<string>
  snapshot(id: string): Promise<Blob>
}
