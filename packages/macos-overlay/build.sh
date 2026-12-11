#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_DIR="${SCRIPT_DIR}/dist/PetPetOverlay.app"
CONTENTS_DIR="${APP_DIR}/Contents"
MACOS_DIR="${CONTENTS_DIR}/MacOS"
RESOURCES_DIR="${CONTENTS_DIR}/Resources"
BIN_DIR="${SCRIPT_DIR}/../../plugin/bin"

UNIVERSAL=false
for arg in "$@"; do
  case "$arg" in
    --universal) UNIVERSAL=true ;;
    *)
      echo "Unknown option: $arg" >&2
      echo "Usage: $0 [--universal]" >&2
      exit 1
      ;;
  esac
done

mkdir -p "${MACOS_DIR}" "${RESOURCES_DIR}" "${BIN_DIR}"

compile_target() {
  local out_path="$1"
  shift
  if [[ "$UNIVERSAL" == "true" ]]; then
    local tmp_arm="${out_path}.arm64.tmp"
    local tmp_x64="${out_path}.x86_64.tmp"
    rm -f "${tmp_arm}" "${tmp_x64}"
    swiftc -swift-version 5 -O -target arm64-apple-macos13.0 "$@" -o "${tmp_arm}"
    swiftc -swift-version 5 -O -target x86_64-apple-macos13.0 "$@" -o "${tmp_x64}"
    lipo -create "${tmp_arm}" "${tmp_x64}" -output "${out_path}"
    rm -f "${tmp_arm}" "${tmp_x64}"
  else
    swiftc -swift-version 5 -O "$@" -o "${out_path}"
  fi
}

APP_SOURCES=(
  "${SCRIPT_DIR}/Sources/PetPointerRegion.swift"
  "${SCRIPT_DIR}/Sources/Localization.swift"
  "${SCRIPT_DIR}/Sources/SkinLoader.swift"
  "${SCRIPT_DIR}/Sources/TranscriptReader.swift"
  "${SCRIPT_DIR}/Sources/AgyClient.swift"
  "${SCRIPT_DIR}/Sources/ComposerContext.swift"
  "${SCRIPT_DIR}/Sources/VoiceInputController.swift"
  "${SCRIPT_DIR}/Sources/StateStore.swift"
  "${SCRIPT_DIR}/Sources/SocketServer.swift"
  "${SCRIPT_DIR}/Sources/DirectoryWatcher.swift"
  "${SCRIPT_DIR}/Sources/WindowSnapper.swift"
  "${SCRIPT_DIR}/Sources/LocalStudioServer.swift"
  "${SCRIPT_DIR}/Sources/PetAnimator.swift"
  "${SCRIPT_DIR}/Sources/PetScene3DView.swift"
  "${SCRIPT_DIR}/Sources/SkinCustomizerWindow.swift"
  "${SCRIPT_DIR}/Sources/PetControlCenterWindow.swift"
  "${SCRIPT_DIR}/Sources/HoverCard.swift"
  "${SCRIPT_DIR}/Sources/OverlayWindow.swift"
  "${SCRIPT_DIR}/Sources/main.swift"
)

compile_target "${MACOS_DIR}/PetPetOverlay" \
  -framework AppKit \
  -framework CoreGraphics \
  -framework QuartzCore \
  -framework SceneKit \
  -framework ModelIO \
  -framework Vision \
  -framework CoreImage \
  -framework ImageIO \
  -framework Speech \
  -framework AVFoundation \
  "${APP_SOURCES[@]}"

cat > "${CONTENTS_DIR}/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleExecutable</key>
  <string>PetPetOverlay</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>dev.petpet.overlay</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>PetPetOverlay</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>0.2.2</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSUIElement</key>
  <true/>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>NSMicrophoneUsageDescription</key>
  <string>PetPet uses the microphone for speech-to-text input when sending prompts to Antigravity.</string>
  <key>NSSpeechRecognitionUsageDescription</key>
  <string>PetPet uses macOS Speech Recognition to transcribe voice commands into text.</string>
</dict>
</plist>
PLIST

chmod +x "${MACOS_DIR}/PetPetOverlay"

rm -rf "${RESOURCES_DIR}/skins"
cp -R "${SCRIPT_DIR}/../../skins" "${RESOURCES_DIR}/skins"
if [ -f "${SCRIPT_DIR}/../../plugin/mcp-server/dist/studio.html" ]; then
  cp "${SCRIPT_DIR}/../../plugin/mcp-server/dist/studio.html" "${RESOURCES_DIR}/studio.html"
fi

ICON_SRC="${SCRIPT_DIR}/Assets/AppIcon.png"
if [ -f "${ICON_SRC}" ] && command -v sips >/dev/null 2>&1 && command -v iconutil >/dev/null 2>&1; then
  ICONSET_DIR="${SCRIPT_DIR}/dist/AppIcon.iconset"
  rm -rf "${ICONSET_DIR}"
  mkdir -p "${ICONSET_DIR}"
  sips -z 16 16     "${ICON_SRC}" --out "${ICONSET_DIR}/icon_16x16.png" >/dev/null
  sips -z 32 32     "${ICON_SRC}" --out "${ICONSET_DIR}/icon_16x16@2x.png" >/dev/null
  sips -z 32 32     "${ICON_SRC}" --out "${ICONSET_DIR}/icon_32x32.png" >/dev/null
  sips -z 64 64     "${ICON_SRC}" --out "${ICONSET_DIR}/icon_32x32@2x.png" >/dev/null
  sips -z 128 128   "${ICON_SRC}" --out "${ICONSET_DIR}/icon_128x128.png" >/dev/null
  sips -z 256 256   "${ICON_SRC}" --out "${ICONSET_DIR}/icon_128x128@2x.png" >/dev/null
  sips -z 256 256   "${ICON_SRC}" --out "${ICONSET_DIR}/icon_256x256.png" >/dev/null
  sips -z 512 512   "${ICON_SRC}" --out "${ICONSET_DIR}/icon_256x256@2x.png" >/dev/null
  sips -z 512 512   "${ICON_SRC}" --out "${ICONSET_DIR}/icon_512x512.png" >/dev/null
  cp "${ICON_SRC}"  "${ICONSET_DIR}/icon_512x512@2x.png"
  iconutil -c icns "${ICONSET_DIR}" -o "${RESOURCES_DIR}/AppIcon.icns" || true
  rm -rf "${ICONSET_DIR}"
fi

compile_target "${BIN_DIR}/petpet-emit" \
  -framework Foundation \
  "${SCRIPT_DIR}/Sources/emit-cli.swift"
chmod +x "${BIN_DIR}/petpet-emit"

compile_target "${BIN_DIR}/petpet-cutout" \
  -framework AppKit \
  -framework Vision \
  -framework CoreImage \
  "${SCRIPT_DIR}/Sources/cutout-cli.swift"
chmod +x "${BIN_DIR}/petpet-cutout"

compile_target "${BIN_DIR}/petpet-clean-sprite" \
  -framework AppKit \
  -framework CoreGraphics \
  -framework Vision \
  -framework CoreImage \
  -framework ImageIO \
  "${SCRIPT_DIR}/Sources/clean-sprite-cli.swift"
chmod +x "${BIN_DIR}/petpet-clean-sprite"

if command -v codesign >/dev/null 2>&1; then
  codesign --force --deep --sign - "${APP_DIR}" >/dev/null 2>&1 || true
fi

ARCH_MODE=$( [[ "$UNIVERSAL" == "true" ]] && echo "universal" || echo "host-arch" )
echo "Built (${ARCH_MODE}) ${APP_DIR}, petpet-emit, petpet-cutout, and petpet-clean-sprite"
