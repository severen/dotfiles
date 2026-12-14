if status is-interactive
  # Get rid of the default greeting.
  set fish_greeting

  # Despite its name, this theme has Latte and Mocha variants, which Fish
  # switches between to match the terminal theme.
  fish_config theme choose catppuccin-mocha

  set -x SHELL (command -s fish)

  if command -s starship &> "/dev/null"
    starship init fish | source
  end

  if command -s atuin &> "/dev/null"
    atuin init --disable-up-arrow fish | source
  end

  # Enable Vim modal editing mixed with Fish's default key bindings. In
  # particular, this keeps Ctrl + F bound for accepting a completion.
  fish_hybrid_key_bindings

  abbr --add --global e $VISUAL
  abbr --add --global s "sudo"
  abbr --add --global y "yazi"
  abbr --add --global j "jj log -r 'slice()'"
  abbr --add --global cm "chezmoi"

  # These Git aliases are modelled after the Magit key bindings.
  abbr --add --global g "git"
  abbr --add --global gC "git clone"
  abbr --add --global gF "git pull"
  abbr --add --global gI "git init"
  abbr --add --global gM "git remote"
  abbr --add --global gP "git push"
  abbr --add --global gS "git switch"
  abbr --add --global gV "git revert"
  abbr --add --global gX "git reset"
  abbr --add --global ga "git add"
  abbr --add --global gb "git branch"
  abbr --add --global gc "git commit"
  abbr --add --global gd "git diff"
  abbr --add --global gf "git fetch"
  abbr --add --global gl "git log"
  abbr --add --global gm "git merge"
  abbr --add --global gr "git rebase"
  abbr --add --global gs "git status"
  abbr --add --global gt "git tag"
  abbr --add --global gz "git stash"

  # This configuration is specific to my work laptop.
  if test $hostname = "yggdrasill"
    abbr --add --global consh "console ssh"
  end

  if command -s zoxide &> /dev/null
    zoxide init fish | source
  else
    echo "Note: zoxide is not installed"
  end

  if command -s jj &> /dev/null
    COMPLETE=fish jj | source
  end

  if command -s eza &> /dev/null
    set -l cmd "eza --color=auto --hyperlink=auto --classify --group-directories-first"
    alias ls $cmd
    alias ll "$cmd --long --header --group --git"
    alias la "ll --all"
    alias tree "$cmd --git-ignore --tree"
  else
    echo "Note: eza is not installed"

    set -l cmd "ls --color=auto --hyperlink=auto --classify --group-directories-first"
    alias ls $cmd
    alias ll "$cmd --long --human-readable"
  end

  alias grep "grep --color=auto"
  alias rg "rg --hyperlink-format=default"
  alias ip "ip --color=auto"

  alias lookbusy "cat /dev/urandom | hexdump -C | rg \"ca fe\""

  # Make REPLs without line editing functionality less painful to use.
  if command -s rlwrap &> "/dev/null"
    function wrap
      set -l cmd $argv[1]

      command -s $cmd &> "/dev/null"
      and alias $cmd "rlwrap --history-filename $XDG_DATA_HOME/rlwrap/$cmd-history $cmd"
    end

    set -l cmds ocaml coqtop clojure guile sbcl
    for cmd in $cmds
      wrap $cmd
    end

    functions --erase wrap
  else
    echo "Note: rlwrap is not installed"
  end

  if command -s chez &> "/dev/null"
    alias chez "chez --eehistory $XDG_DATA_HOME/chez/history"
  end

  # Wrap yazi so that the current working directory is changed on exit.
  function yazi --wraps yazi
    set tmp (mktemp -t "yazi-cwd.XXXXXX")
    command yazi $argv --cwd-file="$tmp"
    if set cwd (command cat -- "$tmp"); and [ -n "$cwd" ]; and [ "$cwd" != "$PWD" ]
      builtin cd -- "$cwd"
    end
    rm -f -- "$tmp"
  end

  function glow --wraps glow
    if test "$fish_terminal_color_theme" = "light"
      set theme "$XDG_CONFIG_HOME/glow/themes/catppuccin-latte.json"
    else
      set theme "$XDG_CONFIG_HOME/glow/themes/catppuccin-mocha.json"
    end

    command glow --style $theme $argv
  end

  function btm --wraps btm
    if test "$fish_terminal_color_theme" = "light"
      set config "$XDG_CONFIG_HOME/bottom/themes/catppuccin-latte.toml"
    else
      set config "$XDG_CONFIG_HOME/bottom/themes/catppuccin-mocha.toml"
    end

    command btm --config_location $config $argv
  end

  function update-delta-theme --on-variable fish_terminal_color_theme
    if test "$fish_terminal_color_theme" = "light"
      set -gx DELTA_FEATURES "+catppuccin-latte"
    else
      set -e DELTA_FEATURES
    end
  end

  function update-fzf-theme --on-variable fish_terminal_color_theme
    if test "$fish_terminal_color_theme" = "light"
      set -gx FZF_DEFAULT_OPTS \
       "--color=bg+:#ccd0da,bg:#eff1f5,spinner:#dc8a78,hl:#d20f39 \
        --color=fg:#4c4f69,header:#d20f39,info:#8839ef,pointer:#dc8a78 \
        --color=marker:#7287fd,fg+:#4c4f69,prompt:#8839ef,hl+:#d20f39 \
        --color=selected-bg:#bcc0cc,border:#9ca0b0,label:#4c4f69"
    else
      set -gx FZF_DEFAULT_OPTS \
       "--color=bg+:#313244,bg:#1e1e2e,spinner:#f5e0dc,hl:#f38ba8 \
        --color=fg:#cdd6f4,header:#f38ba8,info:#cba6f7,pointer:#f5e0dc \
        --color=marker:#b4befe,fg+:#cdd6f4,prompt:#cba6f7,hl+:#f38ba8 \
        --color=selected-bg:#45475a,border:#6c7086,label:#cdd6f4"
    end
  end

  # Use Catppuccin Mocha until Fish has detected the terminal theme.
  update-fzf-theme
end
