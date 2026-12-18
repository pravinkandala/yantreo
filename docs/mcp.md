# Yantreo MCP server

Connect a local assistant to the Yantreo action catalog over [MCP stdio](https://modelcontextprotocol.io/specification/latest/basic/transports). The MCP process opens no network listener. Use Node.js 22 or 24 and npm from the project root.

```sh
npm ci --prefix mcp --ignore-scripts
npm test --prefix mcp
```

The optional server and client use the [official TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk). The core package has no runtime dependencies.

## Try a simulated light

Use this in a host that accepts an `mcpServers` configuration. Replace the script path. If the host cannot find Node, use the absolute path printed by `node -p process.execPath`. Launch the script directly so stdout contains only protocol messages.

```json
{
  "mcpServers": {
    "yantreo": {
      "command": "node",
      "args": ["/absolute/path/to/yantreo/mcp/server.js", "--demo", "--allow", "studio.on"]
    }
  }
}
```

Ask “What Yantreo actions are available?” and then “Turn on the simulated studio light.” The first request should show two simulated actions. Only the on action is enabled. The second request displays a confirmation form. Decline it to verify that nothing runs. To remove the run tool entirely, omit all `--allow` pairs.

| Tool | Input | Result |
| --- | --- | --- |
| `yantreo_list_actions` | `{}` | `demo` and visible actions with IDs, labels and write flags |
| `yantreo_run_action` | `{"id":"studio.on"}` | `demo`, the exact ID and `ok` after confirmation and successful callback |

## Connect your own gateway

1. Start the [authenticated gateway](devices.md) in simulation first. Give the MCP host a dedicated gateway grant restricted to low-risk actions.
2. Remove `--demo` from the server arguments. Set `YANTREO_TOKEN` through the host's secret manager or a protected environment file containing only the gateway token and optional `YANTREO_URL`. The default URL is `http://127.0.0.1:7171`. Outside loopback use a trusted HTTPS origin.
3. For a protected file, place `"--env-file=/absolute/path/to/.env.mcp"` before the script path in `args`. Keep this file outside version control. Never give the server your Home Assistant token. Start read-only, verify the catalog, then add `"--allow", "studio.on"` for each intended action.
4. A gateway may itself be a simulator. A false `demo` flag means that MCP is targeting the configured gateway. Check the gateway's mode separately before using hardware.

The token determines what is visible. Writes require both the token grant and a matching startup flag. The server asks for [interactive form confirmation](https://modelcontextprotocol.io/specification/latest/client/elicitation). Unsupported clients can list actions but cannot run them. A fresh challenge replaces the previous one in the session and expires after 30 seconds. The server rechecks the ID and label before dispatch. It does not retry failed writes.

Use a trusted host that actually shows the form to a person. An MCP client controls its responses and may have access to its own process credentials. Never enable automatic confirmation. Tool results and labels may reach the host's model provider. See the [security policy](../SECURITY.md) and the [agent and skill guide](agent.md).
