#!/usr/bin/env bash
# Project-B PoC 측정 스크립트 (macOS, Linux). Windows는 measure.ps1. 사용법은 poc/project-b/README.md.
#
#   ./measure/measure.sh build    빌드 시간, 설치 파일·번들 크기
#   ./measure/measure.sh run      기동 시간, 상태별 RAM·CPU(M-1), G-1 자동 확인, G-5 권한 대조
#   ./measure/measure.sh update   M-2 업데이트(로컬 HTTPS 피드 기본, UPDATE_TRANSPORT=http-poc는 PoC 전용 HTTP 루프백)
#   ./measure/measure.sh all      build + run
#   ./measure/measure.sh report <결과 디렉터리>   result.json·result.md 다시 만들기(체크리스트 채운 뒤)
#
# 결과: results/<호스트>-<시각>/ 아래 raw.ndjson → result.json(하나의 JSON) + result.md(표), checklist.md(사람 확인)
# 같은 디렉터리에 이어서 쌓으려면 OUTDIR=results/<기존 디렉터리>를 준다.
#
# 환경 변수(선택):
#   STACKS="electron tauri"  RUNS=3  SETTLE=10(초)  SAMPLE_SECS=20(초)  INTERVAL=1(초)
#   ELECTRON_BIN / TAURI_BIN  실행 파일(기본: build 결과)
#   POC_MOCK_URL  모의 서버(기본 http://127.0.0.1:8787, 없으면 이 스크립트가 띄운다)
#   EXTRA_APP_ARGS  앱 실행 인자 추가(예: Linux Electron "--ozone-platform=x11", AppArmor 제한 시 "--no-sandbox")
#   UPDATE_TRANSPORT=https|http-poc  M-2 피드 전송(기본 https)
#   BUILD_JOBS=2  Rust 빌드 동시 작업 수(다른 빌드와 겹치지 않게 낮게 둔다)
#
# 측정 상태(앱 1회 실행당 순서대로, M-1):
#   main_idle        메인 창 표시, 유휴
#   tray_hidden      메인 창 숨김(렌더러·웹뷰 유지), 트레이 상주     ← control hide-main
#   popup_hidden     숨김 상태에서 SSE 알림 → 팝업 표시 중(G-1 ①)     ← /notify
#   tray_destroyed   모든 창 파괴(렌더러·웹뷰 없음), 트레이 상주     ← control destroy-main
#   popup_destroyed  파괴 상태에서 SSE 알림 → 팝업 새로 생성(G-1 ②)  ← /notify
# 1회차 끝에 G-5 대조(control g5-selftest)를 한다.
# RAM은 앱 프로세스 트리 합계(Electron helper·렌더러, WebKitWebProcess 포함). macOS WKWebView 프로세스(com.apple.WebKit.*)는
# 앱의 자식이 아니라 실행 전후 새로 생긴 것을 더한다 → 측정 중에는 Safari 등 다른 WebKit 앱을 닫아 둔다.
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
UPDATE_TRANSPORT="${UPDATE_TRANSPORT:-https}"
export CARGO_BUILD_JOBS="${BUILD_JOBS:-2}"
OS="$(uname -s)"
ARCH="$(uname -m)"
TS="$(date +%Y%m%d-%H%M%S)"
HOST="$(hostname -s 2>/dev/null || hostname)"
if [[ "$MODE" == report ]]; then OUTDIR="${2:?결과 디렉터리를 주세요}"; fi
OUTDIR="${OUTDIR:-$ROOT/results/$HOST-$TS}"
mkdir -p "$OUTDIR"
OUTDIR="$(cd "$OUTDIR" && pwd)"
RAW="$OUTDIR/raw.ndjson"
export POC_ROOT="$ROOT" POC_MOCK_URL="$MOCK"
export NODE_ENV=development # 일부 환경의 NODE_ENV=production이 devDependencies 설치를 막는다

if [[ "$OS" == "Darwin" ]]; then
  OS_VERSION="macOS $(sw_vers -productVersion)"
  SESSION="quartz"
  CLK_TCK=0
  CPU_NAME="$(sysctl -n machdep.cpu.brand_string 2>/dev/null || echo '?')"
  MEM_GB="$(( $(sysctl -n hw.memsize) / 1073741824 ))"
else
  OS_VERSION="$(. /etc/os-release 2>/dev/null && echo "$PRETTY_NAME" || uname -r)"
  SESSION="${XDG_SESSION_TYPE:-$([[ -n "${WAYLAND_DISPLAY:-}" ]] && echo wayland || ([[ -n "${DISPLAY:-}" ]] && echo x11 || echo none))}"
  CLK_TCK="$(getconf CLK_TCK)"
  CPU_NAME="$(awk -F': ' '/model name/{print $2; exit}' /proc/cpuinfo 2>/dev/null || echo '?')"
  MEM_GB="$(awk '/MemTotal/{printf "%d", $2/1048576}' /proc/meminfo 2>/dev/null || echo '?')"
fi

now_ms() { node -e 'console.log(Date.now())'; }
log() { echo "[$(date +%H:%M:%S)] $*" >&2; }
# JSON 문자열: 역슬래시·따옴표·제어 문자를 정리한다(값은 경로·프로세스 이름·짧은 메시지뿐).
js() { local s="${1//\\/\\\\}"; s="${s//\"/\\\"}"; s="$(printf '%s' "$s" | tr -d '\000-\037')"; printf '"%s"' "$s"; }
emit() { echo "$1" >>"$RAW"; }
mockq() { node "$HERE/mockq.mjs" "$MOCK" "$@"; }

emit_env() {
  local tools
  tools="{\"node\":$(js "$(node -v)"),\"npm\":$(js "$(npm -v 2>/dev/null || echo -)"),\"rustc\":$(js "$(rustc -V 2>/dev/null || echo -)"),\"cargo\":$(js "$(cargo -V 2>/dev/null || echo -)")}"
  emit "{\"kind\":\"env\",\"mode\":$(js "$MODE"),\"host\":$(js "$HOST"),\"os\":$(js "$OS"),\"os_version\":$(js "$OS_VERSION"),\"arch\":$(js "$ARCH"),\"session\":$(js "$SESSION"),\"cpu\":$(js "$CPU_NAME"),\"mem_gb\":$(js "$MEM_GB"),\"started_at\":$(js "$(date -u +%FT%TZ)"),\"tools\":$tools,\"settings\":{\"runs\":$RUNS,\"settle_s\":$SETTLE,\"sample_s\":$SAMPLE_SECS,\"interval_s\":$INTERVAL,\"extra_app_args\":$(js "${EXTRA_APP_ARGS:-}"),\"update_transport\":$(js "$UPDATE_TRANSPORT")}}"
  [[ -f "$OUTDIR/checklist.md" ]] || cp "$HERE/CHECKLIST.md" "$OUTDIR/checklist.md"
}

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
# Linux PSS(공유 페이지를 프로세스 수로 나눈 값). 다중 프로세스 앱의 RSS 합계는 공유 라이브러리를 중복으로 센다.
pss_kb() { [[ -r "/proc/$1/smaps_rollup" ]] && awk '/^Pss:/{print $2; exit}' "/proc/$1/smaps_rollup" 2>/dev/null || true; }
# 렌더러·웹뷰 프로세스: Chromium/WebView2 계열은 --type=renderer, WebKit 계열은 WebKitWebProcess·WebContent
is_renderer() { ps -o args= -p "$1" 2>/dev/null | grep -qE -- '--type=renderer|WebKitWebProcess|com\.apple\.WebKit\.WebContent'; }
proc_name() { basename "$(ps -o comm= -p "$1" 2>/dev/null || echo '?')"; }
cpu_secs() {
  local pid="$1"
  if [[ "$OS" == "Darwin" ]]; then
    ps -o time= -p "$pid" 2>/dev/null | awk -F: '{ s=0; for (i=1;i<=NF;i++) s = s*60 + $i; printf "%.3f\n", s }'
  else
    [[ -r "/proc/$pid/stat" ]] || return 0
    sed 's/^.*) //' "/proc/$pid/stat" | awk -v t="$CLK_TCK" '{ printf "%.3f\n", ($12 + $13) / t }'
  fi
}

# sample <root pid> → "samples proc_count rss_avg_mb rss_max_mb cpu_pct renderer_count pss_avg_mb names"
sample() {
  local root="$1" n=0 sum=0 max=0 procs=0 psum=0
  local t0 t1 p v c0file
  c0file="$(mktemp)"
  t0="$(now_ms)"
  for p in $(tree_pids "$root"); do v="$(cpu_secs "$p")"; [[ -n "$v" ]] && echo "$p $v" >>"$c0file"; done
  local end=$(( $(date +%s) + SAMPLE_SECS ))
  while (( $(date +%s) < end )); do
    local tot=0 cnt=0 ptot=0 pv
    for p in $(tree_pids "$root"); do
      v="$(rss_kb "$p")"
      [[ -n "$v" ]] && { tot=$((tot + v)); cnt=$((cnt + 1)); }
      pv="$(pss_kb "$p")"
      [[ -n "$pv" ]] && ptot=$((ptot + pv))
    done
    n=$((n + 1)); sum=$((sum + tot)); psum=$((psum + ptot)); (( tot > max )) && max=$tot; procs=$cnt
    sleep "$INTERVAL"
  done
  t1="$(now_ms)"
  local cpu=0 c
  while read -r p c; do
    v="$(cpu_secs "$p")"
    [[ -n "$v" ]] && cpu="$(awk -v a="$cpu" -v b="$v" -v c="$c" 'BEGIN{ printf "%.3f", a + (b - c) }')"
  done <"$c0file"
  rm -f "$c0file"
  local rend=0 names=""
  for p in $(tree_pids "$root"); do
    is_renderer "$p" && rend=$((rend + 1))
    names="${names:+$names;}$(proc_name "$p")"
  done
  awk -v n="$n" -v s="$sum" -v m="$max" -v pc="$procs" -v cpu="$cpu" -v ms="$((t1 - t0))" -v r="$rend" -v ps="$psum" -v nm="${names:--}" \
    'BEGIN{ printf "%d %d %.1f %.1f %.2f %d %s %s\n", n, pc, (n ? s / n / 1024 : 0), m / 1024, (ms ? cpu / (ms / 1000) * 100 : 0), r, (n && ps ? sprintf("%.1f", ps / n / 1024) : "null"), nm }'
}

# ---------- 모의 서버 ----------
MOCK_PID=""
ensure_mock() {
  if curl -fsS "$MOCK/healthz" >/dev/null 2>&1; then
    [[ -z "${1:-}" ]] && return
    log "이미 떠 있는 모의 서버가 있다. 업데이트 시험은 이 스크립트가 띄운 서버(피드·HTTPS 포함)가 필요하니 그 서버를 끄고 다시 실행한다."; exit 1
  fi
  local port="${MOCK##*:}"
  POC_MOCK_PORT="$port" node "$ROOT/mock-server/server.mjs" >"$OUTDIR/mock-$TS.log" 2>&1 &
  MOCK_PID=$!
  for _ in $(seq 50); do curl -fsS "$MOCK/healthz" >/dev/null 2>&1 && return; sleep 0.1; done
  echo "모의 서버 기동 실패(로그: $OUTDIR/mock-$TS.log)" >&2; exit 1
}
APP_PID=""
cleanup() {
  [[ -n "$APP_PID" ]] && kill "$APP_PID" 2>/dev/null || true
  [[ -n "$MOCK_PID" ]] && kill "$MOCK_PID" 2>/dev/null || true
}
trap cleanup EXIT
ctl() { curl -fsS "$MOCK/control?action=$1" >/dev/null || true; }
wait_until() { # wait_until <초> <명령...>
  local t="$1"; shift
  local end=$(( $(date +%s) + t ))
  while (( $(date +%s) < end )); do "$@" >/dev/null 2>&1 && return 0; sleep 0.5; done
  return 1
}
start_app() { # start_app <stack> <bin> <log> [env...]
  local stack="$1" bin="$2" lg="$3"; shift 3
  WEBKIT_BEFORE="$(webkit_pids)"
  # shellcheck disable=SC2086
  env POC_CLOSE_MODE=hide "$@" "$bin" ${EXTRA_APP_ARGS:-} >"$lg" 2>&1 &
  APP_PID=$!
}
stop_app() {
  ctl close-popup; ctl quit
  for _ in $(seq 100); do kill -0 "$APP_PID" 2>/dev/null || break; sleep 0.1; done
  kill "$APP_PID" 2>/dev/null || true
  wait "$APP_PID" 2>/dev/null || true
  APP_PID=""
  sleep 2
}

# ---------- run ----------
measure_state() { # measure_state <stack> <run> <state> <startup>
  local r n pc ravg rmax cpu rend pss names
  log "  $3 표본 수집 ${SAMPLE_SECS}s"
  r="$(sample "$APP_PID")"
  read -r n pc ravg rmax cpu rend pss names <<<"$r"
  emit "{\"kind\":\"runtime\",\"measured_at\":$(js "$(date -u +%FT%TZ)"),\"stack\":\"$1\",\"run\":$2,\"state\":\"$3\",\"startup_ms\":${4:-null},\"samples\":$n,\"proc_count\":$pc,\"renderer_procs\":$rend,\"rss_mb_avg\":$ravg,\"rss_mb_max\":$rmax,\"pss_mb_avg\":$pss,\"cpu_pct_avg\":$cpu,\"procs\":$(js "$names")}"
}
g1_check() { # g1_check <stack> <run> <hidden|destroyed> <id>
  local ok=false
  wait_until 10 mockq popup "$4" && ok=true
  emit "{\"kind\":\"g1\",\"stack\":\"$1\",\"run\":$2,\"state\":\"$3\",\"notification_id\":\"$4\",\"popup_rendered\":$ok}"
  log "  G-1 $3 상태 SSE → 팝업: $ok"
}

run_one() {
  local stack="$1" run="$2" bin startup="" lg
  bin="$(bin_for "$stack")"
  [[ -x "$bin" ]] || { log "실행 파일 없음: $bin (build 먼저)"; emit "{\"kind\":\"error\",\"stack\":\"$stack\",\"message\":$(js "실행 파일 없음: $bin")}"; return 1; }
  curl -fsS "$MOCK/poc/reset" >/dev/null
  curl -fsS "$MOCK/poc/mark?name=launch" >/dev/null
  lg="$OUTDIR/app-$stack-$run.log"
  start_app "$stack" "$bin" "$lg"
  for _ in $(seq 600); do
    startup="$(mockq startup "$stack" 2>/dev/null || true)"
    [[ -n "$startup" ]] && break
    kill -0 "$APP_PID" 2>/dev/null || { log "$stack 앱이 바로 종료됨(로그: $lg)"; emit "{\"kind\":\"error\",\"stack\":\"$stack\",\"message\":$(js "앱이 바로 종료됨, 로그 $lg")}"; APP_PID=""; return 1; }
    sleep 0.1
  done
  log "$stack run $run: 기동 ${startup:-timeout} ms"
  local ttl=$(( (SAMPLE_SECS + SETTLE + 15) * 1000 ))

  sleep "$SETTLE"; measure_state "$stack" "$run" main_idle "$startup"
  ctl hide-main; sleep "$SETTLE"; measure_state "$stack" "$run" tray_hidden "$startup"
  curl -fsS "$MOCK/notify?title=measure-hidden&id=h-$stack-$run&ttlMs=$ttl" >/dev/null
  g1_check "$stack" "$run" hidden "h-$stack-$run"; sleep 1; measure_state "$stack" "$run" popup_hidden "$startup"
  ctl close-popup
  ctl destroy-main; sleep "$SETTLE"; measure_state "$stack" "$run" tray_destroyed "$startup"
  curl -fsS "$MOCK/notify?title=measure-destroyed&id=d-$stack-$run&ttlMs=$ttl" >/dev/null
  g1_check "$stack" "$run" destroyed "d-$stack-$run"; sleep 1; measure_state "$stack" "$run" popup_destroyed "$startup"
  ctl close-popup

  if [[ "$run" == 1 ]]; then
    log "  G-5 대조(메인 창 → 팝업 → 클릭 이동)"
    ctl g5-selftest
    local rec
    if wait_until 40 mockq g5 "$stack"; then rec="$(mockq g5 "$stack")"; else rec="$(FINAL=1 mockq g5 "$stack" || true)"; log "  G-5 결과 일부 누락"; fi
    [[ -n "$rec" ]] && emit "$rec"
  fi
  stop_app
}

do_run() {
  ensure_mock
  local s r
  for r in $(seq "$RUNS"); do for s in $STACKS; do run_one "$s" "$r" || true; done; done
}

# ---------- build ----------
# 파일은 정확한 바이트, 디렉터리는 디스크 사용량(KiB 블록 단위 근사)
size_bytes() {
  if [[ -f "$1" ]]; then wc -c <"$1" | tr -d ' '
  elif [[ -d "$1" ]]; then echo $(( $(du -sk "$1" | cut -f1) * 1024 ))
  else echo ""; fi
}
timed() { # timed <stack> <step> <cmd...>
  local stack="$1" step="$2" s e rc=0; shift 2
  s="$(now_ms)"; "$@" >>"$OUTDIR/build.log" 2>&1 || rc=$?
  e="$(now_ms)"
  emit "{\"kind\":\"build\",\"stack\":\"$stack\",\"step\":\"$step\",\"seconds\":$(awk -v d=$((e - s)) 'BEGIN{printf "%.1f", d/1000}'),\"exit\":$rc}"
  log "$stack $step: $(( (e - s) / 1000 ))s (exit $rc)"
  return $rc
}
artifact() { # artifact <stack> <label> <path>
  local b; b="$(size_bytes "$3")"
  [[ -n "$b" ]] && emit "{\"kind\":\"size\",\"stack\":\"$1\",\"label\":\"$2\",\"artifact\":$(js "${3#$ROOT/}"),\"bytes\":$b}"
  return 0
}
do_build() {
  timed ui npm_install npm --prefix "$ROOT/ui" ci --include=dev --no-audit --no-fund
  NODE_ENV=production timed ui vite_build npm --prefix "$ROOT/ui" run build
  artifact ui bundle "$ROOT/ui/dist"
  if [[ " $STACKS " == *" electron "* ]]; then
    timed electron npm_install npm --prefix "$ROOT/electron" ci --include=dev --no-audit --no-fund
    # npm 설정(install-scripts 정책 등)에 따라 electron postinstall이 실행되지 않으면 바이너리를 직접 받는다
    [[ -f "$ROOT/electron/node_modules/electron/path.txt" ]] || timed electron binary_download node "$ROOT/electron/node_modules/electron/install.js"
    rm -rf "$ROOT/electron/out"
    timed electron package npm --prefix "$ROOT/electron" run package || true
    local d
    for d in "$ROOT"/electron/out/*/; do
      [[ -d "$d" ]] || continue
      artifact electron unpacked "${d%/}"
      # Electron은 이 PoC에서 macOS·Linux 설치 파일을 만들지 않는다. 배포 묶음 크기의 대리값으로 zip을 잰다.
      (cd "$d/.." && rm -f "$(basename "$d").zip" && zip -qry "$(basename "$d").zip" "$(basename "$d")") && artifact electron installer-zip "${d%/}.zip"
    done
  fi
  if [[ " $STACKS " == *" tauri "* ]]; then
    timed tauri npm_install npm --prefix "$ROOT/tauri" ci --include=dev --no-audit --no-fund
    timed tauri release_build npm --prefix "$ROOT/tauri" run build || log "tauri build 일부 실패(로그: $OUTDIR/build.log). 만들어진 번들만 기록한다"
    artifact tauri binary "$ROOT/tauri/target/release/poc-tauri"
    local f
    for f in "$ROOT"/tauri/target/release/bundle/*/*; do
      case "$f" in *.dmg|*.deb|*.rpm|*.AppImage) artifact tauri installer "$f" ;; *.app) artifact tauri unpacked "$f" ;; esac
    done
  fi
}

# ---------- update (M-2) ----------
m2() { # m2 <stack> <result> <detail> [versions json]
  emit "{\"kind\":\"m2\",\"stack\":\"$1\",\"os\":\"$OS\",\"transport\":\"$UPDATE_TRANSPORT\",\"result\":$(js "$2"),\"detail\":$(js "$3"),\"versions_seen\":${4:-[]}}"
  log "M-2 $1: $2 — $3"
}
UPD_ENV=()
prepare_feed() {
  FEED="$OUTDIR/feed"; mkdir -p "$FEED" "$OUTDIR/update"
  FEED_BASE="$(node "$HERE/update-prep.mjs" feed-base "$UPDATE_TRANSPORT")"
  if [[ "$UPDATE_TRANSPORT" == https ]]; then
    local tls="$ROOT/results/tls"
    [[ -f "$tls/server.crt" ]] || node "$HERE/make-cert.mjs" "$tls"
    export POC_TLS_CERT="$tls/server.crt" POC_TLS_KEY="$tls/server.key"
    if [[ "$OS" == Linux ]]; then
      # 시스템 저장소를 바꾸지 않고 앱 프로세스에만 로컬 CA를 더한 CA 묶음을 준다.
      UPD_ENV=("SSL_CERT_FILE=$tls/ca-bundle-with-poc.crt")
    else
      log "macOS: 로컬 CA가 로그인 키체인에서 신뢰되어 있어야 한다(README M-2 절). 안 되어 있으면 HTTPS 확인이 인증서 오류로 실패한다."
    fi
  fi
  export POC_FEED_DIR="$FEED" POC_UPDATE_FEED="$FEED_BASE"
  ensure_mock strict
}
update_tauri() {
  local keys="$ROOT/results/keys" kind old_art key
  mkdir -p "$keys"
  if [[ ! -f "$keys/tauri-updater.key" ]]; then
    # 무료 Tauri 업데이트 서명 키(OS 코드 서명이 아니다). PoC 전용, 커밋하지 않는다(results/는 Git 무시).
    (cd "$ROOT/tauri" && npx tauri signer generate --ci -w "$keys/tauri-updater.key" >>"$OUTDIR/build.log" 2>&1)
  fi
  key="$(cat "$keys/tauri-updater.key")"
  export TAURI_SIGNING_PRIVATE_KEY="$key" TAURI_SIGNING_PRIVATE_KEY_PASSWORD=""
  node "$HERE/update-prep.mjs" tauri-overlay "$OUTDIR/update/tauri-0.1.0.json" 0.1.0 "$UPDATE_TRANSPORT" "$keys/tauri-updater.key.pub" >/dev/null
  node "$HERE/update-prep.mjs" tauri-overlay "$OUTDIR/update/tauri-0.1.1.json" 0.1.1 "$UPDATE_TRANSPORT" "$keys/tauri-updater.key.pub" >/dev/null
  if [[ "$OS" == Darwin ]]; then kind=app; else kind=appimage; fi
  rm -rf "$ROOT/tauri/target/release/bundle"
  timed tauri update_build_0.1.0 bash -c "cd '$ROOT/tauri' && npx tauri build --config '$OUTDIR/update/tauri-0.1.0.json' --bundles $kind" || { m2 tauri fail "0.1.0 빌드 실패(build.log)"; return; }
  rm -rf "$OUTDIR/update/tauri-old"; mkdir -p "$OUTDIR/update/tauri-old"
  if [[ "$OS" == Darwin ]]; then
    cp -R "$ROOT/tauri/target/release/bundle/macos/poc-tauri.app" "$OUTDIR/update/tauri-old/"
    old_art="$OUTDIR/update/tauri-old/poc-tauri.app/Contents/MacOS/poc-tauri"
  else
    cp "$ROOT"/tauri/target/release/bundle/appimage/*.AppImage "$OUTDIR/update/tauri-old/poc-tauri.AppImage"
    chmod +x "$OUTDIR/update/tauri-old/poc-tauri.AppImage"
    old_art="$OUTDIR/update/tauri-old/poc-tauri.AppImage"
  fi
  rm -rf "$ROOT/tauri/target/release/bundle"
  timed tauri update_build_0.1.1 bash -c "cd '$ROOT/tauri' && npx tauri build --config '$OUTDIR/update/tauri-0.1.1.json' --bundles $kind" || { m2 tauri fail "0.1.1 빌드 실패(build.log)"; return; }
  node "$HERE/update-prep.mjs" tauri-feed "$ROOT/tauri/target/release/bundle" "$FEED" "$FEED_BASE" 0.1.1 >>"$OUTDIR/build.log"
  local f; for f in "$FEED"/tauri/*; do artifact tauri update-artifact "$f"; done

  curl -fsS "$MOCK/poc/reset" >/dev/null
  start_app tauri "$old_art" "$OUTDIR/app-tauri-update.log" ${UPD_ENV[@]+"${UPD_ENV[@]}"}
  if ! wait_until 60 mockq version tauri 0.1.0; then m2 tauri fail "0.1.0 앱이 뜨지 않음(app-tauri-update.log)"; stop_app; return; fi
  ctl install-update
  local how="적용 후 앱이 스스로 재시작"
  if ! wait_until 120 mockq version tauri 0.1.1 && mockq wait-update tauri installed >/dev/null 2>&1; then
    # 적용 보고는 있는데 재시작이 확인되지 않으면 같은 경로를 다시 실행해 새 버전인지 본다.
    how="적용 보고 후 스크립트가 같은 경로를 다시 실행(자동 재시작 미확인)"
    start_app tauri "$old_art" "$OUTDIR/app-tauri-update-2.log" ${UPD_ENV[@]+"${UPD_ENV[@]}"}
  fi
  if wait_until 60 mockq version tauri 0.1.1; then
    m2 tauri pass "0.1.0 → 0.1.1: $how" "[\"0.1.0\",\"0.1.1\"]"
  else
    local u; u="$(mockq updates tauri)"
    if [[ "$OS" == Darwin ]]; then m2 tauri attempted "macOS는 시도·원인 기록이 합격 조건(3.9). 보고: $u"; else m2 tauri fail "적용 실패. 보고: $u"; fi
  fi
  stop_app
}
update_electron() {
  local bin; bin="$(bin_for electron)"
  [[ -x "$bin" ]] || { m2 electron fail "실행 파일 없음: $bin (build 먼저)"; return; }
  if [[ "$OS" == Darwin ]]; then
    local earch; [[ "$ARCH" == "x86_64" ]] && earch=x64 || earch=arm64
    POC_APP_VERSION=0.1.1 POC_OUT="$OUTDIR/update/electron-0.1.1" timed electron update_package_0.1.1 npm --prefix "$ROOT/electron" run package || { m2 electron fail "0.1.1 패키징 실패"; return; }
    node "$HERE/update-prep.mjs" electron-mac-feed "$OUTDIR/update/electron-0.1.1/poc-electron-darwin-$earch" "$FEED" "$FEED_BASE" 0.1.1 "$earch" >>"$OUTDIR/build.log"
  fi
  curl -fsS "$MOCK/poc/reset" >/dev/null
  start_app electron "$bin" "$OUTDIR/app-electron-update.log" ${UPD_ENV[@]+"${UPD_ENV[@]}"}
  wait_until 60 mockq version electron 0.1.0 || { m2 electron fail "앱이 뜨지 않음"; stop_app; return; }
  ctl check-update
  local rep=""
  if wait_until 60 mockq wait-update electron unsupported metadata-ok metadata-fail error; then rep="$(mockq wait-update electron unsupported metadata-ok metadata-fail error)"; fi
  case "$rep" in
    *'"unsupported"'*) m2 electron unsupported "Linux 내장 autoUpdater 없음(3.9). 대체 경로는 별도 비교" ;;
    *'"metadata-ok"'*) m2 electron metadata-ok "macOS 무서명: autoUpdater 미실행, 피드·메타데이터 점검 통과. $rep" ;;
    *) m2 electron fail "보고: ${rep:-없음}" ;;
  esac
  stop_app
}
do_update() {
  prepare_feed
  [[ " $STACKS " == *" tauri "* ]] && update_tauri
  [[ " $STACKS " == *" electron "* ]] && update_electron
  return 0
}

finish() { node "$HERE/report.mjs" "$OUTDIR" || true; log "결과 디렉터리: $OUTDIR"; }

case "$MODE" in
  build) emit_env; do_build; finish ;;
  run) emit_env; do_run; finish ;;
  update) emit_env; do_update; finish ;;
  all) emit_env; do_build; do_run; finish ;;
  report) finish ;;
  *) echo "usage: $0 build|run|update|all|report <dir>" >&2; exit 2 ;;
esac
