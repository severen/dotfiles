---
name: dotfiles
description: >-
  Find, edit and commit the dotfiles, which chezmoi manages from a jj
  repository at ~/.local/share/chezmoi. Use whenever a change touches
  configuration under the home directory (e.g. Pi, Neovim, Ghostty, Git, SSH),
  or when asked to commit such a change.
---

# Dotfiles

Chezmoi manages much of the configuration in the home directory. Its source
state at `~/.local/share/chezmoi` is the source of truth and a colocated jj
repository. Managed files in the home directory are copies, so a change is not
kept until it is in the source state and committed.

## Editing

To find the file to edit, `chezmoi source-path <target>...` prints the
absolute path in the source state for each file or directory under the home
directory, one per line. The lines are sorted by source path, not in argument
order. If any target is not managed, it fails with 'not managed' and prints
nothing.

Source names encode the target name and attributes:

- `dot_`: a leading `.`
- `private_`, `executable_`: modes 0600 and 0755
- `encrypted_` with `.age`: encrypted with age
- `.tmpl`: a Go template
- `run_once_before_`: a script that `chezmoi apply` runs once

For example, `private_dot_ssh/private_config.tmpl` is `~/.ssh/config`.

How to edit a file depends on how it is managed:

- Managed and not templated: edit the live file, then run `chezmoi re-add
  <path>`, which keeps attributes such as `private_` and `encrypted_`.
- Managed and templated: edit the source file, then run `chezmoi apply <path>`.
  Templated files are refused by `re-add`.
- Unmanaged: edit the file in place and leave it unmanaged. Run `chezmoi add
  <path>` only when asked, and add secrets with `--encrypt`. Never add machine
  state such as `auth.json`, `mcp-auth.json` and `sessions/` in
  `~/.config/pi`.

Always pass paths. Without them, `re-add` and `apply` act on every managed file,
and the home directory may have unrelated drift. Before running `re-add` or
`apply --force`, run `chezmoi status <path>`. If it prints `MM` before the
path, both the live file and the source state have changed since chezmoi last
wrote it, so decide which to keep.

Note that `.chezmoiignore` is also a template and skips some files on some
hosts. Check `chezmoi hostname` before treating a host-specific rule as a
mistake.

## Committing

Commit only the paths you changed, as the source state may have unrelated edits.
With `-R`, prefix paths with `root:`, or jj resolves them relative to the
current directory:

```sh
jj -R ~/.local/share/chezmoi commit root:dot_config/pi/skills \
  -m 'pi: add dotfiles skill'
```

Messages are `<scope>: <lowercase imperative summary>`. The scope is usually
the program being configured (`pi`, `nvim`, `ghostty`, `ssh`, `bash_profile`),
except for:

- `chezmoi`: chezmoi's own configuration, such as `.chezmoi.toml.tmpl`,
  `.chezmoiignore` and `.update.sh`.
- `meta`: the repository itself, such as `README.md` and `LICENSE`.
