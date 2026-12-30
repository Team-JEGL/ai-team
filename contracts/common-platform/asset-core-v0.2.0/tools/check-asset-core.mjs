#!/usr/bin/env node
// asset-core-v0.2.0 보조 검사:
//   - asset-opening-v0.1.0 및 asset-core-v0.1.0 교차 검증 (공통 컴포넌트·경로·scope 무변경)
//   - 다중 재화 구조 유지, 기본 공통 재화 POINT(표시 G) 확정(D-V41-116·Duet-D01), tmp-* 거부
//   - 두 지갑 feature flag(internal-api, real-currency-transfer) 기본 OFF 유지(D-V41-118·D-V41-29)
//   - currency-definition.v1(DB 시드 참조) 및 weekly-currency-flow-metrics.v1 스키마·필수 필드·enum·의미 불변식 검증(Duet-D21)
//   - semantic-invalid 예시의 기대 거부 사유 일치 검증
//   - x-decision / x-pending-decision ↔ DECISIONS_PENDING.md 정합성 검증
//   - ERROR_CODES.md ↔ OpenAPI 양방향 일치 검증
//
//   node tools/check-asset-core.mjs <asset-core-v0.2.0 폴더> \
//     --opening <asset-opening-v0.1.0 폴더> \
//     --v1 <asset-core-v0.1.0 폴더> \
//     --yaml <yaml/dist/index.js>

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const take = (flag) => {
  const i = args.indexOf(flag);
  if (i < 0 || !args[i + 1]) {
    console.error(`${flag} <경로>가 필요합니다.`);
    process.exit(2);
  }
  return args.splice(i, 2)[1];
};
const yamlPath = take('--yaml');
const openingRoot = path.resolve(take('--opening'));
const v1Root = path.resolve(take('--v1'));
const root = path.resolve(args[0] || '.');
const YAML = await import(pathToFileURL(path.resolve(yamlPath)).href);
const loadYaml = (p) => YAML.parse(fs.readFileSync(p, 'utf8'), { uniqueKeys: true });
const loadJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const core = loadYaml(path.join(root, 'asset-service/openapi/asset-core.openapi.yaml'));
const coreV1 = loadYaml(path.join(v1Root, 'asset-service/openapi/asset-core.openapi.yaml'));
const opening = loadYaml(path.join(openingRoot, 'asset-service/openapi/asset-opening.openapi.yaml'));
const coreScopes = loadYaml(path.join(root, 'auth-service/scopes.yaml'));
const v1Scopes = loadYaml(path.join(v1Root, 'auth-service/scopes.yaml'));
const openingScopes = loadYaml(path.join(openingRoot, 'auth-service/scopes.yaml'));
const errorDoc = fs.readFileSync(path.join(root, 'ERROR_CODES.md'), 'utf8');
const decisionsDoc = fs.readFileSync(path.join(root, 'DECISIONS_PENDING.md'), 'utf8');

const currencySchema = loadJson(path.join(root, 'asset-service/schemas/currency-definition.v1.schema.json'));
const weeklyMetricsSchema = loadJson(path.join(root, 'asset-service/schemas/weekly-currency-flow-metrics.v1.schema.json'));

let pass = 0;
let fail = 0;
const check = (cond, msg) => {
  if (cond) {
    pass++;
    console.log(`PASS  ${msg}`);
  } else {
    fail++;
    console.log(`FAIL  ${msg}`);
  }
};
const deepEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const hasAll = (arr, expected) => Array.isArray(arr) && expected.every((v) => arr.includes(v));
const METHODS = ['get', 'put', 'post', 'delete', 'patch'];
const ptr = (doc, ref) => ref.slice(2).split('/').reduce((o, k) => o?.[k], doc);
const deref = (doc, o) => {
  let n = 0;
  while (o?.$ref && n++ < 10) o = ptr(doc, o.$ref);
  return o;
};
const ops = (doc) =>
  Object.entries(doc.paths).flatMap(([p, item]) =>
    METHODS.filter((m) => item[m]).map((m) => ({
      path: p,
      method: m,
      op: item[m],
      params: [...(item.parameters || []), ...(item[m].parameters || [])],
    })),
  );

// 1. 공통 컴포넌트가 asset-opening 복사본과 같아야 한다.
const shared = {
  securitySchemes: Object.keys(opening.components.securitySchemes),
  schemas: ['Uuid7', 'Instant', 'Problem', 'FieldError', 'ResourceRef', 'PrincipalRef'],
  parameters: ['Cursor', 'Limit', 'IdempotencyKey'],
  headers: Object.keys(opening.components.headers),
  responses: Object.keys(opening.components.responses),
};
for (const [sec, names] of Object.entries(shared)) {
  for (const n of names) {
    check(deepEqual(core.components[sec]?.[n], opening.components[sec][n]), `공통 components.${sec}.${n} = asset-opening`);
  }
}

// 2. asset-opening과 비충돌 및 asset-core-v0.1.0과 경로·operationId·scope 집합 동일(새 scope 없음).
const coreOps = ops(core);
const v1Ops = ops(coreV1);
const openingOps = ops(opening);
const openingPaths = new Set(Object.keys(opening.paths));
const openingIds = new Set(openingOps.map((o) => o.op.operationId));
check(Object.keys(core.paths).every((p) => !openingPaths.has(p)), '경로가 asset-opening과 겹치지 않음');
check(coreOps.every((o) => !openingIds.has(o.op.operationId)), 'operationId가 asset-opening과 겹치지 않음');
const openingScopeNames = new Set(openingScopes.scopes.map((s) => s.name));
check(coreScopes.scopes.every((s) => !openingScopeNames.has(s.name)), 'scope 이름이 asset-opening과 겹치지 않음');
check(
  coreScopes.scopes.every((s) => s.audience === 'asset-service') && deepEqual(coreScopes.audiences, openingScopes.audiences),
  'audience는 asset-service 하나(asset-opening과 같음)',
);

const opKey = (list) => list.map((o) => `${o.method.toUpperCase()} ${o.path}::${o.op.operationId}`).sort();
check(deepEqual(opKey(coreOps), opKey(v1Ops)), 'v0.1.0과 기존 8개 operation(경로·메서드·operationId) 동일');
const scopeSummary = (doc) => doc.scopes.map((s) => ({ name: s.name, kind: s.kind, audience: s.audience, clients: s.clients ?? null }));
check(deepEqual(scopeSummary(coreScopes), scopeSummary(v1Scopes)), 'v0.1.0과 scope 목록·종류·빈 clients 동일(새 scope 없음)');

// 3. 경로 계층과 scope 종류: /me=user, /admin=admin, /internal=service(허용 클라이언트 없음).
const scopeByName = new Map(coreScopes.scopes.map((s) => [s.name, s]));
const expectedKind = (p) =>
  p.startsWith('/api/v1/me/') ? 'user' : p.startsWith('/api/v1/admin/') ? 'admin' : p.startsWith('/api/v1/internal/') ? 'service' : null;
for (const { path: p, method, op } of coreOps) {
  const names = (op.security || []).flatMap((r) => Object.values(r).flat());
  const kind = expectedKind(p);
  check(kind && names.length > 0 && names.every((n) => scopeByName.get(n)?.kind === kind), `${method.toUpperCase()} ${p}: scope 종류 ${kind}`);
  if (kind === 'service') {
    check(names.every((n) => deepEqual(scopeByName.get(n).clients, [])), `${method.toUpperCase()} ${p}: 서비스 scope 허용 클라이언트 없음(D-V41-98)`);
  }
}
check(coreScopes.scopes.filter((s) => s.kind === 'user').every((s) => !/wallet|grant/.test(s.name)), '사용자 scope로 지갑·발급을 호출할 수 없음');

// 4. 쓰기 명령·두 지갑 feature flag OFF 유지(D-V41-98·99·118).
const problemCodes = (doc, op, status) => {
  const r = deref(doc, op.responses?.[status]);
  const s = r?.content?.['application/problem+json']?.schema;
  return (s?.allOf || []).flatMap((x) => x.properties?.code?.enum || []);
};
for (const { path: p, method, op, params } of coreOps) {
  const where = `${method.toUpperCase()} ${p}`;
  const flags = op['x-feature-flags'] || [];
  const privileged = /^\/api\/v1\/(admin|internal)\//.test(p);
  if (privileged) {
    check(flags.length > 0 && flags.every((f) => f.default === false), `${where}: feature flag 모두 기본 OFF`);
    check(problemCodes(core, op, '409').includes('ASSET_FEATURE_DISABLED'), `${where}: flag OFF는 409 ASSET_FEATURE_DISABLED`);
  }
  if (privileged && method === 'post') {
    check(params.some((x) => x.$ref === '#/components/parameters/IdempotencyKey'), `${where}: Idempotency-Key 필수`);
    check(Boolean(op.responses['422']) && problemCodes(core, op, '409').includes('IDEMPOTENCY_REQUEST_IN_PROGRESS'), `${where}: 422 키 불일치와 409 처리 중 구분`);
    const caller = p.startsWith('/api/v1/internal/') ? 'client_id' : 'actor';
    check(deepEqual(op['x-idempotency-scope'], [caller, 'operation', 'Idempotency-Key']), `${where}: 멱등 귀속 범위 ${caller} × operation × 키`);
  }
  if (p.startsWith('/api/v1/me/')) {
    check(flags.length === 0, `${where}: 사용자 경로는 flag 없이 포함(D-V41-102·103)`);
  }
}
for (const opId of ['issueWalletCurrency', 'debitWalletCurrency']) {
  const op = coreOps.find((o) => o.op.operationId === opId).op;
  const flagMap = Object.fromEntries((op['x-feature-flags'] || []).map((f) => [f.name, f.default]));
  check(
    flagMap['asset.wallet.internal-api'] === false && flagMap['asset.wallet.real-currency-transfer'] === false,
    `${opId}: 두 flag(internal-api, real-currency-transfer) 모두 기본 OFF(D-V41-118)`,
  );
}
check(coreOps.filter((o) => o.path.startsWith('/api/v1/me/inventory') && !o.path.endsWith('/lock')).every((o) => o.method === 'get'), '인벤토리 조회는 GET만(D-V41-103)');
const lockItem = core.paths['/api/v1/me/inventory/{itemId}/lock'];
check(Boolean(lockItem?.post && lockItem?.delete), 'User Lock POST·DELETE 포함(D-V41-102)');

// 5. 정식 currencyId(POINT, 표시 G), 다중 재화 구조 유지, tmp-* 거부.
const S = core.components.schemas;
const debit = core.paths['/api/v1/internal/wallets/debits'].post;
check(problemCodes(core, debit, '409').includes('ASSET_INSUFFICIENT_BALANCE'), '차감 부족은 409 ASSET_INSUFFICIENT_BALANCE');
check(hasAll(S.WalletBalance.required, ['ownerRef', 'currencyId', 'available', 'reserved', 'version', 'updatedAt']), 'WalletBalance 필수 필드 및 available·reserved·currencyId 유지');
check(S.BalanceAmount.minimum === 0 && S.CurrencyAmount.minimum === 1, '잔액 음수 금지·금액 1 이상');
check(deepEqual(S.CurrencyId.enum, ['POINT']), 'OpenAPI CurrencyId는 정식 기본 공통 재화 enum [POINT](D-V41-116)');
check(!S.CurrencyId.pattern && !S.CurrencyId.enum.some((v) => v.startsWith('tmp-')), 'OpenAPI CurrencyId가 tmp-* 임시 식별자를 거부함');
for (const n of ['WalletIssueRequest', 'WalletDebitRequest']) {
  check(hasAll(S[n].required, ['ownerRef', 'currencyId', 'amount', 'reasonCode', 'causeRef']), `${n}: 필수 필드 유지`);
}
check(hasAll(S.ItemGrantRequest.required, ['recipientRef', 'definitionId', 'reasonCode']), '관리자 발급 필수 필드 유지(D-V41-99)');
check(deepEqual(S.GrantReasonCode.enum, ['E2E_TEST_SETUP', 'OPERATIONS_SUPPORT']), 'GrantReasonCode enum 유지');
check(deepEqual(S.ItemStatus.enum, ['AVAILABLE', 'RESERVED', 'CONSUMED']), 'ItemStatus enum 유지');

// OpenAPI valid 예시에는 tmp-*가 없고 모두 POINT만 사용, x-invalid-examples에 tmp-* 거부 예시 존재.
const validCurrencyIds = [];
const walkExamples = (node, bag) => {
  if (Array.isArray(node)) node.forEach((n) => walkExamples(n, bag));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === 'currencyId') bag.push(v);
      walkExamples(v, bag);
    }
  }
};
for (const { op } of coreOps) {
  for (const mo of Object.values(op.requestBody?.content || {})) {
    walkExamples(Object.values(mo.examples || {}).map((e) => e.value), validCurrencyIds);
  }
  for (const r of Object.values(op.responses || {})) {
    for (const mo of Object.values(r.content || {})) {
      walkExamples(Object.values(mo.examples || {}).map((e) => e.value), validCurrencyIds);
    }
  }
}
check(validCurrencyIds.length >= 5 && validCurrencyIds.every((id) => id === 'POINT'), 'OpenAPI valid 지갑 예시의 currencyId가 모두 POINT이고 tmp-* 없음');

for (const opId of ['issueWalletCurrency', 'debitWalletCurrency']) {
  const op = coreOps.find((o) => o.op.operationId === opId).op;
  const inv = op.requestBody?.content?.['application/json']?.['x-invalid-examples'] || {};
  check(Object.values(inv).some((e) => e.value?.currencyId?.startsWith('tmp-')), `${opId}: tmp-* 무효 예시 존재`);
}
{
  const op = coreOps.find((o) => o.op.operationId === 'listUserWalletBalances').op;
  const inv = op.responses?.['200']?.content?.['application/json']?.['x-invalid-examples'] || {};
  check(Object.values(inv).some((e) => e.value?.items?.some((x) => x.currencyId?.startsWith('tmp-'))), 'listUserWalletBalances: tmp-* 비노출 무효 예시 존재');
}

// 6. 개체형만(Stack 제외), 예약 만료 없음, 보상 202 유지.
const text = JSON.stringify(core.components.schemas);
check(S.InventoryItem.properties.instanceType.const === 'INSTANCE' && !/"quantity"/.test(text), 'Stack 없음: 개체형만, quantity 필드 없음(D-V41-102)');
const exp = S.ItemReservationView.properties.expiresAt;
check(
  Array.isArray(exp.oneOf) && exp.oneOf.length === 2 && exp.oneOf.some((x) => x.type === 'null') && exp.oneOf.some((x) => x.$ref === '#/components/schemas/Instant'),
  '예약 만료 스키마는 null 또는 Instant(D-V41-100)',
);
const expValues = [];
const walkKey = (o, key, out) => {
  if (Array.isArray(o)) o.forEach((n) => walkKey(n, key, out));
  else if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) {
      if (k === key) out.push(v);
      walkKey(v, key, out);
    }
  }
};
for (const { op } of coreOps) {
  for (const r of Object.values(op.responses)) {
    for (const c of Object.values(r.content || {})) {
      walkKey(Object.values(c.examples || {}).map((e) => e.value), 'expiresAt', expValues);
    }
  }
}
check(expValues.length > 0 && expValues.every((v) => v === null), '예시의 예약 만료는 모두 null');
const comp = opening.paths['/api/v1/opening-reservations/{reservationId}/compensate'].post;
check(
  comp.responses['202'] && deref(opening, comp.responses['202'].content['application/json'].schema).properties.result.const === 'APPROVAL_PENDING',
  'asset-opening 보상에 202 APPROVAL_PENDING 존재(D-V41-101 근거)',
);

// 7. JSON Schema 2종의 필수 필드·enum·const 불변식 검사.
check(
  hasAll(currencySchema.required, ['schemaVersion', 'currencyId', 'displayName', 'precision', 'active', 'createdAt', 'updatedAt']) &&
    !currencySchema.properties.internalCode &&
    !currencySchema.properties.scope &&
    !currencySchema.properties.multiCurrencyEnabled &&
    deepEqual(currencySchema.properties.currencyId.enum, ['POINT']) &&
    currencySchema.then?.properties?.displayName?.const === 'G' &&
    currencySchema.then?.properties?.precision?.const === 0 &&
    hasAll(currencySchema['x-decision'], ['D-V41-116', 'D-V41-128']) &&
    !(currencySchema['x-pending-decision'] || []).includes('AS02-D04'),
  'currency-definition.v1: V1 DB 열 일치 필수 필드·POINT/G/precision=0 확정 선언(D-V41-116·D-V41-128)',
);

check(
  hasAll(weeklyMetricsSchema.required, [
    'schemaVersion', 'currencyId', 'displayName', 'weekKey', 'timezone',
    'weekStartDay', 'windowStart', 'windowEnd', 'status', 'revision', 'asOfEntryNumber',
    'computedAt', 'sourceTable', 'realCurrencyTransferFlagEnabled', 'issuedAmount', 'issuedCount',
    'recoveredAmount', 'recoveredCount', 'netFlowAmount', 'recoveryRateBps',
    'virtualZeroTransferCount', 'excludedBackfillCount', 'adjustmentSummary', 'byReasonCode',
  ]) &&
    !weeklyMetricsSchema.properties.internalCode &&
    deepEqual(weeklyMetricsSchema.properties.currencyId.enum, ['POINT']) &&
    weeklyMetricsSchema.properties.timezone.const === 'Asia/Seoul' &&
    weeklyMetricsSchema.properties.weekStartDay.const === 'MONDAY' &&
    deepEqual(weeklyMetricsSchema.properties.status.enum, ['PROVISIONAL', 'FINAL', 'RESTATED']) &&
    weeklyMetricsSchema.properties.sourceTable.const === 'wallet_ledger_entry' &&
    deepEqual(weeklyMetricsSchema.properties.adjustmentSummary.properties.policy.enum, ['PENDING', 'COMMIT_WEEK_SEPARATE', 'ORIGIN_WEEK_RESTATE']) &&
    hasAll(weeklyMetricsSchema['x-decision'], ['D-V41-127', 'D-V41-128']) &&
    !(weeklyMetricsSchema['x-pending-decision'] || []).includes('AS02-D02'),
  'weekly-currency-flow-metrics.v1: 필수 필드·Asia/Seoul MONDAY 확정·단일 정본 wallet_ledger_entry 선언(Duet-D21·D-V41-127)',
);

// 8. 주간 지표 교차 필드 의미 검증: valid 예시는 모두 통과, semantic-invalid 예시는 기대 사유로 거부돼야 한다.
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

function isoWeekKeyForLocalDate(utcDateAtLocalMidnight) {
  const d = new Date(Date.UTC(utcDateAtLocalMidnight.getUTCFullYear(), utcDateAtLocalMidnight.getUTCMonth(), utcDateAtLocalMidnight.getUTCDate()));
  const isoDay = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  d.setUTCDate(d.getUTCDate() + 4 - isoDay);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

const checkWeeklyMetricsSemantics = (doc) => {
  const errs = [];
  const start = Date.parse(doc.windowStart);
  const end = Date.parse(doc.windowEnd);
  const computed = Date.parse(doc.computedAt);
  if (Number.isNaN(start) || Number.isNaN(end) || end - start !== WEEK_MS) {
    errs.push('WINDOW_DURATION_NOT_7D: windowEnd - windowStart !== 7d');
  }
  if (doc.timezone !== 'Asia/Seoul' || doc.weekStartDay !== 'MONDAY') {
    errs.push(`WEEK_BOUNDARY_NOT_KST_MONDAY: ${doc.timezone} ${doc.weekStartDay} (D-V41-127 위반)`);
  } else if (!Number.isNaN(start)) {
    const localStart = new Date(start + KST_OFFSET_MS);
    const atLocalMidnight =
      localStart.getUTCHours() === 0 &&
      localStart.getUTCMinutes() === 0 &&
      localStart.getUTCSeconds() === 0 &&
      localStart.getUTCMilliseconds() === 0;
    if (!atLocalMidnight || localStart.getUTCDay() !== 1) {
      errs.push('WINDOW_START_MISALIGNED: Asia/Seoul MONDAY 00:00 불일치');
    } else {
      const expectedWeekKey = isoWeekKeyForLocalDate(localStart);
      if (doc.weekKey !== expectedWeekKey) {
        errs.push(`WEEK_KEY_MISMATCH: weekKey(${doc.weekKey}) !== ${expectedWeekKey}`);
      }
    }
  }
  if (doc.status === 'FINAL' || doc.status === 'RESTATED') {
    if (Number.isNaN(computed) || Number.isNaN(end) || computed < end) {
      errs.push(`FINALIZED_BEFORE_WINDOW_END: ${doc.status}인데 computedAt < windowEnd`);
    }
  }
  if (doc.status === 'PROVISIONAL' && doc.revision !== 1) {
    errs.push(`PROVISIONAL_REVISION_NOT_1: PROVISIONAL인데 revision=${doc.revision}`);
  }
  if (doc.status === 'FINAL' && doc.revision !== 1) {
    errs.push(`FINAL_REVISION_NOT_1: FINAL인데 revision=${doc.revision}`);
  }
  if (doc.status === 'RESTATED' && doc.revision < 2) {
    errs.push(`RESTATED_REVISION_LT_2: RESTATED인데 revision=${doc.revision}`);
  }
  if (doc.netFlowAmount !== doc.issuedAmount - doc.recoveredAmount) {
    errs.push('NET_FLOW_MISMATCH: netFlowAmount !== issuedAmount - recoveredAmount');
  }
  if (doc.issuedAmount === 0) {
    if (doc.recoveryRateBps !== null) {
      errs.push('RECOVERY_RATE_NON_NULL_WHEN_ZERO_ISSUED: issuedAmount === 0 인데 recoveryRateBps !== null');
    }
  } else {
    const expectedBps = Math.floor((doc.recoveredAmount * 10000) / doc.issuedAmount);
    if (doc.recoveryRateBps !== expectedBps) {
      errs.push(`RECOVERY_RATE_MISMATCH: recoveryRateBps(${doc.recoveryRateBps}) !== ${expectedBps}`);
    }
  }
  const adj = doc.adjustmentSummary;
  if (adj.policy === 'PENDING') {
    if (adj.correctionIssuedAmount !== 0 || adj.correctionRecoveredAmount !== 0 || adj.correctionEntryCount !== 0) {
      errs.push('PENDING_POLICY_WITH_CORRECTION: policy=PENDING인데 정정값이 0이 아님');
    }
  } else if (
    (adj.correctionEntryCount === 0 && (adj.correctionIssuedAmount !== 0 || adj.correctionRecoveredAmount !== 0)) ||
    (adj.correctionEntryCount > 0 && adj.correctionIssuedAmount === 0 && adj.correctionRecoveredAmount === 0)
  ) {
    errs.push('CORRECTION_COUNT_AMOUNT_MISMATCH: 정정 건수와 정정 금액 불일치');
  }
  const seenReasonKeys = new Set();
  for (const row of doc.byReasonCode) {
    const k = `${row.direction}:${row.reasonCode}`;
    if (seenReasonKeys.has(k)) errs.push(`DUPLICATE_REASON_CODE: ${k} 중복`);
    seenReasonKeys.add(k);
  }
  const issueSum = doc.byReasonCode.filter((x) => x.direction === 'ISSUE').reduce((a, b) => a + b.amount, 0);
  const issueCnt = doc.byReasonCode.filter((x) => x.direction === 'ISSUE').reduce((a, b) => a + b.count, 0);
  const recSum = doc.byReasonCode.filter((x) => x.direction === 'RECOVER').reduce((a, b) => a + b.amount, 0);
  const recCnt = doc.byReasonCode.filter((x) => x.direction === 'RECOVER').reduce((a, b) => a + b.count, 0);
  if (issueSum !== doc.issuedAmount || issueCnt !== doc.issuedCount) errs.push('REASON_SUM_MISMATCH: byReasonCode ISSUE 합계·건수 불일치');
  if (recSum !== doc.recoveredAmount || recCnt !== doc.recoveredCount) errs.push('REASON_SUM_MISMATCH: byReasonCode RECOVER 합계·건수 불일치');
  return errs;
};

const listJson = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => [f, loadJson(path.join(dir, f))]) : []);

const wmValid = listJson(path.join(root, 'asset-service/examples/weekly-currency-flow-metrics.v1')).filter(([f]) => f.startsWith('valid-'));
check(wmValid.length >= 5, 'weekly-metrics valid 예시 5건 이상 존재(주중 flag OFF 및 과거 주 재계산 포함)');
check(
  wmValid.some(([, d]) => d.realCurrencyTransferFlagEnabled === false && d.status === 'FINAL' && d.issuedAmount > 0),
  'weekly-metrics valid 예시에 주중 flag OFF 전환 주(정상 흐름) 포함',
);
check(
  wmValid.some(([, d]) => d.realCurrencyTransferFlagEnabled === false && d.status === 'RESTATED' && d.revision >= 2 && d.issuedAmount > 0),
  'weekly-metrics valid 예시에 flag OFF 후 과거 주 재계산(RESTATED) 포함',
);
for (const [name, doc] of wmValid) {
  const errs = checkWeeklyMetricsSemantics(doc);
  check(errs.length === 0, `weekly-metrics valid 의미 검사 ${name}${errs.length ? `: ${errs.join('; ')}` : ''}`);
}

const EXPECTED_SEMANTIC_INVALID = {
  'invalid-window-not-7-days.json': 'WINDOW_DURATION_NOT_7D',
  'invalid-wednesday-start.json': 'WINDOW_START_MISALIGNED',
  'invalid-utc-monday-window.json': 'WINDOW_START_MISALIGNED',
  'invalid-weekkey-mismatch.json': 'WEEK_KEY_MISMATCH',
  'invalid-final-before-window-end.json': 'FINALIZED_BEFORE_WINDOW_END',
  'invalid-final-revision-7.json': 'FINAL_REVISION_NOT_1',
  'invalid-restated-revision-1.json': 'RESTATED_REVISION_LT_2',
  'invalid-net-flow-mismatch.json': 'NET_FLOW_MISMATCH',
  'invalid-recovery-rate-when-zero-issued.json': 'RECOVERY_RATE_NON_NULL_WHEN_ZERO_ISSUED',
  'invalid-recovery-rate-mismatch.json': 'RECOVERY_RATE_MISMATCH',
  'invalid-pending-with-correction.json': 'PENDING_POLICY_WITH_CORRECTION',
  'invalid-duplicate-reason-code.json': 'DUPLICATE_REASON_CODE',
  'invalid-reason-breakdown-sum-mismatch.json': 'REASON_SUM_MISMATCH',
};
const wmSemInvalid = listJson(path.join(root, 'asset-service/semantic-invalid/weekly-currency-flow-metrics.v1')).filter(([f]) => f.startsWith('invalid-'));
const wmSemNames = wmSemInvalid.map(([f]) => f).sort();
check(deepEqual(wmSemNames, Object.keys(EXPECTED_SEMANTIC_INVALID).sort()), 'weekly-metrics semantic-invalid 파일 목록과 기대 사유 표가 1:1 일치');
for (const [name, doc] of wmSemInvalid) {
  const expectedCode = EXPECTED_SEMANTIC_INVALID[name];
  const errs = checkWeeklyMetricsSemantics(doc);
  check(
    Boolean(expectedCode) && errs.some((e) => e.startsWith(`${expectedCode}:`)),
    `weekly-metrics semantic-invalid 기대 사유 거부 ${name} (${expectedCode} ← ${errs.join('; ') || '통과함'})`,
  );
}

// 9. 결정 ID (x-decision, x-pending-decision) ↔ DECISIONS_PENDING.md 정합성 검사.
const section = (md, heading) => {
  const idx = md.indexOf(heading);
  if (idx < 0) return '';
  const rest = md.slice(idx + heading.length);
  const next = rest.search(/\n## /);
  return next < 0 ? rest : rest.slice(0, next);
};
const parseTableIds = (block) => new Set([...block.matchAll(/^\| `([A-Za-z0-9-]+)` \|/gm)].map((m) => m[1]));
const decidedIds = parseTableIds(section(decisionsDoc, '## 1. '));
const pendingNowIds = parseTableIds(section(decisionsDoc, '## 2. '));
const pendingLaterIds = parseTableIds(section(decisionsDoc, '## 3. '));
const pendingAllIds = new Set([...pendingNowIds, ...pendingLaterIds]);

check(decidedIds.size > 0 && pendingNowIds.size === 0 && pendingLaterIds.size > 0, 'DECISIONS_PENDING.md §1 확정·§2 필수 미결(0건)·§3 후속 미결 구조 확인');
check([...decidedIds].every((id) => !pendingAllIds.has(id)), '확정 결정과 미결 결정 ID가 겹치지 않음');
check(!pendingAllIds.has('AS02-D02') && !pendingAllIds.has('AS02-D04'), '확정된 AS02-D02(D-V41-127)·AS02-D04(D-V41-128)가 미결 표에 남아 있지 않음');

for (const reqDecided of ['D-V41-29', 'D-V41-98', 'D-V41-116', 'D-V41-117', 'D-V41-118', 'D-V41-127', 'D-V41-128', 'Duet-D01', 'Duet-D21']) {
  check(decidedIds.has(reqDecided), `DECISIONS_PENDING §1(확정)에 ${reqDecided} 포함`);
}

const usedDecided = new Set();
const usedPending = new Set();
const collectDecisionRefs = (node) => {
  if (Array.isArray(node)) node.forEach(collectDecisionRefs);
  else if (node && typeof node === 'object') {
    if (Array.isArray(node['x-decision'])) node['x-decision'].forEach((id) => usedDecided.add(id));
    if (Array.isArray(node['x-pending-decision'])) node['x-pending-decision'].forEach((id) => usedPending.add(id));
    for (const v of Object.values(node)) collectDecisionRefs(v);
  }
};
for (const doc of [core, currencySchema, weeklyMetricsSchema]) collectDecisionRefs(doc);

check(usedDecided.size > 0 && usedPending.size > 0, '계약 스키마에 x-decision 및 x-pending-decision이 모두 선언됨');
for (const id of usedDecided) {
  check(decidedIds.has(id) && !pendingAllIds.has(id), `x-decision '${id}'가 DECISIONS_PENDING §1(확정)에 등록되고 미결이 아님`);
}
for (const id of usedPending) {
  check(pendingAllIds.has(id) && !decidedIds.has(id), `x-pending-decision '${id}'가 DECISIONS_PENDING §2·§3(미결)에 등록되고 확정 결정이 아님`);
}
for (const id of [...pendingAllIds].filter((x) => x.startsWith('AS02-D'))) {
  check(usedPending.has(id), `AS02 미결 ID '${id}'가 하나 이상의 계약 스키마 x-pending-decision에 연결됨`);
}
check(
  hasAll(S.CurrencyId['x-decision'], ['D-V41-116', 'Duet-D01']) &&
    !(S.CurrencyId['x-pending-decision'] || []).includes('Q-26'),
  'CurrencyId에 D-V41-116·Duet-D01 확정 반영 및 해소된 Q-26 제거',
);
for (const id of ['issueWalletCurrency', 'debitWalletCurrency', 'listUserWalletBalances']) {
  const op = coreOps.find((o) => o.op.operationId === id).op;
  check(!(op['x-pending-decision'] || []).includes('Q-26'), `${id}: 해소된 Q-26 미결 표시 제거(D-V41-116)`);
}
for (const id of ['issueWalletCurrency', 'debitWalletCurrency']) {
  const op = coreOps.find((o) => o.op.operationId === id).op;
  check(
    hasAll(op['x-decision'], ['D-V41-98', 'D-V41-116', 'D-V41-118']) &&
      hasAll(op['x-pending-decision'], ['Q-36', 'AS02-D01', 'AS02-D05']),
    `${id}: 확정(D-V41-98·116·118)과 미결(Q-36·AS02-D01·AS02-D05) 결정 ID 정확히 선언`,
  );
}

// 10. 오류 코드 문서 ↔ OpenAPI 양방향 일치 및 Problem 예시 검사.
const ownTable = errorDoc.split('\n## ')[0];
const docCodes = new Set([...ownTable.matchAll(/^\| `([A-Z][A-Z0-9_]+)` \|/gm)].map((m) => m[1]));
const apiCodes = new Set(coreOps.flatMap(({ op }) => Object.keys(op.responses).flatMap((c) => problemCodes(core, op, c))));
for (const c of apiCodes) check(docCodes.has(c), `ERROR_CODES.md에 ${c}`);
for (const c of docCodes) check(apiCodes.has(c), `OpenAPI 응답에 ${c}`);
const problemExamples = coreOps.flatMap(({ op }) =>
  Object.values(op.responses)
    .filter((r) => !r.$ref)
    .flatMap((r) => Object.values(r.content?.['application/problem+json']?.examples || {})),
);
check(
  problemExamples.length > 0 &&
    problemExamples.every(
      (e) => e.value.type === `urn:team-jegl:problem:${e.value.code.toLowerCase().replaceAll('_', '-')}` && e.value.title === e.value.code,
    ),
  '경로별 Problem 예시 type·title이 code와 일치',
);

console.log(`\n합계: PASS ${pass} / FAIL ${fail}`);
process.exitCode = fail ? 1 : 0;
