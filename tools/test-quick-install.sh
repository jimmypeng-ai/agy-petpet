#!/usr/bin/env bash
set -euo pipefail
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
FIXTURE="$(mktemp -d)"
trap 'rm -rf "$FIXTURE"' EXIT
mkdir -p "$FIXTURE/stage/PetPet-fixture" "$FIXTURE/bin"
printf '#!/usr/bin/env bash\nexit 99\n' > "$FIXTURE/stage/PetPet-fixture/install.command"
chmod +x "$FIXTURE/stage/PetPet-fixture/install.command"
ditto -c -k --keepParent "$FIXTURE/stage/PetPet-fixture" "$FIXTURE/release.zip"
cat > "$FIXTURE/bin/curl" <<'CURL'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$*" >> "$PETPET_TEST_REQUESTS"
case "$*" in *api.github.com*) exit 22 ;; esac
if [[ "$*" == *url_effective* ]]; then
  printf '%s' "$PETPET_TEST_RELEASE_URL"
  exit 0
fi
output=""
while [[ $# -gt 0 ]]; do
  if [[ "$1" == "-o" ]]; then output="$2"; shift 2; else shift; fi
done
[[ -n "$output" ]]
cp "$PETPET_TEST_ZIP" "$output"
CURL
chmod +x "$FIXTURE/bin/curl"
export PETPET_TEST_ZIP="$FIXTURE/release.zip"
export PETPET_TEST_REQUESTS="$FIXTURE/requests"
export PETPET_TEST_RELEASE_URL="https://github.com/fixture/petpet/releases/tag/v9.8.7"
export PATH="$FIXTURE/bin:$PATH"
bash "$REPO_ROOT/scripts/quick-install.sh" --repo fixture/petpet --dry-run > /dev/null
grep -Fq 'https://github.com/fixture/petpet/releases/download/v9.8.7/PetPet-v9.8.7-macos-universal.zip' "$PETPET_TEST_REQUESTS"
: > "$PETPET_TEST_REQUESTS"
bash "$REPO_ROOT/scripts/quick-install.sh" --repo fixture/petpet --version 9.8.7 --dry-run > /dev/null
if grep -Eq 'releases/latest|api.github.com' "$PETPET_TEST_REQUESTS"; then exit 1; fi
grep -Fq 'https://github.com/fixture/petpet/releases/download/v9.8.7/PetPet-v9.8.7-macos-universal.zip' "$PETPET_TEST_REQUESTS"
export PETPET_TEST_RELEASE_URL="https://github.com/fixture/petpet/releases"
if bash "$REPO_ROOT/scripts/quick-install.sh" --repo fixture/petpet --dry-run > /dev/null 2>&1; then
  echo 'Invalid latest-release redirect must fail' >&2
  exit 1
fi
echo 'macOS quick-install resolution: 3 checks passed without GitHub API access'
