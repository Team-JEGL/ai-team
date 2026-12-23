# AI 팀 운영 구조·사용량 최적화 1단계

조사 기준은 2026-12-14 KST다. 이 문서는 사용자 요청 12.1–12.8의 조사와 도입 계획이다. Unknown은 현재 확인할 수 없는 값, N/A는 제공하지 않는다고 확인된 값에 사용한다.

## 1. 현재 구조와 사용량 근거

- Cezar 로컬 매니저 설정은 1개이며 Claude runner, 모델 미지정, effort `medium`, 주기 15분, 연결 프로젝트 3개, 등록된 저장 job 0개다. [운영 문서](autonomous-operations.md)의 120분 job은 운영 절차에 나오는 별도 제안이다. 기본 배정은 [저장소 카탈로그](../config/repositories.psd1)와 [사용량 정책](../policies/usage.md)을 따른다. 기존 수동 인계에는 원 run의 자동 재개가 중복 실행을 일으킨 사례가 기록돼 있다. [인계 절차 §5](manager-handover.md#5-사용량-한도-시-runner-재배정)
- 매니저 `chat.ndjson`은 12월 2~14일에 걸쳐 약 5.9 MB, 2,846행이었다. 명령 요약 2,004건 중 `git diff` 및 `pr diff` 문자열 일치 5건(저장된 출력 12,425 B), `git log`·`journalctl`·`cez logs` 일치 2건(1,454 B)이었다. 다른 명령 표기와 실행 이력은 이 집계에 빠질 수 있다. 이번 작업의 dispatch brief도 14,106 B였다. 이는 기록량과 전달된 입력 크기의 관측치다. 건별 모델 입력, 캐시 적중, 실제 재전송량, 개별 세션 길이, 동일 diff 재조회 여부, 긴 리뷰 라운드의 토큰 기여는 Unknown이다. 저장된 행 수나 바이트를 토큰으로 환산하지 않는다.
- MN56 17:02 KST 스냅샷에서 Ryzen 7 7840HS 8코어/16스레드, load average 0.60/0.17/0.05, 메모리 13 GiB(가용 약 10 GiB), 스왑 4 GiB 중 698 MiB 사용, 루트 NVMe 파일시스템 468G 중 32G 사용·412G 가용(8%)이었다. `ps -eo comm=` 정확 이름 집계에서 Claude 3, Codex 6, AGY 1개가 관측됐다. 후속 순간에는 Claude 2, Codex 3, AGY 1개였다. 조사 프로세스가 포함될 수 있고, 이름이 바뀐 프로세스와 실제 활성 추론 세션 수는 별개다. ai-team의 Cezar 인덱스는 별도 시점에 running 1·queued 3이었으며 다른 프로젝트를 포함하지 않는다. 기존 Cezar와 Discord bot 사용자 서비스는 active/running이었다.

## 2. 지원 현황

### Cezar 설치본과 릴리스

cockpit의 `CEZ_BIN`이 가리키는 패키지 manifest는 **0.20.0**이다. GitHub 공식 최신 안정판도 **v0.20.0**(2026-11-15, `2e6b2fd`)이며 npm `latest`도 일치했다. 조사 시점 npm nightly는 `0.21.0-nightly.20261213.150`이었다. 아래 개발 항목은 upstream Unreleased 기준이다. [공식 릴리스](https://github.com/open-mercato/cezar/releases/tag/v0.20.0) · [안정판 변경 이력](https://github.com/open-mercato/cezar/blob/v0.20.0/CHANGELOG.md) · [Unreleased](https://github.com/open-mercato/cezar/blob/main/CHANGELOG.md#unreleased) · [npm 레지스트리](https://registry.npmjs.org/@open-mercato%2Fcezar)

| 요청 11 기능 | 설치본에서 확인한 범위 | 남은 범위·분류 |
| --- | --- | --- |
| runner 모델·effort | **설정만으로 가능** · Claude·Codex 실행 어댑터는 모델과 effort를 전달한다. AGY는 모델을 `--model`로 전달하고 effort를 거부한다. 자식 `task create`는 `--model`을 지원한다. | **cezar 미지원(보고만)** · 자식 CLI에 effort 플래그가 없고 AGY runner를 통한 effort 전달은 미지원이다. 매니저의 task-create effort 개선은 #2112다. |
| 매니저 컨텍스트 | **설정만으로 가능** · 작업 범위 축소·명시적 handoff를 사용한다. 설치본은 chat/watch 세션 재사용, 재개 실패 시 최근 20건·12,000자 요약, 작업 목록 상한을 둔다. | **cezar 미지원(보고만)** · 최근의 짧은 세션만 재사용하는 정책과 매니저 memory는 #2385/#2386/#2387/#2401이다. |
| 백업·자동 전환 | **설정만으로 가능** · 수동 인계와 동일 매니저의 reset 후 재시도. 일반 작업의 runner fallback은 별개이며 Graph workflow에는 적용되지 않는다. | **cezar 미지원(보고만)** · 매니저 백업 체인과 복귀는 #2481/#2492/#2496/#2497이다. 사전 잔여율과 단일 소유권에 따른 팀 인계는 **개발 필요**다. |
| MCP·명령 출력 | **설정만으로 가능** · Claude 매니저 채팅 도구 허용 범위를 좁힐 수 있다. watch에는 해당 허용 목록을 전달하지 않는다. 설치본은 UI 명령 출력을 4,000자로 제한한다. | **cezar 미지원(보고만)** · 미허용 커넥터 로딩 생략 및 매니저 CLI 출력 축약은 #2385/#2386/#2387/#2401이다. UI 제한으로 절약된 모델 토큰은 Unknown이다. |
| 모델별 사용량 | **설정만으로 가능** · 설치본에 Claude/Codex 한도 윈도우를 다루는 코드가 있다. 적용 모델 범위가 불명확한 버킷은 Unknown이다. | **cezar 미지원(보고만)** · 실모델 집계 #2317, plan-limit 원장 #2337, 매니저 상세 #2363/#2388/#2406. 4그룹 매핑·배정은 **개발 필요**다. |
| 이벤트 기반 호출 | **설정만으로 가능** · 추적 작업의 변경·완료 보고는 매니저 후속 호출로 이어질 수 있다. 주기 watch는 새 attention 항목을 기준으로 호출하며, GitHub/트래커 이벤트와 스케줄 자동화는 일반 태스크를 만든다. | **개발 필요** · 쿼터/호스트 이벤트에 따른 호출 판단·중복 억제. 자동화 활성화는 **승인 필요**다. |
| 리뷰 재사용 | **설정만으로 가능** · 독립 리뷰의 PR HEAD, verdict, 근거를 기록하고 같은 SHA에서 참조한다. | **cezar 미지원(보고만)** · PR별 리뷰/수정 태스크 재사용과 fresh 옵션은 #2513/#2518/#2526이다. 승인 자동 승계는 Unknown이다. |
| 세션 관리 | **설정만으로 가능** · handoff, 재개 및 재개 실패 복구, idle timeout, 종료 작업 보관 및 보존 개수 기반 worktree 회수가 있다. | **cezar 미지원(보고만)** · 매니저 비활성화 #2339, 기간·디스크 기반 정리와 보관 작업 삭제 #2329/#2338은 개발 이력이다. |

설치 근거는 패키지 `dist/`의 `contract/index.js`, `core/{claude-cli-runner,codex-app-server-runner,antigravity-runner,antigravity-model-catalog,usage-windows}.js`, `managers/{engine,prompts,snapshot,connectors}.js`, `dispatch/task-cli.js`, `automations/event-source.js`, `workflows/resume-fallback.js`, `runs/retention.js`다.

### 설치 CLI와 계정 관측

| CLI | 설치본에서 확인한 모델·effort | 확인 범위 |
| --- | --- | --- |
| Claude Code 2.1.346 | `--model`은 Sonnet·Opus·Haiku 등 별칭 또는 전체 ID를 받는다. 설치 HELP의 `--effort`는 low/medium/high/xhigh/max다. | 모델별 허용 effort와 이 계정의 실행 권한은 Unknown이다. [Claude Code 모델 설정](https://code.claude.com/docs/en/model-config) |
| Codex 0.174.0 | `--model`, `-c 'model_reasoning_effort="medium"'`. 내장 카탈로그의 gpt-6.2-sol, gpt-6.2-astra, gpt-6-astra, gpt-6.1-sol, gpt-6.1-terra, gpt-6-sol, gpt-5.6-sol, gpt-5.6-terra는 low/medium/high/xhigh/max/ultra. gpt-6-luna·gpt-5.6-luna는 max까지, gpt-5.5는 xhigh까지다. | `codex debug models --bundled`의 공개 선택 항목이며 계정별 서버 가용성은 Unknown이다. [모델](https://learn.chatgpt.com/docs/models) · [설정](https://learn.chatgpt.com/docs/config-file/config-reference) |
| AGY 1.5.30 | 이 셸의 `agy models`는 Gemini 4 Neon·Hydrogen(low/medium/high/xhigh), Carbon(low/medium/high), Claude Opus 5.5·Sonnet 5.5(low/medium/high), Orchestrator 3종을 제공했다. Flash 명칭은 관측되지 않았다. CLI 전역 `--effort`는 none/low/medium/high/xhigh/max, 모델에 따라 적용 범위가 달라진다. | Cezar에서는 `--model`로 effort가 포함된 모델 ID를 지정할 수 있다. 실제 Cezar 프로필과 셸 계정의 일치 및 실행 결과는 Unknown이다. [AGY 모델](https://antigravity.google/docs/models/) · [effort](https://antigravity.google/docs/cli/commands/effort/) |

`agy usage --json`의 공식 조회에서 17:05 KST 기준 Gemini 5시간 **98% 잔여**(12-14 22:02 KST 초기화), 주간 **60.4% 잔여**(12-20 16:10 KST 초기화)였다. Claude and GPT models는 두 창 모두 **100% 잔여**를 반환했고 초기화 시각은 Unknown이었다. Gemini와 제3자 모델은 두 개의 공유 그룹으로 관측됐다. 개별 모델별 독립 잔여율과 절대 할당량은 이 인터페이스에서 N/A다. 이 수치는 당시 셸 로그인에서 얻은 스냅샷이다. 다른 프로필의 가용성, 구독 플랜, 실제 모델 호출 가용성은 Unknown이다. [AGY 공식 할당량 문서](https://antigravity.google/docs/cli/commands/usage/)

### 사용량 수집 경로

| 경로 | 입력과 한계 |
| --- | --- |
| `ai-team` `npm run usage` | `scripts/ai-usage.mjs`의 Codex는 app-server의 rate limits를 우선 읽고 실패·오프라인 시 최근 수정 14일 범위 JSONL 최신 관측으로 대체한다. Claude는 최근 수정 8일 범위 JSONL의 최근 거부·초기화 기록을 읽으며 일반 사용률은 Unknown이다. AGY는 공식 `agy usage --json`의 그룹·버킷을 읽으며 오프라인은 Unknown이다. 지난 reset을 사용 0%/잔여 100%로 환산하는 경로가 있어 배정에는 관측 원본·만료 여부를 적용해야 한다. [수집 코드](../scripts/ai-usage.mjs) |
| `ai-team-discord-bot` `/usage` · Cezar 운영 뷰 | `/providers/status`, run 인덱스와 최대 25건의 상세(활성 및 최근 24시간 실패), 매니저 `resumeAt`을 조회한다. 실행 중인 run의 최신 `liveUsage`를 provider/window별로 선택하며 계정별 일치·freshness가 보장되지 않는다. 기존 `#usage` 감시는 연결·보류 전이용이며 벤더 임계치를 감시하지 않는다. |
| `ai-team-discord-bot` `/usage` · 구독 뷰 | Codex app-server의 5시간·주간과 추가 모델 버킷, Claude Cezar `liveUsage`와 statusline 관측값, 공식 AGY 사용량을 조회한다. Claude는 프로필·계정 디렉터리별 관측 최신성/유효 기간을 비교한다. AGY 정규화는 Gemini 그룹과 `gemini-weekly`만 명시 식별하고 다른 그룹/버킷은 Unknown 식별자로 남긴다. 30초 메모리 캐시·진행 중 조회 공유, SQLite 최신 결과 기록이 있으며 실패 시 SQLite 이전 보고서를 재사용하지 않는다. 캐시 경로에는 지난 reset 수치를 숨기는 처리가 있으나 새 Codex/AGY 응답에는 동일 처리가 없다. |

bot 근거는 체크아웃 `a1ed115`의 `src/features/operations/{index,usage,data,subscription}.ts` 및 `src/usage-limits/{tools,collect,cezar-claude,claude-store,statusline,schema}.ts`다. 실서비스 배포본·실시간 bot 응답·Claude statusline 배포와 Claude/Codex의 실계정 잔여량은 Unknown이다.

## 3. 설정만으로 가능한 운영안

| 적용 대상 | 설정만으로 가능한 범위 | 우선순위·저장소 |
| --- | --- | --- |
| 매니저·개발·리뷰 역할 | Claude에 범위 결정·배정·판정, Codex에 핵심 구현·독립 리뷰, AGY-Gemini에 개발·조사, AGY-Claude에 인계·설계·리뷰를 우선 배정한다. 모델 선택은 CLI·계정·Cezar 실행 경로를 검증한 범위에서 적용한다. | P0 · ai-team |
| 작업·보고 범위 | 태스크별 관련 파일과 검증 명령을 지정한다. 보고는 ID, 담당, 상태, 주요 변경, 파일/PR, 테스트, 위험, 후속 작업, 의사결정 여부를 기록한다. 로그·코드 원본은 근거 위치만 연결하며 장애·보안 이슈는 필요한 상세를 남긴다. | P0 · ai-team |
| 컨텍스트·세션 | 간결한 브리프와 작업별 세션을 쓰고, 범위를 좁힌 diff·로그와 이전 근거를 먼저 읽는다. 중복 지침·사용하지 않는 도구를 점검한다. 세션 압축·종료 전 진행·결정·미완료·인계를 기록한다. 독립 리뷰와 테스트·보안 검토를 유지한다. | P0 · ai-team |
| 수동 인계·이벤트 | 기존 인계 문서를 이용해 권한자와 큐를 확인하고 완료 보고 등 이미 제공하는 이벤트 경로를 우선 사용한다. 프론트엔드 Figma 디자인 확정 및 착수 승인, 병합 절차를 유지한다. | P0 · ai-team / Cezar |

Cezar 매니저 주기·도구·프로필 또는 workflow의 운영 배정 변경, 자동화 활성화, 라이브 세션 정리는 **승인 필요**다. 범위를 검증한 뒤 별도 변경으로 제안한다. [정책](../policies/global-instructions.md) · [프론트엔드 게이트](status/current.md)

## 4. 별도 개발과 4개 그룹 구성안

| 운영 그룹 | 초기 구성 제안 | 사용량 매핑과 분류 |
| --- | --- | --- |
| Claude Code | 주 매니저. Sonnet / medium을 파일럿 후보로 둔다. | Claude Code 계정·프로필과 공식 한도 창을 연결한다. 모델·effort 지정은 **설정만으로 가능**, 신선도와 그룹별 배정 연동은 **개발 필요**다. |
| Codex | 핵심 개발·독립 리뷰·매니저 대행. 내장 목록의 `gpt-6.2-sol` / medium을 파일럿 후보로 둔다. | 계정 app-server의 기본 5시간·주간을 쓰고 추가 모델 버킷의 적용 범위를 보존한다. 모델·effort는 **설정만으로 가능**, 버킷 검증·배정 연동은 **개발 필요**다. |
| AGY-Gemini | 실무·개발·테스트·조사. 빠른 작업에 `gemini-4-hydrogen-low`, 일반 실무에 `gemini-4-hydrogen-medium`을 후보로 둔다. | 해당 계정의 공유 `gemini-5h`·`gemini-weekly`에 연결한다. 모델 고정은 **설정만으로 가능**, 별도 그룹 등록·표시·배정은 **개발 필요**다. |
| AGY-Claude | 보조 매니저·설계·리뷰·개발. `claude-sonnet-5-5-medium`을 후보로 둔다. | 해당 AGY 계정의 공유 `3p-5h`·`3p-weekly`에 연결한다. 공급자 표기 Claude and GPT models를 함께 남겨 향후 GPT 계열과 중복 집계하지 않는다. 모델 고정은 **설정만으로 가능**, 별도 그룹 등록·표시·배정은 **개발 필요**다. |

단순 작업은 low 또는 경량 모델, 일반 개발은 medium, 복잡한 설계는 high를 우선 검토한다. 중요 아키텍처·보안에는 작업 위험과 모델 지원 범위에 따라 상위 모델을 검토한다. 모델 가용성과 계정·버킷 매핑을 확인한 뒤 운영 배정에 적용한다.

- **개발 필요** · 공통 스냅샷에 그룹, 지원되는 윈도우별 사용·잔여율, 초기화, 확인 시각, 신뢰도, 실행 작업 수, 가용 모델, 소진 상태를 저장한다. 계정별 제한 범위를 내부 키로 연결하고 비밀값은 생략한다. 한도를 공유한다고 검증된 그룹은 배정 계산에 한 번만 반영한다. 오래된 값은 별도 표시하며 Unknown과 N/A 모두 임의 수치로 대체하지 않는다.
- **개발 필요** · 신선한 5시간·주간 잔여율 중 더 낮은 값을 배정 기준으로 삼고 초기화까지 남은 시간, 작업 난이도, 큐와 호스트 여력을 같이 본다. 기본 임계치는 70–100% 적극, 40–69% 정상, 20–39% 선택, 1–19% 필수, 0% 신규 배정 중지·인계다. 한쪽만 확인되면 해당 한도의 소진은 적용하고 그룹 전체 가용성은 부분 확인으로 표시한다. 신선한 수치가 없으면 자동 배정을 보류하고 검증된 대안을 확인한다.
- **개발 필요** · 매니저 인계는 Claude Code → AGY-Claude → Codex → AGY-Gemini 순으로 적합성과 신선한 가용성을 확인한다. 단일 소유권과 작업 식별자로 중복 제출을 막고 기존 run의 자동 재개 가능성을 확인한다. 인계 문서에 프로젝트, 진행·대기 작업과 담당, 요구사항, 확정 설계·정책, 승인 대기, PR·리뷰, 문제, 다음 우선순위를 담는다. Claude 복구 후에는 현재 배정과 승인 흐름이 안정된 경계에서 소유권을 돌려준다. 자동 전환의 운영 적용은 **승인 필요**다.
- **개발 필요** · 기존 bot과 스케줄/이벤트 경로를 활용해 PR·CI·가드 상태, 큐, 유휴 세션, CPU·메모리·스왑·디스크를 읽기 전용으로 확인한다. 임계치·소진·복구·인계·중단/재개·수집 오류는 상태 전이 키로 중복 억제한다. 판단이 필요한 이벤트만 매니저에 전달한다. 상주 프로세스를 추가하지 않는다.
- **cezar 미지원(보고만)** · 2절에서 확인된 제품 공백은 설치본을 패치하거나 개발판을 도입하지 않고 upstream 변경 이력으로 추적한다. 검증된 릴리스로 업그레이드하거나 유료 API·구독을 추가하는 경우 **승인 필요**다.

## 5. 우선순위와 관련 저장소

| 순서 | 저장소 | 결과 |
| --- | --- | --- |
| P0 | `ai-team` | 읽기 전용 기준선, 역할·보고·인계 제안, 정확한 모델·한도 검증 목록, 프론트엔드 게이트 유지 |
| P1 | `ai-team`, `ai-team-discord-bot` | 공식 소스 기반 사용량 계약과 4개 표시 행, freshness 및 집계 테스트 |
| P1 | `ai-team`, `ai-team-discord-bot` | 상태 전이 알림과 호스트 자원 측정, read-only shadow 배정 |
| P2 | `ai-team`, upstream Cezar | 단일 소유권 인계·큐·resource admission 검증, upstream 기능 채택 여부 재확인. 운영 적용 **승인 필요** |

## 6. 테스트 및 검증 계획

- 자격 증명이 없는 fixtures로 정상·부분·누락·오래된 응답, 초기화 시각과 시간대, 벤더 윈도우 차이, 임계치 경계 및 공유 측정치를 검사한다. 비공식 OAuth 호출 없이 동작해야 한다.
- CLI/runner 버전별 모델 인자와 effort 전달을 분리해 확인한다. 승인된 파일럿에서 소량의 요청으로 실제 선택 모델을 대조하고 실패 시 보류한다. 실제 사용량을 소모하는 계정 시험은 운영 승인 뒤 수행한다.
- shadow 모드에서 큐를 수정하지 않고 0%·Unknown, 스왑 압력·디스크 부족, 중복 이벤트·재시작·동시 교대, reset 후 기존 run 재개, 승인 대기 상태를 재현한다. 소유권이 하나이고 진행 작업이 보존되며, 승인 절차·독립 리뷰·필수 테스트가 유지될 때만 다음 단계로 넘어간다.
- 기존 `ai-team` 테스트와 bot 테스트를 실행하고 Discord 4개 그룹 렌더링 및 정보 비노출을 확인한다. 문서 PR은 독립 검토 후 사용자 판단으로 병합한다.

## 7. 개선 전후 비교

최소 한 주의 동일 시간대 기준선을 수집하고, 변경당 한 주 이상의 관측을 제안한다. 작업 유형·난이도·runner·모델별 표본 수와 완료/실패/재시도율을 함께 기록한다. 비교 지표는 완료 작업당 입력·출력 및 캐시 토큰(벤더가 제공할 때), 매니저 호출·검토 라운드·중복 조회 횟수, 시간당 자원과 대기 시간, 벤더별 한도 소진·복구와 중단 시간이다. 유효 관측률도 제시하며 미지원/Unknown은 분모에서 분리한다. 서로 다른 벤더의 토큰·한도 비율을 합산하지 않는다. 품질 지표로 테스트·독립 리뷰 적용률과 재작업을 비교해 절감 수치와 함께 보고한다.

## 8. 위험과 복구

| 위험 | 복구·중단 기준 |
| --- | --- |
| 계정 공유 한도 오판, 누락 데이터로 과배정 | 자동 배정을 shadow로 되돌리고 공식 확인 경로와 마지막 확인 시각을 제시한다. 작업은 기존 승인·수동 인계 경로로 돌린다. |
| 중복 매니저, 초기화 후 원 run 재개 | 신규 배정을 동결하고 run·브랜치·PR·인계 기록을 대조한다. 권한자가 단일 소유권과 재개 상태를 확인한 뒤 배정한다. |
| 모델·effort 미전달, 스케줄 호출 증가 | 검증된 runner·모델로 복원하고 다음 승인된 운영 창에서 주기·이벤트를 검증한다. 저장된 이력을 기준으로 변화량을 확인한다. |
| 호스트 자원 압력 | 새 작업만 보류하고 실행 중인 작업과 worktree를 보존한다. 회복 임계치와 지속 시간을 확인한 뒤 배정을 재개한다. 운영 한도 변경과 프로세스 정리는 **승인 필요**다. |
| 품질 저하 또는 승인 회귀 | 해당 변경을 비활성화하고 문서화한 이전 설정과 게이트로 복귀한다. 최신 PR HEAD에서 필수 테스트·독립 리뷰를 다시 확인한다. |

## 9. 운영 최적화 2단계 — 읽기 전용 검증과 기준선

### 9.1 계정·한도 매핑과 초기 관측

시각은 모두 KST이며 관측일은 2026-12-14다. 확인 범위는 아래에 명시한 프로필과 관측 시점이다. 초기화 시각이 없으면 Unknown으로 기록한다.

| 그룹 | Cezar 실행 계정 및 한도 연결 | 5시간 잔여율 / 초기화 | 주간 잔여율 / 초기화 | 관측 시각 |
| --- | --- | --- | --- | --- |
| Claude Code | **확인됨** · 기본 프로필의 Claude.ai Pro `g***@***`. 로컬 스트림의 프로필 경로가 조회 셸 경로와 일치했고 `five_hour`·`seven_day`가 기록됐다. | 82% / 12-14 22:00:00 | 56% / 12-20 16:00:00 | 17:08:04 (저장된 스트림) |
| Codex | **확인됨** · 현재 Cezar 작업과 조회의 Codex 홈 경로가 일치했다. 동일 app-server의 ChatGPT Plus `b***@***`와 기본 300분·10,080분 창을 연결했다. | 93% / 12-14 22:05:22 | 60% / 12-19 15:21:37 | 17:14:05 |
| AGY-Gemini | Cezar 로그인 계정 일치는 **Unknown**. 조회 셸에서는 Gemini Models 공유 한도 `gemini-5h`·`gemini-weekly` 확인. | 89.1% / 12-14 22:02:10 | 58.4% / 12-20 16:10:45 | 17:13:36 |
| AGY-Claude | Cezar 로그인 계정 일치는 **Unknown**. 조회 셸에서는 Claude and GPT models 공유 한도 `3p-5h`·`3p-weekly` 확인. | 100% / Unknown | 100% / Unknown | 17:13:36 |

Cezar 설치본의 `core/agent-profiles.js`에서 AGY의 프로필 환경 변수 매핑은 `null`이다. 17:14 KST경 관측한 Cezar AGY 작업 프로세스 3개는 조회 셸과 `HOME`·`XDG_CONFIG_HOME`이 일치했고, 표본 프로세스에 `AGY_`·`ANTIGRAVITY_`·`GOOGLE_`·`GEMINI_` 접두 환경 변수가 없었다. 기본 프로필 경로가 일치한다는 근거이며 공식 쿼터 응답의 `command.data`에는 계정 식별자가 없었다. 특정 Google 계정이나 구독 플랜, 두 AGY 버킷의 Cezar 실계정 귀속은 Unknown으로 유지한다.

### 9.2 사용량 재측정 절차

1. 날짜·시각과 시간대를 기록한다. Cezar 프로젝트·run의 계정 선택과 실행 어댑터의 프로필 지원 여부를 확인하고, 접근이 허용된 실행 프로세스의 프로필 경로를 조회 경로와 메모리에서 비교한다. `/proc/<pid>/environ`을 읽을 때는 필요한 경로의 일치 여부만 출력한다. 계정 이메일은 첫 글자만 남긴다.
2. Claude는 같은 프로필에서 `claude auth status`의 로그인 방식·구독 유형·마스킹 계정을 확인한다. `~/.cezar/usage-windows.json`의 `provider=claude`, `source=claude-stream` 중 binding의 계정 선택과 정규화한 프로필 경로가 일치하는 관측을 고른다. `five_hour`·`seven_day`별 최신 관측의 `observedAt`, `resetsAt`, `100 - usedPercent`를 기록한다. 초기화가 지난 관측은 이력으로 보관한다.
3. Codex는 같은 프로필로 `codex app-server`를 stdio에서 열고 `initialize` → `initialized` → `account/read` (`refreshToken: false`) → `account/rateLimits/read` 순으로 조회한다. `rateLimitsByLimitId.codex` 또는 `rateLimits`에서 `windowDurationMins` 300·10,080을 찾아 `100 - usedPercent`와 `resetsAt`을 기록한다. 추가 버킷은 적용 범위가 확인될 때 별도로 표시한다. 응답 후 stdin을 닫고 조회 시각을 기록한다. [공식 App Server 문서](https://learn.chatgpt.com/docs/app-server)
4. AGY는 같은 기본 프로필 경로에서 `agy usage --json`을 실행하고 성공 응답의 `command.data.groups[].buckets[]`에서 ID별 `remaining_fraction × 100`과 `reset_time`을 읽는다. 응답 완료 시각을 관측 시각으로 기록한다. 원시 응답 대신 그룹, 버킷, 잔여율, 초기화 시각만 보관한다. [공식 AGY 사용량 문서](https://antigravity.google/docs/cli/commands/usage/)
5. 같은 KST 시간대에 반복 측정한다. 계정 일치·윈도우·유효 관측을 확인할 수 없는 값은 Unknown으로 기록한다. 공유 버킷은 한 번만 집계한다.

### 9.3 Cezar 작업·매니저 세션 기준선

ai-team Cezar 로컬 작업의 생성 코호트는 2026-12-07 17:18:32.470부터 2026-12-14 17:18:32.470 KST 직전까지의 168시간이다. 표의 runner는 run 인덱스의 기록값이다. 폴백 시도와 AGY 모델 계열별 집계는 Unknown이다.

| runner | 생성 run | 관측 시 failed | 한도 중단 이력이 있는 고유 run | 한도 오류 이벤트 |
| --- | ---: | ---: | ---: | ---: |
| Codex | 96 | 0 | 0 | 0 |
| Claude | 42 | 0 | 10 | 14 |
| Antigravity | 11 | 1 | 1 | 2 |
| Unknown | 1 | 0 | 0 | 0 |
| 합계 | 150 | 1 | 11 | 16 |

최초 스냅샷에서 done 140, failed 1, cancelled 4, queued 2, running 3이었다. 한도 중단 이력이 있는 11건은 모두 done이었다. 재검증 중 실행 중이던 1건이 done으로 바뀌었고 표의 네 집계 열은 유지됐다.

같은 창을 재측정하려면 프로젝트 `.ai/cezar/runs.json`을 한 번 읽고 ID를 중복 제거한다. `createdAt`이 관측 종료 시각 직전 168시간에 있는 run을 `runner`와 `status`별로 집계한다. 이어서 `runs/<id>.ndjson`의 종료 시각 이전 `ts`를 가진 `type=error` 이벤트를 설치본 `dist/core/agent-failure-class.js`의 `classifyAgentFailure(message)`에 전달한다. `usage_limit` 결과는 이벤트 수와 해당 이벤트가 있는 고유 run 수를 각각 센다. 재개·폴백 마커와 `autoResumeReason`은 교차 확인에 사용한다. 이번 표본은 대기 중인 Codex 2건의 로그가 없었고, 나머지 148개 로그의 파싱 오류는 0이었다. 삭제된 이력과 분류기가 인식하지 못한 중단은 관측 범위 밖이다.

2026-12-14 17:20:28 KST 기준 로컬 매니저 1개의 채팅 기록은 **5,959,950 B, 2,866행**이다. 1단계보다 20행 늘었다. 1단계 바이트는 근삿값이어서 정확한 증가량은 Unknown이다. 이번 상위 작업의 dispatch brief는 **2,325 B**였으며, 1단계와 작업 범위가 달라 별도 관측치로 기록한다.

재측정할 때는 Cezar 데이터 루트(`CEZ_HOME` 또는 `~/.cezar`)의 `managers.json`에서 매니저를 찾는다. `managers/<id>/chat.ndjson`을 바이너리 읽기 전용으로 열고, 열린 핸들의 최초 `fstat` 크기만큼 읽어 바이트·LF 수를 센다. 마지막 LF 여부, 비공백 행 수, 읽기 전후 크기와 수정 시각 일치를 확인한다. 차이가 있으면 다시 읽고, 일치한 결과도 원자적 스냅샷으로 간주하지 않는다. brief가 있으면 `$CEZ_TREE_DIR/brief.md`의 바이트 크기를 별도로 기록한다. 이 지표는 파일 저장량과 물리적 행 수를 나타낸다. 개별 모델 세션 길이, 입력·캐시·재전송량과 토큰은 Unknown이다.

### 9.4 3단계 제안과 승인 항목

- 동일 KST 시간대에 최소 1주일 반복 측정하고 그룹별 유효 관측률과 작업 집계의 누락 범위를 기록한다. 계정 귀속을 확인한 신선한 관측만 읽기 전용 shadow 배정의 입력 후보로 사용한다.
- AGY의 공식 계정 화면과 Cezar 실행 프로필을 대조할 수 있는 권한·증거가 확보되면 계정 연결을 재검증한다.
- 실사용 모델 호출로 검증하는 파일럿, 설정·코드·자동화 변경과 운영 적용, Cezar 업그레이드, 세션·프로세스 정리, 유료 호출이나 구독 변경은 별도 승인 후 진행한다.

### 9.5 2026-12-15 재측정

계획은 17:00, 실제 읽기 전용 측정은 18:02:37~18:03:01 KST였다. §9.1과 관측 시각이 다르고 5시간 창은 초기화를 거쳤으므로 잔여율 차이를 하루 사용량으로 해석하지 않는다.

| 그룹 | 5시간 잔여율 12/14 → 12/15 | 주간 잔여율 12/14 → 12/15 | 12/15 관측 시각 | 초기화 예정 (5시간 / 주간, KST) |
| --- | --- | --- | --- | --- |
| Claude Code | 82% → 확인 불가 | 56% → 22% (마지막 관측) | 14:03:58 (저장된 스트림) | 확인 불가 / 12-20 16:00:00 |
| Codex | 93% → 98% | 60% → 25% | 18:02:40 | 12-15 23:01:38 / 12-19 15:21:37 |
| AGY-Gemini | 89.1% → 100% | 58.4% → 0% | 18:02:46 | 확인 불가 / 12-20 16:10:45 |
| AGY-Claude | 100% → 100% | 100% → 0% | 18:02:46 | 확인 불가 / 12-22 00:10:42 |

실행 프로세스와 조회 셸의 프로필 경로는 일치했다. Claude Code의 5시간 관측은 18:00에 만료됐고 이후 두 창의 새 관측은 확인 불가다. AGY는 공식 CLI의 공유 그룹별 값이며 Cezar 실행 계정과의 일치는 확인 불가다.

**작업 오류 메시지 기준**으로 AGY-Claude는 13:25경 한도에 도달해 154시간 46분 뒤, AGY-Gemini는 13:39경 한도에 도달해 122시간 31분 뒤 초기화된다고 표시됐다. Claude Code도 5시간 한도에 도달했고 초기화 예정 시각은 18:00이었다. 이 메시지의 상대 시간은 위 표의 공식 조회값과 별도로 기록했다.

#### ai-team 작업과 매니저 기록

§9.3과 같은 직전 168시간 기준으로 12-08 18:03:01.866부터 12-15 18:03:01.866 KST 직전까지 생성된 고유 run을 집계했다. 당일 열은 이 중 12-15 00:00 이후 생성분이다. 마지막 세 열은 이번 168시간 기준이다.

| runner | 12/14 기준선 | 12/15 재측정 | 증감 | 당일 | failed | 한도 중단 run | 한도 오류 이벤트 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Codex | 96 | 101 | +5 | 18 | 0 | 0 | 0 |
| Claude | 42 | 39 | −3 | 2 | 0 | 8 | 9 |
| Antigravity | 11 | 27 | +16 | 14 | 7 | 7 | 9 |
| 확인 불가 | 1 | 0 | −1 | 0 | 0 | 0 | 0 |
| 합계 | 150 | 167 | +17 | 34 | 7 | 15 | 18 |

상태는 done 156, failed 7, cancelled 2, queued 1, running 1이었다. 로그 167건에서 누락·파싱 오류는 없었다. 인덱스의 runner 기준이며 폴백 시도와 AGY 그룹별 작업 수는 확인 불가다.

18:02:46 매니저 채팅 기록은 6,685,677 B·3,319행으로 기준선보다 725,727 B·453행 늘었다. 마지막 LF가 있었고 모든 행이 비공백이며 읽기 전후 크기와 수정 시각이 일치했다. 이번 brief 크기와 실제 모델 입력량은 확인 불가다.
