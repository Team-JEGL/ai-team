#!/usr/bin/env bash
set -e

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
export AI_TEAM_ROOT="${AI_TEAM_ROOT:-$(cd -- "$script_dir/../.." && pwd -P)}"
export PATH="$HOME/.local/bin:$PATH"

# Services and SSH commands may start without the user's interactive NVM setup.
if ! command -v cezar >/dev/null || ! command -v node >/dev/null; then
    export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
    if [[ -s "$NVM_DIR/nvm.sh" ]]; then
        # shellcheck source=/dev/null
        . "$NVM_DIR/nvm.sh" --no-use
        nvm use --silent default
    fi
fi

for tool in node cezar claude codex agy; do
    if ! command -v "$tool" >/dev/null; then
        printf 'Cezar 실행에 필요한 %s 명령을 PATH에서 찾을 수 없습니다.\n' "$tool" >&2
        exit 127
    fi
done

exec cezar "$@"
