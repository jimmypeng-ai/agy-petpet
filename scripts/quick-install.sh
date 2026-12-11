#!/usr/bin/env bash
set -euo pipefail

REPO="${PETPET_REPO:-jimmypeng-ai/agy-petpet}"
VERSION=""
LOCAL_ZIP=""
INSTALL_DIR="${HOME}/Applications"
NO_LAUNCH=false
DRY_RUN=false

usage() {
  cat <<USAGE
PetPet Zero-Build Installer (macOS)

Usage:
  bash quick-install.sh [options]
  PETPET_REPO=<owner/agy-petpet> bash quick-install.sh [options]
  bash quick-install.sh --repo <owner/agy-petpet> [options]
  bash quick-install.sh --local-zip <PetPet-vX.Y.Z-macos-universal.zip> [options]

Options:
  --repo <owner/repo>    GitHub repository slug (or set PETPET_REPO env var)
  --version <tag>        Release tag to install (default: latest)
  --local-zip <path>     Install from a local release ZIP instead of downloading
  --install-dir <dir>    Target Applications directory (default: ~/Applications)
  --no-launch            Install without opening PetPetOverlay.app
  --dry-run              Verify download/archive contents without modifying ~/Applications
  -h, --help             Show this help message
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --repo)
      REPO="${2:-}"
      shift 2
      ;;
    --version)
      VERSION="${2:-}"
      shift 2
      ;;
    --local-zip)
      LOCAL_ZIP="${2:-}"
      shift 2
      ;;
    --install-dir)
      INSTALL_DIR="${2:-}"
      shift 2
      ;;
    --no-launch)
      NO_LAUNCH=true
      shift
      ;;
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown option: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Error: PetPet desktop companion currently supports macOS only." >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

ZIP_FILE=""
if [[ -n "${LOCAL_ZIP}" ]]; then
  if [[ ! -f "${LOCAL_ZIP}" ]]; then
    echo "Error: local ZIP not found: ${LOCAL_ZIP}" >&2
    exit 1
  fi
  ZIP_FILE="${LOCAL_ZIP}"
else
  if [[ -z "${REPO}" || "${REPO}" == *"your-org"* || "${REPO}" == *"<"* ]]; then
    if git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
      ORIGIN_URL="$(git config --get remote.origin.url || true)"
      if [[ "${ORIGIN_URL}" =~ github\.com[:/]([^/]+/[^/.]+)(\.git)?$ ]]; then
        REPO="${BASH_REMATCH[1]}"
      fi
    fi
  fi
  if [[ -z "${REPO}" ]]; then
    echo "Error: set PETPET_REPO=<owner/repo> or pass --repo <owner/repo>." >&2
    exit 1
  fi

  if [[ -n "${VERSION}" ]]; then
    RELEASE_TAG="${VERSION}"
    [[ "${RELEASE_TAG}" == v* ]] || RELEASE_TAG="v${RELEASE_TAG}"
  else
    echo "Resolving the latest release from GitHub..."
    RELEASE_URL="$(curl -fsSLI -o /dev/null -w '%{url_effective}' "https://github.com/${REPO}/releases/latest")"
    RELEASE_PREFIX="https://github.com/${REPO}/releases/tag/"
    case "${RELEASE_URL}" in
      "${RELEASE_PREFIX}"*) RELEASE_TAG="${RELEASE_URL#"${RELEASE_PREFIX}"}" ;;
      *) echo "Error: could not resolve the latest release for ${REPO}." >&2; exit 1 ;;
    esac
  fi
  if [[ -z "${RELEASE_TAG}" || "${RELEASE_TAG}" == *"/"* || "${RELEASE_TAG}" == *"?"* || "${RELEASE_TAG}" == *"#"* ]]; then
    echo "Error: invalid release tag." >&2
    exit 1
  fi
  DOWNLOAD_URL="https://github.com/${REPO}/releases/download/${RELEASE_TAG}/PetPet-${RELEASE_TAG}-macos-universal.zip"

  ZIP_FILE="${TMP_DIR}/petpet-release.zip"
  echo "Downloading ${DOWNLOAD_URL}..."
  curl -fL --progress-bar "${DOWNLOAD_URL}" -o "${ZIP_FILE}"
fi

EXTRACT_DIR="${TMP_DIR}/extracted"
mkdir -p "${EXTRACT_DIR}"
ditto -x -k "${ZIP_FILE}" "${EXTRACT_DIR}"

INSTALLER_CMD="$(find "${EXTRACT_DIR}" -maxdepth 2 -name 'install.command' -print -quit)"
if [[ -z "${INSTALLER_CMD}" || ! -x "${INSTALLER_CMD}" ]]; then
  echo "Error: invalid release archive (missing executable install.command)." >&2
  exit 1
fi

STAGE_ROOT="$(dirname "${INSTALLER_CMD}")"
if [[ "${DRY_RUN}" == "true" ]]; then
  echo "Dry-run OK. Verified release archive layout at ${STAGE_ROOT}:"
  ls -la "${STAGE_ROOT}"
  exit 0
fi

export PETPET_INSTALL_DIR="${INSTALL_DIR}"
if [[ "${NO_LAUNCH}" == "true" ]]; then
  export PETPET_NO_LAUNCH=1
fi

bash "${INSTALLER_CMD}"
