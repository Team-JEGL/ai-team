#!/usr/bin/env bash
# Project-B PoC 측정 스크립트 (macOS, Linux). Windows는 measure.ps1.
#
#   ./measure/measure.sh build     # UI·Electron·Tauri 빌드 시간과 번들 크기 → results/builds-*.csv
#   ./measure/measure.sh run       # 기동 시간, 상태별 RSS·CPU → results/runtime-*.csv
#   ./measure/measure.sh all       # build 후 run
#
# 환경 변수(선택):
#   STACKS="electron tauri"  측정 대상      RUNS=3  반복 횟수
#   SETTLE=10  상태 전환 후 안정화 대기(초)  SAMPLE_SECS=20  표본 수집 시간(초)  INTERVAL=1  표본 간격(초)
#   ELECTRON_BIN / TAURI_BIN  실행 파일 경로(기본값은 build 결과 위치)
#   POC_MOCK_URL  모의 서버(기본 http://127.0.0.1:8787, 없으면 이 스크립트가 띄운다)
#   EXTRA_APP_ARGS  앱 실행 인자 추가(예: Linux에서 "--ozone-platform=x11")
#
# 측정 상태(앱 1회 실행당 순서대로):
#   main_idle        메인 창 표시, 유휴
#   background_idle  메인 창을 닫은 뒤(트레이만), 유휴      ← control: hide-main
#   popup_shown      창 닫힌 상태에서 SSE 알림 → 팝업 표시 중 ← /notify (G-1 경로 그대로)
# RSS는 앱 프로세스 트리 합계(Electron helper, WebKitWebProcess 포함).
# macOS의 WKWebView 프로세스(com.apple.WebKit.*)는 앱의 자식이 아니므로, 실행 전후 새로 생긴 것을 더한다.
# → 측정 중에는 Safari 등 다른 WebKit 앱을 닫아 둔다.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
MODE="${1:-run}"
STACKS="${STACKS:-electron tauri}"
RUNS="${RUNS:-3}"
SETTLE="${SETTLE:-10}"
SAMPLE_SECS="${SAMPLE_SECS:-20}"
INTERVAL="${INTERVAL:-1}"
MOCK="${POC_MOCK_URL:-http://127.0.0.1:8787}"
OS="$(uname -s)"
ARCH="$(uname -m)"
TS="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$ROOT/results"
RUNTIME_CSV="${OUT:-$ROOT/results/runtime-$(hostname -s)-$TS.csv}"
BUILD_CSV="$ROOT/results/builds-$(hostname -s)-$TS.csv"
export POC_ROOT="$ROOT" POC_MOCK_URL="$MOCK"
export NODE_ENV=development # 일부 환경의 NODE_ENV=production이 devDependencies 설치를 막는다

if [[ "$OS" == "Darwin" ]]; then
  OS_VERSION="macOS $(sw_vers -productVersion)"
  SESSION="quartz"
  CLK_TCK=0
else
  OS_VERSION="$(. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME" || uname -r)"
  SESSION="${XDG_SESSION_TYPE:-$([[ -n "${WAYLAND_DISPLAY:-}" ]] && echo wayland || ([[ -n "${DISPLAY:-}" ]] && echo x11 || echo none))}"
  CLK_TCK="$(getconf CLK_TCK)"
fi

now_ms() { node -e 'console.log(Date.now())'; }
log() { echo "[$(date +%H:%M:%S)] $*" >&2; }
csv_escape() { local s="${1//\"/\"\"}"; printf '"%s"' "$s"; }

default_bin() {
  local stack="$1" earch
  [[ "$ARCH" == "x86_64" ]] && earch=x64 || earch=arm64
  case "$stack:$OS" in
    electron:Darwin) echo "$ROOT/electron/out/poc-electron-darwin-$earch/poc-electron.app/Contents/MacOS/poc-electron" ;;
    electron:*) echo "$ROOT/electron/out/poc-electron-linux-$earch/poc-electron" ;;
    tauri:Darwin) echo "$ROOT/tauri/target/release/bundle/macos/poc-tauri.app/Contents/MacOS/poc-tauri" ;;
    tauri:*) echo "$ROOT/tauri/target/release/poc-tauri" ;;
  esac
}
bin_for() {
  case "$1" in
    electron) echo "${ELECTRON_BIN:-$(default_bin electron)}" ;;
    tauri) echo "${TAURI_BIN:-$(default_bin tauri)}" ;;
  esac
}

# ---------- 프로세스 트리, RSS, CPU ----------
descendants() {
  local p
  for p in $(pgrep -P "$1" 2>/dev/null || true); do
    echo "$p"
    descendants "$p"
  done
}
webkit_pids() { [[ "$OS" == "Darwin" ]] && pgrep -f 'com.apple.WebKit' 2>/dev/null | sort -n || true; }
WEBKIT_BEFORE=""
tree_pids() {
  local root="$1"
  { echo "$root"; descendants "$root"
    if [[ "$OS" == "Darwin" ]]; then comm -13 <(echo "$WEBKIT_BEFORE") <(webkit_pids); fi
  } | sort -n | uniq | grep -E '^[0-9]+$' || true
}
rss_kb() { ps -o rss= -p "$1" 2>/dev/null | tr -d ' ' || true; }
# 누적 CPU 시간(초, 소수)
cpu_secs() {
  local pid="$1"
  if [[ "$OS" == "Darwin" ]]; then
    # BSD ps time: [[hh:]mm:]ss.cc
    ps -o time= -p "$pid" 2>/dev/null | awk -F: '{ s=0; for (i=1;i<=NF;i++) s = s*60 + $i; printf "%.3f\n", s }'
  else
    [[ -r "/proc/$pid/stat" ]] || return 0
    # comm(2번째 필드)에 공백이 있을 수 있어 ')' 뒤부터 센다: utime=14, stime=15
    sed 's/^.*) //' "/proc/$pid/stat" | awk -v t="$CLK_TCK" '{ printf "%.3f\n", ($12 + $13) / t }'
  fi
}

# sample <root pid> <state>  → "samples proc_count rss_avg_mb rss_max_mb cpu_pct"
sample() {
  # macOS 기본 bash 3.2 호환: 연관 배열 대신 "pid cpu초" 줄을 임시 파일에 둔다.
  local root="$1" n=0 sum=0 max=0 procs=0
  local t0 t1 p v c0file
  c0file="$(mktemp)"
  t0="$(now_ms)"
  for p in $(tree_pids "$root"); do v="$(cpu_secs "$p")"; [[ -n "$v" ]] && echo "$p $v" >>"$c0file"; done
  local end=$(( $(date +%s) + SAMPLE_SECS ))
  while (( $(date +%s) < end )); do
    local tot=0 cnt=0
    for p in $(tree_pids "$root"); do
      v="$(rss_kb "$p")"
      [[ -n "$v" ]] && { tot=$((tot + v)); cnt=$((cnt + 1)); }
    done
    n=$((n + 1)); sum=$((sum + tot)); (( tot > max )) && max=$tot; procs=$cnt
    sleep "$INTERVAL"
  done
  t1="$(now_ms)"
  # 구간 처음과 끝에 모두 살아 있는 프로세스만 CPU 시간 차이를 더한다.
  local cpu=0 c
  while read -r p c; do
    v="$(cpu_secs "$p")"
    [[ -n "$v" ]] && cpu="$(awk -v a="$cpu" -v b="$v" -v c="$c" 'BEGIN{ printf "%.3f", a + (b - c) }')"
  done <"$c0file"
  rm -f "$c0file"
  awk -v n="$n" -v s="$sum" -v m="$max" -v pc="$procs" -v cpu="$cpu" -v ms="$((t1 - t0))" \
    'BEGIN{ printf "%d %d %.1f %.1f %.2f\n", n, pc, (n ? s / n / 1024 : 0), m / 1024, (ms ? cpu / (ms / 1000) * 100 : 0) }'
}

# ---------- 모의 서버 ----------
MOCK_PID=""
ensure_mock() {
  if curl -fsS "$MOCK/healthz" >/dev/null 2>&1; then return; fi
  local port="${MOCK##*:}"
  POC_MOCK_PORT="$port" node "$ROOT/mock-server/server.mjs" >"$ROOT/results/mock-$TS.log" 2>&1 &
  MOCK_PID=$!
  for _ in $(seq 50); do curl -fsS "$MOCK/healthz" >/dev/null 2>&1 && return; sleep 0.1; done
  echo "모의 서버 기동 실패" >&2; exit 1
}
APP_PID=""
cleanup() {
  [[ -n "$APP_PID" ]] && kill "$APP_PID" 2>/dev/null || true
  [[ -n "$MOCK_PID" ]] && kill "$MOCK_PID" 2>/dev/null || true
}
trap cleanup EXIT

# ---------- run ----------
run_one() {
  local stack="$1" run="$2" bin
  bin="$(bin_for "$stack")"
  [[ -x "$bin" ]] || { log "실행 파일 없음: $bin (build 먼저)"; return 1; }
  WEBKIT_BEFORE="$(webkit_pids)"
  curl -fsS "$MOCK/poc/mark?name=launch" >/dev/null
  # shellcheck disable=SC2086
  "$bin" ${EXTRA_APP_ARGS:-} >"$ROOT/results/app-$stack-$run-$TS.log" 2>&1 &
  APP_PID=$!
  local startup="" i
  for i in $(seq 600); do
    startup="$(curl -fsS "$MOCK/poc/status" | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const v=JSON.parse(d).startupMs['$stack'];console.log(v??'')})")"
    [[ -n "$startup" ]] && break
    kill -0 "$APP_PID" 2>/dev/null || { log "$stack 앱이 바로 종료됨(로그: results/app-$stack-$run-$TS.log)"; APP_PID=""; return 1; }
    sleep 0.1
  done
  log "$stack run $run: 기동 ${startup:-timeout} ms"

  local state r
  for state in main_idle background_idle popup_shown; do
    case "$state" in
      background_idle) curl -fsS "$MOCK/control?action=hide-main" >/dev/null ;;
      popup_shown) curl -fsS "$MOCK/notify?title=measure&id=m-$run&ttlMs=$(( (SAMPLE_SECS + SETTLE + 10) * 1000 ))" >/dev/null ;;
    esac
    if [[ "$state" == popup_shown ]]; then sleep 3; else sleep "$SETTLE"; fi
    log "  $state 표본 수집 ${SAMPLE_SECS}s"
    r="$(sample "$APP_PID")"
    read -r n pc ravg rmax cpu <<<"$r"
    printf '%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s\n' \
      "$(date -u +%FT%TZ)" "$(csv_escape "$OS")" "$(csv_escape "$OS_VERSION")" "$ARCH" "$SESSION" "$stack" "$run" "$state" \
      "${startup}" "$n" "$pc" "$ravg" "$rmax" "$cpu" "$(csv_escape "settle=${SETTLE}s sample=${SAMPLE_SECS}s interval=${INTERVAL}s")" >>"$RUNTIME_CSV"
  done
  curl -fsS "$MOCK/control?action=close-popup" >/dev/null || true
  curl -fsS "$MOCK/control?action=quit" >/dev/null || true
  for i in $(seq 100); do kill -0 "$APP_PID" 2>/dev/null || break; sleep 0.1; done
  kill "$APP_PID" 2>/dev/null || true
  wait "$APP_PID" 2>/dev/null || true
  APP_PID=""
  sleep 2
}

do_run() {
  ensure_mock
  [[ -f "$RUNTIME_CSV" ]] || echo "measured_at,os,os_version,arch,session,stack,run,state,startup_ms,samples,proc_count,rss_mb_avg,rss_mb_max,cpu_pct_avg,conditions" >"$RUNTIME_CSV"
  local s r
  for r in $(seq "$RUNS"); do for s in $STACKS; do run_one "$s" "$r" || true; done; done
  log "결과: $RUNTIME_CSV"
}

# ---------- build ----------
size_bytes() { [[ -e "$1" ]] && echo $(( $(du -sk "$1" | cut -f1) * 1024 )) || echo ""; }
timed() { # timed <stack> <step> <cmd...>
  local stack="$1" step="$2" s e rc=0; shift 2
  s="$(now_ms)"; "$@" >>"$ROOT/results/build-$TS.log" 2>&1 || rc=$?
  e="$(now_ms)"
  echo "$(date -u +%FT%TZ),$(csv_escape "$OS_VERSION"),$ARCH,$stack,$step,$(awk -v d=$((e - s)) 'BEGIN{printf "%.1f", d/1000}'),exit=$rc,," >>"$BUILD_CSV"
  log "$stack $step: $(( (e - s) / 1000 ))s (exit $rc)"
  return $rc
}
artifact() { # artifact <stack> <label> <path>
  local b; b="$(size_bytes "$2")"
  [[ -n "$b" ]] && echo "$(date -u +%FT%TZ),$(csv_escape "$OS_VERSION"),$ARCH,$1,size,,,$(csv_escape "${2#$ROOT/}"),$b" >>"$BUILD_CSV"
}
do_build() {
  echo "measured_at,os_version,arch,stack,step,seconds,result,artifact,bytes" >"$BUILD_CSV"
  timed ui npm_install npm --prefix "$ROOT/ui" ci --include=dev --no-audit --no-fund
  NODE_ENV=production timed ui vite_build npm --prefix "$ROOT/ui" run build
  artifact ui "$ROOT/ui/dist"
  if [[ " $STACKS " == *" electron "* ]]; then
    timed electron npm_install npm --prefix "$ROOT/electron" ci --include=dev --no-audit --no-fund
    # npm 설정에 따라 electron postinstall이 실행되지 않으면 바이너리를 직접 받는다
    [[ -f "$ROOT/electron/node_modules/electron/path.txt" ]] || timed electron binary_download node "$ROOT/electron/node_modules/electron/install.js"
    rm -rf "$ROOT/electron/out"
    timed electron package npm --prefix "$ROOT/electron" run package
    for d in "$ROOT"/electron/out/*/; do
      artifact electron "${d%/}"
      (cd "$d/.." && zip -qry "${d%/}.zip" "$(basename "$d")") && artifact electron "${d%/}.zip"
    done
  fi
  if [[ " $STACKS " == *" tauri "* ]]; then
    timed tauri npm_install npm --prefix "$ROOT/tauri" ci --include=dev --no-audit --no-fund
    timed tauri release_build npm --prefix "$ROOT/tauri" run build || log "tauri build 실패(로그: results/build-$TS.log)"
    artifact tauri "$ROOT/tauri/target/release/poc-tauri"
    local f
    for f in "$ROOT"/tauri/target/release/bundle/*/*; do
      case "$f" in *.app|*.dmg|*.deb|*.rpm|*.AppImage) artifact tauri "$f" ;; esac
    done
  fi
  log "결과: $BUILD_CSV"
}

case "$MODE" in
  build) do_build ;;
  run) do_run ;;
  all) do_build; do_run ;;
  *) echo "usage: $0 build|run|all" >&2; exit 2 ;;
esac
