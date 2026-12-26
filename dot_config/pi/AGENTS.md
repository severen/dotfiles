# Global Instructions

These apply in every project unless a section says otherwise.

## Prose

These rules apply to replies, code comments, commit messages and
descriptions, documentation, and other human-readable text.

- Use New Zealand English (e.g. 'colour', 'behaviour', 'organise').
- Prefer literal wording to physical metaphors such as 'carries',
  'holds', 'lands', 'surfaces', 'lives in', 'sits', 'plumbs', or 'bakes
  in'. Say what actually happens: 'the request includes a token', not
  'the request carries a token'; 'the struct contains the parsed
  options', not 'the struct holds the parsed options'; 'the error is
  reported', not 'the error surfaces'. Established technical terms are
  fine, such as 'stack', 'pipe', 'leak', or a statement that 'holds'.
- Do not use 'names' as a default verb for what text or output says.
  Prefer a more conventional verb such as 'describes', 'states',
  'identifies', or 'lists': 'the message describes the problem', not
  'the message names the problem'. 'Names' is fine when something
  gives or states an actual name (e.g. 'the flag names the output
  file').
- Use single quotes for quotations, and double quotes only for a quotation
  nested inside one (e.g. 'It printed "no such file" and exited.').
- Do not use double quotes for emphasis or scare quotes.
- Use straight quotes, not typographic quotes.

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

- Never prefix a command with `cd` into the current working directory;
  the shell is already there.
- When a command works on paths outside the current working directory,
  pass them as arguments or use flags that set the directory a command
  runs in, such as `git -C` or `jj -R`. Write each path out in full
  wherever it is needed rather than assigning it to a variable first.
  Use a plain `cd` only as a last resort.
- Prefer to start each command with the program being run, so the first
  words show what it does. Leading assignments or environment overrides
  are fine when they are needed, such as for a value computed at run
  time, but not as shorthand for a literal path.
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

## Version Control

- Create new repositories with `jj git init`.
- Prefer `jj` over `git` in repositories with a `.jj` directory, including
  ones colocated with Git. Use `git` only for operations `jj` cannot do.
- Use `git` in existing repositories that are not managed by `jj`.
- Use the squash workflow: `jj describe -m <description>` to name the work,
  `jj new` to start an empty scratch change, then `jj squash` (optionally
  with file paths) to move changes into the named commit.
- Commits whose descriptions start with `wip:` or `private:` are local work
  that `jj` refuses to push (see `git.private-commits` in
  `~/.config/jj/config.toml`). Do not push, reword, or abandon them unless
  asked.
- Keep commits bisectable: each should be one logical change, with its
  tests, that builds and passes the tests on its own. Split large changes
  into steps that each work, rather than breaking something and fixing it
  in a later commit.

## Code

These are defaults. Project instructions, existing conventions, and each
project's tooling and configuration take precedence.

### Formatting and Structure

- Keep lines within 80 characters.
- Indent with spaces unless the language's standard tooling requires tabs
  (e.g. `gofmt` for Go).
- Use blank lines to separate code into groups of related statements.
- Put a blank line before control flow, including blocks such as `try`
  and `with` and jumps such as `return` and `yield`. Leave it out when
  the control flow starts a block, follows a docstring, or directly
  follows assignments to variables it uses, such as a loop counter.
- Order each file so it reads top to bottom: constants, types, and other
  declarations first, with types above the types they reference, then
  functions ordered with callers above callees. Place constructs that
  attach behaviour to a type, such as `impl` in Rust or `instance` in
  Haskell, directly after the type.
- Use US English in symbols such as identifiers, keys, and command-line flags
  (e.g. `color`, `normalize`), matching common library and API usage. Keep the
  existing spelling of symbols from the codebase or external APIs.

### Comments and Documentation

- Do not write comments other than documentation and comments that
  tooling requires (e.g. `# noqa`, `// biome-ignore`). Leave other
  comments for the user to add during review.
- In documentation, describe what an item is or does, what it accepts
  and returns, and, when relevant, why it exists or behaves as it does.
  Do not describe how it is implemented.
- Document functions, methods, constructors, macros, and other callable
  items in the imperative mood (e.g. 'Return the sum of the values.').
- Document types, constants, fields, and other items with noun phrases
  (e.g. 'An arbitrary-precision integer type that ...').

### Python

- Use `uv` for projects, dependencies, and virtual environments, and `uv run`
  to run scripts and tools, instead of `pip`, `venv`, or `poetry`.
- Use `ruff` for linting and formatting, and `ty` for type checking.
- Annotate all function parameters and return values with types, as well as
  variables whose types cannot be inferred.

### JavaScript and TypeScript

- Use `pnpm` for dependencies and scripts instead of `npm` or `yarn`.
- Use Biome for linting and formatting JavaScript, TypeScript, JSON, and CSS
  instead of ESLint or Prettier.
