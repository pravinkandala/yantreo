import { readFile } from 'node:fs/promises'
import { createHome } from 'yantreo'

const rules = JSON.parse(await readFile(new URL('./studio.json', import.meta.url), 'utf8'))
const home = createHome({
  actions: {
    'studio.on': { label: 'Turn on studio lights', run: () => console.log('  💡 lights on') }
  },
  rules
})

console.log('Tap the mat without a light reading')
console.log(await home.emit('nfc.mat', true))
console.log('Measure 18 lux and tap again')
await home.emit('studio.lux', 18)
console.log(await home.emit('nfc.mat', true))
console.log('Duplicate tap during cooldown')
console.log(await home.emit('nfc.mat', true))
