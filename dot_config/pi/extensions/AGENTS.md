# AGENTS.md

This directory contains personal extensions for Pi. It is Pi's global extensions
directory, so Pi auto-discovers each `*/index.ts` and loads it with jiti.
Changes take effect after `/reload` in a running session.

## Layout

- `bash-timeout/`: replaces the bash tool with one that applies a default
  timeout (`bashTimeout.default` in Pi's settings) and adds a prompt rule.
- `editor-context/`: Unix socket server that editors push their open file and
  cursor to; adds hidden context and an `editor_context` tool.
- `handoff/`: `/handoff` command that drafts a prompt for a new session.
- `notify/`: OSC 777 desktop notification when a run ends while the terminal
  is unfocused.
- `questionnaire/`: tool for asking one or more questions in the TUI; a single
  question uses an option list, several use tabs.
- `sitehost/`: model provider for the SiteHost AI Platform.
- `testing/`: shared test helpers, not an extension (it has no `index.ts`).

## Dependencies

There is no `package.json` and no `node_modules`. Pi supplies
`@earendil-works/*`, `typebox` and its other packages at runtime from its
global install at `/usr/lib/node_modules/pi`:

- `tsconfig.json` maps module paths there for type checking only.
- `testing/register.mjs` adds the same fallback to Node's resolver for tests.

Do not add a `package.json` or install packages to satisfy imports. Use only
Node built-ins and what Pi already ships. Pi's own docs and type declarations
under `/usr/lib/node_modules/pi` are the reference for its API.

## Checks

```sh
tsc -p .                                         # type check
biome check .                                    # lint and format check
biome check --write .                            # apply safe fixes
node --import ./testing/register.mjs --test      # run all tests
```

## Tests

- Tests live beside the extension as `index.test.ts` and use `node:test` with
  `node:assert/strict`. Node runs the TypeScript directly, so use only
  erasable syntax (no enums, namespaces or parameter properties) and import
  local files with their `.ts` extension.
- The `testing/session.ts` module runs extensions end to end in a real Pi
  session with a scripted model, in-memory settings and storage, and a temporary
  working directory. Prefer it over mocking Pi's API. It fails the test on
  extension load or event errors and on unconsumed scripted responses.
- Tests must not touch the network or the user's Pi configuration.

## Conventions

- Start each extension's `index.ts` with a doc comment describing what it
  does and how it behaves, and give constants, types and functions their own
  doc comments.
- Read extension settings from a single namespaced key in Pi's settings (e.g.
  `bashTimeout`), validate them, and fall back to defaults on bad values.
- Make extensions safe to `/reload`: do not stack hooks, listeners or
  patches, and clean up servers and sockets when the session ends.
- Code that relies on Pi's private internals must say so in a comment, since
  any Pi update can break it.
