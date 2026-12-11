#!/usr/bin/env node
// community 계약 보조 검사 (community-v0.1.0). T-0 검증기(v0.1.0-draft/tools/validate-contracts.mjs)가 보지 않는 항목만 검사한다.
//
//   node tools/check-community.mjs [communityDir] --e1 <e1-v0.1.0 폴더> --platform-common <common-contracts 스키마 폴더> --yaml <yaml dist/index.js>
//
// --platform-common: platform-common 저장소 main 의 common-contracts/src/main/resources/schemas 와 같은 내용의 폴더
// 검사
//   A. platform-common 정렬: T-A 1.0.0 사본 5종·봉투 1.1.0 사본 == 원본, 봉투 1.2.0 제안은 1.1.0 + community 만 추가
//   B. OpenAPI 의 공통 사본(x-schema-id == T-A, x-proposed-schema-ref == 제안 스키마)
//   C. 이벤트 스키마의 봉투 참조(1.2.0 제안)와 외부 참조 해석
//   D. #11 social 그룹 계약 대응 100%: 그룹 operation·이벤트·상태 값·오류 코드·scope, GROUP·group 호환
//   E. scopes.yaml: e1 항목 보존, community scope 규칙
//   F. 결정 참조: x-pending-decision·x-decision ID 정의, AC5 미결 정책 4종 예약, 미결 값 자리에 enum 없음
//   G. 공통 공개 계약: Q-04 매핑(D-V41-09) 예시, e1 user enum 무변경
//   H. V4.1 §5 대응: CommunitySpace 필드·유형·상태, 구성 요소 스키마, 개설권 흐름 구조
//   I. CONTRACT_TESTS.md: V4.1 §13 첫 항목 대상 전부, 참조한 operation·이벤트 존재
//   J. 노출 근거·판정 순서(ACCESS_DECISION.md), C1-P01·C1-P02 확정 전 동작이 결과를 고르지 않음, #11 초대 없는 가입 신청 유지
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
const env11 = readJson(path.join(pcDir, 'cloudevent-envelope-1.1.0.schema.json'));
ta[env11.$id] = env11;
check(deepEqual(env11, readJson(path.join(pcSchemaDir, 'cloudevent-envelope-1.1.0.schema.json'))), 'A 봉투 1.1.0 사본 == platform-common main 원본');
const env12 = readJson(path.join(pcSchemaDir, 'cloudevent-envelope-1.2.0-proposed.schema.json'));
{
  const strip = (s) => { const c = structuredClone(omit(s, ['$id', 'title', 'x-status', 'x-base'])); delete c.properties.source.pattern; delete c.properties.type.pattern; return c; };
  check(deepEqual(strip(env11), strip(env12)), 'A 봉투 1.2.0 제안: source·type 패턴 외 1.1.0 과 동일');
  const alts = (p) => new Set(p.match(/^\^\/?\(([^)]+)\)/)[1].split('|'));
  for (const k of ['source', 'type']) {
    const a = alts(env11.properties[k].pattern), b = alts(env12.properties[k].pattern);
    const added = [...b].filter((x) => !a.has(x)), removed = [...a].filter((x) => !b.has(x));
    check(removed.length === 0 && deepEqual(added, ['community']), `A 봉투 1.2.0 제안: ${k} 허용 범위 = 1.1.0 + {community}`, `추가 ${added} 제거 ${removed}`);
    check(env11.properties[k].pattern.replace(/\([^)]+\)/, '()') === env12.properties[k].pattern.replace(/\([^)]+\)/, '()'), `A 봉투 1.2.0 제안: ${k} 패턴의 나머지 형식 동일`);
  }
  check(env12.$id === 'urn:team-jegl:contracts:platform-common:schema:cloudevent-envelope:1.2.0' && env12['x-base'] === env11.$id, 'A 봉투 1.2.0 제안: $id·x-base');
}
const pub = readJson(path.join(pcSchemaDir, 'resource-publication-1.0.0-proposed.schema.json'));
check(pub.$id === 'urn:team-jegl:contracts:platform-common:schema:resource-publication:1.0.0' && /proposed/.test(pub['x-status']) && !fs.existsSync(path.join(pcDir, 'resource-publication.schema.json')),
  'A 공통 공개 계약은 제안 상태이며 platform-common 원본에는 아직 없음(이 PR은 platform-common 을 고치지 않음)');

// ---------- B. OpenAPI 공통 사본 ----------
const proposed = { [pub.$id]: pub, [env12.$id]: env12 };
const normRefs = (n) => JSON.parse(JSON.stringify(n)
  .replaceAll('"#/components/schemas/ResourceRef"', '"urn:team-jegl:contracts:platform-common:schema:resource-ref:1.0.0"')
  .replaceAll('"#/components/schemas/PrincipalRef"', '"urn:team-jegl:contracts:platform-common:schema:principal-ref:1.0.0"')
  .replaceAll('"#/components/schemas/Uuid7"', '"#/$defs/uuidV7"'));
for (const [k, s] of Object.entries(S)) {
  if (s['x-schema-id']) {
    const orig = ta[s['x-schema-id']];
    check(!!orig && deepEqual(omit(s, ['x-schema-id']), omit(orig, ['$schema', '$id', 'title'])), `B components.schemas.${k} == ${s['x-schema-id']}`);
  }
  if (s['x-proposed-schema-ref']) {
    const [id, frag] = s['x-proposed-schema-ref'].split('#');
    const target = proposed[id] && pointerGet(proposed[id], frag);
    check(!!target && deepEqual(normRefs(omit(s, ['x-proposed-schema-ref', 'description'])), omit(target, ['description'])), `B components.schemas.${k} == 제안 ${s['x-proposed-schema-ref'].split(':').pop()}`);
  }
}

// ---------- C. 봉투 참조 ----------
const refsOf = (n, out = []) => { if (Array.isArray(n)) n.forEach((x) => refsOf(x, out)); else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) k === '$ref' ? out.push(v) : refsOf(v, out); return out; };
const known = new Set([...Object.keys(ta), ...Object.keys(proposed)]);
for (const [f, s] of events) {
  check(s.allOf?.[0]?.$ref === env12.$id, `C ${rel(f)} 봉투 참조 1.2.0(제안)`, s.allOf?.[0]?.$ref);
  const ext = refsOf(s).filter((r) => r.startsWith('urn:'));
  check(ext.every((r) => known.has(r.split('#')[0])), `C ${rel(f)} 외부 참조가 T-A·제안 스키마로 해석됨`);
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
for (const s of e1Scopes.scopes) check(deepEqual(s, cScopes.scopes.find((x) => x.name === s.name)), `E scope ${s.name} 보존`);
check(e1Scopes.audiences.every((a) => cScopes.audiences.includes(a)) && cScopes.audiences.includes('community-service') && deepEqual(e1Scopes.clients, cScopes.clients), 'E audiences 상위집합(+community-service)·clients 동일');
const cNew = cScopes.scopes.filter((s) => s.name.startsWith('community.'));
check(cNew.every((s) => s.audience === 'community-service' && typeof s.description === 'string' && s.description.length > 20), 'E community scope 는 audience community-service, 설명 온전(YAML flow 쉼표 잘림 없음)');
check(cNew.filter((s) => s.kind === 'service').every((s) => Array.isArray(s.clients) && s.clients.length === 0), 'E community 서비스 scope 허용 클라이언트 없음(소비 Phase 에서 등록)');
check(cNew.some((s) => s.name === 'community.space:admin' && s.kind === 'admin'), 'E 플랫폼 관리자 scope 는 kind admin(D-B16)');
{
  const used = new Set(cOps.flatMap((o) => (o.op.security || oas.security).flatMap((r) => Object.values(r).flat())));
  check(cNew.every((s) => used.has(s.name)), 'E community scope 가 모두 operation 에서 쓰임', cNew.filter((s) => !used.has(s.name)).map((s) => s.name));
  const admin = cOps.filter((o) => (o.op.security || []).some((r) => (r.platformOidc || []).includes('community.space:admin')));
  check(admin.length === 1 && admin[0].path.startsWith('/api/v1/admin/') && admin[0].op.security.length === 1, 'E admin scope 는 /admin 경로 1개에서만, 다른 scope 와 대안(OR) 없이');
  check(cOps.filter((o) => !o.path.startsWith('/api/v1/admin/')).every((o) => !(o.op.security || []).some((r) => (r.platformOidc || []).includes('community.space:admin'))), 'E 일반 operation 에 admin scope 대안 없음(플랫폼·공간 관리자 권한 격리)');
}

// ---------- F. 결정 참조 ----------
const md = fs.readFileSync(path.join(ROOT, 'DECISIONS_PENDING.md'), 'utf8');
const defined = new Set([...md.matchAll(/^\|\s*([A-Z][A-Z0-9]*-[A-Z]?\d+)\s*\|/gm)].map((m) => m[1]));
const used = new Map();
const collect = (n, f) => { if (Array.isArray(n)) n.forEach((x) => collect(x, f)); else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) { if (k === 'x-pending-decision' || k === 'x-decision') [].concat(v).forEach((id) => used.set(id, (used.get(id) || new Set()).add(rel(f)))); collect(v, f); } };
for (const f of files) if (/\.(json|ya?ml)$/.test(f) && !f.includes(`${path.sep}examples${path.sep}`)) collect(f.endsWith('.json') ? readJson(f) : readYaml(f), f);
for (const [id, where] of [...used].sort()) check(defined.has(id), `F 결정 ID ${id} 정의됨 (${where.size}개 파일에서 참조)`);
const AC5 = { 'C1-P01': '채널 직속 팀·상위 가입 규칙', 'C1-P02': '보존기간', 'C1-P03': 'Discord 동기화', 'C1-P04': '공개 기본값' };
for (const [id, label] of Object.entries(AC5)) check(used.has(id) && new RegExp(`^\\|\\s*${id}\\s*\\|[^\\n]*${label.split('·')[0]}`, 'm').test(md), `F AC5 미결 정책 ${id}(${label}) 예약·정의`);
for (const q of ['Q-08', 'Q-14', 'Q-30', 'D-B16']) check(used.has(q), `F ${q} 가 계약에서 참조됨`);
{
  // 미결 값 자리: x-pending-decision 이 붙은 정책 필드는 enum 으로 값을 확정하지 않는다(PolicyKey 패턴 또는 null)
  const POLICY_SLOTS = [['SpacePolicy', 'joinPolicy'], ['SpacePolicy', 'discoveryPolicy'], ['SpacePolicy', 'parentMembershipRule'], ['SpacePolicy', 'retentionPolicy'], ['SpacePolicy', 'memberLimit'], ['ExternalBinding', 'syncPolicy']];
  const hasEnum = (n) => JSON.stringify(n).includes('"enum"');
  for (const [sch, fld] of POLICY_SLOTS) check(!hasEnum(S[sch].properties[fld]) && (S[sch].properties[fld]['x-pending-decision'] || S[sch]['x-pending-decision']), `F 미결 값 자리 ${sch}.${fld}: enum 없음·x-pending-decision`);
  check(!hasEnum(S.SpaceRoleKey) && S.SpaceRoleKey['x-pending-decision'].includes('Q-08'), 'F SpaceRoleKey: 역할 값 미확정(enum 없음, Q-08)');
  // 같은 미결 필드가 입력·수정 스키마(SpacePolicyInput·SpacePolicyPatch 등)와 이벤트 스키마에 다시 나와도 enum 으로 값을 정하지 않는다
  const POLICY_FIELDS = ['joinPolicy', 'discoveryPolicy', 'parentMembershipRule', 'retentionPolicy', 'syncPolicy'];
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
  check(allSlots.length >= 12 && enumSlots.length === 0, `F 미결 정책 필드 전체(${allSlots.length}곳: OpenAPI 입력·수정·응답, 이벤트) enum 없음`, enumSlots.join(', '));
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
const pubEx = path.join(ROOT, 'platform-common', 'examples', 'resource-publication-1.0.0-proposed');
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

console.log(`\n합계: PASS ${pass} / FAIL ${fail}`);
process.exit(fail ? 1 : 0);
