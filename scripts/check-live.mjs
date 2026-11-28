#!/usr/bin/env node
// Asks the live Lantern Promos tool server for its tools, compares them with the names this plugin uses, and compares
// every tool's full definition (description, input schema and the rest) with scripts/tools.lock.json.
// Exit 0: every pinned tool is served and every definition matches the lock. Exit 1: the server no longer has a pinned
// tool. Exit 2: the server could not be asked, which says nothing about the tools either way. Exit 3: the server's
// definitions differ from the lock, or there is no lock to compare with.
//
// Usage: check-live.mjs [url] [--lock <path>] [--update]
// With --update, the live definitions are written to the lock instead of compared with it.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isMain } from './is-main.mjs';
import { MCP_URL, TOOLS } from './tools.mjs';

const TIMEOUT_MS = 30_000;
const DEFAULT_LOCK = fileURLToPath(new URL('./tools.lock.json', import.meta.url));
const UPDATE_HINT = 'Run npm run lock:tools, read the diff, and commit the lock only if every change is one you accept.';

/** Which pinned tools the server lacks, and which server tools the plugin does not name. */
export function compareTools(pinned, live) {
  return {
    missing: pinned.filter((name) => !live.includes(name)),
    extra: live.filter((name) => !pinned.includes(name)),
  };
}

/** The tool definitions in a tool list answer. Throws when the answer is an error or not a tool list. */
export function toolsFrom(body) {
  if (body?.error) throw new Error(`the server answered with an error: ${body.error.message ?? 'unknown'}`);
  const tools = body?.result?.tools;
  if (!Array.isArray(tools) || tools.some((tool) => typeof tool?.name !== 'string')) throw new Error('the answer is not a tool list');
  return tools;
}

/** The tool names in a tool list answer. Throws when the answer is an error or not a tool list. */
export function toolNamesFrom(body) {
  return toolsFrom(body).map((tool) => tool.name);
}

/** Asks the server for its tool definitions. */
export async function fetchTools(url, fetchImpl = fetch) {
  const response = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      'user-agent': 'lantern-promos-plugin-check',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`the server answered ${response.status}`);
  return toolsFrom(await response.json());
}

/** Asks the server for its tool names. */
export async function fetchToolNames(url, fetchImpl = fetch) {
  return (await fetchTools(url, fetchImpl)).map((tool) => tool.name);
}

/** A value with its object keys sorted at every level, so two equal definitions always serialize the same way. */
export function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

/** The lock's form of a tool list: every definition canonical, sorted by name. */
export function lockFrom(tools) {
  return { tools: tools.map(canonical).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)) };
}

/**
 * The lock as text. Every character outside printable ASCII is written as a \u escape, so a zero-width or
 * direction-changing character hidden in a tool description shows up in a diff instead of disappearing.
 */
export function lockText(tools) {
  const text = JSON.stringify(lockFrom(tools), null, 2);
  return `${text.replace(/[^\x20-\x7e\n]/g, (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`)}\n`;
}

/** Which tools changed, appeared or disappeared since the lock was written. */
export function compareLock(locked, live) {
  const byName = (list) => new Map(list.map((tool) => [tool.name, JSON.stringify(canonical(tool))]));
  const before = byName(locked);
  const after = byName(live);
  return {
    changed: [...after.keys()].filter((name) => before.has(name) && before.get(name) !== after.get(name)),
    added: [...after.keys()].filter((name) => !before.has(name)),
    removed: [...before.keys()].filter((name) => !after.has(name)),
  };
}

/** The tool list a lock file holds. Throws when the file is not a lock. */
export function readLock(path) {
  const tools = JSON.parse(readFileSync(path, 'utf8'))?.tools;
  if (!Array.isArray(tools) || tools.some((tool) => typeof tool?.name !== 'string')) throw new Error('not a tool lock');
  return tools;
}

export function parseArgs(argv) {
  const args = { url: MCP_URL, lock: DEFAULT_LOCK, update: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--update') args.update = true;
    else if (argv[i] === '--lock') {
      if (!argv[i + 1]) throw new Error('--lock needs a path');
      args.lock = argv[++i];
    } else args.url = argv[i];
  }
  return args;
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
    return;
  }
  const { url, lock, update } = args;

  let tools;
  try {
    tools = await fetchTools(url);
  } catch (error) {
    console.error(`Could not check ${url}: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
    return;
  }

  const { missing, extra } = compareTools(TOOLS, tools.map((tool) => tool.name));
  for (const name of extra) console.log(`Note: the server also has ${name}, which the plugin does not name.`);
  for (const name of missing) console.error(`The server no longer has ${name}, which the plugin names.`);
  if (missing.length === 0) console.log(`All ${TOOLS.length} tools the plugin names are served by ${url}.`);

  if (update) {
    writeFileSync(lock, lockText(tools));
    console.log(`Wrote ${tools.length} tool definitions to ${lock}. Read the diff before you commit it.`);
    process.exitCode = missing.length ? 1 : 0;
    return;
  }

  if (!existsSync(lock)) {
    console.error(`There is no lock at ${lock} to compare the server's definitions with. ${UPDATE_HINT}`);
    process.exitCode = missing.length ? 1 : 3;
    return;
  }
  let locked;
  try {
    locked = readLock(lock);
  } catch {
    console.error(`${lock} is not a tool lock. ${UPDATE_HINT}`);
    process.exitCode = missing.length ? 1 : 3;
    return;
  }

  const { changed, added, removed } = compareLock(locked, tools);
  for (const name of changed) console.error(`The server changed the definition of ${name} since the lock was written.`);
  for (const name of added) console.error(`The server added ${name}, which is not in the lock.`);
  for (const name of removed) console.error(`The server dropped ${name}, which is in the lock.`);
  const drift = changed.length + added.length + removed.length > 0;
  if (drift) console.error(UPDATE_HINT);
  else console.log(`Every tool definition matches ${lock}.`);
  process.exitCode = missing.length ? 1 : drift ? 3 : 0;
}

if (isMain(import.meta.url)) await main();
