#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SKIP_BUILD=false
RAW_VERSION=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-build)
      SKIP_BUILD=true
      shift
      ;;
    --version)
      RAW_VERSION="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1" >&2
      echo "Usage: $0 [--version v0.1.0] [--skip-build]" >&2
      exit 1
      ;;
  esac
done

if [[ -z "$RAW_VERSION" ]]; then
  RAW_VERSION="$(node -p "require('${REPO_ROOT}/package.json').version")"
fi
if [[ "$RAW_VERSION" == v* ]]; then
  VERSION="$RAW_VERSION"
else
  VERSION="v${RAW_VERSION}"
fi

cd "$REPO_ROOT"

if [[ "$SKIP_BUILD" == "false" ]]; then
  echo "[1/3] Building JS/MCP bundles..."
  pnpm build
  echo "[2/3] Building universal macOS binaries (arm64 + x86_64)..."
  bash packages/macos-overlay/build.sh --universal
fi

OUT_ROOT="${REPO_ROOT}/dist-release"
STAGE_NAME="PetPet-${VERSION}-macos"
STAGE_DIR="${OUT_ROOT}/${STAGE_NAME}"
ZIP_PATH="${OUT_ROOT}/PetPet-${VERSION}-macos-universal.zip"

rm -rf "${STAGE_DIR}" "${ZIP_PATH}"
mkdir -p "${STAGE_DIR}/plugin/bin" "${STAGE_DIR}/plugin/mcp-server"

echo "[3/3] Assembling release bundle at ${ZIP_PATH}..."

ditto "${REPO_ROOT}/packages/macos-overlay/dist/PetPetOverlay.app" "${STAGE_DIR}/PetPetOverlay.app"

cp "${REPO_ROOT}/plugin/plugin.json" "${STAGE_DIR}/plugin/plugin.json"
cp "${REPO_ROOT}/plugin/hooks.json" "${STAGE_DIR}/plugin/hooks.json"
cp "${REPO_ROOT}/plugin/mcp_config.json" "${STAGE_DIR}/plugin/mcp_config.json"
cp -R "${REPO_ROOT}/plugin/assets" "${STAGE_DIR}/plugin/assets"
cp -R "${REPO_ROOT}/plugin/skills" "${STAGE_DIR}/plugin/skills"
cp -R "${REPO_ROOT}/plugin/sidecars" "${STAGE_DIR}/plugin/sidecars"
cp -R "${REPO_ROOT}/plugin/mcp-server/dist" "${STAGE_DIR}/plugin/mcp-server/dist"

cp "${REPO_ROOT}/plugin/bin/petpet-install-skin.mjs" "${STAGE_DIR}/plugin/bin/petpet-install-skin.mjs"
cp "${REPO_ROOT}/plugin/bin/petpet-emit.mjs" "${STAGE_DIR}/plugin/bin/petpet-emit.mjs"
cp "${REPO_ROOT}/plugin/bin/petpet-emit" "${STAGE_DIR}/plugin/bin/petpet-emit"
cp "${REPO_ROOT}/plugin/bin/petpet-cutout" "${STAGE_DIR}/plugin/bin/petpet-cutout"
cp "${REPO_ROOT}/plugin/bin/petpet-clean-sprite" "${STAGE_DIR}/plugin/bin/petpet-clean-sprite"
chmod +x \
  "${STAGE_DIR}/plugin/bin/petpet-install-skin.mjs" \
  "${STAGE_DIR}/plugin/bin/petpet-emit.mjs" \
  "${STAGE_DIR}/plugin/bin/petpet-emit" \
  "${STAGE_DIR}/plugin/bin/petpet-cutout" \
  "${STAGE_DIR}/plugin/bin/petpet-clean-sprite"

cat > "${STAGE_DIR}/install.command" <<'INSTALLER'
#!/usr/bin/env bash
set -euo pipefail

STAGE_DIR="$(cd "$(dirname "$0")" && pwd)"
INSTALL_DIR="${PETPET_INSTALL_DIR:-$HOME/Applications}"
APP_TARGET="${INSTALL_DIR}/PetPetOverlay.app"
PLUGIN_STORE="${HOME}/.petpet/plugin"
PLUGIN_LINK="${HOME}/.gemini/config/plugins/petpet"

mkdir -p "${INSTALL_DIR}" "${HOME}/.petpet/local-skins" "${HOME}/.gemini/config/plugins"

pkill -x PetPetOverlay >/dev/null 2>&1 || true
sleep 0.25

rm -rf "${APP_TARGET}"
ditto "${STAGE_DIR}/PetPetOverlay.app" "${APP_TARGET}"

rm -rf "${PLUGIN_STORE}"
mkdir -p "${PLUGIN_STORE}"
ditto "${STAGE_DIR}/plugin" "${PLUGIN_STORE}"

if [[ -L "${PLUGIN_LINK}" || ! -e "${PLUGIN_LINK}" ]]; then
  ln -sfn "${PLUGIN_STORE}" "${PLUGIN_LINK}"
else
  echo "Warning: ${PLUGIN_LINK} is an existing non-symlink directory; left untouched."
fi

xattr -dr com.apple.quarantine "${APP_TARGET}" >/dev/null 2>&1 || true
xattr -dr com.apple.quarantine "${PLUGIN_STORE}" >/dev/null 2>&1 || true

if [[ "${PETPET_NO_LAUNCH:-0}" != "1" ]]; then
  open "${APP_TARGET}"
fi

echo "Installed PetPetOverlay.app -> ${APP_TARGET}"
echo "Installed Antigravity plugin -> ${PLUGIN_LINK}"
INSTALLER
chmod +x "${STAGE_DIR}/install.command"

cat > "${STAGE_DIR}/README-INSTALL.txt" <<'NOTE'
PetPet macOS Universal Release (Zero-Build)
==========================================

Quick Install:
1. Run `bash install.command` in Terminal (or double-click `install.command`).
2. `PetPetOverlay.app` will be installed into `~/Applications/PetPetOverlay.app`
   and Antigravity plugin hooks/skills/MCP will be linked to `~/.gemini/config/plugins/petpet`.
3. Look for the paw icon in the macOS menu bar and your floating desktop pet.

If Finder warns on unsigned open-source builds:
- Right-click `PetPetOverlay.app` -> Open, or run:
  `xattr -dr com.apple.quarantine ~/Applications/PetPetOverlay.app`

Requirements:
- macOS 13+ (Apple Silicon arm64 or Intel x86_64)
- Node.js 18+ (only needed for Antigravity MCP Studio & sidecar bridge)
NOTE

ditto -c -k --sequesterRsrc --keepParent "${STAGE_DIR}" "${ZIP_PATH}"
(
  cd "${OUT_ROOT}"
  shasum -a 256 "$(basename "${ZIP_PATH}")" > SHA256SUMS.txt
)

rm -rf "${STAGE_DIR}"
echo "Created ${ZIP_PATH}"
cat "${OUT_ROOT}/SHA256SUMS.txt"
