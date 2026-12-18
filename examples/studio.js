import { homeAssistant } from 'yantreo/home-assistant'

export function studio(live, env = process.env) {
  const { HA_URL, HA_TOKEN, HA_LIGHT } = env
  if (live && !HA_LIGHT?.startsWith('light.')) throw new Error('Choose a light entity with HA_LIGHT')
  const hub = live && homeAssistant({ url: HA_URL, token: HA_TOKEN, entities: [HA_LIGHT] })

  function light(on) {
    const label = on ? 'Turn studio lights on' : 'Turn studio lights off'
    return { label, resource: 'studio.light', run: live ? hub.power(HA_LIGHT, on) : () => console.log('[demo]', label) }
  }

  return { 'studio.on': light(true), 'studio.off': light(false) }
}
