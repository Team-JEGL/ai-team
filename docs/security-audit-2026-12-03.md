# 공개 저장소 보안 감사 (2026-12-03)

Team-JEGL 저장소 9개(ai-team, infrastructure, platform-common, auth-service, user-service, reward-service, challenge-service, notification-service, web-bff)를 Public으로 전환한 뒤 실시한 보안 감사 결과입니다.

> 이 문서는 공개 저장소에 있습니다. 실제 비밀값, 서버 주소·호스트·포트 같은 운영 세부 정보, 악용 가능한 재현 절차는 적지 않았습니다. 위치는 저장소·파일·커밋 단축 해시까지만 적습니다.

## 결론 요약

- **실제 인증 정보는 발견되지 않았습니다.** 9개 저장소의 모든 브랜치·`refs/pull/*`·커밋 이력(태그는 0개), 현재 `main` 트리, issue·PR 본문, GitHub Actions 실행 로그 전체를 Gitleaks로 검사했습니다.
- 그래서 **인증 정보 폐기·재발급이나 비밀값 때문에 Git 이력을 바꿀 항목은 없습니다.**
- Gitleaks 기본 규칙 검출은 1건이고, RFC 6238 공개 테스트 벡터(더미)입니다.
- 위험은 주로 **예방 통제가 없다는 점**입니다.
  - 9개 모두 `main` 브랜치 보호·ruleset이 없습니다. 그래서 CI의 Gitleaks가 실패해도 병합을 막지 못합니다.
  - 9개 모두 GitHub Secret scanning과 Push protection이 꺼져 있습니다.
  - ai-team에는 CI와 Gitleaks가 아예 없습니다.
- user-service에는 **미해결 보안 issue #7이 공개 상태로 열려 있습니다.**

### 저장소별 위험도

| 저장소 | 위험도 | 근거 |
|---|---|---|
| user-service | **High** | 미해결 보안 취약점 issue #7이 공개되어 있음(세부 내용은 이 문서에 옮기지 않음). 비밀값 검출 0건(이력 스캔에서 걸린 문자열은 테스트용 더미). `main` 보호 없음 |
| ai-team | **Medium** | CI와 Gitleaks 단계가 없음. `main` 보호 없음. 운영 정책·자동화 문서가 공개됨. PR #17·#18 본문에 로컬 경로와 SSH 키 **파일 이름**이 있음(키 자체는 아님). 비밀값 0건 |
| infrastructure | **Medium** | CI의 Gitleaks가 오래된 버전(v8.24.3 Docker 이미지)임. 배포 Compose 구성이 공개됨(비밀은 파일·환경변수로 주입하며 하드코딩 없음). OCI 관련 값은 `<namespace>`·`<region>` 자리표시자 템플릿뿐. 비밀값 0건 |
| auth-service | **Low** | 닫힌 PR #7의 커밋 `95ab00a9`에 RFC 6238 공개 테스트 벡터가 있음(더미). `main`에는 이름을 바꾼 같은 테스트 벡터가 있음. CI Gitleaks가 당시 이를 잡아냄 |
| platform-common | **Low** | 검출 0건. 공통 통제 미비(아래)만 해당 |
| reward-service | **Low** | 검출 0건. 공통 통제 미비만 해당 |
| challenge-service | **Low** | 검출 0건. 공통 통제 미비만 해당 |
| notification-service | **Low** | 검출 0건. 공통 통제 미비만 해당 |
| web-bff | **Low** | 검출 0건. 공통 통제 미비만 해당 |

Critical은 없습니다. 기준은 다음과 같습니다.

- **Critical**: 유효한 실제 인증 정보가 공개 이력에 있음
- **High**: 악용 가능한 미해결 취약점이나 운영 정보가 공개됨
- **Medium**: 비밀 유출을 막는 통제가 빠졌거나 약함, 또는 민감도가 낮은 내부 정보가 노출됨
- **Low**: 더미 값이나 정보성 항목만 있음

**공통 통제 미비(9개 모두, Medium 수준)**: `main` 보호·required check 없음, Secret scanning·Push protection 꺼짐, Dependabot security updates 꺼짐. 각 저장소 위험도와 별개로 아래 "권장 조치"에서 한 번에 다룹니다.

## 조치가 필요한 항목

### 폐기·재발급·이력 변경

- **비밀값 때문에 필요한 조치: 없음.**
- 커밋 메타데이터의 개인 메일 주소는 9개 저장소 모두에 있습니다. 이 주소는 이전 공개 전 점검(B1)에서 이미 보고했고, 이력 재작성 여부는 사용자가 결정할 사항입니다. Gitleaks 비밀 검출과는 관계없습니다.

### 권장 조치 (우선순위 순)

| # | 대상 | 조치 | 필요한 권한 |
|---|---|---|---|
| R1 | user-service | 보안 issue #7을 먼저 수정·병합합니다. 그 전까지 issue 본문의 재현 세부 내용을 줄이는 것도 검토합니다 | 개발 + 사용자 결정 |
| R2 | 9개 전체 | Secret scanning과 Push protection을 켭니다(공개 저장소는 무료) | 저장소 관리자(설정 변경, 사용자 승인) |
| R3 | 9개 전체 | `main` ruleset을 만들어 PR 필수, Gitleaks 등 CI 체크 필수, force push·삭제 금지를 설정합니다 | 저장소 관리자(설정 변경, 사용자 승인) |
| R4 | ai-team | 아래 예시처럼 Gitleaks workflow를 추가합니다 | workflow 추가 PR |
| R5 | infrastructure | Gitleaks를 v8.24.3에서 v8.30.1로 올리고, 서비스 저장소와 같은 방식으로 통일합니다 | workflow 수정 PR |
| R6 | 9개 전체 | Actions 설정을 강화합니다: 외부 fork PR 실행 승인을 "모든 외부 기여자"로 넓히고, 허용 action을 GitHub·검증된 action과 SHA 고정으로 제한합니다(`sha_pinning_required`) | 저장소·조직 관리자(설정 변경, 사용자 승인) |
| R7 | 9개 전체 | Dependabot alerts와 security updates를 켭니다 | 저장소 관리자 |
| R8 | ai-team | PR #17·#18 본문에서 로컬 사용자 경로와 키 파일 이름을 지웁니다(편집 이력은 GitHub에 남음) | PR 본문 편집 |
| R9 | 조직 | 조직 수준 Actions·runner·보안 설정을 조직 관리자가 직접 확인합니다(이번 감사 토큰에 `admin:org` 권한이 없어 조회하지 못함) | 조직 관리자 |

## 1. Gitleaks 검사

### 도구와 무결성 확인

- **Gitleaks v8.30.1**(검사 시점 최신 릴리스)의 공식 GitHub 릴리스 바이너리 `gitleaks_8.30.1_darwin_x64.tar.gz`를 작업용 임시 디렉터리에 받아 썼습니다. 시스템 전역 설치는 하지 않았습니다.
- 체크섬은 같은 릴리스의 `gitleaks_8.30.1_checksums.txt`에 있는 SHA-256과 `shasum -a 256` 결과를 비교해 일치를 확인했습니다(`dfe101a4…52709`).
- `gitleaks version`은 `8.30.1`을 출력했습니다.
- 한계: 체크섬 파일도 같은 릴리스에서 받았으므로, 이 확인은 전송 무결성만 보장합니다. 서명(cosign 등) 검증은 하지 않았습니다.

### 검사 범위

- 원격 저장소 9개를 `git clone --mirror`로 임시 디렉터리에 받았습니다. 그래서 모든 브랜치, 태그, `refs/pull/*`가 포함됩니다. 검사 후 mirror는 삭제했습니다. 로컬 `.ai/` 폴더는 대상이 아닙니다.

| 저장소 | 브랜치 | 태그 | refs/pull | 커밋(rev-list --all) |
|---|---|---|---|---|
| ai-team | 21 | 0 | 22 | 68 |
| infrastructure | 6 | 0 | 7 | 26 |
| platform-common | 6 | 0 | 5 | 20 |
| auth-service | 5 | 0 | 9 | 39 |
| user-service | 8 | 0 | 8 | 29 |
| reward-service | 5 | 0 | 5 | 19 |
| challenge-service | 3 | 0 | 2 | 11 |
| notification-service | 7 | 0 | 6 | 31 |
| web-bff | 3 | 0 | 2 | 13 |

실행한 검사는 다음과 같습니다.

1. **이력 전체**: `gitleaks git --log-opts="--all" --redact`(기본 규칙). Gitleaks가 센 커밋 수는 위 표보다 조금 적습니다. diff가 없는 merge 커밋은 세지 않기 때문입니다.
2. **현재 코드**: 각 저장소 `main` 트리를 `git archive`로 풀어 `gitleaks dir --redact`로 검사했습니다.
3. **확장 규칙**: 기본 규칙에 감사용 규칙을 더해(`[extend] useDefault = true`) 이력 전체를 다시 검사했습니다. 추가한 규칙은 IPv4, OCI OCID, Oracle Cloud 도메인, 내부 호스트명, 자격 증명이 들어간 URL·DSN, Keycloak/client secret 할당, password·secret·token·api key 리터럴 할당, `ssh user@host`, 이메일입니다.
4. **GitHub 텍스트**: issue·PR 본문, issue 댓글, PR 리뷰 댓글, PR 리뷰 본문, 릴리스 노트를 받아 확장 규칙으로 검사했습니다.
5. **Actions 로그**: 9개 저장소의 모든 workflow 실행 로그(181건, 로그 파일 768개)를 받아 기본 규칙과 확장 규칙으로 검사했습니다. Actions artifact는 0개였습니다.

### 결과

| 검사 | 검출 | 판정 |
|---|---|---|
| 이력 전체, 기본 규칙 | 1건: auth-service `src/test/.../TotpTest.kt`, 커밋 `95ab00a9`(`refs/pull/7/head`에만 있음), 규칙 `generic-api-key` | **더미**. RFC 6238 부록 B의 공개 SHA-1 테스트 시드(Base32)입니다 |
| 현재 `main` 트리, 기본 규칙 | 0건 | — |
| 이력 전체, 확장 규칙 | 40건 | 모두 더미이거나 오탐입니다(아래 표) |
| GitHub 텍스트 | 2건 | 오탐: 의존성 릴리스 노트의 JDK 버전 번호 |
| Actions 로그, 기본 규칙 | 0건 | — |
| Actions 로그, 확장 규칙 | 55건 | 오탐: JDK 내부 패키지명, Compose 설정 키, CI 컨테이너의 사설 브리지 주소, JDK 버전 번호 |

확장 규칙 검출 내역은 다음과 같습니다(모두 더미 또는 오탐).

| 저장소 | 위치(파일, 커밋) | 내용 분류 | 판정 |
|---|---|---|---|
| ai-team | `tests/project-automation.test.mjs` (`4c636caf` 외) | 테스트 환경변수 자리값 `old-token`·`other-token` | 더미 |
| ai-team | `scripts/initialize-project.mjs`, `scripts/Initialize-Project.ps1` 등 | `git@github.com` SSH 원격 형식 | 오탐 |
| ai-team | `contracts/.../AUTH_INTERFACE.md`, `web-bff.openapi.yaml` (`7d21bf90`, `49c34b81`) | RFC 절 번호(IP 형태) | 오탐 |
| auth-service | `TotpTest.kt` (`95ab00a9`) | RFC 6238 테스트 벡터 | 더미 |
| infrastructure | `scripts/postgres-init.sh` (`83457b03`, `f059d3fe`) | psql 변수 참조(`:'password'`). 실제 값은 secret 파일에서 읽음 | 오탐 |
| infrastructure | `.github/workflows/phase01.yaml` | Compose 키 `networks.data.internal` | 오탐 |
| infrastructure | `docs/mail-storage.md` (`248e5bc5`, `b19a99eb`) | OCI Object Storage endpoint **템플릿**(자리표시자만 있음) | 오탐(실제 namespace·region 없음) |
| user-service | `README.md` (`5aad7536`, `c055ccd2`) | 같은 OCI endpoint 템플릿 | 오탐 |
| user-service | `ProfileIntegrationTest.kt` (`001d154c`, `91eaee78`) | RFC 5737 문서용 주소 `192.0.2.0/24` | 더미 |
| user-service | `ProfileIntegrationTest.kt` (`75340069`, `95d55b61`) | 테스트 사용자 토큰 자리값 | 더미 |

## 2. 인증 정보 유형별 결과

| 유형 | 결과 |
|---|---|
| API Key (클라우드·SaaS) | 0건. 메일 발송 API 키는 환경변수로만 주입하며 기본값이 없습니다 |
| GitHub PAT·토큰 | 0건(`ghp_`, `github_pat_`, `gho_` 등 기본 규칙). 테스트에는 자리값만 있습니다 |
| SSH Private Key | 0건(개인 키 헤더 규칙). 키 **파일 이름**만 ai-team 설정과 PR 본문에 있습니다 |
| DB Password | 0건. PostgreSQL 비밀번호는 secret 파일로 주입합니다 |
| JWT Secret·서명 키 | 0건. 테스트는 런타임에 키를 만듭니다 |
| Keycloak·OAuth client secret | 0건 |
| 기타 | Actions repository secret·variable 0개, environment 0개, deploy key 0개, webhook 0개(9개 모두) |

## 3. OCI 서버와 내부 운영 정보

- OCI tenancy·OCID·namespace·region 실제 값은 없습니다. endpoint 템플릿만 있습니다.
- IP 주소는 루프백, 문서용(RFC 5737) 주소, RFC 절 번호, 버전 번호뿐입니다. 서버 IP나 외부 호스트명은 없습니다.
- 외부 도메인은 공개 SaaS·문서 도메인과 협업 도구(Notion·Figma) 링크뿐입니다. 협업 도구 링크는 이전 점검 A8에서 다뤘습니다.
- 운영 구조 노출은 수용 가능한 수준입니다. infrastructure의 Compose 구성(서비스 구성, 컨테이너 내부 포트, 내부 네트워크 분리)과 ai-team의 운영 정책 문서가 공개되어 있습니다. 둘 다 비밀은 없고 설계 정보입니다.
- 로컬 경로와 SSH 키 파일 이름이 ai-team PR #17·#18 본문에 있습니다(R8).
- 커밋 메타데이터에는 개인 메일 주소만 있고 다른 개인 정보는 없습니다. 코드와 문서의 이메일은 모두 `example.*`나 noreply입니다.

## 4. GitHub Actions 보안

저장소 설정은 래퍼 `scripts/invoke-github.mjs`로 읽기 전용 조회했습니다.

| 항목 | 9개 저장소 결과 | 평가 |
|---|---|---|
| Actions 사용 | 활성, 허용 action `all`, `sha_pinning_required: false` | 실제 workflow는 모든 action을 커밋 SHA로 고정했습니다. 설정으로 강제하면 더 좋습니다(R6) |
| `GITHUB_TOKEN` 기본 권한 | `read`, PR 승인 권한 `false` | 양호 |
| workflow별 `permissions` | 모든 workflow 최상위가 `contents: read`이고 `write` 권한은 없습니다 | 양호 |
| 외부 fork PR 실행 승인 | `first_time_contributors` (기본값) | 한 번 기여한 외부인은 승인 없이 실행됩니다. 공개 저장소라 "모든 외부 기여자 승인"을 권장합니다(R6). 지금은 비밀이 없고 토큰이 읽기 전용이라 영향은 작습니다 |
| `pull_request_target`·`workflow_run`·`issue_comment` 트리거 | 이력 전체에서 0건 | 양호 |
| `secrets.*` 참조 | 이력 전체에서 0건 | 양호 |
| self-hosted runner | 저장소 등록 0개. 모든 job이 `ubuntu-24.04` GitHub-hosted이고, 실행 로그에서도 hosted runner로 확인됨 | 양호. 조직 수준 runner는 권한 부족으로 조회하지 못함(R9) |
| checkout 자격 증명 | 모든 checkout이 `persist-credentials: false` | 양호 |
| 브랜치 보호·ruleset | `main` 보호 없음, ruleset 0개 | **미비**(R3) |
| Secret scanning·Push protection | 꺼짐 | **미비**(R2) |
| Actions 로그 공개 | 공개 저장소라 로그도 공개됩니다. 181건 전체 검사 결과 비밀값 0건이고, Gitleaks는 `--redact`로 실행됩니다 | 양호 |

## 5. 기존 CI Gitleaks 설정 검토

| 저장소 | 방식 | 버전 | 고정·검증 | 범위 |
|---|---|---|---|---|
| auth-service, platform-common, user-service, reward-service, challenge-service, notification-service, web-bff | 릴리스 tarball 다운로드 | v8.30.0 | SHA-256 고정. 공식 checksums 파일과 일치함을 확인 | `git --redact=100`, `fetch-depth: 0` |
| infrastructure | Docker 이미지 | v8.24.3 | 이미지 digest 고정. Docker Hub 태그 digest와 일치함을 확인 | `git --redact`, `fetch-depth: 0` |
| ai-team | **없음** | — | — | — |

잘 된 점:

- 버전·체크섬·digest가 고정되어 있습니다.
- 로그가 redact되고, checkout 자격 증명을 남기지 않으며, 권한이 읽기 전용입니다.
- 실제로 동작했습니다. auth-service PR #7의 CI 실행(2026-11-29)이 테스트 벡터를 잡아 실패했습니다. Gitleaks 단계 로그 163건 중 검출이 있었던 것은 이 1건뿐입니다.

부족한 점:

1. **필수 체크가 아닙니다.** 브랜치 보호가 없어서 Gitleaks가 실패해도 병합을 막지 못합니다(R3).
2. **스캔 범위가 그 ref의 이력뿐입니다.** 다른 브랜치나 다른 PR의 `refs/pull/*`는 보지 않습니다.
   - 예: auth-service PR #7은 변수 이름을 바꿔 검출을 피한 뒤 닫혔습니다. 원래 커밋은 `refs/pull/7/head`에 공개 상태로 남아 있습니다.
   - 이번에는 더미였지만, 실제 키였다면 이 방식으로는 유출이 남습니다. 오탐은 이름 변경 대신 `.gitleaksignore`(fingerprint)나 `.gitleaks.toml` allowlist로 명시하고 리뷰 대상으로 삼는 것이 좋습니다.
3. **ai-team에 스캔이 없습니다**(R4).
4. **infrastructure 버전이 오래되었습니다**(R5). 규칙 세트가 최신보다 적습니다.
5. 버전 갱신이 저장소마다 따로 이루어집니다. Dependabot은 `run:` 안의 tarball URL을 갱신하지 못하므로, 정기적으로 수동 갱신하는 절차가 필요합니다.

## 6. 제안: 표준 Gitleaks workflow

아래는 **검토용 예시**입니다. 이번 작업에서는 어떤 저장소의 workflow도 바꾸지 않았습니다.

- PR과 `main` push에서는 그 ref의 이력을 검사합니다.
- 주간 스케줄과 수동 실행에서는 모든 브랜치·태그·`refs/pull/*`를 받아 전체를 검사합니다.
- ruleset에서 이 job의 체크 이름(`Secret scan / gitleaks`)을 필수 체크로 지정해야 효과가 있습니다.

```yaml
name: Secret scan

on:
  pull_request:
  push:
    branches: [main]
  schedule:
    - cron: '17 3 * * 1'
  workflow_dispatch:

permissions:
  contents: read

concurrency:
  group: secret-scan-${{ github.ref }}
  cancel-in-progress: true

jobs:
  gitleaks:
    runs-on: ubuntu-24.04
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false
      - name: Fetch every branch, tag and pull request ref
        if: github.event_name == 'schedule' || github.event_name == 'workflow_dispatch'
        run: |
          git fetch --no-tags origin \
            '+refs/heads/*:refs/remotes/origin/*' \
            '+refs/tags/*:refs/tags/*' \
            '+refs/pull/*/head:refs/remotes/pull/*'
      - name: Scan with Gitleaks
        shell: bash
        env:
          GITLEAKS_VERSION: 8.30.1
          GITLEAKS_SHA256: 551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb
        run: |
          set -euo pipefail
          archive="gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz"
          curl --fail --silent --show-error --location --max-time 60 \
            "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/${archive}" \
            --output "$RUNNER_TEMP/$archive"
          echo "${GITLEAKS_SHA256}  $RUNNER_TEMP/$archive" | sha256sum --check
          tar -xzf "$RUNNER_TEMP/$archive" -C "$RUNNER_TEMP" gitleaks
          if [[ "$GITHUB_EVENT_NAME" == schedule || "$GITHUB_EVENT_NAME" == workflow_dispatch ]]; then
            "$RUNNER_TEMP/gitleaks" git --redact=100 --no-banner --log-opts="--all" .
          else
            "$RUNNER_TEMP/gitleaks" git --redact=100 --no-banner .
          fi
```

설계 메모:

- `pull_request`만 쓰고 `pull_request_target`은 쓰지 않습니다. 외부 fork PR도 읽기 전용 토큰으로 실행되며 비밀이 필요 없습니다.
- 공개 저장소이므로 추가 ref를 받을 때 자격 증명이 필요 없습니다. 그래서 `persist-credentials: false`를 유지할 수 있습니다.
- 로그가 공개되므로 `--redact=100`은 반드시 유지합니다.
- 오탐은 저장소 루트의 `.gitleaksignore`(검출 fingerprint)로 관리하고, 그 파일의 변경은 리뷰 대상으로 둡니다.
- 서비스 8개의 기존 `secrets` job도 버전과 체크섬만 위 값으로 맞추고, 스케줄 전체 스캔을 추가하는 방식으로 옮겨 갈 수 있습니다.
- 이 workflow는 GitHub의 Push protection(R2)을 보완합니다. 대체하지는 않습니다. Push protection은 push 시점에 알려진 제공자 토큰을 차단하고, Gitleaks는 일반 패턴과 이력 전체를 봅니다.

## 실행하지 못한 검사와 한계

- **조직 수준 설정**은 조회하지 못했습니다. 조직 Actions 정책, 조직 runner·runner group, 조직 secret·variable, 조직 fork PR 승인 정책이 여기에 해당합니다. 감사에 쓴 토큰에 `admin:org` 권한이 없어 403이 반환되었고, 권한을 올리지 않았습니다(R9).
- 엔트로피 기반 스캐너는 Gitleaks만 썼습니다. trufflehog 같은 **유효성 검증(live verification)은 하지 않았습니다.** 검출된 값이 모두 공개 표준 벡터이거나 자리값이어서 검증할 필요가 없었습니다.
- issue·PR 본문의 **편집 이력**과 삭제된 댓글, Wiki·Discussions·Pages는 검사하지 않았습니다. Wiki·Discussions·Pages는 9개 모두 비활성입니다.
- GitHub가 보관하는 삭제된 브랜치의 커밋이나, 참조가 끊겨 clone되지 않는(dangling) 커밋은 mirror clone에 포함되지 않으므로 검사 범위 밖입니다.
- Gitleaks 릴리스 서명은 검증하지 않았고 체크섬만 확인했습니다.
- 설정 변경, 이력 재작성, 키 폐기, workflow 수정, issue·PR 편집은 하지 않았습니다(읽기 전용 감사).

## 참고

- 이전 공개 전 점검: 정규식 기반 사전 점검(2026-12-03, Gitleaks 미사용). 개인 메일 주소(B1), 협업 도구 링크(A8), 정책 문서(A9) 등은 그 점검의 결론을 따릅니다.
- 보조 자료: Gitleaks 원본 리포트(JSON)는 실제 값이 들어 있을 수 있어 저장소에 올리지 않았고, 검사 후 삭제했습니다.
