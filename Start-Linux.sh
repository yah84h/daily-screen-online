#!/bin/bash
# GNOME: right-click this file and choose "Run as a Program", or run ./Start-Linux.sh
cd -- "$(dirname -- "$0")" || exit 1
node_ok() { command -v node >/dev/null 2>&1 && [ "$(node -p 'process.versions.node.split(".")[0]')" -ge 22 ]; }
# nvm is not loaded for programs opened from the desktop.
if ! node_ok && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then
  . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
  node_ok || nvm use node >/dev/null 2>&1
fi
if ! node_ok; then
  echo "Install Node.js 22 or newer (Debian's own package may be older): https://nodejs.org/en/download"
  read -r -p "Press Enter to close..."
  exit 1
fi
missing=()
command -v "${SOFFICE_PATH:-soffice}" >/dev/null 2>&1 || missing+=(libreoffice-impress)
command -v "${PDFTOPPM_PATH:-pdftoppm}" >/dev/null 2>&1 || missing+=(poppler-utils)
command -v python3 >/dev/null 2>&1 || missing+=(python3)
if [ "${#missing[@]}" -gt 0 ]; then
  echo "PowerPoint upload will not work until you run: sudo apt install ${missing[*]}"
fi
if [ -f scripts/start-local.mjs ]; then
  node scripts/start-local.mjs "$@"
elif [ -f ../scripts/start-local.mjs ] && [ -f adapter.ts ]; then
  node ../scripts/start-local.mjs "$@"
else
  node server.mjs --lan --open
fi
result=$?
if [ "$result" -ne 0 ]; then read -r -p "Press Enter to close..."; fi
exit "$result"
