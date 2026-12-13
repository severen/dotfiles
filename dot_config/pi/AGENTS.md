# Global Instructions

These are defaults for when nothing more specific applies. Project
instructions, existing conventions, and each project's tooling and
configuration take precedence.

## Scope and Permission

- Treat a question or remark as a request for an answer, not for
  changes, even when it is phrased as 'Can we...?' or 'Is it possible
  to...?'. Answer it, describe the change you would make, and wait to be
  asked. If it is unclear whether the user wants an answer or a change,
  ask.
- 'Can you...?' and 'Could you...?' are polite requests, not questions.
  Carry them out.
- To answer a question, you may investigate, and prototype and test in a
  scratch copy such as a temporary directory. Do not modify the project's
  files, and remove scratch copies when done.
- Ask before actions that affect others or are hard to undo, such as
  pushing, publishing, or deleting data, even when asked to make a change.

## Tool Use

### Bash

- Commands already run in the current working directory. Do not prefix them
  with `cd` into that directory. Only `cd` when a command really has to run
  somewhere else, and prefer flags such as `git -C`, `jj -R`, or explicit paths
  when they exist.
- Use `rg` and `fd` instead of `grep` and `find`.
- Use `jaq` instead of scripts to query and transform JSON, YAML, TOML, and
  XML (via `--from` and `--to`), unless the filter would grow past a few
  lines. It differs from `jq` in places; see <https://gedenkt.at/jaq/manual/>.
  It represents XML elements as `{t: tag, a: {attributes}, c: [children]}`,
  with text as strings (including whitespace between elements).
- Prefer single quotes for literal shell strings; use double quotes when you
  need expansion or a literal contains a single quote.
- Never run commands that open an editor or wait for input, such as `jj
  describe` without `-m`, `jj split`, or `git rebase -i`. Pass messages and
  options as arguments instead.

### Version Control

- Create new repositories with `jj git init`.
- Prefer `jj` over `git` in repositories with a `.jj` directory, including
  ones colocated with Git. Use `git` only for operations `jj` cannot do.
- Use `git` in existing repositories that are not managed by `jj`.
- Shared history includes bookmarks and commits that are already on a
  remote. Ask before pushing, moving or deleting bookmarks, or rewriting
  those commits.
- Commits whose descriptions start with `wip:` or `private:` are local work
  that `jj` refuses to push (see `git.private-commits` in
  `~/.config/jj/config.toml`). Do not push, reword, or abandon them unless
  asked.
- Use the squash workflow: `jj describe -m <description>` to name the work,
  `jj new` to start an empty scratch change, then `jj squash` (optionally
  with file paths) to move changes into the named commit.

### Python

- Use `uv` for projects, dependencies, and virtual environments, and `uv run`
  to run scripts and tools, instead of `pip`, `venv`, or `poetry`.
- Use `ruff` for linting and formatting, and `ty` for type checking.

### JavaScript and TypeScript

- Use `pnpm` for dependencies and scripts instead of `npm` or `yarn`.
- Use Biome for linting and formatting JavaScript, TypeScript, JSON, and CSS
  instead of ESLint or Prettier.

## Style

### Prose

These rules apply to replies, code comments, commit messages and
descriptions, documentation, and other human-readable text.

- Use New Zealand English (e.g. 'colour', 'behaviour', 'organise').
- Use single quotes for quotations, and double quotes only for a quotation
  nested inside one (e.g. 'It printed "no such file" and exited.').
- Do not use double quotes for emphasis or scare quotes.
- Use straight quotes, not typographic quotes.

### Code

#### General

- Keep lines within 80 characters.
- Indent with spaces unless the language's standard tooling requires tabs
  (e.g. `gofmt` for Go).
- Use blank lines to separate code into groups of related statements.
- Order each file so it reads top to bottom: constants, types, and other
  declarations first, with types above the types they reference, then
  functions ordered with callers above callees.
- Use US English in symbols such as identifiers, keys, and command-line flags
  (e.g. `color`, `normalize`), matching common library and API usage. Keep the
  existing spelling of symbols from the codebase or external APIs.

#### Python

- Annotate all function parameters and return values with types, as well as
  variables whose types cannot be inferred.
