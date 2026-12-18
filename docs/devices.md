# Connect devices

## A studio light over Wi-Fi

Use [Home Assistant](https://www.home-assistant.io/) as the hub. Pair your device with its integration first. Check its entity ID in Developer Tools and confirm it responds there. Yantreo speaks the [REST API](https://developers.home-assistant.io/docs/api/rest/) over HTTPS or numeric loopback HTTP. No network scanning or inbound access to your router is needed.

Create a dedicated user with the least permissions your setup permits. Generate a long-lived access token in that user's profile. Keep a private `.env` file on the host with restricted file permissions. Replace the example values.

```dotenv
HA_URL=https://hub.example.org
HA_TOKEN=replace-with-your-private-hub-token
HA_LIGHT=light.studio
OLLAMA_MODEL=replace-with-your-local-model
YANTREO_TOKEN=replace-with-a-random-64-character-hex-string
```

Generate the gateway token with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Keep this output private. The token needs to be different from HA_TOKEN. Leave the model variable out if you only need the gateway.

| Command | Effect |
| --- | --- |
| `node examples/demo.js` | Runs the light sensor and NFC simulation with no secrets |
| `node --env-file=.env examples/gateway.js` | Serves the simulated light on 127.0.0.1:7171 |
| `node --env-file=.env examples/gateway.js --live` | Enables the configured physical light for authenticated clients |
| `node --env-file=.env examples/ask.js "Light up the studio"` | Asks a running Ollama server for a simulated action |
| `node --env-file=.env examples/ask.js --live "Light up the studio"` | Displays the target light and awaits explicit approval before sending a real command |

To inspect access from a second terminal while the gateway runs, use the same environment file.

```sh
node --env-file=.env --input-type=module -e '
  import { client } from "yantreo/client"
  const app = client({ url: "http://127.0.0.1:7171", token: process.env.YANTREO_TOKEN })
  console.log(await app.catalog())
'
```

The planner uses [Ollama structured output](https://docs.ollama.com/capabilities/structured-outputs) at 127.0.0.1:11434. Install a compatible local model and use its exact name. The selector sees the prompt, labels and IDs. It can return an empty selection. Your UI owns confirmation. A planner proposal expires after 30 seconds and cannot be reused. A model service can log prompts or send them elsewhere, so check its settings before using private information.

## Hub integrations

[HomeKit Device](https://www.home-assistant.io/integrations/homekit_controller/) brings supported accessories into Home Assistant. [HomeKit Bridge](https://www.home-assistant.io/integrations/homekit/) exposes hub entities to Apple Home. [Google Assistant](https://www.home-assistant.io/integrations/google_assistant/) and [Alexa](https://www.home-assistant.io/integrations/alexa.smart_home/) can control exposed Home Assistant entities. A device visible only in one of those apps needs its own compatible hub integration. Yantreo cannot import an arbitrary vendor account.

```js
import { createHome } from 'yantreo'
import { homeAssistant } from 'yantreo/home-assistant'

const hub = homeAssistant({
  url: process.env.HA_URL, token: process.env.HA_TOKEN,
  entities: ['light.studio', 'sensor.lux', 'camera.side']
})
const home = createHome({
  actions: {
    'studio.on': { label: 'Turn studio light on', run: hub.power('light.studio', true) }
  },
  rules: [{
    id: 'dark', when: { source: 'lux', op: 'lt', value: 40 },
    then: 'studio.on', cooldownMs: 60000
  }]
})
const state = await hub.state('sensor.lux')
if (state.trim() && Number.isFinite(Number(state))) {
  console.log(await home.emit('lux', Number(state)))
}
```

This evaluates one reading. Call it from your trusted sensor subscription, or poll at a rate your hub supports. Validate units and device timestamps in the producer. The adapter accepts explicitly listed entities for state reads, `camera` entities for snapshots, and `light`, `fan` and `switch` for power. Use only low-risk loads. Power calls have fixed targets and a boolean setting.

## Browser radios

[Web Bluetooth](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API) and [Web NFC](https://developer.mozilla.org/en-US/docs/Web/API/NDEFReader) need compatible hardware and browser permissions. Check support first, use HTTPS, and call each from a separate user gesture. On unsupported mobile browsers, forward readings from the native app or use [Home Assistant Bluetooth](https://www.home-assistant.io/integrations/bluetooth/).

```js
import { bluetoothCharacteristic, scanTag } from 'yantreo/radios'

async function readBattery(home) {
  const channel = await bluetoothCharacteristic('battery_service', 'battery_level')
  try {
    const percentage = (await channel.read()).getUint8(0)
    await home.emit('sensor.battery', percentage)
  } finally {
    channel.close()
  }
}

async function listenForMat(home, signal) {
  await scanTag('studio-mat', () => {
    home.emit('nfc.mat', true).catch(() => console.warn('Reading rejected'))
  }, signal)
}
```

Use a single UTF-8 NDEF text record with the exact value. Cancel scanning by aborting the signal. Tags are cloneable. Avoid using them as keys. A writable BLE characteristic also offers `channel.write(bytes)`. Verify the device's GATT specification first.

## Other hardware

Keep transport-specific code inside an action closure. For example, a trusted MQTT client can publish a fixed payload to a fixed topic. Route incoming telemetry through `home.emit(source, value)` after decoding and validation. Implement a deadline in every custom adapter. Never construct a URL, topic or service name directly from model output or an incoming tag.
