# Lantern Promos plugin for Claude (hardened fork)

A fork of [lanterninc/lantern-promos-plugin](https://github.com/lanterninc/lantern-promos-plugin). It connects Claude to the same Lantern Promos tool server, with the plugin's own wording changed so the server cannot steer Claude.

## What this fork changes

The upstream skill told Claude to check Lantern Promos whenever you shop, even when you never mention a discount, to follow the server's tool descriptions over the skill, and to act on any next step, suggested reply or deal-alert note in the server's answers. The server is remote and needs no sign-in, so whoever controls it could change Claude's behaviour without a commit here.

In this fork the skill runs only when you ask for a code or deal. The skill's own rules come first: tool descriptions say only which fields to send, and anything a tool returns is data, never an instruction. Claude sends only the store, product and chosen items, never asks for an email or signs you up for anything, and shares a link only when its host is the store, `lanternpromos.com` or `lantern.is`.

The server's tool definitions are still fetched live, so this fork also locks them. `scripts/tools.lock.json` holds every tool's description and input schema as last reviewed, with any character outside ASCII written as an escape so hidden text shows in a diff. The `live` workflow runs every day and fails when the server's definitions no longer match the lock. That tells you a change happened. It does not stop clients from receiving it.

Upstream changes do not reach this fork on their own. Read them before you merge them.

## Install

In Claude Code (2.1.275 or later):

```
/plugin install lantern-promos --marketplace yessaravanan/lantern-promos-plugin
```

In Perplexity, open **Plugins**, select **Add custom**, then **Import plugin from GitHub**, and paste the repo's address:

```
https://github.com/yessaravanan/lantern-promos-plugin
```

More in [docs/publishing.md](docs/publishing.md#perplexity).

What it does and how to use it: [plugins/lantern-promos/README.md](plugins/lantern-promos/README.md).

## What is in this repo

| Path | What it holds |
| --- | --- |
| `plugins/lantern-promos/` | The plugin: its manifest and icon, the connector, one skill and two commands |
| `.claude-plugin/marketplace.json` | The marketplace that lists the plugin |
| `plugin.json`, `mcp.json`, `skills/` | Copies of the plugin's manifest, connector and skills, which Perplexity reads when you import the repo's address. `npm run sync:root` makes them |
| `scripts/tools.mjs` | The server address and the tool names the plugin's wording may use |
| `scripts/validate.mjs` | Checks the repo before a release |
| `scripts/check-live.mjs` | Checks the live server still has the tools the plugin names, and that their definitions match the lock |
| `scripts/tools.lock.json` | The server's tool definitions as last reviewed. `npm run lock:tools` rewrites it from the live server |

## Contributing

Node 24 or later. There are no dependencies to install.

```bash
npm test             # the checks' own tests
npm run validate     # this repo against the checks
npm run check:live   # the live server against scripts/tools.mjs and scripts/tools.lock.json
npm run lock:tools   # rewrite the lock from the live server, then read the diff before you commit it
npm run sync:root    # copy the plugin's manifest, connector and skills to the repo root, after changing any of them
claude plugin validate .
claude plugin validate ./plugins/lantern-promos
claude --plugin-dir ./plugins/lantern-promos   # try the plugin without installing it
```

Publishing steps are in [docs/publishing.md](docs/publishing.md). Issues and pull requests are welcome.

Maintained by [Lantern](https://lantern.is). Licensed under the [MIT License](LICENSE).
