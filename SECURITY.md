# Security policy

The main branch is the supported development version. Yantreo is experimental and has not had an independent security audit.

## Reporting a vulnerability

Use [private vulnerability reporting](https://github.com/pravinkandala/yantreo/security/advisories/new) if available. If the form is disabled, open an issue asking for a private contact channel without disclosing details. Include affected versions, impact and a minimal reproduction in the private report. Redact tokens, entity names, location data and images.

## Trust boundaries

- **Trusted code** includes your app, rules, installed adapters, selector implementation and local services. JavaScript callbacks execute with the host process's privileges. Never load configuration or plugins supplied by arbitrary clients.
- **Untrusted data** includes sensor events, tag contents, model output and remote responses. Check units, quality and freshness upstream. Guard age measures time since ingestion. A repeated old sensor reading can appear fresh. A copied tag or spoofed Bluetooth device can trigger the same event.
- **Authority** comes from the registered callback. Keep each action narrow. A rule or an authorized API call can run it immediately. The planner's confirmation applies only to its own proposal. Use separate processes and narrower grants for less trusted apps. Keep locks, garage doors, alarms, heaters, medical equipment and safety-critical devices outside these examples.
- **Network** access requires a trusted private network and TLS outside loopback. The example gateway binds only to 127.0.0.1. Do not publish the listener to the internet. Disable request retries on proxies. Set authentication and connection limits at the proxy. Use the [OWASP REST security guidance](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html).
- **Credentials** are bearer secrets. Generate independent tokens per app, scope them to the minimum action set, and rotate on suspected exposure. A captured token can be replayed until revoked. Use a dedicated Home Assistant account with minimal privileges. Avoid sending tokens to telemetry, model inputs or browser bundles.
- **Privacy** requires consent from everyone in view. Restrict camera entities explicitly. Run inference locally, stop capture promptly, and retain only the minimum derived data. Review your model server's telemetry and logging configuration.

## Failure modes

The optional [MCP server](docs/mcp.md) trusts the local host to display the exact action and faithfully return a human decision. A malicious host can fabricate a confirmation or use its gateway token directly. Use a dedicated low-privilege grant, leave writes disabled when possible and never give the MCP process the Home Assistant token. The server sends catalog labels to the host, which may forward them to a model provider. Avoid private information in labels.

Rule cooldowns and gateway budgets are in memory. A restart clears them. Declare the same resource for actions that target the same device. A single home instance rejects concurrent writes to that resource. [Conflict resolution](docs/conflicts.md) applies to rules evaluated in the same batch. Direct commands bypass rule priorities. A timeout or upstream error can occur after a physical change. Read device state before trying again. Gateway success means the callback completed, without any guarantee of the physical outcome.
