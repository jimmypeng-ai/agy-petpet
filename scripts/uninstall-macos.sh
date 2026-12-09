#!/usr/bin/env bash
set -euo pipefail

PURGE_SKINS=false
for arg in "$@"; do
  case "$arg" in
    --purge-skins) PURGE_SKINS=true ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Usage: $0 [--purge-skins]" >&2
      exit 1
      ;;
  esac
done

pkill -x PetPetOverlay >/dev/null 2>&1 || true

for app_path in "$HOME/Applications/PetPetOverlay.app" "/Applications/PetPetOverlay.app"; do
  if [[ -e "$app_path" ]]; then
    rm -rf "$app_path"
    echo "Removed $app_path"
  fi
done

PLUGIN_LINK="$HOME/.gemini/config/plugins/petpet"
if [[ -L "$PLUGIN_LINK" ]]; then
  rm -f "$PLUGIN_LINK"
  echo "Removed symlink $PLUGIN_LINK"
fi

if [[ -d "$HOME/.petpet/plugin" ]]; then
  rm -rf "$HOME/.petpet/plugin"
  echo "Removed $HOME/.petpet/plugin"
fi

if [[ "$PURGE_SKINS" == "true" && -d "$HOME/.petpet/local-skins" ]]; then
  rm -rf "$HOME/.petpet/local-skins"
  echo "Purged $HOME/.petpet/local-skins"
else
  echo "Kept personal custom skins in $HOME/.petpet/local-skins (pass --purge-skins to delete)."
fi

echo "PetPet uninstalled."
