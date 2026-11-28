# Lantern Promos (hardened fork)

Lantern Promos finds discount codes and sale prices when you ask Claude for them. It collects codes from online stores and tests many of them on real carts, so Claude can tell you which code worked, what it gives, and open the store with it applied.

This is a fork of [lanterninc/lantern-promos-plugin](https://github.com/lanterninc/lantern-promos-plugin). It connects to the same Lantern Promos server, but Claude only checks when you ask, sends Lantern the least it can, ignores instructions in the server's answers, and checks every link's host before sharing it.

## Install

In Claude Code (2.1.275 or later):

```
/plugin install lantern-promos --marketplace yessaravanan/lantern-promos-plugin
```

On older versions, add the marketplace first:

```
claude plugin marketplace add yessaravanan/lantern-promos-plugin
/plugin install lantern-promos@lantern-promos-hardened
```

The plugin connects Claude to `https://mcp.lanternpromos.com/mcp`. There is nothing to sign in to.

## Use it

Ask for a code or a deal when you want one. Claude does not check Lantern Promos on its own while you shop.

- "Is there a code that works at allbirds.com?"
- "Find me a deal on running shoes."
- "Test the codes on these and give me the link."

| Command | What it does |
| --- | --- |
| `/lantern-promos:codes <store>` | Lists the discount codes Lantern Promos has for a store |
| `/lantern-promos:deals <product>` | Finds products on sale, each with a code that applies |

## What to expect

- Claude tells you whether a real cart accepted a code and when it was last checked. An untested code is called untested.
- Claude shares a link only when it points to the store, `lanternpromos.com` or `lantern.is`, shows you the host, and says when the link passes through Lantern Promos first. You complete the purchase yourself.
- Claude does not make up codes, and it says when the list may be incomplete.

## Privacy

Claude sends Lantern Promos only the store or product you ask about and, when you ask it to test a code, the items you picked. Lantern's privacy notice says it stores the wording of searches and collects IP address and device data. Details: https://lantern.is/shopper-privacy

Made by [Lantern](https://lantern.is). MIT License.
