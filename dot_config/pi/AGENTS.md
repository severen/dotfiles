# Global Instructions

## Tool Use

### Bash

- Commands already run in the current working directory. Do not prefix them
  with `cd` into that directory. Only `cd` when a command really has to run
  somewhere else, and prefer flags such as `git -C`, `jj -R`, or explicit paths
  when they exist.

### Version Control

- Create new repositories with `jj git init`.
- Prefer `jj` over `git` in repositories with a `.jj` directory, including
  ones colocated with Git. Use `git` only for operations `jj` cannot do.
- Use `git` in existing repositories that are not managed by `jj`.

## Code Style

These are defaults. Project instructions, existing conventions in the
codebase, and formatter or linter configuration take precedence.

- Order each file so it reads top to bottom: constants, types, and other
  declarations first, then functions ordered with callers above callees.
- Keep lines within 80 characters.
- Indent with spaces unless the language's standard tooling requires tabs
  (e.g. `gofmt` for Go).
- Use blank lines to separate code into groups of related statements.
