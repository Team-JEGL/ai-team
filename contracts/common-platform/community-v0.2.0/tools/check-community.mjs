#!/usr/bin/env node
// community 계약 보조 검사 (community-v0.2.0). T-0 검증기(v0.1.0-draft/tools/validate-contracts.mjs)가 보지 않는 항목만 검사한다.
// community-v0.1.0/tools/check-community.mjs 를 바탕으로 A~C·E·F·G 를 v0.2.0 에 맞게 고치고 K(C0 결정 D-V41-92~97)를 더했다.
//
//   node tools/check-community.mjs [communityDir] --e1 <e1-v0.1.0 폴더> --platform-common <common-contracts 스키마 폴더> --yaml <yaml dist/index.js>
//
// --platform-common: platform-common main c51cb9c(봉투 1.5.0 추가 커밋)의 common-contracts/src/main/resources/schemas 와 같은 내용의 폴더
// 검사
//   A. platform-common 정렬: T-A 1.0.0 사본 5종·봉투 1.5.0 사본·resource-publication 1.0.0 사본 == 배포본
//   B. OpenAPI 의 공통 사본(x-schema-id == T-A, x-published-schema-ref == resource-publication 1.0.0 배포본)
//   C. 이벤트 스키마의 봉투 참조(1.5.0)와 외부 참조 해석
//   D. #11 social 그룹 계약 대응 100%: 그룹 operation·이벤트·상태 값·오류 코드·scope, GROUP·group 호환
//   E. scopes.yaml: e1 항목 보존(허용 차이는 D-V41-95 한 가지), community scope 규칙
//   F. 결정 참조: x-pending-decision·x-decision ID 정의, AC5 미결 정책 4종 예약, 미결 값 자리에 enum 없음
//   G. 공통 공개 계약: Q-04 매핑(D-V41-09) 예시, e1 user enum 무변경
//   H. V4.1 §5 대응: CommunitySpace 필드·유형·상태, 구성 요소 스키마, 개설권 흐름 구조
//   I. CONTRACT_TESTS.md: V4.1 §13 첫 항목 대상 전부, 참조한 operation·이벤트 존재
//   J. 노출 근거·판정 순서(ACCESS_DECISION.md), C1-P01·C1-P02 확정 전 동작이 결과를 고르지 않음, #11 초대 없는 가입 신청 유지
//   K. C0 결정: Q-08 확정값(역할·joinPolicy·memberLimit), 역할→권한(D-V41-93), 1차 범위(D-V41-92), 차단 확인(D-V41-94·95), 초대 만료(D-V41-96)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null; };
const e1Dir = opt('--e1');
const pcDir = opt('--platform-common');
const yamlPath = opt('--yaml');
const ROOT = path.resolve(args[0] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
if (!e1Dir || !pcDir) { console.error('--e1 와 --platform-common 이 필요하다'); process.exit(2); }
const YAML = yamlPath ? await import(pathToFileURL(yamlPath).href) : await import('yaml');

let pass = 0, fail = 0;
const ok = (m) => { pass++; console.log(`PASS  ${m}`); };
const bad = (m) => { fail++; console.log(`FAIL  ${m}`); };
const check = (cond, m, why = '') => (cond ? ok(m) : bad(why ? `${m}: ${why}` : m));
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const readYaml = (p) => YAML.parse(fs.readFileSync(p, 'utf8'), { uniqueKeys: true });
const deepEqual = (a, b) => {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => deepEqual(a[k], b[k]));
};
const omit = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
const pointerGet = (doc, ptr) => ptr.replace(/^#?\//, '').split('/').filter(Boolean).map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~')).reduce((c, p) => (c == null ? c : c[p]), doc);
const METHODS = ['get', 'put', 'post', 'delete', 'patch'];
const ops = (doc) => Object.entries(doc.paths || {}).flatMap(([p, item]) => METHODS.filter((m) => item[m]).map((m) => ({ path: p, method: m, op: item[m], item })));

const files = walk(ROOT);
const oasFile = path.join(ROOT, 'community-service', 'openapi', 'community-service.openapi.yaml');
const oas = readYaml(oasFile);
const S = oas.components.schemas;
const cOps = ops(oas);
const eventFiles = files.filter((f) => f.endsWith('.schema.json') && f.includes(`${path.sep}events${path.sep}`));
const events = eventFiles.map((f) => [f, readJson(f)]);
const pcSchemaDir = path.join(ROOT, 'platform-common', 'schemas');

// ---------- A. platform-common 정렬 ----------
const TA = ['cloudevent-envelope', 'problem-details', 'principal-ref', 'resource-ref', 'participation-scope'];
const ta = {};
for (const n of TA) {
  const orig = readJson(path.join(pcDir, `${n}.schema.json`));
  ta[orig.$id] = orig;
  const mine = readJson(path.join(pcSchemaDir, `${n}.schema.json`));
  check(deepEqual(orig, mine) && orig.$id.endsWith(':1.0.0'), `A T-A 1.0.0 사본 일치 ${n}`, mine.$id);
}
const ENV_ID = 'urn:team-jegl:contracts:platform-common:schema:cloudevent-envelope:1.5.0';
const env15 = readJson(path.join(pcSchemaDir, 'cloudevent-envelope-1.5.0.schema.json'));
check(env15.$id === ENV_ID && deepEqual(env15, readJson(path.join(pcDir, 'cloudevent-envelope-1.5.0.schema.json'))), 'A 봉투 1.5.0 사본 == platform-common 배포본(c51cb9c)');
ta[env15.$id] = env15;
{
  const alts = (p) => new Set(p.match(/^\^\/?\(([^)]+)\)/)[1].split('|'));
  check(alts(env15.properties.source.pattern).has('community') && alts(env15.properties.type.pattern).has('community'), 'A 봉투 1.5.0 이 source /community-service·type community.* 를 받음(회귀 확인)');
}
check(!files.some((f) => /proposed|cloudevent-envelope-1\.[0-4]\.0/.test(rel(f))), 'A 제안 사본·이전 봉투 사본 없음(배포본 기준으로 정리, D-V41-97)', files.filter((f) => /proposed|cloudevent-envelope-1\.[0-4]\.0/.test(rel(f))).map(rel).join(','));
const pub = readJson(path.join(pcSchemaDir, 'resource-publication-1.0.0.schema.json'));
check(pub.$id === 'urn:team-jegl:contracts:platform-common:schema:resource-publication:1.0.0' && deepEqual(pub, readJson(path.join(pcDir, 'resource-publication-1.0.0.schema.json'))),
  'A 공통 공개 계약 resource-publication 1.0.0 사본 == platform-common 배포본');

// ---------- B. OpenAPI 공통 사본 ----------
const published = { [pub.$id]: pub };
const normRefs = (n) => JSON.parse(JSON.stringify(n)
  .replaceAll('"#/components/schemas/ResourceRef"', '"urn:team-jegl:contracts:platform-common:schema:resource-ref:1.0.0"')
  .replaceAll('"#/components/schemas/PrincipalRef"', '"urn:team-jegl:contracts:platform-common:schema:principal-ref:1.0.0"')
  .replaceAll('"#/components/schemas/Uuid7"', '"#/$defs/uuidV7"'));
for (const [k, s] of Object.entries(S)) {
  if (s['x-schema-id']) {
    const orig = ta[s['x-schema-id']];
    check(!!orig && deepEqual(omit(s, ['x-schema-id']), omit(orig, ['$schema', '$id', 'title'])), `B components.schemas.${k} == ${s['x-schema-id']}`);
  }
  if (s['x-published-schema-ref']) {
    const [id, frag] = s['x-published-schema-ref'].split('#');
    const target = published[id] && pointerGet(published[id], frag);
    check(!!target && deepEqual(normRefs(omit(s, ['x-published-schema-ref', 'description'])), omit(target, ['description'])), `B components.schemas.${k} == 배포본 ${s['x-published-schema-ref'].split(':').pop()}`);
  }
}

// ---------- C. 봉투 참조 ----------
const refsOf = (n, out = []) => { if (Array.isArray(n)) n.forEach((x) => refsOf(x, out)); else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) k === '$ref' ? out.push(v) : refsOf(v, out); return out; };
const known = new Set([...Object.keys(ta), ...Object.keys(published)]);
for (const [f, s] of events) {
  check(s.allOf?.[0]?.$ref === ENV_ID, `C ${rel(f)} 봉투 참조 1.5.0(배포본)`, s.allOf?.[0]?.$ref);
  const ext = refsOf(s).filter((r) => r.startsWith('urn:'));
  check(ext.every((r) => known.has(r.split('#')[0])), `C ${rel(f)} 외부 참조가 T-A·배포본 스키마로 해석됨`);
}

// ---------- D. #11 social 그룹 계약 대응 ----------
const e1Social = readYaml(path.join(e1Dir, 'social-service', 'openapi', 'social-service.openapi.yaml'));
const groupOps = ops(e1Social).filter((o) => /\/groups|\/invitations/.test(o.path)).map((o) => o.op.operationId);
const superseded = new Map();
for (const { op } of cOps) for (const s of op['x-supersedes'] || []) superseded.set(s, op.operationId);
check(groupOps.length === 18, 'D #11 그룹 operation 18개 식별', groupOps.length);
for (const id of groupOps) check(superseded.has(`social-service#${id}`), `D #11 ${id} → community ${superseded.get(`social-service#${id}`) || '(없음)'}`);
const allE1Ops = new Set(ops(e1Social).map((o) => o.op.operationId));
check([...superseded.keys()].every((s) => s.startsWith('social-service#') && allE1Ops.has(s.split('#')[1]) && groupOps.includes(s.split('#')[1])), 'D x-supersedes 가 실제 #11 그룹 operation 만 가리킴(오타·relationship 오대응 없음)');
// #11 tracks the original v1 mappings. E1-D09 v2 is checked in check-e1.mjs.
const e1GroupEvents = walk(path.join(e1Dir, 'social-service', 'events', 'schemas'))
  .map((f) => readJson(f).properties.type.const)
  .filter((type) => type.startsWith('social.group.') && type.endsWith('.v1'));
const evSup = new Map();
for (const [, s] of events) for (const t of s['x-supersedes'] || []) evSup.set(t, s.properties.type.const);
check(e1GroupEvents.length === 5, 'D #11 social.group.events v1 5종 식별', e1GroupEvents.length);
for (const t of e1GroupEvents) check(evSup.has(t), `D #11 이벤트 ${t} → ${evSup.get(t) || '(없음)'}`);
const eS = e1Social.components.schemas;
const sup = (a, b) => a.every((x) => b.includes(x));
check(sup(eS.JoinedVia.enum, S.JoinedVia.enum), 'D 가입 경로(JoinedVia) 값 보존');
check(sup(eS.JoinRequestStatus.enum, S.JoinRequestStatus.enum), 'D 가입 신청 상태 값 보존');
check(sup(eS.InvitationStatus.enum, S.InvitationStatus.enum), 'D 초대 상태 값 보존');
check(sup(Object.keys(eS.Membership.properties).filter((k) => k !== 'groupId'), Object.keys(S.Membership.properties)) && 'spaceId' in S.Membership.properties, 'D Membership 필드 보존(groupId → spaceId)');
check(sup(Object.keys(eS.Invitation.properties).filter((k) => !['groupId', 'kind'].includes(k)), Object.keys(S.Invitation.properties)), 'D Invitation 필드 보존(groupId → spaceId, kind 값 변경)');
check(sup(Object.keys(eS.JoinRequest.properties).filter((k) => k !== 'groupId'), Object.keys(S.JoinRequest.properties)), 'D JoinRequest 필드 보존(groupId → spaceId)');
check(['joinPolicy', 'memberLimit'].every((k) => k in S.SpacePolicy.properties && k in S.SpacePolicyInput.properties), 'D Group.joinPolicy·memberLimit → SpacePolicy(·초기 정책)');
{
  const ac = S.ActorContext;
  check(ac.if?.properties?.principal?.properties?.type?.const === 'GROUP' && ac.then?.required?.includes('authority') && 'spaceId' in ac.properties.authority.oneOf[1].properties,
    'D 그룹 명의 실행자 기록: ActorContext principal GROUP → authority{spaceId, role} 필수');
}
check(S.PrincipalRef.properties.type.enum.includes('GROUP') && ta['urn:team-jegl:contracts:platform-common:schema:principal-ref:1.0.0'].properties.type.enum.includes('GROUP'), 'D PrincipalRef GROUP 유지(T-A 1.0.0 무변경)');
{
  const branches = S.SpaceRef.allOf[1].anyOf;
  const accepts = (ns, t) => branches.some((b) => b.properties.namespace.const === ns && [].concat(b.properties.type.const ?? b.properties.type.enum).includes(t));
  check(accepts('community', 'group') && accepts('social', 'group') && accepts('community', 'space') && !accepts('social', 'space'), 'D ResourceRef type=group 수용(namespace community·social), social/space 는 거부');
}
check(/그룹 ID/.test(oas.components.parameters.SpaceId.description) && cOps.filter((o) => o.path.includes('{spaceId}')).every((o) => (o.item.parameters || []).some((p) => p.$ref === '#/components/parameters/SpaceId')), 'D 모든 {spaceId} 경로가 그룹 ID 호환 파라미터(SpaceId) 사용');
{
  const readme = fs.readFileSync(path.join(e1Dir, 'README.md'), 'utf8');
  const codes = [...new Set([...readme.matchAll(/`(SOCIAL_(GROUP|INVITATION)_[A-Z_]+)`/g)].map((m) => m[1]))];
  const trace = fs.readFileSync(path.join(ROOT, 'TRACEABILITY.md'), 'utf8');
  check(codes.length >= 7, 'D #11 그룹 오류 코드 식별', codes.length);
  for (const c of codes) { const m = trace.match(new RegExp(`\`${c}\`[^\\n]*\`(COMMUNITY_[A-Z_]+)\``)); check(!!m, `D 오류 코드 ${c} → ${m ? m[1] : '(대응 없음)'}`); }
  for (const s of ['social.group:read', 'social.group:write', 'social.membership:read']) check(new RegExp(`\`${s.replace('.', '\\.')}\`[^\\n]*\`community\\.`).test(trace), `D scope ${s} → community scope 대응표`);
}

// ---------- E. scopes ----------
const e1Scopes = readYaml(path.join(e1Dir, 'auth-service', 'scopes.yaml'));
const cScopes = readYaml(path.join(ROOT, 'auth-service', 'scopes.yaml'));
// D-V41-95: e1 과 다른 곳은 svc-community-service 클라이언트 추가와 social.relationship.internal:read 허용 클라이언트 추가 한 가지뿐이다
const SOCIAL_LOOKUP = 'social.relationship.internal:read', CC = 'svc-community-service';
for (const s of e1Scopes.scopes) {
  const mine = cScopes.scopes.find((x) => x.name === s.name);
  const expected = s.name === SOCIAL_LOOKUP ? { ...s, clients: [...s.clients, CC] } : s;
  check(deepEqual(expected, mine), `E scope ${s.name} 보존${s.name === SOCIAL_LOOKUP ? `(허용 클라이언트 + ${CC}, D-V41-95)` : ''}`);
}
{
  const extra = cScopes.clients.filter((c) => !e1Scopes.clients.some((e) => deepEqual(e, c)));
  check(e1Scopes.audiences.every((a) => cScopes.audiences.includes(a)) && cScopes.audiences.includes('community-service') && e1Scopes.clients.every((c) => cScopes.clients.some((x) => deepEqual(x, c)))
    && extra.length === 1 && extra[0].clientId === CC && deepEqual(extra[0].grantTypes, ['client_credentials']), `E audiences 상위집합(+community-service)·clients = e1 + ${CC}(client_credentials)`, extra.map((c) => c.clientId).join(','));
  const granted = cScopes.scopes.filter((s) => (s.clients || []).includes(CC)).map((s) => s.name);
  check(deepEqual(granted, [SOCIAL_LOOKUP]), `E ${CC} 는 ${SOCIAL_LOOKUP} 만 받음(community scope 없음, 최소 권한)`, granted.join(','));
}
const cNew = cScopes.scopes.filter((s) => s.name.startsWith('community.'));
check(cNew.every((s) => s.audience === 'community-service' && typeof s.description === 'string' && s.description.length > 20), 'E community scope 는 audience community-service, 설명 온전(YAML flow 쉼표 잘림 없음)');
check(cNew.filter((s) => s.kind === 'service').every((s) => Array.isArray(s.clients) && s.clients.length === 0), 'E community 서비스 scope 허용 클라이언트 없음(소비 Phase 에서 등록)');
check(cNew.some((s) => s.name === 'community.space:admin' && s.kind === 'admin' && /D-B16 확정 대기/.test(s.description) && /HUMAN\+ADMIN\+MFA/.test(s.description)), 'E 플랫폼 관리자 scope 는 kind admin, 발급 조건 HUMAN+ADMIN+MFA 가정·D-B16 확정 대기 표시(CD6)');
{
  const used = new Set(cOps.flatMap((o) => (o.op.security || oas.security).flatMap((r) => Object.values(r).flat())));
  check(cNew.every((s) => used.has(s.name)), 'E community scope 가 모두 operation 에서 쓰임', cNew.filter((s) => !used.has(s.name)).map((s) => s.name));
  const admin = cOps.filter((o) => (o.op.security || []).some((r) => (r.platformOidc || []).includes('community.space:admin')));
  check(admin.length === 1 && admin[0].path.startsWith('/api/v1/admin/') && admin[0].op.security.length === 1, 'E admin scope 는 /admin 경로 1개에서만, 다른 scope 와 대안(OR) 없이');
  check(cOps.filter((o) => !o.path.startsWith('/api/v1/admin/')).every((o) => !(o.op.security || []).some((r) => (r.platformOidc || []).includes('community.space:admin'))), 'E 일반 operation 에 admin scope 대안 없음(플랫폼·공간 관리자 권한 격리)');
}

// ---------- F. 결정 참조 ----------
const md = fs.readFileSync(path.join(ROOT, 'DECISIONS_PENDING.md'), 'utf8');
const defined = new Set([...md.matchAll(/^\|\s*([A-Z][A-Z0-9]*(?:-[A-Z]?\d+)+)\s*\|/gm)].map((m) => m[1]));
const used = new Map();
const collect = (n, f) => { if (Array.isArray(n)) n.forEach((x) => collect(x, f)); else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) { if (k === 'x-pending-decision' || k === 'x-decision') [].concat(v).forEach((id) => used.set(id, (used.get(id) || new Set()).add(rel(f)))); collect(v, f); } };
for (const f of files) if (/\.(json|ya?ml)$/.test(f) && !f.includes(`${path.sep}examples${path.sep}`)) collect(f.endsWith('.json') ? readJson(f) : readYaml(f), f);
for (const [id, where] of [...used].sort()) check(defined.has(id), `F 결정 ID ${id} 정의됨 (${where.size}개 파일에서 참조)`);
const AC5 = { 'C1-P01': '채널 직속 팀·상위 가입 규칙', 'C1-P02': '보존기간', 'C1-P03': 'Discord 동기화', 'C1-P04': '공개 기본값' };
for (const [id, label] of Object.entries(AC5)) check(used.has(id) && new RegExp(`^\\|\\s*${id}\\s*\\|[^\\n]*${label.split('·')[0]}`, 'm').test(md), `F AC5 미결 정책 ${id}(${label}) 예약·정의`);
for (const q of ['Q-08', 'Q-14', 'Q-30', 'D-B16']) check(used.has(q), `F ${q} 가 계약에서 참조됨`);
{
  // 미결 값 자리: x-pending-decision 이 붙은 정책 필드는 enum 으로 값을 확정하지 않는다(PolicyKey 패턴 또는 null)
  // joinPolicy·memberLimit 은 Q-08 확정(D-V41-17)으로 미결 자리에서 빠졌다(K 가 확정값을 검사).
  const POLICY_SLOTS = [['SpacePolicy', 'discoveryPolicy'], ['SpacePolicy', 'parentMembershipRule'], ['SpacePolicy', 'retentionPolicy'], ['ExternalBinding', 'syncPolicy']];
  const hasEnum = (n) => JSON.stringify(n).includes('"enum"');
  for (const [sch, fld] of POLICY_SLOTS) check(!hasEnum(S[sch].properties[fld]) && (S[sch].properties[fld]['x-pending-decision'] || S[sch]['x-pending-decision']), `F 미결 값 자리 ${sch}.${fld}: enum 없음·x-pending-decision`);
  // 같은 미결 필드가 입력·수정 스키마(SpacePolicyInput·SpacePolicyPatch 등)와 이벤트 스키마에 다시 나와도 enum 으로 값을 정하지 않는다
  const POLICY_FIELDS = ['discoveryPolicy', 'parentMembershipRule', 'retentionPolicy', 'syncPolicy'];
  const slotsIn = (n, where, out = []) => {
    if (Array.isArray(n)) n.forEach((x, i) => slotsIn(x, `${where}/${i}`, out));
    else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) {
      if (k === 'properties' && v && typeof v === 'object') for (const f of POLICY_FIELDS) if (v[f]) out.push([`${where}.${f}`, v[f]]);
      slotsIn(v, `${where}/${k}`, out);
    }
    return out;
  };
  const allSlots = [...slotsIn(S, 'OpenAPI'), ...events.flatMap(([f, ev]) => slotsIn(ev, path.basename(f)))];
  const enumSlots = allSlots.filter(([, v]) => hasEnum(v)).map(([w]) => w);
  check(allSlots.length >= 8 && enumSlots.length === 0, `F 미결 정책 필드 전체(${allSlots.length}곳: OpenAPI 입력·수정·응답, 이벤트) enum 없음`, enumSlots.join(', '));
  const evPolicyKeys = events.map(([, ev]) => ev.$defs?.policyKey).filter(Boolean);
  check(!hasEnum(S.PolicyKey) && evPolicyKeys.every((k) => !hasEnum(k)), `F PolicyKey 자리(OpenAPI 1, 이벤트 ${evPolicyKeys.length}) enum 없음`);
  const dp = S.SpacePolicy.properties.defaultPublication;
  check(dp.oneOf.some((b) => b.type === 'null') && dp['x-pending-decision'].includes('C1-P04'), 'F 기본 공개값(defaultPublication): null 허용·C1-P04, 값 미확정');
}

// ---------- G. 공통 공개 계약·Q-04 매핑 ----------
const e1User = readYaml(path.join(e1Dir, 'user-service', 'openapi', 'user-service.openapi.yaml'));
check(deepEqual(e1User.components.schemas.Visibility.enum, ['PUBLIC', 'FOLLOWERS', 'PRIVATE']), 'G e1 user Visibility enum(Q-04) 무변경');
check(deepEqual(pub.$defs.visibility.enum, ['PUBLIC', 'PRIVATE', 'RESTRICTED']) && deepEqual(pub.$defs.audienceScopeRef.properties.kind.enum, ['GLOBAL', 'CHANNEL', 'CREW', 'TEAM', 'SELF', 'FOLLOWERS', 'CUSTOM']), 'G V4.1 §5 visibility 3종·audience 7종');
check(['ownerRef', 'homeSpaceRef', 'visibility', 'audienceScopeRef', 'policyVersion'].every((k) => k in pub.properties), 'G 공통 공개 필드 5종(ownerRef·homeSpaceRef·visibility·audienceScopeRef·policyVersion)');
const MAP = { PUBLIC: ['PUBLIC', 'GLOBAL'], FOLLOWERS: ['RESTRICTED', 'FOLLOWERS'], PRIVATE: ['PRIVATE', 'SELF'] };
const pubEx = path.join(ROOT, 'platform-common', 'examples', 'resource-publication-1.0.0');
for (const [q, [v, k]] of Object.entries(MAP)) {
  const f = fs.readdirSync(pubEx).find((n) => n.startsWith(`valid-q04-${q.toLowerCase()}-`));
  const e = f && readJson(path.join(pubEx, f));
  check(!!e && e.visibility === v && e.audienceScopeRef.kind === k, `G Q-04 ${q} → ${v}+${k} 예시(${f})`);
  check(e1User.components.schemas.Visibility.enum.includes(q), `G Q-04 값 ${q} 가 e1 user 계약에 있음`);
}
{
  const pcc = fs.readFileSync(path.join(ROOT, 'PLATFORM_COMMON_CHANGES.md'), 'utf8');
  check(Object.entries(MAP).every(([q, [v, k]]) => new RegExp(`\\|\\s*\`?${q}\`?\\s*\\|[^\\n]*${v}[^\\n]*${k}`).test(pcc)), 'G PLATFORM_COMMON_CHANGES 에 Q-04 매핑표(C-06a)');
}

// ---------- H. V4.1 §5 대응 ----------
const settledSchema = () => events.find(([, sch]) => sch.properties.type.const === 'community.space.opening-settled.v1')?.[1];
check(deepEqual(S.SpaceType.enum, ['GLOBAL', 'CHANNEL', 'CREW', 'TEAM']), 'H CommunitySpace.type = GLOBAL·CHANNEL·CREW·TEAM');
check(deepEqual(S.SpaceStatus.enum, ['DRAFT', 'SCHEDULED', 'ACTIVE', 'CLOSED', 'ARCHIVED']), 'H status = DRAFT·SCHEDULED·ACTIVE·CLOSED·ARCHIVED');
check(['type', 'parentId', 'rootChannelId', 'ownerRef', 'status', 'policyVersion'].every((k) => S.CommunitySpace.required.includes(k)), 'H CommunitySpace 필수 필드(type·parentId·rootChannelId·ownerRef·status·policyVersion)');
for (const k of ['Membership', 'SpaceRole', 'PermissionKey', 'SpacePolicy', 'ExternalBinding']) check(!!S[k], `H 구성 요소 스키마 ${k}`);
{
  const open = cOps.find((o) => o.op.operationId === 'requestSpaceOpening');
  check(!!open && (open.op.parameters || []).some((p) => p.$ref === '#/components/parameters/IdempotencyKey') && oas.components.parameters.IdempotencyKey.required === true, 'H 개설 요청 Idempotency-Key 필수(같은 요청 재처리 안전)');
  check(['ASSET_RESERVED', 'SPACE_DRAFTED', 'ASSET_CONFIRMED', 'COMPLETED', 'FAILED'].every((s) => S.OpeningStatus.enum.includes(s)), 'H 개설 상태: Asset 예약 → 생성 대기 → Asset 확정 → 완료/실패');
  check(['RELEASED', 'COMPENSATED', 'CONFIRMED'].every((s) => S.AssetOutcome.enum.includes(s)), 'H 실패 시 예약 해제(RELEASED)·보상(COMPENSATED) 결과 표현');
  check(deepEqual(S.OpeningMethod.enum, ['PERMISSION', 'ENTITLEMENT_ITEM', 'AI_EVENT']), 'H 개설 경로 3종(권한 유저·권한 아이템·승인된 AI 이벤트)');
  check(['RELEASING', 'COMPENSATING'].every((s) => S.OpeningStatus.enum.includes(s)), 'H 개설 실패 정산: 해제·보상 확인 대기 상태(RELEASING·COMPENSATING)');
  {
    // OPENING_FLOW 1.1 상태별 필드 조합 표(O1~O14) ↔ SpaceOpening·opening-settled.v1 의 oneOf 분기 구조 대조.
    // 의미 수준 전수 대입(Draft 2020-12)은 tools/check-opening-matrix.py 가 한다.
    const flow = fs.readFileSync(path.join(ROOT, 'OPENING_FLOW.md'), 'utf8');
    const rowsM = flow.split('\n').filter((l) => /^\|\s*O\d+\s*\|/.test(l)).map((l) => {
      const c = l.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
      return { id: c[0], method: c[1].split('·'), status: c[2].split('·'), outcome: c[3], rid: c[4], settled: c[5], basis: c[6], failure: c[7] };
    });
    check(deepEqual(rowsM.map((r) => r.id), Array.from({ length: 14 }, (_, k) => `O${k + 1}`)), 'H 개설 상태별 필드 조합 표 O1~O14(OPENING_FLOW 1.1)');
    const vals = (sch) => (sch?.const !== undefined ? [sch.const] : sch?.enum ?? null);
    const spec = (sch, ref) => (sch?.type === 'null' ? '금지' : sch?.$ref === ref ? '필수' : (vals(sch) || []).join('·'));
    const sameRow = (b, r, statusKey, uuidRef, instRef) => !!b && deepEqual(vals(b.properties.method), r.method) && deepEqual(vals(b.properties[statusKey]), r.status)
      && deepEqual(vals(b.properties.assetOutcome), [r.outcome]) && spec(b.properties.assetReservationId, uuidRef) === r.rid
      && (instRef === null || spec(b.properties.settledAt, instRef) === r.settled)
      && spec(b.properties.notReservedBasis, null) === r.basis && spec(b.properties.failureCode, null) === r.failure;
    const so = S.SpaceOpening.oneOf || [];
    const soBad = rowsM.filter((r) => !sameRow(so.find((b) => b.title === r.id), r, 'status', '#/components/schemas/Uuid7', '#/components/schemas/Instant')).map((r) => r.id);
    check(so.length === rowsM.length && soBad.length === 0, 'H SpaceOpening oneOf 분기가 표의 행과 1:1·값 일치(상태·결과·예약 ID·settledAt·근거·실패 코드)', soBad.join(','));
    check(!(S.SpaceOpening.allOf || []).some((c) => ['status', 'assetOutcome', 'settledAt', 'notReservedBasis', 'failureCode', 'assetReservationId'].some((k) => c.if?.properties?.[k] || c.then?.properties?.[k])), 'H SpaceOpening allOf 에 표 밖 상태·결과 규칙 없음(조합은 oneOf 행으로만)');
    const evd = settledSchema()?.$defs?.data;
    const term = rowsM.filter((r) => r.status.some((x) => x === 'COMPLETED' || x === 'FAILED'));
    const evBad = term.filter((r) => !sameRow((evd?.oneOf || []).find((b) => b.title === r.id), r, 'outcome', '#/$defs/uuidV7', null)).map((r) => r.id);
    check(!!evd && (evd.oneOf || []).length === term.length && evBad.length === 0 && term.every((r) => r.settled === '필수'), 'H opening-settled.v1 oneOf 분기가 표의 종결 행(O2·O3·O10~O14)과 1:1·값 일치', evBad.join(','));
    const by = (pred) => rowsM.filter(pred);
    check(by((r) => r.outcome === 'NOT_RESERVED').every((r) => deepEqual(r.status, ['FAILED']) && r.rid === '금지' && r.basis !== '금지'), 'H NOT_RESERVED 는 FAILED 에서만, 예약 ID 금지·근거 필수');
    check(by((r) => r.status.includes('ASSET_RESERVED') || r.status.includes('ASSET_CONFIRMED')).every((r) => r.method.length === 1 && r.method[0] === 'ENTITLEMENT_ITEM' && ['RESERVED', 'CONFIRMED'].includes(r.outcome) && r.rid === '필수' && (r.status.includes('ASSET_CONFIRMED') ? r.outcome === 'CONFIRMED' : r.outcome === 'RESERVED')), 'H ASSET_RESERVED 는 RESERVED+예약 ID, ASSET_CONFIRMED 는 CONFIRMED+예약 ID');
    check(by((r) => r.outcome === 'UNKNOWN').every((r) => r.status.every((x) => ['REQUESTED', 'RELEASING'].includes(x)) && r.rid === '금지' && r.settled === '금지'), 'H UNKNOWN 은 REQUESTED·RELEASING 에서만, 예약 ID·settledAt 없음');
    check(rowsM.every((r) => (r.settled === '필수') === r.status.every((x) => ['COMPLETED', 'FAILED'].includes(x))) && by((r) => r.status.includes('FAILED')).every((r) => r.outcome !== 'CONFIRMED'), 'H settledAt 은 종결(COMPLETED·FAILED)에만, FAILED 에 CONFIRMED(소모) 없음');
    check(by((r) => ['RELEASING', 'COMPENSATING'].some((x) => r.status.includes(x))).every((r) => r.settled === '금지' && r.failure !== '금지'), 'H RELEASING·COMPENSATING 은 비종결(settledAt 없음, 실패 사유만)');
    check(deepEqual(S.NotReservedBasis?.enum, ['RESERVE_REJECTED', 'RESERVATION_FENCED']) && S.SpaceOpening.required.includes('notReservedBasis') && evd?.required?.includes('notReservedBasis') && !evd.properties.assetOutcome.enum.includes('UNKNOWN') && S.AssetOutcome.enum.includes('UNKNOWN'), 'H AssetOutcome UNKNOWN·NotReservedBasis 2종, 이벤트에 UNKNOWN 없음');
    check(/확인한 뒤에만/.test(open.op.description) && /결과를 추정하지 않는다/.test(open.op.description), 'H 개설 설명: 확인 후 종결, 결과 미확인 시 추정 금지·재시도');
    check(/예약 키 차단\(fence\)/.test(flow) && /지연·재전송/.test(flow) && /단순 조회 API의 "없음"은 이 보장이 아니다/.test(flow) && /예약 키 단일 성립/.test(flow), 'H Asset 의존 계약: 예약 키 단일 성립·차단(지연 요청 불성립), 단순 조회 없음은 근거 아님');
    check(/단순 예약 조회의 "없음"/.test(open.op.description) && /RESERVATION_FENCED/.test(open.op.description), 'H 개설 설명: NOT_RESERVED 근거 두 가지, 단순 조회·시간 초과 제외');
  }
  const sc = events.find(([, s]) => s.properties.type.const === 'community.space.status-changed.v1')?.[1];
  const pairs = sc.$defs.data.anyOf.map((b) => `${b.properties.fromStatus.const}>${b.properties.toStatus.const}`);
  check(!pairs.some((p) => /^(CLOSED|ARCHIVED)>(ACTIVE|SCHEDULED|DRAFT)$/.test(p)) && pairs.includes('ACTIVE>CLOSED') && pairs.includes('CLOSED>ARCHIVED'), 'H 상태 전이: 종료 후 다시 열기 없음');
}

// ---------- I. CONTRACT_TESTS ----------
const ct = fs.readFileSync(path.join(ROOT, 'CONTRACT_TESTS.md'), 'utf8');
const rows = ct.split('\n').filter((l) => /^\|\s*CT-\d+/.test(l));
check(rows.length >= 15, 'I 계약 테스트 행 15개 이상', rows.length);
const TARGETS = { 'ID 직접 조회 거부': /ID 직접 조회/, 'ALL': /ALL/, '검색': /검색/, '추천': /추천/, '첨부': /첨부/, '캐시': /캐시/, '알림': /알림/, 'AI': /AI/, '외부 연동': /외부 연동/, '권한 변경 반영': /권한 변경/, '플랫폼·채널 관리자 권한 격리': /관리자 권한 격리/ };
for (const [k, re] of Object.entries(TARGETS)) check(rows.some((r) => re.test(r)), `I V4.1 §13 대상 "${k}" 계약 테스트 있음`);
const opIds = new Set(cOps.map((o) => o.op.operationId));
const evTypes = new Set(events.map(([, s]) => s.properties.type.const));
// 마지막 열(계약 근거)의 백틱 식별자만 operation·이벤트 참조로 본다
const lastCells = rows.map((r) => r.split('|').map((c) => c.trim()).filter(Boolean).pop() || '');
const refs = lastCells.flatMap((c) => [...c.matchAll(/`([A-Za-z][A-Za-z0-9.-]*)`/g)].map((m) => m[1]));
check(lastCells.every((c) => /`/.test(c)), 'I 모든 계약 테스트 행에 계약 근거(operation·이벤트) 있음');
const unknown = [...new Set(refs)].filter((r) => !opIds.has(r) && !evTypes.has(r));
check(refs.length > 0 && unknown.length === 0, 'I CONTRACT_TESTS 가 참조한 operation·이벤트가 모두 계약에 있음', unknown.join(','));

// ---------- J. 노출 근거·판정 순서, 미결 정책 비고정 ----------
{
  const ad = fs.readFileSync(path.join(ROOT, 'ACCESS_DECISION.md'), 'utf8');
  const bases = [...ad.matchAll(/^\|\s*(E\d+)\s*\|/gm)].map((m) => m[1]);
  check(deepEqual(bases, ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7']), 'J 승인된 노출 근거 E1~E7 표', bases.join(','));
  const steps = [...ad.matchAll(/^\|\s*(\d)\s*\|[^\n]*\|\s*(?:모든 행동 )?(DENY|ALLOW) `?([A-Z_]+)`?/gm)].map((m) => `${m[2]} ${m[3]}`);
  check(deepEqual(steps, ['DENY UNDETERMINED', 'DENY SPACE_NOT_FOUND', 'DENY SPACE_INACTIVE', 'DENY NOT_MEMBER', 'DENY PERMISSION_MISSING', 'ALLOW MEMBER_PERMITTED']), 'J 판정 순서 6단계(판정 불가 → 공간 없음 → 상태 → 멤버십 → 권한 → ALLOW)', steps.join(' / '));
  const reasons = S.AccessDecision.properties.reasonCode.enum;
  check(['UNDETERMINED', 'SPACE_NOT_FOUND', 'SPACE_INACTIVE', 'NOT_MEMBER', 'PERMISSION_MISSING', 'MEMBER_PERMITTED', 'GLOBAL_DEFAULT'].every((r) => reasons.includes(r)), 'J 판정 순서의 reasonCode 가 AccessDecision 에 있음');
  const dsa = cOps.find((o) => o.op.operationId === 'decideSpaceAccess').op.description;
  check(/예외 경로가 없다/.test(dsa) && !/SPACE_VIEW`?만 현재 멤버에게 ALLOW/.test(dsa), 'J decideSpaceAccess: 예외 경로 없음, 종료 공간 멤버 읽기 예외 없음');
  // C1-P01·C1-P02 의 답을 고르는 이전 문구가 계약·문서에 남아 있지 않다
  const FIXED = [/부모 CHANNEL 현재 멤버십을 요구/, /연쇄 해제하지 않는다/, /확정 전에는 상속하지 않는다/, /현재 멤버의 읽기만/, /현재 멤버 읽기만/, /채널 직속 TEAM은 거부/, /채널 직속 TEAM은 C1-P01 확정 전 금지/];
  const texts = [['OpenAPI', fs.readFileSync(oasFile, 'utf8')], ...events.map(([f]) => [path.basename(f), fs.readFileSync(f, 'utf8')]), ...['DECISIONS_PENDING.md', 'TRACEABILITY.md', 'OPENING_FLOW.md', 'CONTRACT_TESTS.md', 'README.md'].map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')])];
  const hits = texts.flatMap(([n, t]) => FIXED.filter((re) => re.test(t)).map((re) => `${n}:${re.source}`));
  check(hits.length === 0, 'J C1-P01·C1-P02 결과를 고르는 확정 전 문구 없음', hits.join(', '));
  const open = cOps.find((o) => o.op.operationId === 'requestSpaceOpening').op;
  check((open['x-feature-flags'] || []).some((f) => f.name === 'community.nested-spaces' && f.default === false) && /COMMUNITY_POLICY_PENDING/.test(open.description), 'J C1-P01: 하위 공간 개설은 flag community.nested-spaces(기본 OFF)·409 COMMUNITY_POLICY_PENDING');
  const jr = cOps.find((o) => o.op.operationId === 'createSpaceJoinRequest').op.description;
  check(/초대 없는 가입 신청/.test(jr) && /createJoinRequest/.test(jr) && !/사실상 404/.test(jr), 'J #11 초대 없는 가입 신청(ID 기반) 유지, 발견 정책으로 막지 않음');
  const ct2 = fs.readFileSync(path.join(ROOT, 'CONTRACT_TESTS.md'), 'utf8');
  check(!/X1a|크루 `X1`\(부모 X\)/.test(ct2), 'J 계약 테스트 픽스처에 C1-P01 확정 전 존재할 수 없는 하위 공간 없음');
}

// ---------- K. C0 결정(D-V41-92~97) ----------
{
  const ROLES = ['OWNER', 'ADMIN', 'MEMBER'];
  const JOIN = ['OPEN', 'APPROVAL_REQUIRED', 'INVITATION_ONLY'];
  const opOf = (id) => cOps.find((o) => o.op.operationId === id)?.op;
  const text = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
  // K1 역할(Q-08 확정, D-V41-17)
  check(deepEqual(S.SpaceRoleKey.enum, ROLES) && !S.SpaceRoleKey['x-pending-decision'] && S.SpaceRoleKey['x-decision']?.includes('Q-08'), 'K1 SpaceRoleKey = OWNER·ADMIN·MEMBER(Q-08 확정, 미결 표시 없음)');
  const evRoles = events.map(([f, ev]) => [path.basename(f), ev.$defs?.roleKey]).filter(([, r]) => r);
  check(evRoles.length === events.length && evRoles.every(([, r]) => deepEqual(r.enum, ROLES)), `K1 이벤트 ${evRoles.length}종 roleKey = OpenAPI SpaceRoleKey`, evRoles.filter(([, r]) => !deepEqual(r.enum, ROLES)).map(([n]) => n).join(','));
  // K2 가입 방식
  check(deepEqual(S.JoinPolicy?.enum, JOIN), 'K2 JoinPolicy = OPEN·APPROVAL_REQUIRED·INVITATION_ONLY(D-V41-17)');
  check(['SpacePolicy', 'SpacePolicyInput', 'SpacePolicyPatch'].every((k) => S[k].properties.joinPolicy.$ref === '#/components/schemas/JoinPolicy' && S[k].properties.memberLimit.$ref === '#/components/schemas/MemberLimit'), 'K2 정책 조회·입력·수정 스키마가 JoinPolicy·MemberLimit 사용');
  check(S.SpacePolicyInput.required?.includes('joinPolicy') && !('default' in S.JoinPolicy), 'K2 joinPolicy 기본값 없음(개설 요청에 필수)');
  {
    const evJoin = [];
    const find = (n) => { if (Array.isArray(n)) n.forEach(find); else if (n && typeof n === 'object') { if (n.properties?.joinPolicy) evJoin.push(n.properties.joinPolicy); Object.values(n).forEach(find); } };
    events.forEach(([, ev]) => find(ev));
    check(evJoin.length > 0 && evJoin.every((j) => deepEqual(j.enum, JOIN)), `K2 이벤트 joinPolicy(${evJoin.length}곳) = JoinPolicy`);
  }
  const placeholders = files.filter((f) => /\.(json|ya?ml|md)$/.test(f) && /Q08_[A-Z_]+/.test(fs.readFileSync(f, 'utf8'))).map(rel);
  check(placeholders.length === 0, 'K2 Q08_* 자리표시자가 남지 않음', placeholders.join(','));
  // K3 인원 상한
  const ml = S.MemberLimit;
  check(deepEqual(ml?.type, ['integer', 'null']) && ml.minimum === 1 && /community\.space\.member-limit\.max/.test(ml.description) && /community\.space\.member-limit\.default/.test(ml.description), 'K3 MemberLimit: 공간별 값(null = 공간별 상한 없음), 서버 설정 최대값·기본값');
  // K4 역할→권한(D-V41-93)
  const rp = S.SpaceRoleKey['x-role-permissions'] || {};
  const PK = S.PermissionKey.enum;
  check(deepEqual(Object.keys(rp), ROLES) && Object.values(rp).flat().every((p) => PK.includes(p)), 'K4 x-role-permissions 가 세 역할을 PermissionKey 로만 정의');
  check(deepEqual([...rp.OWNER].sort(), [...PK].sort()), 'K4 OWNER = 모든 권한');
  const ADMIN = ['SPACE_VIEW', 'MEMBER_LIST', 'MEMBER_REMOVE', 'MEMBER_ROLE_CHANGE', 'JOIN_REQUEST_REVIEW', 'INVITATION_ISSUE', 'INVITATION_LIST'];
  check(deepEqual([...rp.ADMIN].sort(), [...ADMIN].sort()) && !rp.ADMIN.includes('SPACE_POLICY_UPDATE') && !rp.ADMIN.includes('SPACE_OWNERSHIP_TRANSFER'), 'K4 ADMIN = 초대·승인·내보내기·MEMBER 역할 변경(+조회), 정책 변경·OWNER 이전 없음');
  check(deepEqual([...rp.MEMBER].sort(), ['MEMBER_LIST', 'SPACE_VIEW']), 'K4 MEMBER = 조회만(SPACE_VIEW·MEMBER_LIST), 탈퇴는 권한 없이 본인');
  {
    const roles = text('ROLES.md');
    const rows = roles.split('\n').filter((l) => /^\|\s*`[A-Z_]+`\s*\|/.test(l)).map((l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
    const table = Object.fromEntries(ROLES.map((r, i) => [r, rows.filter((c) => c[i + 1] === 'O').map((c) => c[0].replace(/`/g, ''))]));
    check(rows.length === PK.length && ROLES.every((r) => deepEqual([...table[r]].sort(), [...rp[r]].sort())), 'K4 ROLES.md 권한 표 == x-role-permissions(행 = PermissionKey 전체)');
    const ex = cOps.find((o) => o.op.operationId === 'listSpaceRoles').op.responses['200'].content['application/json'].examples;
    const items = Object.values(ex)[0].value.items;
    check(items.every((it) => deepEqual([...it.permissions].sort(), [...rp[it.roleKey]].sort())) && items.length === 3, 'K4 listSpaceRoles 예시 == x-role-permissions');
    check(/현재 역할이 MEMBER인 대상/.test(S.PermissionKey.description) && /OWNER는 정확히 1명/.test(S.SpaceRoleKey.description), 'K4 ADMIN 대상 제한(MEMBER만)·OWNER 1명·이전 규칙');
  }
  const rsm = opOf('removeSpaceMember').description, cmr = opOf('changeSpaceMemberRole').description;
  check(/COMMUNITY_LAST_MANAGER/.test(rsm) && /OWNER를 이전한 뒤/.test(rsm) && /이전 OWNER는 ADMIN/.test(cmr) && /현재 MEMBER인 대상만/.test(cmr), 'K4 OWNER 탈퇴는 이전 후, 이전 시 이전 OWNER는 ADMIN, ADMIN 은 MEMBER 대상만');
  // K5 1차 범위(D-V41-92)
  const noPhase = cOps.filter((o) => ![1, 2].includes(o.op['x-phase'])).map((o) => o.op.operationId);
  check(noPhase.length === 0, `K5 operation ${cOps.length}개 모두 x-phase(1·2)`, noPhase.join(','));
  const phase2 = cOps.filter((o) => o.op['x-phase'] === 2).map((o) => o.op.operationId).sort();
  check(deepEqual(phase2, ['listChildSpaces', 'listSpaceExternalBindings']), 'K5 2차 operation = listChildSpaces·listSpaceExternalBindings', phase2.join(','));
  {
    const ph = text('PHASES.md');
    const rows = Object.fromEntries([...ph.matchAll(/^\|\s*`([A-Za-z]+)`\s*\|\s*(\d)차\s*\|/gm)].map((m) => [m[1], Number(m[2])]));
    const bad = cOps.filter((o) => rows[o.op.operationId] !== o.op['x-phase']).map((o) => o.op.operationId);
    check(Object.keys(rows).length === cOps.length && bad.length === 0, 'K5 PHASES.md operation 표 == x-phase', bad.join(','));
    const oRows = [...ph.matchAll(/^\|\s*(O\d+)\s*\|\s*(\d)차\s*\|/gm)].map((m) => [m[1], Number(m[2])]);
    check(oRows.length === 14 && oRows.every(([id, p]) => p === (['O1', 'O2', 'O3'].includes(id) ? 1 : 2)), 'K5 PHASES.md 개설 행: O1~O3 = 1차(PERMISSION), O4~O14 = 2차');
  }
  const ro = opOf('requestSpaceOpening');
  const flags = Object.fromEntries((ro['x-feature-flags'] || []).map((x) => [x.name, x.default]));
  check(['community.opening.channel', 'community.opening.entitlement-item', 'community.opening.ai-event', 'community.nested-spaces'].every((n) => flags[n] === false) && /1차에 받는 요청은 `type: CREW`, 부모 GLOBAL, `method: PERMISSION`뿐/.test(ro.description), 'K5 개설: 1차는 GLOBAL 아래 CREW·PERMISSION, CHANNEL·개설권·AI·하위 공간 flag 기본 OFF');
  check(/community\.crew\.max-open-per-user/.test(ro.description) && /COMMUNITY_SPACE_LIMIT_EXCEEDED/.test(ro.description) && /로그인 사용자 누구나/.test(ro.description), 'K5 CREW 개설: 로그인 사용자 누구나, 사용자당 개설 수 상한 설정값·409 COMMUNITY_SPACE_LIMIT_EXCEEDED');
  // K6 차단 확인(D-V41-94·95)
  const BLOCK = { createSpaceInvitation: 'COMMUNITY_INVITEE_NOT_FOUND', acceptSpaceInvitation: 'COMMUNITY_INVITATION_NOT_FOUND', approveSpaceJoinRequest: 'COMMUNITY_JOIN_REQUEST_NOT_FOUND' };
  for (const [id, code] of Object.entries(BLOCK)) {
    const op = opOf(id);
    check(op['x-decision']?.includes('D-V41-94') && new RegExp(`404 \`${code}\``).test(op.description) && /DEPENDENCY_UNAVAILABLE/.test(op.description) && op.responses['503']?.$ref === '#/components/responses/ServiceUnavailable' && op.responses['404'],
      `K6 ${id}: 차단이면 존재 숨김 404 ${code}, 확인 실패 503`);
  }
  check(['listSpaceJoinRequests', 'listMySpaceInvitations'].every((id) => opOf(id)['x-decision']?.includes('D-V41-94') && /fail-closed/.test(opOf(id).description)), 'K6 가입 신청·받은 초대 목록: 차단·미확인 항목 제외(fail-closed)');
  check(!Object.values(BLOCK).some((c) => /BLOCK/.test(c)) && !/COMMUNITY_[A-Z_]*BLOCK/.test(fs.readFileSync(oasFile, 'utf8')) && !events.some(([f]) => /block/i.test(JSON.stringify(readJson(f).properties))), 'K6 차단 전용 오류 코드·이벤트 필드 없음(차단 사실·방향 비노출)');
  {
    const ad = text('ACCESS_DECISION.md');
    check(/D-V41-94/.test(ad) && /방향/.test(ad) && /lookupRelationships/.test(ad), 'K6 ACCESS_DECISION 에 차단 확인 규칙(D-V41-94)');
  }
  // K7 초대 만료(D-V41-96)
  const inv = S.Invitation.properties.expiresAt;
  check(S.Invitation.required.includes('expiresAt') && inv.allOf?.[0]?.$ref === '#/components/schemas/Instant' && !JSON.stringify(inv).includes('"null"') && /community\.invitation\.ttl/.test(inv.description) && /P7D/.test(inv.description), 'K7 Invitation.expiresAt: null 없는 시각, TTL 설정(기본 P7D)');
  const ic = events.find(([, s]) => s.properties.type.const === 'community.membership.invitation-created.v1')[1];
  const icx = ic.$defs.data.properties.expiresAt;
  check(ic.$defs.data.required.includes('expiresAt') && icx.$ref === '#/$defs/instant' && !JSON.stringify(icx).includes('"null"'), 'K7 invitation-created.v1 expiresAt: null 없는 시각');
  check(/만료 시각이 지난 초대 포함/.test(opOf('acceptSpaceInvitation').description) && /COMMUNITY_INVITATION_NOT_PENDING/.test(opOf('acceptSpaceInvitation').description), 'K7 만료 초대 수락은 409 COMMUNITY_INVITATION_NOT_PENDING');
  {
    const invEx = files.filter((f) => f.includes('community.membership.invitation-created.v1') && path.basename(f).startsWith('valid-')).map(readJson);
    check(invEx.length > 0 && invEx.every((e) => Date.parse(e.data.expiresAt) - Date.parse(e.data.createdAt) === 7 * 86400000), 'K7 초대 예시의 expiresAt = createdAt + 7일');
  }
  // K8 문서
  const readme = text('README.md');
  check(['COMMUNITY_SPACE_LIMIT_EXCEEDED', 'COMMUNITY_INVITEE_NOT_FOUND'].every((c) => new RegExp(`\`${c}\``).test(readme)) && ['community.opening.channel', 'community.opening.entitlement-item'].every((n) => readme.includes(n)), 'K8 README 오류 코드·flag 표에 C0 추가 항목');
  check(/D-B16 확정 대기/.test(opOf('adminChangeSpaceStatus').description) && /HUMAN/.test(opOf('adminChangeSpaceStatus').description), 'K8 adminChangeSpaceStatus: 발급 조건 가정·D-B16 확정 대기(CD6)');
  check(/C3/.test(readme) && /web-bff/.test(readme), 'K8 README 에 web-bff 중계는 C3(CD5) 표시');
}

console.log(`\n합계: PASS ${pass} / FAIL ${fail}`);
process.exit(fail ? 1 : 0);
