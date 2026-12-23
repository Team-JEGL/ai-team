#!/usr/bin/env node
// asset-core-v0.1.0 보조 검사: asset-opening-v0.1.0과 교차 검증하고 사용자 결정(D-V41-98~103)의 계약 경계를 확인한다.
//
//   node tools/check-asset-core.mjs <asset-core 폴더> --opening <asset-opening 폴더> --yaml <yaml/dist/index.js>
//
// 범용 구조·예시 검사는 T-0(validate-contracts.mjs)이 맡는다. 이 검사는 그 위의 의미 규칙만 본다.
// 동시성·원자성·멱등 재현은 서비스 테스트(Asset CI)가 입증한다.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const take = (flag) => {
  const i = args.indexOf(flag);
  if (i < 0 || !args[i + 1]) { console.error(`${flag} <경로>가 필요합니다.`); process.exit(2); }
  return args.splice(i, 2)[1];
};
const yamlPath = take('--yaml');
const openingRoot = path.resolve(take('--opening'));
const root = path.resolve(args[0] || '.');
const YAML = await import(pathToFileURL(path.resolve(yamlPath)).href);
const load = (p) => YAML.parse(fs.readFileSync(p, 'utf8'), { uniqueKeys: true });

const core = load(path.join(root, 'asset-service/openapi/asset-core.openapi.yaml'));
const opening = load(path.join(openingRoot, 'asset-service/openapi/asset-opening.openapi.yaml'));
const coreScopes = load(path.join(root, 'auth-service/scopes.yaml'));
const openingScopes = load(path.join(openingRoot, 'auth-service/scopes.yaml'));
const errorDoc = fs.readFileSync(path.join(root, 'ERROR_CODES.md'), 'utf8');

let pass = 0, fail = 0;
const check = (cond, msg) => { if (cond) { pass++; console.log(`PASS  ${msg}`); } else { fail++; console.log(`FAIL  ${msg}`); } };
const deepEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const METHODS = ['get', 'put', 'post', 'delete', 'patch'];
const ptr = (doc, ref) => ref.slice(2).split('/').reduce((o, k) => o?.[k], doc);
const deref = (doc, o) => { let n = 0; while (o?.$ref && n++ < 10) o = ptr(doc, o.$ref); return o; };
const ops = (doc) => Object.entries(doc.paths).flatMap(([p, item]) =>
  METHODS.filter((m) => item[m]).map((m) => ({ path: p, method: m, op: item[m], params: [...(item.parameters || []), ...(item[m].parameters || [])] })));

// 1. 공통 컴포넌트가 asset-opening 복사본과 같아야 한다(두 계약이 같은 서비스에서 같은 Problem·식별자 규칙을 쓴다).
const shared = {
  securitySchemes: Object.keys(opening.components.securitySchemes),
  schemas: ['Uuid7', 'Instant', 'Problem', 'FieldError', 'ResourceRef', 'PrincipalRef'],
  parameters: ['Cursor', 'Limit', 'IdempotencyKey'],
  headers: Object.keys(opening.components.headers),
  responses: Object.keys(opening.components.responses),
};
for (const [sec, names] of Object.entries(shared)) for (const n of names) {
  check(deepEqual(core.components[sec]?.[n], opening.components[sec][n]), `공통 components.${sec}.${n} = asset-opening`);
}

// 2. 경로·operationId·scope가 asset-opening과 겹치지 않는다.
const coreOps = ops(core), openingOps = ops(opening);
const openingPaths = new Set(Object.keys(opening.paths));
const openingIds = new Set(openingOps.map((o) => o.op.operationId));
check(Object.keys(core.paths).every((p) => !openingPaths.has(p)), '경로가 asset-opening과 겹치지 않음');
check(coreOps.every((o) => !openingIds.has(o.op.operationId)), 'operationId가 asset-opening과 겹치지 않음');
const openingScopeNames = new Set(openingScopes.scopes.map((s) => s.name));
check(coreScopes.scopes.every((s) => !openingScopeNames.has(s.name)), 'scope 이름이 asset-opening과 겹치지 않음');
check(coreScopes.scopes.every((s) => s.audience === 'asset-service') && deepEqual(coreScopes.audiences, openingScopes.audiences), 'audience는 asset-service 하나(asset-opening과 같음)');

// 3. 경로 계층과 scope 종류: /me=user, /admin=admin, /internal=service(허용 클라이언트 없음).
const scopeByName = new Map(coreScopes.scopes.map((s) => [s.name, s]));
const expectedKind = (p) => (p.startsWith('/api/v1/me/') ? 'user' : p.startsWith('/api/v1/admin/') ? 'admin' : p.startsWith('/api/v1/internal/') ? 'service' : null);
for (const { path: p, method, op } of coreOps) {
  const names = (op.security || []).flatMap((r) => Object.values(r).flat());
  const kind = expectedKind(p);
  check(kind && names.length > 0 && names.every((n) => scopeByName.get(n)?.kind === kind), `${method.toUpperCase()} ${p}: scope 종류 ${kind}`);
  if (kind === 'service') check(names.every((n) => deepEqual(scopeByName.get(n).clients, [])), `${method.toUpperCase()} ${p}: 서비스 scope 허용 클라이언트 없음(D-V41-98)`);
}
check(coreScopes.scopes.filter((s) => s.kind === 'user').every((s) => !/wallet|grant/.test(s.name)), '사용자 scope로 지갑·발급을 호출할 수 없음');

// 4. 쓰기 명령: admin·internal POST는 Idempotency-Key 필수, flag 기본 OFF, flag OFF 오류 코드 노출.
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
    check(flags.length > 0 && flags.every((f) => f.default === false), `${where}: feature flag 기본 OFF`);
    check(problemCodes(core, op, '409').includes('ASSET_FEATURE_DISABLED'), `${where}: flag OFF는 409 ASSET_FEATURE_DISABLED`);
  }
  if (privileged && method === 'post') {
    check(params.some((x) => x.$ref === '#/components/parameters/IdempotencyKey'), `${where}: Idempotency-Key 필수`);
    check(Boolean(op.responses['422']) && problemCodes(core, op, '409').includes('IDEMPOTENCY_REQUEST_IN_PROGRESS'), `${where}: 422 키 불일치와 409 처리 중 구분`);
    // 멱등 결과는 (호출 주체, operation, 키)에 귀속한다. 다른 호출 주체의 같은 키는 별개 요청이고, 같은 주체라도 operation이 다르면 독립이다.
    const caller = p.startsWith('/api/v1/internal/') ? 'client_id' : 'actor';
    check(deepEqual(op['x-idempotency-scope'], [caller, 'operation', 'Idempotency-Key']), `${where}: 멱등 귀속 범위 ${caller} × operation × 키`);
  }
  if (p.startsWith('/api/v1/me/')) check(flags.length === 0, `${where}: 사용자 경로는 flag 없이 포함(D-V41-102·103)`);
}
check(coreOps.filter((o) => o.path.startsWith('/api/v1/me/inventory') && !o.path.endsWith('/lock')).every((o) => o.method === 'get'), '인벤토리 조회는 GET만(D-V41-103)');
const lockItem = core.paths['/api/v1/me/inventory/{itemId}/lock'];
check(Boolean(lockItem?.post && lockItem?.delete), 'User Lock POST·DELETE 포함(D-V41-102)');

// 5. 지갑: 차감 부족 오류, 가용·예약 분리, 음수 금지, 임시 재화 ID, 미결 표시.
const debit = core.paths['/api/v1/internal/wallets/debits'].post;
check(problemCodes(core, debit, '409').includes('ASSET_INSUFFICIENT_BALANCE'), '차감 부족은 409 ASSET_INSUFFICIENT_BALANCE');
const S = core.components.schemas;
check(S.WalletBalance.required.includes('available') && S.WalletBalance.required.includes('reserved'), '잔액은 available·reserved 분리');
check(S.BalanceAmount.minimum === 0 && S.CurrencyAmount.minimum === 1, '잔액 음수 금지·금액 1 이상');
const cur = new RegExp(S.CurrencyId.pattern, 'u');
check(cur.test('tmp-currency-a') && !cur.test('point') && !cur.test('P') && !cur.test('tmp-'), '재화 ID는 tmp- 임시 식별자만 허용');
for (const id of ['issueWalletCurrency', 'debitWalletCurrency']) {
  const op = coreOps.find((o) => o.op.operationId === id).op;
  check(['Q-26', 'Q-36'].every((q) => op['x-pending-decision']?.includes(q)), `${id}: Q-26·Q-36 미결 표시`);
}
for (const n of ['WalletIssueRequest', 'WalletDebitRequest']) check(S[n].required.includes('reasonCode') && S[n].required.includes('causeRef'), `${n}: 사유 코드·원인 참조 필수`);
check(S.ItemGrantRequest.required.includes('reasonCode'), '관리자 발급 사유 코드 필수(D-V41-99)');

// 6. 개체형만(Stack 제외), 예약 만료 없음, 보상 202.
const text = JSON.stringify(core.components.schemas);
check(S.InventoryItem.properties.instanceType.const === 'INSTANCE' && !/"quantity"/.test(text), 'Stack 없음: 개체형만, quantity 필드 없음(D-V41-102)');
// expiresAt은 "null 또는 date-time"으로 선언해 Q-36 확정 때 스키마를 넓히지 않는다. 1차 값은 항상 null이다.
const exp = S.ItemReservationView.properties.expiresAt;
check(Array.isArray(exp.oneOf) && exp.oneOf.length === 2 && exp.oneOf.some((x) => x.type === 'null') && exp.oneOf.some((x) => x.$ref === '#/components/schemas/Instant'), '예약 만료 스키마는 null 또는 Instant(D-V41-100)');
const expValues = [];
const walk = (o) => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'expiresAt') expValues.push(v); walk(v); } };
for (const { op } of coreOps) for (const r of Object.values(op.responses)) for (const c of Object.values(r.content || {})) walk(Object.values(c.examples || {}).map((e) => e.value));
check(expValues.length > 0 && expValues.every((v) => v === null), '1차 예시의 예약 만료는 모두 null');
const comp = opening.paths['/api/v1/opening-reservations/{reservationId}/compensate'].post;
check(comp.responses['202'] && deref(opening, comp.responses['202'].content['application/json'].schema).properties.result.const === 'APPROVAL_PENDING', 'asset-opening 보상에 202 APPROVAL_PENDING 존재(D-V41-101 근거)');

// 7. 오류 코드 문서 ↔ OpenAPI.
const ownTable = errorDoc.split('\n## ')[0]; // 첫 표만. 아래 '기존 개설권 계약' 표는 asset-opening 코드다.
const docCodes = new Set([...ownTable.matchAll(/^\| `([A-Z][A-Z0-9_]+)` \|/gm)].map((m) => m[1]));
const apiCodes = new Set(coreOps.flatMap(({ op }) => Object.keys(op.responses).flatMap((c) => problemCodes(core, op, c))));
for (const c of apiCodes) check(docCodes.has(c), `ERROR_CODES.md에 ${c}`);
for (const c of docCodes) check(apiCodes.has(c), `OpenAPI 응답에 ${c}`);
const examples = coreOps.flatMap(({ op }) => Object.values(op.responses).filter((r) => !r.$ref).flatMap((r) => Object.values(r.content?.['application/problem+json']?.examples || {})));
check(examples.length > 0 && examples.every((e) => e.value.type === `urn:team-jegl:problem:${e.value.code.toLowerCase().replaceAll('_', '-')}` && e.value.title === e.value.code), '경로별 Problem 예시 type·title이 code와 일치');

console.log(`\n합계: PASS ${pass} / FAIL ${fail}`);
process.exitCode = fail ? 1 : 0;
