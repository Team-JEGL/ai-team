#!/usr/bin/env node
// community-v0.3.0 (DL-CM01) 거버넌스 확장 계약 보조 검증 스크립트.
//
//   node tools/check-community-v030.mjs [pkgDir] --v020 <community-v0.2.0 폴더> --platform-common <c51cb9c 스키마 폴더> --yaml <yaml dist/index.js>
//
// 검사 항목:
//   A. platform-common 정렬(T-A 1.0.0 5종 + 봉투 1.5.0 + resource-publication 1.0.0)
//   B. community-v0.2.0 비파괴 호환(경로·operationId 비충돌, scopes.yaml 완전 일치 = 신규 scope 0개, 기존 3개 토픽만 사용 = 신규 토픽 0개,
//      필수 응답 400/401/403/409/503 선언, 멤버/내부 공식 정책 응답 분리, 후보 목록 조회 API 존재)
//   C. Feature flag 전부 기본 OFF(default: false) 및 필수 4개 flag 선언
//   D. 필수 필드·핵심 enum·불변식 정적 검증(OpenAPI + 이벤트 스키마 4종 + official-space-policy 스키마 + OpenAPI 예시 의미 검사)
//   E. DECISIONS_PENDING.md 결정 ID 정합성(확정 §1 ↔ 미결 §2·§3 서로소, 모든 x-decision/x-pending-decision 정의, 필수 결정 참조)
//   F. 의미 규칙 및 기대 실패 이유 대조(valid 예시 통과 + 확정 기준 수치 90일/30% 확인, semantic-invalid 기대 오류 일치, schema-invalid T-0 기대 오류 일치)
//   G. 문서 규칙·교차 참조(올림·동률·공급 최신성 비교식·장기 미접속/미확인 구별·OWNER/ADMIN 저장·확정 수치·단일 활성 승계 제약·DC-06 독립 모임 표현·PR 분할 순서) 및 공개 저장소 안전 검사
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null; };
const v020Dir = opt('--v020');
const pcDir = opt('--platform-common');
const yamlPath = opt('--yaml');
const ROOT = path.resolve(args[0] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
if (!v020Dir || !pcDir) {
  console.error('--v020 와 --platform-common 이 필요하다');
  process.exit(2);
}
const YAML = yamlPath ? await import(pathToFileURL(yamlPath).href) : await import('yaml');

let pass = 0;
let fail = 0;
const ok = (m) => { pass++; console.log(`PASS  ${m}`); };
const bad = (m) => { fail++; console.log(`FAIL  ${m}`); };
const check = (cond, m, why = '') => (cond ? ok(m) : bad(why ? `${m}: ${why}` : m));
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const readYaml = (p) => YAML.parse(fs.readFileSync(p, 'utf8'), { uniqueKeys: true });
const readText = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const deepEqual = (a, b) => {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => deepEqual(a[k], b[k]));
};
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
  (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const METHODS = ['get', 'put', 'post', 'delete', 'patch'];
const ops = (doc) => Object.entries(doc.paths || {}).flatMap(([p, item]) =>
  METHODS.filter((m) => item[m]).map((m) => ({ path: p, method: m, op: item[m], item })));
const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

const files = walk(ROOT);
const oasFile = path.join(ROOT, 'community-service', 'openapi', 'community-governance.openapi.yaml');
const oas = readYaml(oasFile);
const S = oas.components.schemas;
const v030Ops = ops(oas);
const opById = Object.fromEntries(v030Ops.map((o) => [o.op.operationId, o]));
const v020Oas = readYaml(path.join(v020Dir, 'community-service', 'openapi', 'community-service.openapi.yaml'));
const v020Ops = ops(v020Oas);
const eventFiles = files.filter((f) => f.endsWith('.schema.json') && f.includes(`${path.sep}events${path.sep}`));
const events = eventFiles.map((f) => [f, readJson(f)]);
const offSchema = readJson(path.join(ROOT, 'community-service', 'schemas', 'official-space-policy.v1.schema.json'));
const pcSchemaDir = path.join(ROOT, 'platform-common', 'schemas');

// ---------- A. platform-common 정렬 ----------
const TA = ['cloudevent-envelope', 'problem-details', 'principal-ref', 'resource-ref', 'participation-scope'];
for (const n of TA) {
  const orig = readJson(path.join(pcDir, `${n}.schema.json`));
  const mine = readJson(path.join(pcSchemaDir, `${n}.schema.json`));
  check(deepEqual(orig, mine) && orig.$id.endsWith(':1.0.0'), `A T-A 1.0.0 사본 일치 ${n}`);
}
const ENV_ID = 'urn:team-jegl:contracts:platform-common:schema:cloudevent-envelope:1.5.0';
const env15 = readJson(path.join(pcSchemaDir, 'cloudevent-envelope-1.5.0.schema.json'));
check(env15.$id === ENV_ID && deepEqual(env15, readJson(path.join(pcDir, 'cloudevent-envelope-1.5.0.schema.json'))),
  'A 봉투 1.5.0 사본 == platform-common 배포본(c51cb9c)');
const pub = readJson(path.join(pcSchemaDir, 'resource-publication-1.0.0.schema.json'));
check(deepEqual(pub, readJson(path.join(pcDir, 'resource-publication-1.0.0.schema.json'))),
  'A resource-publication 1.0.0 사본 == platform-common 배포본');

// ---------- B. community-v0.2.0 호환·무신규 scope/토픽·필수 경로·응답 ----------
const v020Scopes = readYaml(path.join(v020Dir, 'auth-service', 'scopes.yaml'));
const v030Scopes = readYaml(path.join(ROOT, 'auth-service', 'scopes.yaml'));
check(deepEqual(v020Scopes, v030Scopes), 'B auth-service/scopes.yaml == community-v0.2.0 (신규 scope 0개)');

const v020PathKeys = new Set(v020Ops.map((o) => `${o.method} ${o.path}`));
const v020OpIds = new Set(v020Ops.map((o) => o.op.operationId));
const pathCollisions = v030Ops.filter((o) => v020PathKeys.has(`${o.method} ${o.path}`)).map((o) => `${o.method} ${o.path}`);
const idCollisions = v030Ops.filter((o) => v020OpIds.has(o.op.operationId)).map((o) => o.op.operationId);
check(pathCollisions.length === 0, 'B v0.3.0 경로가 v0.2.0과 충돌하지 않음', pathCollisions.join(', '));
check(idCollisions.length === 0, 'B v0.3.0 operationId가 v0.2.0과 충돌하지 않음', idCollisions.join(', '));
check(deepEqual(S.SpaceRoleKey.enum, v020Oas.components.schemas.SpaceRoleKey.enum), 'B SpaceRoleKey enum == v0.2.0');
check(Boolean(opById.listSuccessionCandidates) && opById.listSuccessionCandidates.method === 'get',
  'B 선출 후보 목록 조회 API(listSuccessionCandidates) 존재');
check(Boolean(opById.getSpaceOfficialPolicyInternal) &&
  opById.getSpaceOfficialPolicyInternal.path === '/api/v1/internal/spaces/{spaceId}/official-policy' &&
  deepEqual(opById.getSpaceOfficialPolicyInternal.op.security, [{ platformOidc: ['community.access:check'] }]),
  'B 내부 서비스용 공식 정책 조회 API(getSpaceOfficialPolicyInternal, 기존 community.access:check) 존재');

const ALLOWED_TOPICS = new Set(['community.space.events', 'community.membership.events', 'community.policy.events']);
check(events.length === 4, 'B 신규 이벤트 스키마 4종 존재', events.length);
for (const [f, s] of events) {
  check(ALLOWED_TOPICS.has(s['x-topic']), `B ${rel(f)} 기존 토픽만 사용(${s['x-topic']})`);
  check(s.allOf?.[0]?.$ref === ENV_ID, `B ${rel(f)} 봉투 1.5.0 참조`, s.allOf?.[0]?.$ref);
  check(Array.isArray(s['x-consumers']) && s['x-consumers'].length > 0 && s['x-consumers'].every((c) => c.includes('예정')),
    `B ${rel(f)} 미구현 소비자 모두 '예정' 표기`);
}
{
  const adminOps = v030Ops.filter((o) => (o.op.security || []).some((r) => (r.platformOidc || []).includes('community.space:admin')));
  check(adminOps.length === 1 && adminOps[0].path.startsWith('/api/v1/admin/') && adminOps[0].op.security.length === 1,
    'B admin scope는 /api/v1/admin/ 경로 1개에서만 단독 사용(권한 격리)');
  const missingResp = v030Ops.flatMap(({ op }) =>
    ['400', '401', '403', '409', '503'].filter((c) => !op.responses?.[c]).map((c) => `${op.operationId}:${c}`));
  check(missingResp.length === 0, 'B 모든 DL-CM01 operation에 400·401·403·409·503 응답 선언', missingResp.join(', '));
}

// ---------- C. Feature flags 전부 기본 OFF ----------
const REQUIRED_OPENAPI_FLAGS = [
  'community.governance.auto-succession',
  'community.governance.succession-election',
  'community.governance.voting',
  'community.membership.rejoin-restriction',
  'community.official-ai-spaces',
];
const ALL_DOC_FLAGS = [
  'community.governance.liveness-collection',
  ...REQUIRED_OPENAPI_FLAGS,
];
const seenFlags = new Set();
const enabledFlags = [];
const missingFlagOps = [];
for (const { op } of v030Ops) {
  const fl = op['x-feature-flags'] || [];
  if (fl.length === 0) missingFlagOps.push(op.operationId);
  for (const entry of fl) {
    seenFlags.add(entry.name);
    if (entry.default !== false) enabledFlags.push(`${op.operationId}:${entry.name}=${entry.default}`);
  }
}
check(missingFlagOps.length === 0, 'C 모든 DL-CM01 operation에 x-feature-flags 선언', missingFlagOps.join(', '));
check(enabledFlags.length === 0, 'C 모든 DL-CM01 feature flag 기본 OFF(default: false)', enabledFlags.join(', '));
for (const fl of REQUIRED_OPENAPI_FLAGS) {
  check(seenFlags.has(fl), `C 필수 OpenAPI flag ${fl} 선언됨`);
}

// ---------- D. 필수 필드·핵심 enum·불변식 정적 검증 (OpenAPI + 이벤트 + 스키마 + OpenAPI 예시) ----------
const checkRequired = (obj, fields, label) => {
  const req = new Set(obj?.required || []);
  const missing = fields.filter((f) => !req.has(f));
  check(missing.length === 0, `D 필수 필드 ${label}`, missing.join(', '));
};

checkRequired(S.SpaceSuccession, [
  'successionId', 'spaceId', 'status', 'previousOwnerId', 'newOwnerId',
  'triggeredAt', 'phaseStartedAt', 'phaseEndsAt', 'settledAt',
], 'SpaceSuccession');
checkRequired(S.SuccessionCandidate, [
  'successionId', 'spaceId', 'userId', 'status', 'statement', 'registeredAt',
], 'SuccessionCandidate');
checkRequired(S.SpaceProposal, [
  'proposalId', 'spaceId', 'proposalCategory', 'status', 'quorumPercent',
  'activeMemberCountSnapshot', 'quorumRequired', 'approveCount', 'rejectCount',
  'abstainCount', 'totalBallotsCast', 'openedAt', 'closesAt', 'settledAt',
], 'SpaceProposal');
checkRequired(S.RejoinRestriction, [
  'restrictionId', 'spaceId', 'userId', 'status', 'restrictionReason',
  'sourceOrigin', 'sourceCaseId', 'targetJoinedAt', 'durationDays',
  'restrictedAt', 'restrictedUntil', 'liftedAt',
], 'RejoinRestriction');
check(!('targetMembershipVersion' in S.RejoinRestriction.properties),
  'D RejoinRestriction에 targetMembershipVersion 없음(targetJoinedAt 사용)');
checkRequired(S.OfficialSpacePolicy, [
  'spaceId', 'officialKind', 'managedBy', 'successionEligible',
  'aiManagementRolesAllowed', 'aiAllowedActions', 'postingIntegrationStatus', 'executorIntegrationStatus', 'updatedAt',
], 'OfficialSpacePolicy');
check(!('allowedAiPosterIds' in S.OfficialSpacePolicy.properties),
  'D 일반 멤버용 OfficialSpacePolicy에 allowedAiPosterIds 미포함');
checkRequired(S.OfficialSpacePolicyDetail, [
  'spaceId', 'officialKind', 'managedBy', 'successionEligible',
  'aiManagementRolesAllowed', 'aiAllowedActions', 'allowedAiPosterIds',
  'postingIntegrationStatus', 'executorIntegrationStatus', 'updatedAt',
], 'OfficialSpacePolicyDetail');
checkRequired(offSchema, [
  'spaceId', 'officialKind', 'managedBy', 'successionEligible',
  'aiManagementRolesAllowed', 'aiAllowedActions', 'allowedAiPosterIds',
  'postingIntegrationStatus', 'executorIntegrationStatus', 'updatedAt',
], 'official-space-policy.v1');

const EXPECTED_SUCC_STATUS = [
  'VACANCY_GRACE', 'CANDIDACY', 'VOTING', 'AUTO_SUCCEEDED', 'ELECTED',
  'CANCELLED_OWNER_RETURNED', 'CANCELLED_SPACE_CLOSED', 'EXPIRED_NO_SUCCESSOR',
];
const EXPECTED_PROP_OUTCOMES = [
  'PASSED', 'REJECTED', 'QUORUM_NOT_MET', 'CANCELLED_SPACE_CLOSED', 'CANCELLED_BY_PROPOSER',
];
const EXPECTED_ORIGINS = ['DELIBERATION_JURY', 'OPERATOR_MODERATION'];
const EXPECTED_SPACE_TYPES = ['CHANNEL', 'CREW', 'TEAM'];
const EXPECTED_OFFICIAL_KINDS = ['NEWCOMER_WELCOME', 'LIBRARY_READING', 'OPERATOR_SCHOOL'];
const EXPECTED_AI_ACTIONS = ['ANNOUNCEMENT_POST', 'GUIDANCE_POST'];

check(deepEqual(S.SuccessionStatus.enum, EXPECTED_SUCC_STATUS), 'D OpenAPI SuccessionStatus enum 8종 일치');
check(deepEqual(S.ProposalCategory.enum, ['GENERAL_AGENDA']), 'D OpenAPI ProposalCategory enum은 GENERAL_AGENDA 전용(DC-06)');
check(deepEqual(S.ProposalStatus.enum, ['OPEN', ...EXPECTED_PROP_OUTCOMES]), 'D OpenAPI ProposalStatus enum 6종 일치');
check(deepEqual(S.BallotChoice.enum, ['APPROVE', 'REJECT', 'ABSTAIN']), 'D OpenAPI BallotChoice enum 3종 일치');
check(deepEqual(S.RejoinRestrictionStatus.enum, [
  'ACTIVE', 'EXPIRED', 'LIFTED_ON_RETRIAL', 'LIFTED_BY_ADMIN',
]), 'D OpenAPI RejoinRestrictionStatus enum 4종 일치');
check(deepEqual(S.RejoinRestrictionOrigin.enum, EXPECTED_ORIGINS), 'D OpenAPI RejoinRestrictionOrigin enum 2종 일치');
check(deepEqual(S.OfficialSpaceKind.enum, EXPECTED_OFFICIAL_KINDS), 'D OpenAPI OfficialSpaceKind enum 3종 일치');
check(deepEqual(S.AiOfficialSpaceAction.enum, EXPECTED_AI_ACTIONS), 'D OpenAPI AiOfficialSpaceAction enum 2종 일치');
check(deepEqual(offSchema.properties.officialKind.enum, EXPECTED_OFFICIAL_KINDS) &&
  deepEqual(offSchema.properties.managedBy.enum, ['PLATFORM_SYSTEM', 'PLATFORM_OPERATOR']) &&
  deepEqual(offSchema.properties.aiAllowedActions.items.enum, EXPECTED_AI_ACTIONS),
  'D official-space-policy.v1 스키마 enum 정확 일치');
check(S.OfficialSpacePolicy.properties.successionEligible.const === false &&
  S.OfficialSpacePolicy.properties.aiManagementRolesAllowed.const === false &&
  S.OfficialSpacePolicyDetail.properties.successionEligible.const === false &&
  S.OfficialSpacePolicyDetail.properties.aiManagementRolesAllowed.const === false &&
  offSchema.properties.successionEligible.const === false &&
  offSchema.properties.aiManagementRolesAllowed.const === false &&
  offSchema.properties.postingIntegrationStatus.const === 'PLANNED' &&
  offSchema.properties.executorIntegrationStatus.const === 'PLANNED',
  'D 공식 모임 불변식: successionEligible=false, aiManagementRolesAllowed=false, 통합 상태 PLANNED');
// 접속일·미접속 일수·관측 날짜는 이름이 바뀌어도 이벤트와 조회 응답에 들어갈 수 없다
const LIVENESS_FIELD = /inactiv|lastactive|lastaccess|lastseen|lastlogin|liveness|observ|confirmedthrough|appointmentno/i;
const propertyNames = (node) => (!node || typeof node !== 'object' ? [] : Object.entries(node).flatMap(([k, v]) =>
  (k === 'properties' && v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : []).concat(propertyNames(v))));
{
  const leaked = [...events.map(([f, ev]) => [rel(f), propertyNames(ev)]), ['OpenAPI', propertyNames(oas.components.schemas)]]
    .flatMap(([where, names]) => names.filter((n) => LIVENESS_FIELD.test(n)).map((n) => `${where}:${n}`));
  check(leaked.length === 0, 'D 이벤트·OpenAPI 스키마에 접속일·미접속 일수·관측 날짜 필드 없음', leaked.join(', '));
  check(deepEqual(Object.keys(S.SpaceSuccession.properties).sort(), ['ballotCount', 'candidateCount', 'newOwnerId', 'phaseEndsAt', 'phaseStartedAt',
    'previousOwnerId', 'settledAt', 'spaceId', 'status', 'successionId', 'triggeredAt']) && S.SpaceSuccession.additionalProperties === false,
    'D 승계 조회 응답 필드는 허용 목록만 사용');
}

for (const [f, ev] of events) {
  const type = ev.properties.type.const;
  const props = ev.$defs.data.properties;
  check(deepEqual(props.spaceType.enum, EXPECTED_SPACE_TYPES), `D ${type} spaceType enum 3종 일치`);
  if (type === 'community.space.succession-changed.v1') {
    checkRequired(ev.$defs.data, ['successionId', 'spaceId', 'fromStatus', 'toStatus', 'previousOwnerId', 'newOwnerId', 'previousOwnerNewRole', 'triggeredAt', 'phaseStartedAt', 'phaseEndsAt', 'settledAt', 'actor'], type);
    check(deepEqual(props.fromStatus.enum, ['NONE', 'VACANCY_GRACE', 'CANDIDACY', 'VOTING']), 'D succession-changed.v1 fromStatus enum 4종 일치');
    check(deepEqual(props.toStatus.enum, EXPECTED_SUCC_STATUS), 'D succession-changed.v1 toStatus enum 8종 정확 일치');
    check(deepEqual(Object.keys(props).sort(), ['actor', 'fromStatus', 'newOwnerId', 'phaseEndsAt', 'phaseStartedAt', 'previousOwnerId',
      'previousOwnerNewRole', 'settledAt', 'spaceId', 'spaceType', 'successionId', 'toStatus', 'triggeredAt']) && ev.$defs.data.additionalProperties === false,
      'D succession-changed.v1 data 필드는 허용 목록만 사용');
    check(deepEqual(props.previousOwnerNewRole.oneOf, [{ const: 'MEMBER' }, { type: 'null' }]),
      'D succession-changed.v1 previousOwnerNewRole == MEMBER|null (D-V41-130)');
  } else if (type === 'community.space.proposal-settled.v1') {
    checkRequired(ev.$defs.data, ['proposalId', 'spaceId', 'proposalCategory', 'outcome', 'quorumPercent', 'activeMemberCountSnapshot', 'quorumRequired', 'approveCount', 'rejectCount', 'abstainCount', 'totalBallotsCast', 'openedAt', 'closesAt', 'settledAt'], type);
    check(props.proposalCategory.const === 'GENERAL_AGENDA', 'D proposal-settled.v1 proposalCategory const == GENERAL_AGENDA');
    check(deepEqual(props.outcome.enum, EXPECTED_PROP_OUTCOMES), 'D proposal-settled.v1 outcome enum 5종 정확 일치');
  } else if (type === 'community.membership.rejoin-restricted.v1') {
    checkRequired(ev.$defs.data, ['restrictionId', 'spaceId', 'userId', 'restrictionReason', 'sourceOrigin', 'sourceCaseId', 'targetJoinedAt', 'durationDays', 'restrictedAt', 'restrictedUntil', 'enforcedBy'], type);
    check(!('targetMembershipVersion' in props), 'D rejoin-restricted.v1 targetMembershipVersion 미사용');
    check(props.restrictionReason.const === 'EXPULSION_CONFIRMED', 'D rejoin-restricted.v1 restrictionReason const == EXPULSION_CONFIRMED');
    check(deepEqual(props.sourceOrigin.enum, EXPECTED_ORIGINS), 'D rejoin-restricted.v1 sourceOrigin enum 2종 정확 일치');
    check(Array.isArray(ev['x-pending-decision']) && ev['x-pending-decision'].includes('CM03-D09'),
      'D rejoin-restricted.v1 스키마에 미결 결정 CM03-D09 선언됨');
  } else if (type === 'community.membership.rejoin-restriction-lifted.v1') {
    checkRequired(ev.$defs.data, ['restrictionId', 'spaceId', 'userId', 'liftReason', 'retrialReferenceId', 'adminAuditRequestId', 'originalRestrictedUntil', 'liftedAt', 'liftedBy'], type);
    check(deepEqual(props.liftReason.enum, ['LIFTED_ON_RETRIAL', 'LIFTED_BY_ADMIN']), 'D rejoin-restriction-lifted.v1 liftReason enum 2종 정확 일치');
  } else {
    bad(`D 알 수 없는 이벤트 스키마: ${rel(f)}`);
  }
}

// OpenAPI 예시 의미 검증 (정족수 30% 올림, 투표 마감 72시간, 90일 제한, 공식 정책 응답 분리)
{
  const propReqEx = opById.createSpaceProposal.op.requestBody.content['application/json'].examples.regularMeetingTime.value;
  const propEx = opById.createSpaceProposal.op.responses['201'].content['application/json'].examples.openedProposal.value;
  const expectedQ = Math.max(1, Math.ceil((propEx.activeMemberCountSnapshot * 30) / 100));
  const proposalDurationMs = Date.parse(propEx.closesAt) - Date.parse(propEx.openedAt);
  check(propReqEx.durationHours === 72 && proposalDurationMs === 72 * HOUR_MS,
    'D OpenAPI 일반 안건 예시 기본 투표 기간 72시간 일치',
    `request=${propReqEx.durationHours}h, response=${proposalDurationMs / HOUR_MS}h`);
  check(propEx.quorumPercent === 30 && propEx.quorumRequired === expectedQ &&
    propEx.totalBallotsCast === propEx.approveCount + propEx.rejectCount + propEx.abstainCount &&
    proposalDurationMs > 0,
    'D OpenAPI openedProposal 예시 의미 일관성(30% 올림·합계·시각)');

  const restEx = opById.listSpaceRejoinRestrictions.op.responses['200'].content['application/json'].examples.activeRestriction.value.items[0];
  check(restEx.durationDays === 90 &&
    Date.parse(restEx.restrictedUntil) - Date.parse(restEx.restrictedAt) === 90 * DAY_MS &&
    Date.parse(restEx.targetJoinedAt) <= Date.parse(restEx.restrictedAt),
    'D OpenAPI activeRestriction 예시 의미 일관성(90일·targetJoinedAt)');

  const memOffEx = opById.getSpaceOfficialPolicy.op.responses['200'].content['application/json'].examples.newcomerWelcome.value;
  const intOffEx = opById.getSpaceOfficialPolicyInternal.op.responses['200'].content['application/json'].examples.internalNewcomerWelcome.value;
  check(!('allowedAiPosterIds' in memOffEx) && Array.isArray(intOffEx.allowedAiPosterIds),
    'D OpenAPI 공식 정책 예시 분리(일반 멤버 미포함, 내부 서비스 포함)');
}

// ---------- E. 결정 ID 정합성 (DECISIONS_PENDING.md) ----------
const dpMd = readText('DECISIONS_PENDING.md');
const sec1Match = dpMd.match(/## 1\.[\s\S]*?(?=## 2\.)/);
const sec2Match = dpMd.match(/## 2\.[\s\S]*?(?=## 3\.)/);
const sec3Match = dpMd.match(/## 3\.[\s\S]*/);
check(Boolean(sec1Match && sec2Match && sec3Match), 'E DECISIONS_PENDING.md 3개 섹션(§1 확정, §2 필수 미결, §3 후속 미결) 존재');

const extractIds = (text) => new Set([...(text || '').matchAll(/^\|\s*`?([A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+)`?\s*\|/gm)].map((m) => m[1]));
const confirmedIds = extractIds(sec1Match?.[0]);
const requiredPendingIds = extractIds(sec2Match?.[0]);
const laterPendingIds = extractIds(sec3Match?.[0]);
const allPendingIds = new Set([...requiredPendingIds, ...laterPendingIds]);

const overlap = [...confirmedIds].filter((id) => allPendingIds.has(id));
check(overlap.length === 0, 'E 확정 결정(§1)과 미결 결정(§2·§3) 서로소(중복 0건)', overlap.join(', '));
check(requiredPendingIds.size >= 5 && laterPendingIds.size >= 6,
  `E 미결 결정 분류 확인(필수 ${requiredPendingIds.size}건, 후속 ${laterPendingIds.size}건)`);

const usedDecision = new Map();
const usedPending = new Map();
const collectDecisions = (node, f) => {
  if (Array.isArray(node)) { node.forEach((x) => collectDecisions(x, f)); return; }
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node)) {
    if (k === 'x-decision') [].concat(v).forEach((id) => usedDecision.set(id, (usedDecision.get(id) || new Set()).add(rel(f))));
    if (k === 'x-pending-decision') [].concat(v).forEach((id) => usedPending.set(id, (usedPending.get(id) || new Set()).add(rel(f))));
    collectDecisions(v, f);
  }
};
for (const f of files) {
  if (/\.(json|ya?ml)$/.test(f) && !f.includes(`${path.sep}examples${path.sep}`) && !f.includes(`${path.sep}semantic-invalid${path.sep}`)) {
    collectDecisions(f.endsWith('.json') ? readJson(f) : readYaml(f), f);
  }
}

for (const [id, where] of [...usedDecision].sort()) {
  check(confirmedIds.has(id) && !allPendingIds.has(id), `E x-decision ${id}가 §1 확정 표에만 정의됨 (${where.size}개 파일)`);
}
for (const [id, where] of [...usedPending].sort()) {
  check(allPendingIds.has(id) && !confirmedIds.has(id), `E x-pending-decision ${id}가 §2·§3 미결 표에만 정의됨 (${where.size}개 파일)`);
}
for (const id of [...requiredPendingIds].sort()) {
  check(usedPending.has(id), `E §2 필수 미결 결정 ${id}가 하나 이상의 스키마·OpenAPI에 연결됨`);
}
const MUST_CONFIRM = [
  'Duet-D22', 'Duet-D23', 'Duet-D24', 'Duet-D26',
  'D-V41-118', 'D-V41-124', 'D-V41-129', 'D-V41-130', 'D-V41-131',
  'D-V41-28', 'D-V41-72', 'D-V41-73',
];
for (const id of MUST_CONFIRM) {
  check(confirmedIds.has(id) && usedDecision.has(id), `E 필수 확정 결정 ${id} 정의 및 계약 참조`);
}

// ---------- F. 의미 규칙 검증 + 무효 예시 기대 실패 이유 대조 ----------
const ALLOWED_SUCCESSION_TRANSITIONS = new Set([
  'NONE>AUTO_SUCCEEDED',
  'NONE>VACANCY_GRACE',
  'VACANCY_GRACE>CANDIDACY',
  'VACANCY_GRACE>CANCELLED_OWNER_RETURNED',
  'VACANCY_GRACE>CANCELLED_SPACE_CLOSED',
  'CANDIDACY>VOTING',
  'CANDIDACY>EXPIRED_NO_SUCCESSOR',
  'CANDIDACY>CANCELLED_OWNER_RETURNED',
  'CANDIDACY>CANCELLED_SPACE_CLOSED',
  'VOTING>ELECTED',
  'VOTING>EXPIRED_NO_SUCCESSOR',
  'VOTING>CANCELLED_OWNER_RETURNED',
  'VOTING>CANCELLED_SPACE_CLOSED',
]);

function checkSemantics(schemaName, doc, { enforceDefaultFixtureConstants = false } = {}) {
  const errs = [];
  if (schemaName === 'community.space.succession-changed.v1') {
    const d = doc.data;
    const edge = `${d.fromStatus}>${d.toStatus}`;
    if (!ALLOWED_SUCCESSION_TRANSITIONS.has(edge)) errs.push(`허용되지 않은 승계 상태 전이 ${edge}`);
    if (Date.parse(d.phaseStartedAt) < Date.parse(d.triggeredAt)) errs.push('phaseStartedAt < triggeredAt');
    if (d.settledAt && Date.parse(d.settledAt) < Date.parse(d.phaseStartedAt)) errs.push('settledAt < phaseStartedAt');
    if (Date.parse(doc.time) !== Date.parse(d.settledAt || d.phaseStartedAt)) errs.push('봉투 time != 전이 시각');
    if (!d.toStatus.startsWith('CANCELLED_') && d.actor?.executedBy?.type !== 'SYSTEM') errs.push('배치 전이 실행자는 SYSTEM이어야 함');
    if (d.toStatus === 'VACANCY_GRACE' && Date.parse(d.phaseEndsAt) - Date.parse(d.phaseStartedAt) !== 7 * DAY_MS) {
      errs.push('VACANCY_GRACE 기간은 7일이어야 함');
    }
    if (d.toStatus === 'CANDIDACY' && Date.parse(d.phaseEndsAt) - Date.parse(d.phaseStartedAt) !== 3 * DAY_MS) {
      errs.push('CANDIDACY 기간은 3일이어야 함');
    }
    if (d.toStatus === 'VOTING' && Date.parse(d.phaseEndsAt) - Date.parse(d.phaseStartedAt) !== 3 * DAY_MS) {
      errs.push('VOTING 기간은 3일이어야 함');
    }
    if (['AUTO_SUCCEEDED', 'ELECTED'].includes(d.toStatus)) {
      if (d.newOwnerId === d.previousOwnerId) errs.push('신규 OWNER가 기존 OWNER와 동일');
      if (d.previousOwnerNewRole !== 'MEMBER') errs.push('자동·선출 승계 이전 OWNER 강등 역할은 MEMBER여야 함(D-V41-130)');
      if (d.actor?.executedBy?.type !== 'SYSTEM') errs.push('자동·선출 승계 실행자는 SYSTEM이어야 함');
      if (Date.parse(d.settledAt) < Date.parse(d.triggeredAt)) errs.push('settledAt < triggeredAt');
    }
  } else if (schemaName === 'community.space.proposal-settled.v1') {
    const d = doc.data;
    if (enforceDefaultFixtureConstants && d.quorumPercent !== 30) {
      errs.push(`유효 예시 정족수 비율은 기본 30%여야 함(${d.quorumPercent})`);
    }
    const sum = d.approveCount + d.rejectCount + d.abstainCount;
    if (d.totalBallotsCast !== sum) errs.push(`totalBallotsCast(${d.totalBallotsCast}) != 합계(${sum})`);
    const expectedQuorum = Math.max(1, Math.ceil((d.activeMemberCountSnapshot * d.quorumPercent) / 100));
    if (d.quorumRequired !== expectedQuorum) errs.push(`quorumRequired(${d.quorumRequired}) != ceil(${d.activeMemberCountSnapshot}*${d.quorumPercent}%)=${expectedQuorum}`);
    if (Date.parse(d.closesAt) <= Date.parse(d.openedAt)) errs.push('closesAt <= openedAt');
    if (['PASSED', 'REJECTED', 'QUORUM_NOT_MET'].includes(d.outcome)) {
      if (Date.parse(d.settledAt) < Date.parse(d.closesAt)) errs.push('정상 종결의 settledAt < closesAt');
    }
    if (d.outcome === 'QUORUM_NOT_MET' && d.totalBallotsCast >= d.quorumRequired) errs.push('QUORUM_NOT_MET인데 정족수 이상 투표');
    if (d.outcome === 'PASSED' && (d.totalBallotsCast < d.quorumRequired || d.approveCount <= d.rejectCount)) {
      errs.push('PASSED인데 정족수 미달 또는 찬성 과반 미달');
    }
    if (d.outcome === 'REJECTED' && (d.totalBallotsCast < d.quorumRequired || d.approveCount > d.rejectCount)) {
      errs.push('REJECTED인데 정족수 미달 또는 찬성 과반');
    }
  } else if (schemaName === 'community.membership.rejoin-restricted.v1') {
    const d = doc.data;
    if (enforceDefaultFixtureConstants && d.durationDays !== 90) {
      errs.push(`유효 예시 재가입 제한 기간은 기본 90일이어야 함(${d.durationDays})`);
    }
    const start = Date.parse(d.restrictedAt);
    const end = Date.parse(d.restrictedUntil);
    const joined = Date.parse(d.targetJoinedAt);
    if (joined > start) errs.push('targetJoinedAt > restrictedAt');
    if (end <= start) errs.push('restrictedUntil <= restrictedAt');
    if (end - start !== d.durationDays * DAY_MS) errs.push(`제한 기간 불일치(${(end - start) / DAY_MS}일 != ${d.durationDays}일)`);
  } else if (schemaName === 'community.membership.rejoin-restriction-lifted.v1') {
    const d = doc.data;
    if (Date.parse(d.liftedAt) >= Date.parse(d.originalRestrictedUntil)) errs.push('만료 시각 이후 조기 해제 불가');
    if (d.liftReason === 'LIFTED_BY_ADMIN' && d.liftedBy?.executedBy?.type !== 'USER') {
      errs.push('LIFTED_BY_ADMIN 실행자는 USER(관리자)여야 함');
    }
    if (d.liftReason === 'LIFTED_ON_RETRIAL' && d.liftedBy?.executedBy?.type !== 'SYSTEM') {
      errs.push('LIFTED_ON_RETRIAL 실행자는 SYSTEM이어야 함');
    }
  } else if (schemaName === 'official-space-policy.v1') {
    if (doc.allowedAiPosterIds.includes(doc.spaceId)) errs.push('allowedAiPosterIds에 spaceId 자신 포함 불가');
    if (doc.successionEligible !== false) errs.push('공식 모임은 승계 대상 제외여야 함');
    if (doc.aiManagementRolesAllowed !== false) errs.push('공식 모임은 AI 관리 역할 금지여야 함');
  }
  return errs;
}

const validFiles = files.filter((f) => /[\\/]examples[\\/][^\\/]+[\\/]valid-[^\\/]+\.json$/.test(f));
check(validFiles.length >= 24, `F 유효 예시 수 확인(${validFiles.length}건)`);
for (const f of validFiles) {
  const name = path.basename(path.dirname(f));
  const errs = checkSemantics(name, readJson(f), { enforceDefaultFixtureConstants: true });
  check(errs.length === 0, `F 의미 통과 ${rel(f)}`, errs.join(' | '));
}

// 승계 전이마다 유효 예시가 있고, 문서의 전이별 이벤트 값 표도 같은 전이를 모두 다뤄야 한다
{
  const exampleEdges = new Set(validFiles.filter((f) => path.basename(path.dirname(f)) === 'community.space.succession-changed.v1')
    .map((f) => readJson(f).data).map((d) => `${d.fromStatus}>${d.toStatus}`));
  const noExample = [...ALLOWED_SUCCESSION_TRANSITIONS].filter((e) => !exampleEdges.has(e));
  check(noExample.length === 0, `F 승계 전이 ${ALLOWED_SUCCESSION_TRANSITIONS.size}종 모두 유효 예시 존재`, noExample.join(', '));
  const sec15 = readText('SUCCESSION_AND_VOTING.md').split(/^### 1\.5 /m)[1]?.split(/^#{2,3} /m)[0] || '';
  const edgeRows = sec15.replace(/[*`]/g, '').split('\n').filter((l) => /^\|\s*[A-Z][A-Z_·]*\s*→/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  const docEdges = edgeRows.flatMap((r) => { const [from, to] = r[0].split('→').map((x) => x.trim()); return from.split('·').map((x) => `${x}>${to}`); });
  check(docEdges.length === ALLOWED_SUCCESSION_TRANSITIONS.size && docEdges.every((e) => ALLOWED_SUCCESSION_TRANSITIONS.has(e)),
    'F 전이별 이벤트 값 표가 허용 전이와 일치', docEdges.join(', '));
  check(edgeRows.length > 0 && edgeRows.every((r) => r.length === 6 && r.every(Boolean)), 'F 전이별 이벤트 값 표의 모든 칸이 채워짐');
  const returned = edgeRows.find((r) => /CANCELLED_OWNER_RETURNED/.test(r[0]))?.[5] || '';
  const returnActors = Object.fromEntries(returned.split(',').map((x) => [/수동 이전/.test(x) ? 'manual' : /복귀/.test(x) ? 'returned' : 'other', x.match(/SYSTEM|USER/g) || []]));
  check(deepEqual(returnActors, { returned: ['SYSTEM'], manual: ['USER'] }) && !/직접 요청/.test(returned),
    'F 복귀 취소는 배치 SYSTEM, 수동 이전 취소는 USER로 구분', returned);
  const cancelActors = new Map(validFiles.filter((f) => /succession-changed\.v1[\\/]valid-/.test(f)).map((f) => [path.basename(f), readJson(f).data])
    .filter(([, d]) => d.toStatus === 'CANCELLED_OWNER_RETURNED'));
  const wrongActor = [...cancelActors].filter(([name, d]) => (/manual-transfer/.test(name)
    ? d.actor.executedBy.type !== 'USER' || d.actor.principal.id !== d.previousOwnerId || d.actor.authority?.role !== 'OWNER'
    : d.actor.executedBy.type !== 'SYSTEM' || d.actor.principal.type !== 'SYSTEM')).map(([name]) => name);
  check(wrongActor.length === 0 && [...cancelActors.keys()].some((n) => /manual-transfer/.test(n)) && [...cancelActors.keys()].some((n) => !/manual-transfer/.test(n)),
    'F 복귀 취소(SYSTEM)와 수동 이전(USER) 유효 예시의 실행자 구분', wrongActor.join(', '));
  const noDays = sec15.split('\n').find((l) => /미접속 일수는 남기지 않는다/.test(l)) || '';
  check(['space_succession', '이벤트', '조회 API', '로그'].every((x) => noDays.includes(x)) && /넣지 않는다/.test(noDays) &&
    !/previous_?owner_?inactivity_?days/i.test(readText('SUCCESSION_AND_VOTING.md')), 'F 미접속 일수를 저장·이벤트·조회·로그에 남기지 않음');
}

// 의미 무효 예시: 파일별 기대 실패 이유를 1:1 대조
const EXPECTED_SEMANTIC_INVALID = {
  'community-service/events/semantic-invalid/community.space.succession-changed.v1/invalid-same-owner-succeeded.json': '신규 OWNER가 기존 OWNER와 동일',
  'community-service/events/semantic-invalid/community.space.succession-changed.v1/invalid-vacancy-grace-wrong-duration.json': 'VACANCY_GRACE 기간은 7일이어야 함',
  'community-service/events/semantic-invalid/community.space.succession-changed.v1/invalid-candidacy-wrong-duration.json': 'CANDIDACY 기간은 3일이어야 함',
  'community-service/events/semantic-invalid/community.space.succession-changed.v1/invalid-transition-skip-candidacy.json': '허용되지 않은 승계 상태 전이 VACANCY_GRACE>VOTING',
  'community-service/events/semantic-invalid/community.space.succession-changed.v1/invalid-auto-succeeded-by-user-actor.json': '자동·선출 승계 실행자는 SYSTEM이어야 함',
  'community-service/events/semantic-invalid/community.space.proposal-settled.v1/invalid-ballot-sum-mismatch.json': 'totalBallotsCast(5) != 합계(4)',
  'community-service/events/semantic-invalid/community.space.proposal-settled.v1/invalid-quorum-ceil-mismatch.json': 'quorumRequired(3) != ceil(11*30%)=4',
  'community-service/events/semantic-invalid/community.space.proposal-settled.v1/invalid-passed-below-quorum.json': 'PASSED인데 정족수 미달 또는 찬성 과반 미달',
  'community-service/events/semantic-invalid/community.space.proposal-settled.v1/invalid-passed-on-tie.json': 'PASSED인데 정족수 미달 또는 찬성 과반 미달',
  'community-service/events/semantic-invalid/community.space.proposal-settled.v1/invalid-settled-before-close.json': '정상 종결의 settledAt < closesAt',
  'community-service/events/semantic-invalid/community.membership.rejoin-restricted.v1/invalid-until-before-restricted.json': 'restrictedUntil <= restrictedAt',
  'community-service/events/semantic-invalid/community.membership.rejoin-restricted.v1/invalid-duration-window-mismatch.json': '제한 기간 불일치',
  'community-service/events/semantic-invalid/community.membership.rejoin-restricted.v1/invalid-target-joined-after-restricted.json': 'targetJoinedAt > restrictedAt',
  'community-service/events/semantic-invalid/community.membership.rejoin-restriction-lifted.v1/invalid-lifted-after-expiry.json': '만료 시각 이후 조기 해제 불가',
  'community-service/events/semantic-invalid/community.membership.rejoin-restriction-lifted.v1/invalid-admin-lift-by-system.json': 'LIFTED_BY_ADMIN 실행자는 USER(관리자)여야 함',
  'community-service/semantic-invalid/official-space-policy.v1/invalid-poster-id-equals-space-id.json': 'allowedAiPosterIds에 spaceId 자신 포함 불가',
};

const semInvalidFiles = files.filter((f) => /[\\/]semantic-invalid[\\/][^\\/]+[\\/]invalid-[^\\/]+\.json$/.test(f));
check(semInvalidFiles.length === Object.keys(EXPECTED_SEMANTIC_INVALID).length,
  `F 의미 무효 예시 전수 등록(${semInvalidFiles.length}건)`);

// 의미 무효 예시는 반드시 JSON Schema·봉투(T-0)를 통과한 뒤 의미 규칙으로만 실패해야 한다
const t0Path = path.resolve(v020Dir, '../v0.1.0-draft/tools/validate-contracts.mjs');
if (fs.existsSync(t0Path)) {
  const semTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cm03-sem-t0-'));
  try {
    fs.cpSync(path.join(ROOT, 'platform-common', 'schemas'), path.join(semTmp, 'platform-common', 'schemas'), { recursive: true });
    fs.cpSync(path.join(ROOT, 'community-service', 'events', 'schemas'), path.join(semTmp, 'community-service', 'events', 'schemas'), { recursive: true });
    fs.cpSync(path.join(ROOT, 'community-service', 'schemas'), path.join(semTmp, 'community-service', 'schemas'), { recursive: true });
    const mappedNames = new Map();
    for (const f of semInvalidFiles) {
      const r = rel(f);
      const targetRel = r.replace('/semantic-invalid/', '/examples/').replace(/\/invalid-([^/]+)$/, '/valid-$1');
      const dst = path.join(semTmp, targetRel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(f, dst);
      mappedNames.set(targetRel, r);
    }
    const semT0Args = [t0Path, semTmp];
    if (yamlPath) semT0Args.push('--yaml', yamlPath);
    let semT0Out = '';
    try {
      semT0Out = execFileSync(process.execPath, semT0Args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      semT0Out = `${err.stdout || ''}\n${err.stderr || ''}`;
    }
    const semT0Passed = new Set();
    const semT0Failed = new Map();
    for (const line of semT0Out.split('\n')) {
      const mp = line.match(/^PASS\s+example\s+(\S+)\s+통과$/);
      if (mp) semT0Passed.add(mp[1]);
      const mf = line.match(/^FAIL\s+example\s+(\S+)\s+(.+)$/);
      if (mf) semT0Failed.set(mf[1], mf[2]);
    }
    for (const [mapped, origRel] of mappedNames) {
      check(semT0Passed.has(mapped) && !semT0Failed.has(mapped),
        `F 의미 무효 예시 스키마·봉투(T-0) 통과 확인 ${origRel}`,
        semT0Failed.get(mapped) || 'T-0 통과 로그 없음');
    }
  } finally {
    fs.rmSync(semTmp, { recursive: true, force: true });
  }
}

for (const f of semInvalidFiles) {
  const r = rel(f);
  const expected = EXPECTED_SEMANTIC_INVALID[r];
  const name = path.basename(path.dirname(f));
  const errs = checkSemantics(name, readJson(f));
  check(Boolean(expected) && errs.some((e) => e.includes(expected)),
    `F 의미 기대 오류 일치 ${r}`, expected ? `기대="${expected}", 실제="${errs.join(' | ') || '통과함'}"` : '기대 오류 미등록');
}

// 스키마 무효 예시: T-0 실제 실패 이유를 1:1 대조
const EXPECTED_SCHEMA_INVALID = {
  'community-service/events/examples/community.space.succession-changed.v1/invalid-exact-inactivity-days.json': '허용되지 않은 속성 previousOwnerInactivityDays',
  'community-service/events/examples/community.space.succession-changed.v1/invalid-auto-succeeded-without-new-owner.json': '/data/newOwnerId: type string 기대',
  'community-service/events/examples/community.space.succession-changed.v1/invalid-auto-succeeded-previous-owner-admin.json': '/data/previousOwnerNewRole: oneOf',
  'community-service/events/examples/community.space.succession-changed.v1/invalid-vacancy-grace-without-phase-end.json': '/data/phaseEndsAt: type string 기대',
  'community-service/events/examples/community.space.succession-changed.v1/invalid-global-space.json': '/data/spaceType: enum',
  'community-service/events/examples/community.space.succession-changed.v1/invalid-partitionkey-mismatch.json': '의미: partitionkey(',
  'community-service/events/examples/community.space.succession-changed.v1/invalid-additional-pii-ip.json': '허용되지 않은 속성 lastActiveIp',
  'community-service/events/examples/community.space.proposal-settled.v1/invalid-expulsion-category.json': '/data/proposalCategory: const "GENERAL_AGENDA"',
  'community-service/events/examples/community.space.proposal-settled.v1/invalid-zero-active-members.json': '/data/activeMemberCountSnapshot: minimum 1',
  'community-service/events/examples/community.space.proposal-settled.v1/invalid-non-utc-closes-at.json': '/data/closesAt: pattern Z$',
  'community-service/events/examples/community.space.proposal-settled.v1/invalid-missing-quorum-required.json': '필수 속성 누락 quorumRequired',
  'community-service/events/examples/community.membership.rejoin-restricted.v1/invalid-reason-removed.json': '/data/restrictionReason: const "EXPULSION_CONFIRMED"',
  'community-service/events/examples/community.membership.rejoin-restricted.v1/invalid-missing-source-case.json': '필수 속성 누락 sourceCaseId',
  'community-service/events/examples/community.membership.rejoin-restricted.v1/invalid-zero-duration.json': '/data/durationDays: minimum 1',
  'community-service/events/examples/community.membership.rejoin-restricted.v1/invalid-fee-field-not-allowed.json': '허용되지 않은 속성 filingFeeAmount',
  'community-service/events/examples/community.membership.rejoin-restriction-lifted.v1/invalid-retrial-without-ref.json': '/data/retrialReferenceId: type string 기대',
  'community-service/events/examples/community.membership.rejoin-restriction-lifted.v1/invalid-admin-without-audit-id.json': '/data/adminAuditRequestId: type string 기대',
  'community-service/examples/official-space-policy.v1/invalid-succession-enabled.json': '/successionEligible: const false',
  'community-service/examples/official-space-policy.v1/invalid-ai-management-allowed.json': '/aiManagementRolesAllowed: const false',
  'community-service/examples/official-space-policy.v1/invalid-ai-action-member-remove.json': '/aiAllowedActions/0: enum',
  'community-service/examples/official-space-policy.v1/invalid-unknown-official-kind.json': '/officialKind: enum',
  'community-service/examples/official-space-policy.v1/invalid-active-integration-before-dl-so01.json': '/postingIntegrationStatus: const "PLANNED"',
};

const schemaInvalidFiles = files.filter((f) => /[\\/]examples[\\/][^\\/]+[\\/]invalid-[^\\/]+\.json$/.test(f));
check(schemaInvalidFiles.length === Object.keys(EXPECTED_SCHEMA_INVALID).length,
  `F 스키마 무효 예시 전수 등록(${schemaInvalidFiles.length}건)`);
if (fs.existsSync(t0Path)) {
  const t0Args = [t0Path, ROOT];
  if (yamlPath) t0Args.push('--yaml', yamlPath);
  let t0Out = '';
  try {
    t0Out = execFileSync(process.execPath, t0Args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (err) {
    t0Out = `${err.stdout || ''}\n${err.stderr || ''}`;
  }
  const actualReasons = new Map();
  for (const line of t0Out.split('\n')) {
    const m = line.match(/^PASS\s+example\s+(\S+)\s+실패 기대 → 거부됨:\s+(.+)$/);
    if (m) actualReasons.set(m[1], m[2]);
  }
  for (const f of schemaInvalidFiles) {
    const r = rel(f);
    const expected = EXPECTED_SCHEMA_INVALID[r];
    const actual = actualReasons.get(r) || '';
    check(Boolean(expected) && actual.includes(expected),
      `F 스키마 무효 기대 오류 일치 ${r}`, `기대="${expected}", 실제="${actual || '(미검출)'}"`);
  }
} else {
  bad(`F T-0 검증기 경로 없음: ${t0Path}`);
}

// ---------- G. 문서 규칙·교차 참조 및 공개 저장소 안전 검사 ----------
const errDoc = readText('ERROR_CODES.md');
const EXPECTED_ERRORS = [
  'COMMUNITY_SUCCESSION_NOT_FOUND',
  'COMMUNITY_PROPOSAL_NOT_FOUND',
  'COMMUNITY_RESTRICTION_NOT_FOUND',
  'COMMUNITY_FEATURE_DISABLED',
  'COMMUNITY_SUCCESSION_NOT_ELIGIBLE',
  'COMMUNITY_SUCCESSION_IN_PROGRESS',
  'COMMUNITY_SUCCESSION_PHASE_CLOSED',
  'COMMUNITY_ALREADY_CANDIDATE',
  'COMMUNITY_ALREADY_VOTED',
  'COMMUNITY_VOTING_CLOSED',
  'COMMUNITY_NO_ACTIVE_MEMBERS',
  'COMMUNITY_PROPOSAL_SCOPE_FORBIDDEN',
  'COMMUNITY_REJOIN_RESTRICTED',
  'COMMUNITY_OFFICIAL_SPACE_ROLE_FORBIDDEN',
];
for (const code of EXPECTED_ERRORS) {
  check(errDoc.includes(`\`${code}\``), `G ERROR_CODES.md에 ${code} 문서화`);
}

const compatDoc = readText('COMPATIBILITY.md');
const referencedV020 = [
  'createSpaceJoinRequest', 'approveSpaceJoinRequest', 'createSpaceInvitation', 'acceptSpaceInvitation',
  'changeSpaceMemberRole', 'removeSpaceMember', 'changeSpaceStatus', 'adminChangeSpaceStatus', 'decideSpaceAccess',
];
for (const id of referencedV020) {
  check(v020OpIds.has(id) && compatDoc.includes(`\`${id}\``), `G COMPATIBILITY.md가 실제 v0.2.0 operation ${id} 참조`);
}

const readmeDoc = readText('README.md');
const tableRow = (doc, key) => doc.split('\n').find((l) => l.startsWith('|') && l.includes(key)) || '';
for (const fl of ALL_DOC_FLAGS) {
  const row = tableRow(readmeDoc, `\`${fl}\``);
  check(Boolean(row) && row.includes('`false`'), `G README.md에 flag ${fl} 기본 OFF 문서화`);
}
check(readmeDoc.includes('구현 PR 분할 순서'), 'G README.md에 구현 PR 분할 순서 문서화');

let dpRow;
// 확정 수치·핵심 안전 규칙 검증 (구조화된 표·수치·금지 반전 위주, 문장 전체 고정 금지)
{
  const scopeVoteRow = readmeDoc.split('\n').find((l) => /^\|\s*2\s*\|/.test(l)) || '';
  const scopeRejoinRow = readmeDoc.split('\n').find((l) => /^\|\s*3\s*\|/.test(l)) || '';
  check(scopeVoteRow.includes('30%') && scopeVoteRow.includes('30일'), 'G README.md 범위 표 투표 정족수 30%·활동 기간 30일 유지');
  check(scopeRejoinRow.includes('90일'), 'G README.md 범위 표 재가입 제한 90일 유지');
  check(tableRow(readmeDoc, '`community.voting.quorum-percent`').includes('`30`'), 'G README.md 설정값 quorum-percent = 30');
  check(tableRow(readmeDoc, '`community.voting.active-member-window-days`').includes('`30`'), 'G README.md 설정값 active-member-window-days = 30');
  check(tableRow(readmeDoc, '`community.voting.default-duration`').includes('`P3D`'), 'G README.md 설정값 default-duration = P3D(72시간)');
  check(tableRow(readmeDoc, '`community.rejoin-restriction.duration`').includes('`P90D`'), 'G README.md 설정값 rejoin-restriction.duration = P90D(90일)');

  dpRow = (id) => dpMd.split('\n').find((l) => new RegExp(`^\\|\\s*\`?${id}\`?\\s*\\|`).test(l)) || '';
  check(dpRow('Duet-D24').includes('30%') && dpRow('D-V41-131').includes('30%') && dpRow('CM03-D06').includes('30%'),
    'G DECISIONS_PENDING.md 정족수 30% 유지');
  check(dpRow('D-V41-131').includes('30일') && dpRow('CM03-D06').includes('30일'),
    'G DECISIONS_PENDING.md 활동 기간 30일 유지');
  check(dpRow('Duet-D26').includes('90일'), 'G DECISIONS_PENDING.md 재가입 제한 90일 유지');
  check(dpRow('D-V41-130').includes('`MEMBER`') && dpRow('D-V41-130').includes('선출') &&
    !dpRow('D-V41-130').includes('확인 중') &&
    !/(자동|선출)[^.|]*`?ADMIN`?\)?로\s*강등/.test(dpRow('D-V41-130')),
    'G DECISIONS_PENDING.md D-V41-130 자동·선출 교체 이전 운영자 MEMBER 확정 유지');
}

const svDoc = readText('SUCCESSION_AND_VOTING.md');
const svSec13 = (svDoc.match(/### 1\.3[\s\S]*?(?=### 1\.4|## 2\.)/) || [''])[0];
const svSec23 = (svDoc.match(/### 2\.3[\s\S]*?(?=## 3\.)/) || [''])[0];
const svSec43 = (svDoc.match(/### 4\.3[\s\S]*?(?=\n## 5\.)/) || [''])[0];
check(/ceil\(activeMemberCountSnapshot\s*\*\s*quorumPercent\s*\/\s*100\)/.test(svSec23) && /max\(1,\s*ceil/.test(svSec23) &&
  !/floor\(activeMemberCountSnapshot\s*\*\s*quorumPercent\s*\/\s*100\)/.test(svSec23),
  'G SUCCESSION_AND_VOTING.md 정족수 올림·최소 1명 산식 유지');
check(/quorumPercent\s*=\s*30\b/.test(svSec23) && /active-member-window-days\s*=\s*30\b/.test(svSec23) && /최근\s*30일/.test(svSec23),
  'G SUCCESSION_AND_VOTING.md 정족수 30%·활동 기간 30일 유지');
check(/approveCount > rejectCount/.test(svSec23) && !/approveCount >= rejectCount/.test(svSec23) &&
  /동률은 부결/.test(svSec23) && !/동률은 가결/.test(svSec23),
  'G SUCCESSION_AND_VOTING.md 찬성 과반·동률 부결 규칙 유지');
// 문서 구조 검사 도우미: 표현이 아니라 비교식·표·역할 값·긍정/부정 방향을 본다
const plain = (t) => t.replace(/[*`]/g, '');
const noParens = (t) => { let p = t; let q; do { q = p; p = p.replace(/\([^()]*\)/g, ''); } while (p !== q); return p; };
const sentences = (t) => plain(t).split(/\n|(?<=[다함음)])\.(?=\s|\(|\[|$)|;/).map((x) => x.trim()).filter(Boolean);
const section = (doc, id) => {
  const lines = doc.split('\n');
  const from = lines.findIndex((l) => new RegExp(`^#{2,3} ${id.replace('.', '\\.')}[. ]`).test(l));
  if (from < 0) return '';
  const len = lines.slice(from + 1).findIndex((l) => /^#{2,3} /.test(l));
  return lines.slice(from, len < 0 ? undefined : from + 1 + len).join('\n');
};
const tableRows = (t) => t.split('\n').filter((l) => /^\|/.test(l) && !/^\|[-|\s:]+\|$/.test(l))
  .map((l) => plain(l).split('|').slice(1, -1).map((c) => c.trim()));
const OP_ALIAS = { '≤': '<=', '≥': '>=', '=': '==' };
// 문서에 나오는 `lhs 연산자 rhs` 비교를 모두 모아 허용 목록과 정확히 대조한다
const comparisons = (t, lhs) => [...plain(t).matchAll(new RegExp(`${lhs}\\s*(<=|>=|==|!=|≤|≥|<|>|=)\\s*([A-Za-z_.-]+(?:\\s*-\\s*\\d+d?)?|\\d+)`, 'g'))]
  .map((m) => `${OP_ALIAS[m[1]] || m[1]} ${m[2].replace(/\s+/g, ' ')}`);
const checkComparisons = (t, lhs, allowed, label) => {
  const found = comparisons(t, lhs);
  const wrong = found.filter((c) => !allowed.includes(c));
  const missing = allowed.filter((c) => !found.includes(c));
  check(wrong.length === 0 && missing.length === 0, `G ${label}`, `허용=${allowed.join(', ')} 실제=${found.join(', ') || '없음'}`);
};

const oasDescriptions = [];
(function collect(node) {
  if (!node || typeof node !== 'object') return;
  for (const [k, v] of Object.entries(node)) {
    if (['description', 'summary'].includes(k) && typeof v === 'string') oasDescriptions.push(v);
    else collect(v);
  }
})(oas);
const contractSentences = [readmeDoc, dpMd, svDoc, compatDoc, ...oasDescriptions].flatMap(sentences);

// 자동·선출로 교체된 이전 운영자 역할: OpenAPI 구조값과 모든 설명
{
  const policy = opById.getSpaceSuccession.op['x-succession-policy'];
  check(deepEqual(policy, {
    ownerInactivityDays: 14, vacancyGraceDays: 7, candidacyDays: 3, votingDays: 3,
    previousOwnerNewRole: { AUTO_SUCCEEDED: 'MEMBER', ELECTED: 'MEMBER', MANUAL_TRANSFER: 'ADMIN' },
  }), 'G OpenAPI x-succession-policy 14일·7일·3일·3일 및 이전 운영자 역할 확정값 일치', JSON.stringify(policy));
  const wrongRole = [];
  let stated = 0;
  for (const x of contractSentences.filter((t) => /자동/.test(t) && /선출/.test(t) && /강등/.test(t))) {
    const roles = x.split(/수동/)[0].match(/MEMBER|ADMIN/g) || [];
    if (roles.includes('MEMBER')) stated++;
    if (/ADMIN\)?(으)?로\s*강등/.test(x.split(/수동/)[0]) || (roles.length > 0 && !roles.includes('MEMBER'))) wrongRole.push(x.slice(0, 80));
  }
  check(stated >= 3 && wrongRole.length === 0, 'G 문서·OpenAPI 설명의 자동·선출 교체 이전 운영자 역할은 MEMBER', wrongRole.join(' / '));
  const oasRole = sentences(opById.getSpaceSuccession.op.description).filter((x) => /이전 운영자/.test(x) && /강등/.test(x));
  check(oasRole.length > 0 && oasRole.every((x) => /MEMBER/.test(x.split(/수동/)[0]) && !/ADMIN/.test(x.split(/수동/)[0])),
    'G OpenAPI getSpaceSuccession 설명의 이전 운영자 역할 MEMBER 유지');
  check(/기존\s*OWNER\s*→\s*MEMBER/.test(plain(svSec13)) && !/기존\s*OWNER\s*→\s*ADMIN/.test(plain(svSec13)) && !svSec13.includes('확인 중'),
    'G SUCCESSION_AND_VOTING.md 단일 트랜잭션 이전 순서의 기존 OWNER → MEMBER 유지');

  // 확정 수치: 설정 표·문서의 모든 표기가 OpenAPI 구조값과 같아야 한다
  for (const [key, days] of [['owner-inactivity-days', policy?.ownerInactivityDays], ['vacancy-grace-days', policy?.vacancyGraceDays],
    ['candidacy-days', policy?.candidacyDays], ['voting-days', policy?.votingDays]]) {
    const row = tableRows(section(readmeDoc, '6')).find((r) => r[0] === `community.succession.${key}`);
    check(Number.isInteger(days) && row?.[1] === String(days), `G README.md 설정값 ${key} = ${days}`, row?.[1] || '행 없음');
  }
  const allText = plain([readmeDoc, dpMd, svDoc, ...oasDescriptions].join('\n'));
  const phases = [...allText.matchAll(/(\d+)일?\s*\+\s*(\d+)일?\s*\+\s*(\d+)일?/g)].map((m) => m.slice(1, 4).join('+'));
  check(phases.length >= 5 && phases.every((x) => x === '7+3+3'), 'G 선출 단계 7+3+3 표기 일치', [...new Set(phases)].join(', '));
  const inactivity = [...allText.matchAll(/(\d+)일\s*(?:이상\s*)?미접속/g)].map((m) => m[1]);
  check(inactivity.length >= 5 && inactivity.every((x) => x === '14'), 'G 운영자 미접속 기준 14일 표기 일치', [...new Set(inactivity)].join(', '));
  const phaseCell = (st) => tableRows(section(svDoc, '1.2')).find((r) => r[0] === st)?.[1] || '';
  check(/7일/.test(phaseCell('VACANCY_GRACE')) && /3일/.test(phaseCell('CANDIDACY')) && /3일/.test(phaseCell('VOTING')),
    'G SUCCESSION_AND_VOTING.md 상태 표 단계 기간 7일·3일·3일 유지');
}

// 승계 조회 API 활성화 조건
check(opById.getSpaceSuccession.op['x-feature-flag-mode'] === 'ANY' && opById.getSpaceSuccession.op['x-feature-flags'].length === 2,
  'G getSpaceSuccession 활성화 조건(두 flag 중 하나 이상) 선언');

// 접속 날짜 저장 구조: 접속에서 나온 값은 날짜 1개뿐이고 접속 시각을 남길 컬럼이 없어야 한다
{
  const ddl = svDoc.match(/space_manager_liveness\((user_id[^)]*)\)/)?.[1] || '';
  check(deepEqual(ddl.split(',').map((c) => c.trim()),
    ['user_id UUID PRIMARY KEY', 'appointment_no BIGINT NOT NULL', 'last_active_date DATE', 'observation_started_date DATE', 'supply_confirmed_through_date DATE']),
    'G space_manager_liveness는 임명 회차 번호와 날짜 컬럼 3개만 사용(시각·갱신 시각 컬럼 없음)', ddl);
  const sec42 = section(svDoc, '4.2');
  const cols = Object.fromEntries(tableRows(sec42).map((r) => [r[0], r]));
  check(/직접 인증 요청/.test(cols.last_active_date?.[2] || '') &&
    ['observation_started_date', 'supply_confirmed_through_date'].every((c) => /^공급 동기화만/.test(cols[c]?.[2] || '') && cols[c].every(Boolean)),
    'G 공급 관측 값은 공급 동기화만 갱신(직접 요청과 분리)하고 필요 이유·삭제 시점을 명시');
  check(!/last_\w+_at\s*=|=\s*now\b/.test(plain(sec42)) && !/last_verified_at/.test(svDoc), 'G 직접 요청이 시각 값을 기록하지 않음');
}

// 공급 최신성·재동기화·대상자 판정의 비교 연산자
{
  const sec43 = section(svDoc, '4.3');
  const sec44 = section(svDoc, '4.4');
  checkComparisons(sec43, 'now - last_synced_at', ['<= community.succession.liveness-freshness-max-lag'], '동기화 시각 최신성 비교식');
  checkComparisons(sec43, 'currentDate - last_observed_date', ['<= maxLagDays'], '관측 완료일 최신성 비교식');
  checkComparisons(sec43, 'resync_completed_through_date', ['>= currentDate - 1d'], '재동기화 해제 비교식');
  check(comparisons(sec43, 'resync_required').includes('== false') && /resync_required == false일 때만/.test(plain(sec43)) &&
    !/resync_required\s*(==\s*true|!=\s*false)/.test(plain(sec43)), 'G resync_required == false일 때만 승계 진행');
  checkComparisons(sec44, 'currentDate - supply_confirmed_through_date', ['> maxLagDays'], '대상자별 공급 확인일 비교식');
  checkComparisons(sec44, 'confirmedInactiveDays', ['== supply_confirmed_through_date', '>= 14'], '장기 미접속 확인 비교식');
  check(/confirmedInactiveDays = supply_confirmed_through_date - inactiveSince/.test(plain(sec44)) &&
    !/currentDate - (inactiveSince|lastActiveDate)/.test(plain(svDoc)), 'G 미접속 일수는 오늘이 아니라 관측 완료일까지만 계산');
  // 확정 직전 조회: 교체 방향 전이 5종 모두에 적용하고, 실패하면 전이하지 않아야 한다
  const finalCheck = sec43.split('\n').slice(sec43.split('\n').findIndex((l) => /^5\. /.test(l)));
  const finalRule = finalCheck[0] || '';
  const replacing = ['AUTO_SUCCEEDED', 'VACANCY_GRACE', 'CANDIDACY', 'VOTING', 'ELECTED'];
  const sec12Rule = section(svDoc, '1.2').split('\n').find((l) => /확정 직전 조회:/.test(plain(l)) && !l.startsWith('|')) || '';
  check(replacing.every((t) => finalRule.includes(t) && sec12Rule.includes(t)), 'G 교체 방향 전이 5종 모두 확정 직전 조회 적용');
  const failure = plain(finalCheck.find((l) => /조회 실패/.test(l)) || '');
  check(/회차 불일치/.test(failure) && /final-check-max-age/.test(failure) && /전이하지 않/.test(failure), 'G 확정 직전 조회 실패·지연 시 전이 금지');
  check(finalCheck.some((l) => /lastActiveDate/.test(l) && /오늘 접속/.test(l) && /포함한다/.test(plain(l))) &&
    finalCheck.some((l) => /spaces\.lock/.test(l) && /다시 판정/.test(l)), 'G 확정 직전 조회는 오늘 접속을 포함하고 잠금 안에서 재판정');
  const epoch = sentences(section(svDoc, '4.2')).filter((x) => /appointmentNo/.test(x) && /appointment_no/.test(x));
  check(epoch.length > 0 && epoch.every((x) => /같을 때만/.test(x) && /다르거나 없으면[^.]*버린다/.test(x)), 'G 임명 회차가 다른 공급 응답 거부');
  check(/appointmentNo/.test(dpRow('CM03-D01')) && /확정 직전 조회/.test(dpRow('CM03-D01')), 'G CM03-D01에 임명 회차·확정 직전 조회 공급 요구 사항 명시');
  checkComparisons(sec44, 'currentDate - last_active_date', ['< 14'], '활동 중(적격 부운영자) 비교식');
  checkComparisons(svDoc, 'currentDate - last_active_date', ['< 14', '> 90'], '문서 전체 접속 날짜 비교식(활동 14일 미만·삭제 90일 초과)');
  check(/inactiveSince = GREATEST\(last_active_date, observation_started_date\)/.test(plain(sec44)), 'G 관측 시작 전 기간을 미접속 일수에서 제외');

  checkComparisons(sec44, 'last_active_date', ['>= triggeredDate', '< 14'], '개시 이후 접속(개시 당일 포함) 취소 비교식');
  checkComparisons(sec44, 'observation_started_date', ['>= triggeredDate'], '개시 이후 관측 공백 취소 비교식');
  checkComparisons(sec44, 'currentDate - triggeredDate', ['> 90'], '접속 날짜 삭제 뒤 취소 비교식');
  const cancelFirst = section(svDoc, '1.2').split('\n').map(plain).find((l) => /^복귀 취소 판정 우선:/.test(l)) || '';
  check(['CANDIDACY', 'VOTING', 'ELECTED', 'EXPIRED_NO_SUCCESSOR'].every((t) => cancelFirst.includes(t)) && /먼저 거친다/.test(cancelFirst),
    'G 진행 중 승계의 모든 배치 전이가 복귀 취소 판정을 먼저 거침');
  check(['CANDIDACY', 'VOTING', 'ELECTED'].every((st) => /복귀 취소 판정\([^)]*\) 통과/.test(tableRows(section(svDoc, '1.2')).find((r) => r[0] === st)?.[2] || '')) &&
    finalCheck.some((l) => /spaces\.lock/.test(l) && /복귀 취소 판정\([^)]*\)을 먼저/.test(l)), 'G 단계 진입·확정 조건과 확정 직전 재판정에 복귀 취소 판정 포함');

  const rows = tableRows(sec44);
  const states = rows.filter((r) => /^\d+$/.test(r[0])).map((r) => r[1]);
  check(deepEqual(states, ['ACTIVE', 'UNCONFIRMED', 'INACTIVE_CONFIRMED', 'OBSERVING']), 'G 대상자 상태 4종과 판정 순서 유지', states.join(', '));
  const unconfirmed = rows.find((r) => r[1] === 'UNCONFIRMED')?.[2] || '';
  check(/행이 없음/.test(unconfirmed) && /NULL/.test(unconfirmed), 'G 행 부재·공급 미확인은 UNCONFIRMED');
  const decide = (owner, admins) => rows.find((r) => r.length === 4 && r[0] === owner && admins(r[1])) || [];
  const all = () => true;
  const STOP = /정지/;
  const stopRow = (r) => STOP.test(r[2] || '') && STOP.test(r[3] || '') && !/AUTO_SUCCEEDED|VACANCY_GRACE|단계 진행/.test(r.slice(2).join());
  check(stopRow(decide('UNCONFIRMED', all)) && stopRow(decide('INACTIVE_CONFIRMED', (a) => /^UNCONFIRMED/.test(a))),
    'G 운영자·부운영자 미확인 시 안전 정지');
  check(/대기/.test(decide('OBSERVING', all)[2] || '') && /CANCELLED_OWNER_RETURNED/.test(decide('ACTIVE', all)[3] || ''), 'G 관측 중 대기·운영자 복귀 취소');
  check(/AUTO_SUCCEEDED/.test(decide('INACTIVE_CONFIRMED', (a) => /ACTIVE 1명 이상/.test(a) && !/OBSERVING/.test(a))[2] || '') &&
    /VACANCY_GRACE/.test(decide('INACTIVE_CONFIRMED', (a) => /전원 INACTIVE_CONFIRMED/.test(a))[2] || ''),
    'G 확인된 장기 미접속 부운영자가 승계·선출을 막지 않음');
}
check(/안전 정지/.test(svSec43) &&
  !/미접속["”']?으로\s*(간주한다|간주하고|처리한다|처리하고|본다)/.test(plain(svSec43)) &&
  !/(공급|워터마크)[^.\n]*지연[^.\n]*(진행한다|계속\s*진행|승계한다|허용한다)/.test(plain(svSec43)) &&
  !/지연\s*시에도[^.\n]*(진행|승계)/.test(plain(svSec43)),
  'G SUCCESSION_AND_VOTING.md 미확인·공급 지연 시 안전 정지(fail-closed) 유지');

// 긍정/부정 방향이 뒤집히면 안 되는 규칙
{
  const NEG = /않|금지|불가|범위 밖|제외|초과|별도|필수/;
  const allAccounts = contractSentences.map(noParens).filter((x) => /전체 계정/.test(x) && /저장|보관|이력/.test(x));
  const allowed = allAccounts.filter((x) => !NEG.test(x) || /허용한다|만든다|저장한다|보관한다|전달한다|할 수 있다|가능하다/.test(x));
  check(allAccounts.length >= 3 && allowed.length === 0, 'G 전체 계정 접속 날짜 저장 금지 유지', allowed.map((x) => x.slice(0, 80)).join(' / '));

  const inactiveBallot = contractSentences.filter((x) => /그 표/.test(x) && /정족수/.test(x));
  const excluded = inactiveBallot.filter((x) => { const c = x.slice(x.indexOf('그 표')); return !/포함|산입/.test(c) || /제외|미포함|(포함|산입)하지|빼/.test(c); });
  check(inactiveBallot.length >= 2 && excluded.length === 0, 'G 비활동 구성원 표의 정족수 산입 유지', excluded.map((x) => x.slice(0, 80)).join(' / '));

  const beforeLink = contractSentences.filter((x) => /연동\s*(완료\s*)?전/.test(x) && /flag/.test(x));
  const turnedOn = beforeLink.filter((x) => !/OFF|false/.test(x) || /\bON\b|\btrue\b/.test(x));
  const votingRow = tableRows(section(readmeDoc, '5')).find((r) => r[0] === 'community.governance.voting') || [];
  check(beforeLink.length >= 2 && turnedOn.length === 0 && /연동 선행/.test(votingRow[3] || ''),
    'G 모임 활동 이벤트 연동 전 투표 flag OFF 유지', turnedOn.map((x) => x.slice(0, 80)).join(' / '));
}
check(/space_succession_one_active_idx/.test(svDoc) && /retry-cooldown-days/.test(svDoc),
  'G SUCCESSION_AND_VOTING.md 공간당 진행 중 승계 1건 제약 및 재개시 대기 규칙 유지');

const roDoc = readText('REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md');
check(/targetJoinedAt/.test(roDoc) && /reason: "REMOVED"/.test(roDoc) && /90일/.test(roDoc) && /관리자/.test(roDoc),
  'G REJOIN_RESTRICTION_AND_OFFICIAL_SPACES.md 90일·targetJoinedAt·member-left.v1 REMOVED·OWNER 추방 관리자 알림 유지');

const narrowIndependentHits = files
  .filter((f) => /\.(md|ya?ml|json)$/.test(f))
  .filter((f) => /15명\s*미만\s*독립\s*모임/.test(fs.readFileSync(f, 'utf8')))
  .map(rel);
check(narrowIndependentHits.length === 0, 'G DC-06 독립 모임 범위 오기("15명 미만 독립 모임") 없음', narrowIndependentHits.join(', '));

const FORBIDDEN_PATTERNS = [/BEGIN\s+PRIVATE\s+KEY/, /ghp_[A-Za-z0-9]{20,}/, /sk-[A-Za-z0-9]{20,}/];
const secretHits = files
  .filter((f) => /\.(md|json|ya?ml|mjs)$/.test(f) && !f.endsWith('check-community-v030.mjs'))
  .flatMap((f) => {
    const t = fs.readFileSync(f, 'utf8');
    return FORBIDDEN_PATTERNS.filter((re) => re.test(t)).map((re) => `${rel(f)}:${re.source}`);
  });
check(secretHits.length === 0, 'G 공개 저장소 민감 패턴 미포함', secretHits.join(', '));

console.log(`\n합계: PASS ${pass} / FAIL ${fail}`);
process.exit(fail ? 1 : 0);
