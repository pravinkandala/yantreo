export function bluetoothCharacteristic(service: string | number, characteristic: string | number): Promise<{
  read(): Promise<DataView>
  write(bytes: Uint8Array): Promise<void>
  close(): void
}>
export function scanTag(text: string, callback: () => void, signal: AbortSignal): Promise<void>
