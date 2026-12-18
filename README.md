# Yantreo

**Many devices. One API.**

[![Tests](https://github.com/pravinkandala/yantreo/actions/workflows/test.yml/badge.svg)](https://github.com/pravinkandala/yantreo/actions/workflows/test.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-15695c)](LICENSE)

Build a smart home feature once and call it from a sensor rule, a web app, an Android phone or an Apple Shortcut. A local model can suggest the same action for a person to approve. Device credentials stay on the host.

## Try it in a minute

Use Node.js 22 or 24. The simulator needs no hub, model, account or dependency install.

```sh
git clone https://github.com/pravinkandala/yantreo.git
cd yantreo
node examples/demo.js
node --test
```

Tap the workout mat in the simulator. Without a recent light reading, nothing happens. At 18 lux the next tap turns on the studio light. A duplicate tap during the cooldown has no effect.

## Run the agent

```sh
npm ci --prefix mcp --ignore-scripts
npm run agent
```

Type `/list`, then `turn on the studio lights`. The default demo uses a scripted selector and simulated lights. Set `OLLAMA_MODEL` to a locally installed model for natural-language requests. Each change needs confirmation. See [agent setup](docs/agent.md) for gateway mode and the [portable Yantreo skill](skills/yantreo/SKILL.md) for assistants that support skills.

## Connect an MCP client

Run `npm ci --prefix mcp --ignore-scripts` once, then configure your MCP host to launch `node /absolute/path/to/yantreo/mcp/server.js --demo --allow studio.on`. Ask it to list the actions and turn on the simulated studio light. The server uses stdio. Only clients with interactive form support can confirm writes.

See [MCP setup](docs/mcp.md) for a copyable configuration, gateway credentials and read-only mode.

## Write a rule

Install from a local checkout with `npm install ../yantreo`, or use `npm install github:pravinkandala/yantreo`. Pin a reviewed commit for reproducible builds. Import the ESM package in your app.

```js
import { createHome } from 'yantreo'

const home = createHome({
  actions: {
    'studio.on': { label: 'Turn on studio lights', run: () => console.log('Light on') }
  },
  rules: [{
    id: 'workout',
    when: { source: 'nfc.mat', value: true },
    all: [{ source: 'studio.lux', op: 'lt', value: 40, maxAgeMs: 30000 }],
    then: 'studio.on',
    cooldownMs: 10000
  }]
})

await home.emit('studio.lux', 18)
console.log(await home.emit('nfc.mat', true))
// [{ action: 'studio.on', rules: ['workout'], ok: true }]
```

Replace the callback with a [Home Assistant light](docs/devices.md) or your own device driver. Events carry numbers, booleans or short strings. A rule checks its trigger and every fresh guard. Comparisons support strict equality (`eq`, the default), `lt` and `gt`. Matching rules share one write per action per event. A failed attempt still consumes its cooldown.

### Replay before connecting hardware

Edit [studio.json](examples/studio.json) using the [rules schema](docs/rules.schema.json). Feed it a timeline to check which actions would fire. Replay replaces every device callback with a no-op and uses event timestamps instead of waiting in real time.

```sh
node examples/replay.js examples/studio.json < examples/events.ndjson
```

The light should fire at 10 ms and 10,010 ms. The last tap at 30,006 ms is one millisecond beyond the reading's allowed age.

## Pick a starting point

| Build | Start here |
| --- | --- |
| Run a Wi-Fi light from a laptop | [Configure the hub and gateway](docs/devices.md) |
| Control a light in plain language | [Ollama and one-time approval](examples/ask.js) |
| Connect an MCP host | [Discover actions and confirm writes](docs/mcp.md) |
| Add Yantreo to an existing agent | [Install the skill or embed the agent](docs/agent.md) |
| Add a native action to Shortcuts | [Swift package and App Intent](examples/ios/StudioShortcuts.swift) |
| Build an Android or web remote | [Kotlin and JavaScript clients](docs/mobile.md) |
| Read a Bluetooth sensor or NFC tag | [Browser radio examples](docs/devices.md#browser-radios) |
| Count a squat set with two cameras | [Local pose estimation](docs/workout.md) |
| Integrate tools or generate a client | [OpenAPI](docs/openapi.json) · [llms.txt](llms.txt) |

## What runs where

```mermaid
flowchart LR
  Sensors[Sensor events] --> Rules[Rules and guards]
  Prompt[Local model] --> Approval[User approval]
  Apps[Web · iOS · Android] --> Gateway[Scoped gateway]
  MCP[MCP client] --> Consent[Interactive confirmation]
  Consent --> Gateway
  Rules --> Actions[Registered actions]
  Approval --> Actions
  Gateway --> Actions
  Actions --> Hub[Home Assistant]
  Actions --> Custom[Custom driver]
```

The engine runs in process and has zero runtime dependencies. The optional Node.js gateway exposes a catalog and a single action endpoint. The example binds to loopback. For mobile use, configure [private HTTPS access](docs/mobile.md). Each token is restricted to the actions you grant. Direct gateway calls and trusted rules execute immediately. Only the planner waits for approval.

## Compatibility and limits

Yantreo is early-stage software. The hub adapter reads states, controls lights, switches and fans, and retrieves still images. Apple Home, Google Home and Alexa can share compatible devices through [Home Assistant integrations](docs/devices.md#hub-integrations). There is no direct vendor account import. Browser Bluetooth and NFC depend on platform support. The camera example requires an app-supplied pose model. It measures motion, without assessing exercise safety.

Use low-risk devices while evaluating the library. Review the [security model](SECURITY.md) before connecting hardware. CI covers simulated devices, HTTP, Swift and Kotlin builds. Physical device compatibility needs field testing.

## Development

Run `node examples/bench.js` to measure local rule dispatch with 10, 1,000 and 10,000 rules. It excludes model inference and hardware latency. See [Contributing](CONTRIBUTING.md) for test expectations and adapter guidelines.

Maintained by [Pravin Kandala](https://github.com/pravinkandala). Released under the [MIT license](LICENSE).
