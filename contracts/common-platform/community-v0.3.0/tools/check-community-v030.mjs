#!/usr/bin/env node
// community-v0.3.0 (DL-CM01) 거버넌스 확장 계약 보조 검증 스크립트.
//
//   node tools/check-community-v030.mjs [pkgDir] --v020 <community-v0.2.0 폴더> --platform-common <c51cb9c 스키마 폴더> --yaml <yaml dist/index.js>
//
// 검사 항목:
//   A. platform-common 정렬(T-A 1.0.0 5종 + 봉투 1.5.0 + resource-publication 1.0.0)
//   B. community-v0.2.0 비파괴 호환(경로·operationId 비충돌, scopes.yaml 완전 일치 = 신규 scope 0개, 기존 3개 토픽만 사용 = 신규 토픽 0개)
//   C. Feature flag 전부 기본 OFF(default: false) 및 필수 4개 flag 선언
//   D. 필수 필드·핵심 enum·불변식 정적 검증(OpenAPI + 이벤트 스키마 + official-space-policy 스키마)
//   E. DECISIONS_PENDING.md 결정 ID 정합성(확정 §1 ↔ 미결 §2·§3 서로소, 모든 x-decision/x-pending-decision 정의, 필수 결정 참조)
//   F. 의미 규칙 검증: 모든 valid 예시 통과(0오류), 모든 semantic-invalid 예시 거부(>=1오류)
//   G. 문서 교차 참조(ERROR_CODES.md, COMPATIBILITY.md, README.md) 및 공개 저장소 안전 검사
import fs from 'node:fs';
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

const files = walk(ROOT);
const oasFile = path.join(ROOT, 'community-service', 'openapi', 'community-governance.openapi.yaml');
const oas = readYaml(oasFile);
const S = oas.components.schemas;
const v030Ops = ops(oas);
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

// ---------- B. community-v0.2.0 호환·무신규 scope/토픽 ----------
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
}

// ---------- C. Feature flags 전부 기본 OFF ----------
const REQUIRED_FLAGS = [
  'community.governance.succession',
  'community.governance.voting',
  'community.membership.rejoin-restriction',
  'community.official-ai-spaces',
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
for (const fl of REQUIRED_FLAGS) {
  check(seenFlags.has(fl), `C 필수 flag ${fl} 선언됨`);
}

// ---------- D. 필수 필드·핵심 enum·불변식 정적 검증 ----------
const checkRequired = (obj, fields, label) => {
  const req = new Set(obj?.required || []);
  const missing = fields.filter((f) => !req.has(f));
  check(missing.length === 0, `D 필수 필드 ${label}`, missing.join(', '));
};

checkRequired(S.SpaceSuccession, [
  'successionId', 'spaceId', 'status', 'previousOwnerId', 'newOwnerId',
  'previousOwnerInactivityDays', 'triggeredAt', 'phaseStartedAt', 'phaseEndsAt', 'settledAt',
], 'SpaceSuccession');
checkRequired(S.SpaceProposal, [
  'proposalId', 'spaceId', 'proposalCategory', 'status', 'quorumPercent',
  'activeMemberCountSnapshot', 'quorumRequired', 'approveCount', 'rejectCount',
  'abstainCount', 'totalBallotsCast', 'openedAt', 'closesAt', 'settledAt',
], 'SpaceProposal');
checkRequired(S.RejoinRestriction, [
  'restrictionId', 'spaceId', 'userId', 'status', 'restrictionReason',
  'sourceOrigin', 'sourceCaseId', 'targetMembershipVersion', 'durationDays',
  'restrictedAt', 'restrictedUntil', 'liftedAt',
], 'RejoinRestriction');
checkRequired(S.OfficialSpacePolicy, [
  'spaceId', 'officialKind', 'managedBy', 'successionEligible',
  'aiManagementRolesAllowed', 'aiAllowedActions', 'postingIntegrationStatus', 'executorIntegrationStatus',
], 'OfficialSpacePolicy');
checkRequired(offSchema, [
  'spaceId', 'officialKind', 'managedBy', 'successionEligible',
  'aiManagementRolesAllowed', 'aiAllowedActions', 'postingIntegrationStatus', 'executorIntegrationStatus',
], 'official-space-policy.v1');

check(deepEqual(S.SuccessionStatus.enum, [
  'VACANCY_GRACE', 'CANDIDACY', 'VOTING', 'AUTO_SUCCEEDED', 'ELECTED',
  'CANCELLED_OWNER_RETURNED', 'CANCELLED_SPACE_CLOSED', 'EXPIRED_NO_SUCCESSOR',
]), 'D SuccessionStatus enum 8종 일치');
check(deepEqual(S.ProposalCategory.enum, ['GENERAL_AGENDA']), 'D ProposalCategory enum은 GENERAL_AGENDA 전용(추방·제재 배제, DC-06)');
check(deepEqual(S.ProposalStatus.enum, [
  'OPEN', 'PASSED', 'REJECTED', 'QUORUM_NOT_MET', 'CANCELLED_SPACE_CLOSED', 'CANCELLED_BY_PROPOSER',
]), 'D ProposalStatus enum 6종 일치');
check(deepEqual(S.BallotChoice.enum, ['APPROVE', 'REJECT', 'ABSTAIN']), 'D BallotChoice enum 3종 일치');
check(deepEqual(S.RejoinRestrictionStatus.enum, [
  'ACTIVE', 'EXPIRED', 'LIFTED_ON_RETRIAL', 'LIFTED_BY_ADMIN',
]), 'D RejoinRestrictionStatus enum 4종 일치');
check(deepEqual(S.RejoinRestrictionOrigin.enum, ['DELIBERATION_JURY', 'OPERATOR_MODERATION']),
  'D RejoinRestrictionOrigin enum 2종 일치(Duet-D25·D27)');
check(deepEqual(S.OfficialSpaceKind.enum, ['NEWCOMER_WELCOME', 'LIBRARY_READING', 'OPERATOR_SCHOOL']),
  'D OfficialSpaceKind enum 3종 일치(Duet-D23)');
check(deepEqual(S.AiOfficialSpaceAction.enum, ['ANNOUNCEMENT_POST', 'GUIDANCE_POST']),
  'D AiOfficialSpaceAction enum 2종(게시 한정, D-V41-28)');
check(S.OfficialSpacePolicy.properties.successionEligible.const === false &&
  S.OfficialSpacePolicy.properties.aiManagementRolesAllowed.const === false &&
  offSchema.properties.successionEligible.const === false &&
  offSchema.properties.aiManagementRolesAllowed.const === false,
  'D 공식 모임 불변식: successionEligible=false, aiManagementRolesAllowed=false');
check(S.SpaceSuccession.properties.previousOwnerInactivityDays.minimum === 14,
  'D 운영자 미접속 최소 14일(Duet-D22)');

for (const [f, ev] of events) {
  const type = ev.properties.type.const;
  const req = ev.$defs?.data?.required || [];
  if (type === 'community.space.succession-changed.v1') {
    checkRequired(ev.$defs.data, ['successionId', 'spaceId', 'fromStatus', 'toStatus', 'previousOwnerId', 'newOwnerId', 'previousOwnerInactivityDays', 'triggeredAt', 'phaseStartedAt', 'phaseEndsAt', 'settledAt', 'actor'], type);
  } else if (type === 'community.space.proposal-settled.v1') {
    checkRequired(ev.$defs.data, ['proposalId', 'spaceId', 'proposalCategory', 'outcome', 'quorumPercent', 'activeMemberCountSnapshot', 'quorumRequired', 'approveCount', 'rejectCount', 'abstainCount', 'totalBallotsCast', 'openedAt', 'closesAt', 'settledAt'], type);
    check(ev.$defs.data.properties.proposalCategory.const === 'GENERAL_AGENDA', 'D proposal-settled.v1 proposalCategory const == GENERAL_AGENDA');
  } else if (type === 'community.membership.rejoin-restricted.v1') {
    checkRequired(ev.$defs.data, ['restrictionId', 'spaceId', 'userId', 'restrictionReason', 'sourceOrigin', 'sourceCaseId', 'targetMembershipVersion', 'durationDays', 'restrictedAt', 'restrictedUntil', 'enforcedBy'], type);
    check(ev.$defs.data.properties.restrictionReason.const === 'EXPULSION_CONFIRMED', 'D rejoin-restricted.v1 restrictionReason const == EXPULSION_CONFIRMED');
  } else if (type === 'community.membership.rejoin-restriction-lifted.v1') {
    checkRequired(ev.$defs.data, ['restrictionId', 'spaceId', 'userId', 'liftReason', 'retrialReferenceId', 'adminAuditRequestId', 'originalRestrictedUntil', 'liftedAt', 'liftedBy'], type);
  } else {
    bad(`D 알 수 없는 이벤트 스키마: ${rel(f)} (${req.length})`);
  }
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
check(requiredPendingIds.size >= 6 && laterPendingIds.size >= 4,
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
const MUST_CONFIRM = ['Duet-D22', 'Duet-D23', 'Duet-D24', 'Duet-D26', 'D-V41-118', 'D-V41-124', 'D-V41-28', 'D-V41-72', 'D-V41-73'];
for (const id of MUST_CONFIRM) {
  check(confirmedIds.has(id) && usedDecision.has(id), `E 필수 확정 결정 ${id} 정의 및 계약 참조`);
}

// ---------- F. 의미 규칙 검증 (valid 통과 + semantic-invalid 거부) ----------
const DAY_MS = 86_400_000;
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

function checkSemantics(schemaName, doc) {
  const errs = [];
  if (schemaName === 'community.space.succession-changed.v1') {
    const d = doc.data;
    const edge = `${d.fromStatus}>${d.toStatus}`;
    if (!ALLOWED_SUCCESSION_TRANSITIONS.has(edge)) errs.push(`허용되지 않은 승계 상태 전이 ${edge}`);
    if (d.previousOwnerInactivityDays < 14) errs.push('운영자 미접속 일수 14일 미만');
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
      if (d.actor?.executedBy?.type !== 'SYSTEM') errs.push('자동·선출 승계 실행자는 SYSTEM이어야 함');
      if (Date.parse(d.settledAt) < Date.parse(d.triggeredAt)) errs.push('settledAt < triggeredAt');
    }
  } else if (schemaName === 'community.space.proposal-settled.v1') {
    const d = doc.data;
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
    const start = Date.parse(d.restrictedAt);
    const end = Date.parse(d.restrictedUntil);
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
check(validFiles.length >= 15, `F 유효 예시 수 확인(${validFiles.length}건)`);
for (const f of validFiles) {
  const name = path.basename(path.dirname(f));
  const errs = checkSemantics(name, readJson(f));
  check(errs.length === 0, `F 의미 통과 ${rel(f)}`, errs.join(' | '));
}

const semInvalidFiles = files.filter((f) => /[\\/]semantic-invalid[\\/][^\\/]+[\\/]invalid-[^\\/]+\.json$/.test(f));
check(semInvalidFiles.length >= 12, `F 의미 무효 예시 수 확인(${semInvalidFiles.length}건)`);
for (const f of semInvalidFiles) {
  const name = path.basename(path.dirname(f));
  const errs = checkSemantics(name, readJson(f));
  check(errs.length > 0, `F 의미 거부 ${rel(f)} (${errs[0] || '통과함'})`);
}

// ---------- G. 문서 교차 참조 및 공개 저장소 안전 검사 ----------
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
for (const fl of REQUIRED_FLAGS) {
  check(readmeDoc.includes(`\`${fl}\``), `G README.md에 flag ${fl} 문서화`);
}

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
