# Contributing

Run `node --test` and `node examples/demo.js` from a clean checkout with Node.js 22 or 24. Tests use fixtures and loopback only. The Swift package uses `swift test` on macOS. CI compiles the Kotlin client against Android's SDK.

For MCP changes, run `npm ci --prefix mcp --ignore-scripts` and `npm test --prefix mcp`. Keep stdout reserved for the protocol. Exercise both approval and refusal without real hardware.

For an adapter, start with one device and one useful operation. Describe pairing, permissions, supported hardware, timeouts and how to stop it. Include a deterministic test for failure and a short app example. Keep platform dependencies out of the core. Mark hardware verification separately from mocked tests.

For performance changes, report Node version, CPU, workload and several runs of `node examples/bench.js`. The benchmark feeds one matching rule per event and uses a no-op handler. It excludes radio, model and network time.

Open a focused pull request with motivation, behavior changes and verification. Never include real tokens, household identifiers or camera frames. Use [private reporting](SECURITY.md) for vulnerabilities. Contributions use the [MIT license](LICENSE).

Be respectful, give actionable feedback and protect others' privacy. Report harmful behavior to the maintainer via the [GitHub profile](https://github.com/pravinkandala) or GitHub's reporting tools.
