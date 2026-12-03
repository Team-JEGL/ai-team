# 공개 저장소 비밀값 검사 (2026-12-03)

Team-JEGL 저장소 9개(ai-team, infrastructure, platform-common, auth-service, user-service, reward-service, challenge-service, notification-service, web-bff)를 Public으로 전환한 뒤 Gitleaks로 비밀값을 검사한 결과입니다.

## 결론

- 9개 저장소 모두 **실제 비밀값은 0건**입니다.
- 그래서 **인증 정보 폐기·재발급이나 Git 이력 재작성은 필요 없습니다.**
- Gitleaks가 검출한 문자열은 모두 개발·테스트용 더미이거나 오탐입니다. 분류 기준은 아래 3절에 있습니다.

## 1. 검사 도구와 무결성 확인

- **도구**: Gitleaks v8.30.1(검사 시점 최신 릴리스)입니다. 공식 GitHub 릴리스 바이너리(`gitleaks_8.30.1_darwin_x64.tar.gz`)를 임시 디렉터리에 받아 썼고, 시스템 전역 설치는 하지 않았습니다.
- **체크섬**: 같은 릴리스의 `gitleaks_8.30.1_checksums.txt`에 있는 SHA-256과 `shasum -a 256` 결과를 비교해 일치를 확인했습니다. `gitleaks version`은 `8.30.1`을 출력했습니다.
- **한계**: 체크섬 파일도 같은 릴리스에서 받았으므로 전송 무결성만 보장합니다. 릴리스 서명은 검증하지 않았습니다.

## 2. 검사 범위와 방법

- **원격 전체**: 9개 원격 저장소를 `git clone --mirror`로 임시 디렉터리에 받았습니다. 모든 브랜치, 태그, `refs/pull/*`가 포함됩니다. 검사가 끝난 뒤 mirror는 삭제했습니다. 로컬 `.ai/` 폴더는 대상에서 뺐습니다.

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

**실행한 검사**

1. **이력 전체**: `gitleaks git --log-opts="--all" --redact`로 기본 규칙을 적용했습니다.
2. **현재 코드**: 각 저장소의 `main` 트리를 `git archive`로 풀어 `gitleaks dir --redact`로 검사했습니다.
3. **확장 규칙**: 기본 규칙에 감사용 규칙을 더해(`[extend] useDefault = true`) 이력 전체를 다시 검사했습니다. 추가한 규칙은 다음과 같습니다.
   - IPv4, OCI OCID, Oracle Cloud 도메인, 내부 호스트명
   - 자격 증명이 들어간 URL·DSN
   - Keycloak·client secret 할당, password·secret·token·api key 리터럴 할당
   - `ssh user@host`, 이메일
4. **GitHub 텍스트**: issue·PR 본문, 댓글, 리뷰, 릴리스 노트를 받아 확장 규칙으로 검사했습니다.
5. **Actions 로그**: 9개 저장소의 workflow 실행 로그 전체(181건)를 기본 규칙과 확장 규칙으로 검사했습니다.

검사 대상 인증 정보 유형은 API Key, GitHub PAT·토큰, SSH Private Key, DB 비밀번호, JWT secret·서명 키, Keycloak·OAuth client secret이고, OCI 계정·서버 정보도 함께 봤습니다. **실제 값은 유형마다 모두 0건입니다.**

## 3. 결과와 분류 기준

| 검사 | 검출 | 판정 |
|---|---|---|
| 이력 전체, 기본 규칙 | 1건 | 더미(공개 표준 테스트 벡터) |
| 현재 `main` 트리, 기본 규칙 | 0건 | — |
| 이력 전체, 확장 규칙 | 40건 | 모두 더미이거나 오탐 |
| GitHub 텍스트 | 2건 | 오탐 |
| Actions 로그, 기본 규칙 | 0건 | — |
| Actions 로그, 확장 규칙 | 55건 | 오탐 |

**분류 기준**

- **실제 인증 정보**: 외부 서비스나 운영 시스템에서 유효할 수 있는 값입니다. 해당 0건.
- **더미**: 개발·테스트용으로 일부러 넣은 값이고, 공개돼도 어떤 시스템에도 접근할 수 없습니다. 검출된 것은 다음과 같습니다.
  - 공개 표준 테스트 벡터: RFC 6238 부록 B의 TOTP 시드(auth-service `TotpTest.kt`, `95ab00a9`)
  - RFC 5737 문서용 IP 대역(`192.0.2.0/24`, user-service 테스트)
  - 테스트 자리값 토큰(ai-team·user-service 테스트)
- **오탐**: 비밀값이 아닌데 패턴만 맞은 경우입니다. 검출된 것은 다음과 같습니다.
  - 형식·참조: `git@github.com` 원격 형식, psql 변수 참조, `<namespace>`·`<region>` 자리표시자만 있는 endpoint 템플릿
  - 번호: RFC 절 번호, 라이브러리·JDK 버전 번호
  - 이름·주소: Compose 설정 키, JDK 내부 패키지명, CI 컨테이너의 사설 브리지 주소

Gitleaks 원본 리포트(JSON)는 저장소에 올리지 않았고 검사 후 삭제했습니다.

## 4. 예시: Gitleaks CI workflow

저장소에 Gitleaks 검사를 넣을 때 참고할 **예시**입니다.

- PR에서는 base 브랜치에 없는 커밋을, `main` push에서는 `main` 이력을 검사합니다.
- 주간 스케줄과 수동 실행에서는 모든 브랜치·태그·`refs/pull/*`를 받아 전체를 검사합니다.
- 브랜치 ruleset에서 이 job을 필수 체크로 지정해야 병합을 막는 효과가 있습니다.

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
  group: secret-scan-${{ github.event_name }}-${{ github.ref }}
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
          BASE_REF: ${{ github.base_ref }}
        run: |
          set -euo pipefail
          archive="gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz"
          curl --fail --silent --show-error --location --max-time 60 \
            --retry 3 --retry-delay 5 --retry-all-errors \
            "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/${archive}" \
            --output "$RUNNER_TEMP/$archive"
          echo "${GITLEAKS_SHA256}  $RUNNER_TEMP/$archive" | sha256sum --check
          tar -xzf "$RUNNER_TEMP/$archive" -C "$RUNNER_TEMP" gitleaks

          # Scan range: a pull request scans only the commits it adds on top of
          # its base; schedule and manual runs scan every fetched ref; a push to
          # main scans the history reachable from HEAD.
          args=(git --redact=100 --no-banner --ignore-gitleaks-allow)
          trusted="HEAD"
          case "$GITHUB_EVENT_NAME" in
            pull_request)
              trusted="origin/${BASE_REF}"
              args+=(--log-opts="origin/${BASE_REF}..HEAD")
              ;;
            schedule | workflow_dispatch)
              args+=(--log-opts="--all")
              ;;
          esac

          # Take the config and the ignore list from the trusted branch only.
          # Gitleaks always reads ./.gitleaksignore from the scanned folder, so
          # the working-tree copy is removed and replaced by the trusted one.
          # Inline "gitleaks:allow" comments are ignored (--ignore-gitleaks-allow).
          config="$RUNNER_TEMP/gitleaks.toml"
          git show "${trusted}:.gitleaks.toml" > "$config" 2>/dev/null \
            || printf '[extend]\nuseDefault = true\n' > "$config"
          rm -f .gitleaksignore
          if git show "${trusted}:.gitleaksignore" > "$RUNNER_TEMP/gitleaksignore" 2>/dev/null; then
            cp "$RUNNER_TEMP/gitleaksignore" .gitleaksignore
          fi

          "$RUNNER_TEMP/gitleaks" "${args[@]}" --config "$config" .
```

설계 메모:

- **트리거**: `pull_request`만 쓰고 `pull_request_target`은 쓰지 않습니다. 외부 fork PR도 읽기 전용 토큰으로 실행되며, 이 job에는 비밀이 필요 없습니다.
- **concurrency**: group에 `github.event_name`을 넣어, 같은 ref의 push 검사와 스케줄 전체 검사가 서로를 취소하지 않게 했습니다.
- **검사 범위**: PR에서는 `--log-opts="origin/${BASE_REF}..HEAD"`로 base 브랜치에 없는 커밋(PR 커밋과 merge 커밋)만 검사합니다. `BASE_REF`는 `env`로만 넘기고, `run:` 안에서 `${{ }}` 식을 직접 쓰지 않습니다. `main` push에서는 HEAD에서 닿는 이력 전체를, 스케줄·수동 실행에서는 받은 모든 ref를 검사합니다.
- **허용 목록 고정**: PR 검사에서는 `.gitleaks.toml`을 base 브랜치 버전으로 읽어 `--config`로 넘깁니다.
  - Gitleaks는 `--gitleaks-ignore-path`를 주어도 검사 폴더의 `.gitleaksignore`를 추가로 읽습니다. 그래서 작업 트리의 `.gitleaksignore`를 지우고 base 브랜치 버전으로 덮어씁니다. PR에서 `.gitleaksignore`나 `.gitleaks.toml`을 바꿔도 그 PR 검사에는 반영되지 않고, 병합된 뒤의 검사부터 적용됩니다.
  - `--ignore-gitleaks-allow`로 인라인 `gitleaks:allow` 주석을 무시합니다. 예외는 허용 목록 파일로만 관리합니다.
  - 워크플로 파일 자체도 PR에서 바꿀 수 있습니다. 그래서 허용 목록 파일과 `.github/workflows/`를 CODEOWNERS 리뷰 대상으로 두는 것을 함께 권장합니다.
- **다운로드**: tarball은 버전과 SHA-256을 고정하고, 일시적인 네트워크 오류에 대비해 `--retry`를 둡니다.
  - Dependabot은 `run:` 안의 URL을 갱신하지 못합니다. 버전을 올릴 때는 공식 `checksums.txt`에서 해시를 함께 바꿔야 합니다.
- **로그**: 공개 저장소에서는 Actions 로그도 공개되므로 `--redact=100`을 유지합니다.
- **오탐 처리**: 오탐은 `.gitleaksignore`(검출 fingerprint)나 `.gitleaks.toml` allowlist에 기록하고, 그 변경을 리뷰합니다. 예외의 근거가 이력에 남습니다.
- **역할 분담**: GitHub Secret scanning·Push protection과 함께 쓰는 보완 수단입니다. Push protection은 push 시점에 알려진 제공자의 토큰을 막고, Gitleaks는 일반 패턴과 이력 전체를 봅니다.

## 5. 검사 한계

- 검출 값이 실제로 유효한지(live verification)는 확인하지 않았습니다. 검출된 값이 모두 공개 표준 벡터나 자리값이라 확인할 필요가 없었습니다.
- issue·PR 본문의 편집 이력과 삭제된 댓글은 검사하지 않았습니다.
- 어떤 ref에도 연결되지 않아 clone되지 않는 커밋은 mirror clone에 포함되지 않으므로 검사하지 못했습니다.
- 이 검사는 읽기 전용입니다. 저장소 설정, 이력, 키, workflow는 바꾸지 않았습니다.
