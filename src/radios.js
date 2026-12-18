// Call from a user gesture in a secure browser context.
export async function bluetoothCharacteristic(service, characteristic) {
  if (!globalThis.navigator?.bluetooth) throw new Error('Web Bluetooth unavailable')
  const device = await navigator.bluetooth.requestDevice({ filters: [{ services: [service] }] })
  const server = await device.gatt.connect()
  try {
    const primary = await server.getPrimaryService(service)
    const channel = await primary.getCharacteristic(characteristic)
    return {
      read: () => channel.readValue(),
      write: bytes => channel.writeValueWithResponse(bytes),
      close: () => server.disconnect()
    }
  } catch (error) {
    server.disconnect()
    throw error
  }
}

export async function scanTag(text, callback, signal) {
  if (!globalThis.NDEFReader) throw new Error('Web NFC unavailable')
  if (typeof text !== 'string' || !text || !signal) throw new Error('Expected tag text and abort signal')
  const reader = new NDEFReader()
  reader.addEventListener('reading', ({ message }) => {
    const [record] = message.records
    if (message.records.length !== 1 || record.recordType !== 'text' ||
        record.data.byteLength > 256 || record.encoding !== 'utf-8') return
    if (new TextDecoder().decode(record.data) === text) callback()
  }, { signal })
  await reader.scan({ signal })
}
