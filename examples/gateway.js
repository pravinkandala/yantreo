import { createHome } from 'yantreo'
import { gateway } from 'yantreo/gateway'
import { homeAssistant } from 'yantreo/home-assistant'

const { YANTREO_TOKEN, HA_URL, HA_TOKEN, HA_LIGHT } = process.env
const live = process.argv.includes('--live')
if (live && !HA_LIGHT?.startsWith('light.')) throw new Error('Choose a light entity with HA_LIGHT')
const hub = live && homeAssistant({ url: HA_URL, token: HA_TOKEN, entities: [HA_LIGHT] })

function light(on) {
  const label = on ? 'Turn studio lights on' : 'Turn studio lights off'
  return { label, run: live ? hub.power(HA_LIGHT, on) : () => console.log('[demo]', label) }
}

const home = createHome({ actions: { 'studio.on': light(true), 'studio.off': light(false) } })
const server = gateway(home, [{ token: YANTREO_TOKEN, allow: ['studio.on', 'studio.off'] }])
server.listen(7171, '127.0.0.1', () => console.log(live ? 'Live light on port 7171' : 'Simulator on port 7171'))
