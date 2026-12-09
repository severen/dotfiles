#!/usr/bin/env bash

set -eu

# This script only exists to be used via `chezmoi update`, which applies the
# updated source state after the script finishes.

BLUE='\033[0;34m'
GREY='\033[0;90m'
RESET='\033[0m'

exec_cmd() {
  echo -e "${BLUE}\$${RESET} $*"
  "$@"
}

exec_cmd jj git fetch
exec_cmd jj log

echo -e "${BLUE}=>${RESET} Proceed? ${GREY}[Y/n]${RESET}"
if ! read -r answer; then
  exit 1
fi

case "$answer" in
  [nN]*)
    echo "Update cancelled."
    exit 1
    ;;
esac

exec_cmd jj up

if [[ "${CHEZMOI_COMMAND:-}" != update ]]; then
  exec_cmd chezmoi apply
fi
