#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.."
ci_dir="$PWD/.github/contract-ci"
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT

export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null GIT_TERMINAL_PROMPT=0
export PLATFORM_COMMON_REPO="$scratch/platform-common"
git init --quiet --template= "$PLATFORM_COMMON_REPO"
# Keep these in sync with the pins in scripts/verify-common-platform-contracts.mjs.
for pin in \
  d59dc3452fad529c2739974792672ba3f9cb6f4b \
  a90da950a1ac7048fe0bc532a5cb6ef4711a0c49 \
  c51cb9c7b9bd37e046975cb049c665ed2a9455bb \
  00acb0329a3ebe0de375d39c2b87ab29e7a492d2
do
  timeout 60 git -C "$PLATFORM_COMMON_REPO" fetch --no-tags --depth=1 \
    https://github.com/Team-JEGL/platform-common.git "$pin"
  test "$(git -C "$PLATFORM_COMMON_REPO" rev-parse --verify 'FETCH_HEAD^{commit}')" = "$pin"
done

cp "$ci_dir/package.json" "$ci_dir/package-lock.json" "$scratch/"
timeout 120 npm ci --prefix "$scratch" --registry=https://registry.npmjs.org \
  --ignore-scripts --no-audit --no-fund
export YAML_DIST="$scratch/node_modules/yaml/dist/index.js"

install_python() {
  local environment=$1 lockfile=$2
  python3 -m venv "$environment"
  PIP_CONFIG_FILE=/dev/null timeout 120 "$environment/bin/python" -m pip --isolated install \
    --index-url https://pypi.org/simple --no-cache-dir --require-hashes --only-binary=:all: \
    -r "$lockfile"
}

install_python "$scratch/community" "$ci_dir/community-requirements.lock"
install_python "$scratch/asset" \
  "$PWD/contracts/common-platform/asset-opening-v0.1.0/tools/reservation-event-requirements.lock"
install_python "$scratch/audit" "$ci_dir/audit-requirements.lock"

export COMMUNITY_PYTHON="$scratch/community/bin/python"
export ASSET_PYTHON="$scratch/asset/bin/python"
export AUDIT_PYTHON="$scratch/audit/bin/python"
node scripts/verify-common-platform-contracts.mjs
