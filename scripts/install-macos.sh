#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NO_LAUNCH=false

for arg in "$@"; do
  case "$arg" in
    --no-launch) NO_LAUNCH=true ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Usage: $0 [--no-launch]" >&2
      exit 1
      ;;
  esac
done

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Error: scripts/install-macos.sh currently supports macOS only." >&2
  exit 1
fi

for cmd in node pnpm swiftc; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    echo "Error: required command '$cmd' not found in PATH." >&2
    exit 1
  fi
done

echo "[1/4] Installing workspace dependencies..."
cd "$REPO_ROOT"
pnpm install

echo "[2/4] Building @petpet/engine, Studio web/MCP bundle, and MCP server..."
pnpm build

echo "[3/4] Building native macOS overlay app & CLI tools (Swift)..."
pnpm build:overlay

echo "[4/4] Linking Antigravity plugin & initializing local skin directory..."
mkdir -p "$HOME/.petpet/local-skins" "$HOME/.gemini/config/plugins"
PLUGIN_TARGET="$HOME/.gemini/config/plugins/petpet"
if [[ -L "$PLUGIN_TARGET" || ! -e "$PLUGIN_TARGET" ]]; then
  ln -sfn "$REPO_ROOT/plugin" "$PLUGIN_TARGET"
  echo "Linked $PLUGIN_TARGET -> $REPO_ROOT/plugin"
else
  echo "Skipped plugin link: $PLUGIN_TARGET already exists as a non-symlink directory."
fi

if [[ "$NO_LAUNCH" == "false" ]]; then
  pkill -x PetPetOverlay >/dev/null 2>&1 || true
  sleep 0.3
  open "$REPO_ROOT/packages/macos-overlay/dist/PetPetOverlay.app"
  echo "Launched PetPetOverlay.app"
fi

echo "Done."
