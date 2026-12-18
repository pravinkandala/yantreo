# Yantreo agent and skill

Use the standalone terminal agent to control a small catalog through a local model. For an assistant you already use, install the skill and connect the MCP server. The terminal agent launches its own copy of the same server over stdio.

## Run locally

From the repository root, use Node.js 22 or 24 with npm.

```sh
npm ci --prefix mcp --ignore-scripts
npm run agent
```

Enter `/list`, then `turn on the studio lights`. Approve with `yes`, or type anything else to decline. The built-in selector recognizes that phrase and `turn off the studio lights` for offline testing. It never contacts hardware. Type `/quit` to close the session.

### Use a local model

Start [Ollama](https://docs.ollama.com/capabilities/structured-outputs) with an installed model that supports structured output. Set `OLLAMA_MODEL` to its exact name in a private `.env.agent` file, then run the following command.

```sh
node --env-file=.env.agent mcp/cli.js
```

Try “Make the studio brighter.” Each request starts from the current list of permitted actions. The model receives the request and enabled IDs and labels. It can select one action or abstain. The agent validates its selection before the server requests confirmation. The model never receives gateway credentials from the agent. Each turn stands alone. Name the device in every request.

### Connect to the gateway

Run the [gateway](devices.md) on a trusted machine. Start with the simulated gateway. Give the agent a dedicated token and add `YANTREO_TOKEN` and `YANTREO_URL` to `.env.agent`. Do not put hub credentials there. Use the following command to allow only the on action.

```sh
node --env-file=.env.agent mcp/cli.js --gateway --allow studio.on
```

Gateway mode requires a model. Omit all `--allow` pairs for discovery only. Changing to real hardware is a separate choice on the gateway host. After a timeout, check the device before making another request. The server cannot undo a write already sent.

## Install the portable skill

Copy the entire [skills/yantreo](../skills/yantreo) folder into a skill directory recognized by your assistant. Keep `SKILL.md` at the root of the copied folder. The optional `agents/openai.yaml` supplies a display name and starter prompt. If installing from an archive, extract the top-level `yantreo` folder once. Avoid overwriting a customized copy.

For Codex, for example, run these commands from the checkout in a POSIX shell.

```sh
dest="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$dest"
test ! -e "$dest/yantreo" && cp -R skills/yantreo "$dest/yantreo"
```

Configure the local [MCP server](mcp.md) separately under the name `yantreo`. Reload the host's skills and tools or start a new session. Try “Use $yantreo to list the actions in my simulator.” The skill describes discovery, validation, consent and failure handling. It does not install a server or grant access to devices.

## Embed in a Node app

Use `openAgent` from the checkout after installing the optional dependencies. Replace `showConfirmation` with a user-facing dialog that returns a boolean. Show the server's exact message. Only an explicit `true` approves the request.

```js
import { openAgent } from './mcp/agent.js'
import { ollama } from 'yantreo/planner'

export async function requestLight(prompt, showConfirmation) {
  const agent = await openAgent({
    demo: true,
    allow: ['studio.on'],
    select: ollama(process.env.OLLAMA_MODEL),
    confirm: ({ message }) => showConfirmation(message)
  })
  try {
    return await agent.ask(prompt)
  } finally {
    await agent.close()
  }
}
```

A selector can be any function returning `{ action: "id" }` or `{ action: "" }`. It receives only `{ prompt, actions }`. Keep the selector separate from the trusted confirmation handler. A session processes a single request at a time. The possible results are `completed`, `declined`, `unconfirmed`, `no-match` and `read-only`. Treat thrown errors as unknown outcomes and never retry writes automatically.
