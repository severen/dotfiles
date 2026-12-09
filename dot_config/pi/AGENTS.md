# Global Instructions

## Tool Use

### Bash

- Commands already run in the current working directory. Do not prefix them
  with `cd` into that directory. Only `cd` when a command really has to run
  somewhere else, and prefer flags such as `git -C`, `jj -R`, or explicit paths
  when they exist.
- Use `rg` and `fd` instead of `grep` and `find`.
- Never run commands that open an editor or wait for input, such as `jj
  describe` without `-m`, `jj split`, or `git rebase -i`. Pass messages and
  options as arguments instead.

### Version Control

- Create new repositories with `jj git init`.
- Prefer `jj` over `git` in repositories with a `.jj` directory, including
  ones colocated with Git. Use `git` only for operations `jj` cannot do.
- Use `git` in existing repositories that are not managed by `jj`.
- Ask before changing shared history: pushing, moving or deleting bookmarks,
  or rewriting commits that are already on a remote.
- Commits whose descriptions start with `wip:` or `private:` are local work
  that `jj` refuses to push (see `git.private-commits` in
  `~/.config/jj/config.toml`). Do not push, reword, or abandon them unless
  asked.

## Writing

- Use New Zealand English in prose: comments, documentation, commit
  messages, and replies (e.g. 'colour', 'behaviour', 'organise').
- Use US English in code symbols such as identifiers, keys, and command-line
  flags (e.g. `color`, `normalize`), matching common library and API usage.
- Keep the existing spelling of symbols from the codebase or external APIs.
- Use single quotes for quotations in prose, and double quotes for quotations
  inside them. String literals in code follow the language and project style.

## Code Style

These are defaults. Project instructions, existing conventions in the
codebase, and formatter or linter configuration take precedence.

- Order each file so it reads top to bottom: constants, types, and other
  declarations first, then functions ordered with callers above callees.
- Keep lines within 80 characters.
- Indent with spaces unless the language's standard tooling requires tabs
  (e.g. `gofmt` for Go).
- Use blank lines to separate code into groups of related statements.
