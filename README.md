# Yantreo

**Many devices. One API.**

[![Tests](https://github.com/pravinkandala/yantreo/actions/workflows/test.yml/badge.svg)](https://github.com/pravinkandala/yantreo/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-176b54)](LICENSE)
[![Node.js 22 or 24](https://img.shields.io/badge/Node.js-22%20%7C%2024-417e38)](https://nodejs.org/)
[![Beta](https://img.shields.io/badge/status-beta-b65c13)](https://github.com/pravinkandala/yantreo/releases)

Yantreo is an open-source library for building smart home automations that run on your own machine. Define an action once, such as turning on a studio light. A sensor rule, a mobile app, an Apple Shortcut or an AI assistant can all use that same action.

For example, tap an NFC tag on a workout mat to switch on the light **only if the room is dark**. Ignore repeated taps for ten seconds. If the light reading is missing or too old, leave the light alone. You can test the whole rule before connecting any hardware.

[Quick start](#quick-start) · [Use the library](#use-the-library) · [Resolve conflicts](#resolve-conflicts) · [Connect devices](#connect-devices) · [AI and MCP](#ai-and-mcp) · [Contribute](#contribute)

## Quick start

Use [Node.js](https://nodejs.org/) 22 or 24. The simulator runs without a hub, account, AI model or package install.

```sh
git clone https://github.com/pravinkandala/yantreo.git
cd yantreo
node examples/demo.js
```

You can also [download the source ZIP](https://github.com/pravinkandala/yantreo/archive/refs/heads/main.zip), extract it and run the last command in the extracted folder.

The demo generates three taps automatically. Only the second turns the light on.

```text
Tap the mat without a light reading
[]
Measure 18 lux and tap again
  💡 lights on
[ { action: 'studio.on', rules: [ 'workout' ], ok: true } ]
Duplicate tap during cooldown
[]
```

**Try a change.** In [examples/studio.json](examples/studio.json), lower the light threshold from `40` to `15` and rerun the demo. At 18 lux the room is now bright enough, so all three taps should return `[]`.

## Use the library

The JavaScript core ships with TypeScript declarations and has zero runtime dependencies. From another Node.js project, install the first beta directly from GitHub.

```sh
npm install https://github.com/pravinkandala/yantreo/archive/refs/tags/v0.1.0-beta.1.tar.gz
```

If you already cloned Yantreo, you can use `npm install ../yantreo` instead. Adjust the path to your checkout.

Save this as `studio.mjs` and run `node studio.mjs`. The same example works from the Yantreo repository root without installing anything.

```js
import { createHome } from 'yantreo'

const home = createHome({
  actions: {
    'studio.on': {
      label: 'Turn on studio lights',
      run: () => console.log('Light on')
    }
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
```

| Method | What it does |
| --- | --- |
| `home.emit(source, value)` | Records a reading, checks matching rules and returns the outcome of each attempted action. |
| `home.preview(readings)` | Explains which actions would run without changing sensor history, starting cooldowns or calling devices. |
| `home.emitBatch(readings)` | Evaluates related readings together and returns decisions, skipped rules and actual outcomes. |
| `home.catalog()` | Lists action IDs and labels that an app can display. |
| `home.run(id)` | Runs a registered action directly, bypassing rule conditions and cooldowns. |

A rule compares its trigger with `eq` (strict equality), `lt` or `gt`. Every condition in `all` must match a recent reading. Multiple matches for the same action produce one call per event. A failed attempt still starts the cooldown.

To test timing without waiting or sending device commands, replay a [sample timeline](examples/events.ndjson) against the original [rule](examples/studio.json).

```sh
node examples/replay.js examples/studio.json < examples/events.ndjson
```

Expect matches at 10 ms and 10,010 ms. At 30,006 ms the reading is one millisecond too old. Use the [JSON Schema](docs/rules.schema.json) to validate your own rules.

## Resolve conflicts

What happens when someone walks into a dark office just as peak electricity pricing begins? An occupancy rule wants the light on. An energy-saving rule wants it off.

Give both actions the same `resource` (for example, `studio.light`). Set a `priority` on each rule and send both readings in one batch. Yantreo groups matching rules by resource, combines duplicate commands and picks the highest-priority action. If different actions tie for first place, the light stays as it is. Other devices can still respond.

```sh
node examples/conflicts.js
```

| Occupancy priority | Energy priority | Decision |
| --- | --- | --- |
| 10 | 10 | Conflict. Send neither command. |
| 20 | 10 | Turn on the light once. |
| 20, during cooldown | 10 | Hold the current state. The lower-priority command stays blocked. |

Use [the simulator](examples/conflicts.js) to compare policies before enabling hardware. The [decision guide](docs/conflicts.md) explains the result fields, concurrency and scope.

## Connect devices

The rules engine runs inside your app. A device adapter supplies the callback behind each action. The optional Node.js gateway lets other apps use those actions while keeping hub credentials on the host.

| What you want to build | Where to start |
| --- | --- |
| Control a Wi-Fi light, fan or switch | [Connect Home Assistant](docs/devices.md) and replace the demo callback with `hub.power('light.studio', true)`. |
| Use Apple Home, Google Home or Alexa | [Set up a compatible Home Assistant integration](docs/devices.md#hub-integrations). Yantreo does not import vendor accounts directly. |
| Read a Bluetooth sensor or NFC tag | [Use the browser adapters](docs/devices.md#browser-radios) with supported hardware and browser permissions. |
| Add a button to an iOS app or Apple Shortcuts | [Link the Swift package](docs/mobile.md#apple-platforms) and add the [App Intent](examples/ios/StudioShortcuts.swift) to the app target. |
| Build an Android or web remote | [Use the Kotlin or JavaScript client](docs/mobile.md) with a token scoped to specific actions. |
| Count a squat set from multiple cameras | [Run pose estimation locally](docs/workout.md) with a model you supply. The example tracks movement and cannot evaluate exercise safety. |
| Connect another device or language | [Write an adapter](docs/devices.md#other-hardware) or use the [OpenAPI contract](docs/openapi.json). |

Start with a simulated gateway using the [configuration guide](docs/devices.md). The example listens on `127.0.0.1:7171`. Use [private HTTPS access](docs/mobile.md) for a phone or a second computer. A device must be paired with its hub or accessible to your driver before Yantreo can control it.

## AI and MCP

The optional terminal agent uses the Model Context Protocol (MCP) to discover actions and request one at a time. From the repository root, run these commands with npm installed.

```sh
npm ci --prefix mcp --ignore-scripts
npm run agent
```

Enter `/list`, then `turn on the studio lights`. Type `yes` to approve the simulated change, or decline it. Type `/quit` to exit. The default demo uses scripted phrases. For natural language, [configure a local Ollama model](docs/agent.md#use-a-local-model).

- **Use an existing assistant.** [Connect the MCP server](docs/mcp.md) over stdio. It exposes `yantreo_list_actions` by default. Enable `yantreo_run_action` for specific IDs with `--allow`. Writes require an interactive confirmation form.
- **Install the agent skill.** [Copy the Yantreo skill](docs/agent.md#install-the-portable-skill) into a compatible host and connect MCP separately. The skill grants no device permissions.
- **Build your own agent.** [Embed the Node.js agent](docs/agent.md#embed-in-a-node-app) or supply your own selector and confirmation UI. See [llms.txt](llms.txt) for a machine-readable guide.

## Security and beta limits

**Trusted rules and authorized gateway calls can change devices immediately.** The planner and MCP server have separate approval checks. Use a dedicated token per client and grant only low-risk actions. Keep secrets out of prompts, logs and version control. Never expose the example gateway directly to the internet.

This beta has automated tests for simulated devices, gateway access and MCP confirmation. The project has not had an independent security audit. Verify compatibility on your hardware and check physical state after a timeout before retrying. Read the [security policy](SECURITY.md) to understand the trust boundaries and report vulnerabilities privately.

## Contribute

Bug reports, new device adapters and reproducible hardware test results are welcome. [Open an issue](https://github.com/pravinkandala/yantreo/issues/new/choose) or read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting a pull request.

```sh
node --test                         # Core, examples and local gateway
npm ci --prefix mcp --ignore-scripts
npm run test:mcp                    # MCP and agent integration
node examples/bench.js              # Local rule dispatch, excluding device latency
```

[GitHub Actions](https://github.com/pravinkandala/yantreo/actions/workflows/test.yml) runs the Node.js suites, tests the Swift package, checks the App Intent and compiles the Kotlin client.

## License

[MIT](LICENSE) · Maintained by [Pravin Kandala](https://github.com/pravinkandala).
