#!/usr/bin/env node
// E1 계약 보조 검사 (e1-v0.1.0). T-0 검증기(v0.1.0-draft/tools/validate-contracts.mjs)가 보지 않는 항목만 검사한다.
//
//   node tools/check-e1.mjs [e1Dir] --draft <v0.1.0-draft 폴더> --platform-common <common-contracts 스키마 폴더> --yaml <yaml dist/index.js>
//
// --platform-common: platform-common 저장소 common-contracts/src/main/resources/schemas 와 같은 내용의 폴더
//   (예: git -C <platform-common> archive origin/main common-contracts/src/main/resources/schemas | tar -x -C <tmp>)
// 검사
//   A. T-A(common-contracts 1.0.0) 정렬: e1 의 platform-common/schemas 사본 == T-A 원본, 1.1.0 제안은 source·type 패턴만 확장
//   B. OpenAPI 안의 공통 참조 모델 사본(x-schema-id) == T-A 원본
//   C. 이벤트 스키마의 봉투 참조: user-service 는 1.0.0, social·content 는 1.1.0(제안)
//   D. 기존 user API 호환(v0.1.0-draft operation·스키마 유지), created.v1 은 PR #5 형식으로 재정의(data 필드 제거만 허용)
//   E. scopes.yaml: v0.1.0-draft 항목 보존
//   F. x-pending-decision 참조 ID 가 DECISIONS_PENDING.md 표에 정의됨, Q-07·Q-08·Q-09 가 실제로 쓰임
//   G. 확정값 반영: Q-04 Visibility 3단계, Q-05 닉네임 규칙 표본 검사
//   H. E1-D09 v2 대상, v1 대비 계약 차이 및 version 예시
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : null; };
const draftDir = opt('--draft');
const taDir = opt('--platform-common');
const yamlPath = opt('--yaml');
const ROOT = path.resolve(args[0] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
if (!draftDir || !taDir) { console.error('--draft 와 --platform-common 이 필요하다'); process.exit(2); }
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

// ---------- A. T-A 정렬 ----------
const TA = ['cloudevent-envelope', 'problem-details', 'principal-ref', 'resource-ref', 'participation-scope'];
const ta = {};
for (const n of TA) {
  const orig = readJson(path.join(taDir, `${n}.schema.json`));
  ta[orig.$id] = orig;
  const mine = readJson(path.join(ROOT, 'platform-common', 'schemas', `${n}.schema.json`));
  check(deepEqual(orig, mine) && orig.$id.endsWith(':1.0.0'), `A T-A 1.0.0 사본 일치 ${n}`, `${mine.$id}`);
}
const env10 = readJson(path.join(taDir, 'cloudevent-envelope.schema.json'));
const env11 = readJson(path.join(ROOT, 'platform-common', 'schemas', 'cloudevent-envelope-1.1.0-proposed.schema.json'));
{
  const strip = (s) => { const c = structuredClone(omit(s, ['$id', 'title', 'x-status', 'x-base'])); delete c.properties.source.pattern; delete c.properties.type.pattern; return c; };
  check(deepEqual(strip(env10), strip(env11)), 'A 봉투 1.1.0 제안: source·type 패턴 외 1.0.0 과 동일');
  const alts = (p) => new Set(p.match(/^\^\/?\(([^)]+)\)/)[1].split('|'));
  for (const k of ['source', 'type']) {
    const a = alts(env10.properties[k].pattern), b = alts(env11.properties[k].pattern);
    const added = [...b].filter((x) => !a.has(x));
    const removed = [...a].filter((x) => !b.has(x));
    check(removed.length === 0 && deepEqual(added.sort(), ['content', 'social']), `A 봉투 1.1.0 제안: ${k} 허용 범위 = 1.0.0 + {social, content}`, `추가 ${added} 제거 ${removed}`);
    check(env10.properties[k].pattern.replace(/\([^)]+\)/, '()') === env11.properties[k].pattern.replace(/\([^)]+\)/, '()'), `A 봉투 1.1.0 제안: ${k} 패턴의 나머지 형식 동일`);
  }
  check(env11.$id === 'urn:team-jegl:contracts:platform-common:schema:cloudevent-envelope:1.1.0' && env11['x-base'] === env10.$id, 'A 봉투 1.1.0 제안: $id·x-base');
}

// ---------- B. OpenAPI 공통 참조 모델 사본 ----------
const files = walk(ROOT);
const oas = files.filter((f) => /openapi\.ya?ml$/.test(f)).map((f) => [f, readYaml(f)]);
for (const [f, doc] of oas) {
  for (const [k, s] of Object.entries(doc.components?.schemas || {})) {
    const sid = s['x-schema-id'];
    if (!sid) continue;
    const orig = ta[sid];
    if (!orig) { bad(`B ${rel(f)} ${k}: x-schema-id ${sid} 가 T-A 에 없음`); continue; }
    check(deepEqual(omit(s, ['x-schema-id']), omit(orig, ['$schema', '$id', 'title'])), `B ${rel(f)} components.schemas.${k} == ${sid}`);
  }
}

// ---------- C. 봉투 참조 ----------
const ENV10 = env10.$id, ENV11 = env11.$id;
const eventSchemas = files.filter((f) => f.endsWith('.schema.json') && f.includes(`${path.sep}events${path.sep}`));
const refsOf = (n, out = []) => { if (Array.isArray(n)) n.forEach((x) => refsOf(x, out)); else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) k === '$ref' ? out.push(v) : refsOf(v, out); return out; };
const known = new Set([...Object.keys(ta), ENV11]);
for (const f of eventSchemas) {
  const s = readJson(f);
  const svc = s['x-producer'];
  const envRef = s.allOf?.[0]?.$ref;
  const want = svc === 'user-service' ? ENV10 : ENV11;
  check(envRef === want, `C ${rel(f)} 봉투 참조 ${want.split(':').pop()}`, envRef);
  const ext = refsOf(s).filter((r) => r.startsWith('urn:'));
  check(ext.every((r) => known.has(r.split('#')[0])), `C ${rel(f)} 외부 참조가 T-A·제안 스키마로 해석됨`, ext.filter((r) => !known.has(r.split('#')[0])).join(','));
}

// ---------- D. 기존 user API·이벤트 호환 ----------
const dUser = readYaml(path.join(draftDir, 'user-service', 'openapi', 'user-service.openapi.yaml'));
const eUser = readYaml(path.join(ROOT, 'user-service', 'openapi', 'user-service.openapi.yaml'));
const METHODS = ['get', 'put', 'post', 'delete', 'patch'];
for (const [p, item] of Object.entries(dUser.paths)) for (const m of METHODS) {
  if (!item[m]) continue;
  const mine = eUser.paths[p]?.[m];
  check(mine?.operationId === item[m].operationId, `D ${m.toUpperCase()} ${p} (${item[m].operationId}) 유지`);
  if (!mine) continue;
  const lost = Object.keys(item[m].responses).filter((c) => !(c in mine.responses));
  if (item[m].operationId !== 'getPublicProfile') check(lost.length === 0, `D ${item[m].operationId} 응답 코드 유지`, lost.join(','));
}
{
  const gm = (d) => d.paths['/api/v1/profiles/me'];
  check(deepEqual(gm(dUser).get.security, gm(eUser).get.security) && deepEqual(gm(dUser).patch.security, gm(eUser).patch.security), 'D /profiles/me scope 유지');
  check(deepEqual(gm(dUser).get.responses['200'].content['application/json'].schema, gm(eUser).get.responses['200'].content['application/json'].schema), 'D getMyProfile 200 스키마 참조 유지');
}
for (const k of ['Preferences', 'Growth']) check(deepEqual(dUser.components.schemas[k], eUser.components.schemas[k]), `D 응답 스키마 ${k} 변경 없음`);
{
  const { Profile, PublicProfile, Uuid7 } = eUser.components.schemas;
  const expected = structuredClone(dUser.components.schemas.Profile);
  const image = expected.properties.imageUrl;
  image.format = 'uri-reference';
  image.pattern = `^/api/v1/profiles/${Uuid7.pattern.slice(1, -1)}/image$`;
  check(deepEqual(Profile, expected), 'D Profile: imageUrl 형식·경로 외 변경 없음');
  check(deepEqual(PublicProfile.properties.imageUrl, image) && !PublicProfile.required.includes('imageUrl'),
    'D PublicProfile.imageUrl 동일 제약 및 비공개 생략');
  const examples = eUser.paths['/api/v1/profiles/{userId}'].get.responses['200'].content['application/json'].examples;
  const { userId, imageUrl } = examples.allPublic.value;
  check(imageUrl === `/api/v1/profiles/${userId}/image` && new RegExp(image.pattern).test(imageUrl),
    'D imageUrl 공개 예시와 userId 일치');
}

{
  const a = structuredClone(dUser.components.schemas.ProfilePatch), b = structuredClone(eUser.components.schemas.ProfilePatch);
  delete a.properties.nickname; delete b.properties.nickname;
  check(deepEqual(a, b), 'D ProfilePatch: nickname(Q-05 적용) 외 변경 없음');
}
{
  // user.profile.created.v1 은 user-service PR #5(06dfade)의 실제 발행 형식으로 다시 정의한다(의도된 차이, COMPATIBILITY.md).
  // 허용하는 차이는 data 에서 필드를 빼는 것뿐이며 type·$id·봉투 규칙·파티션 키는 같아야 한다.
  const REDEFINED = ['user.profile.created.v1'];
  const draftFile = path.join(draftDir, 'user-service', 'events', 'schemas', 'user.profile.created.v1.schema.json');
  const d = readJson(draftFile);
  const eFile = eventSchemas.find((f) => readJson(f).$id === d.$id);
  check(!!eFile, 'D user.profile.created.v1: e1 에서 PR #5 형식으로 재정의됨');
  if (eFile) {
    const e = readJson(eFile);
    const dd = d.$defs.data, ed = e.$defs.data;
    const removed = Object.keys(dd.properties).filter((k) => !(k in ed.properties));
    const added = Object.keys(ed.properties).filter((k) => !(k in dd.properties));
    check(added.length === 0 && deepEqual(removed.sort(), ['locale', 'nickname']), 'D created.v1 data 차이 = nickname·locale 제거뿐', `제거 ${removed} 추가 ${added}`);
    check(ed.required.every((r) => dd.required.includes(r)), 'D created.v1 필수 필드가 초안 필수 필드의 부분집합');
    check(['type', 'source', 'subject', 'dataschema'].every((k) => deepEqual(d.properties[k], e.properties[k])) && d['x-topic'] === e['x-topic'] && d['x-partition-key'] === e['x-partition-key'],
      'D created.v1 type·source·subject·dataschema·Topic·파티션 키 동일');
    const draftData = readJson(path.join(draftDir, 'user-service', 'events', 'examples', 'user.profile.created.v1', 'valid-basic.json')).data;
    check(Object.keys(draftData).every((k) => k in dd.properties), 'D created.v1 초안 예시 필드 확인');
  }
  check(fs.readFileSync(draftFile, 'utf8').includes('"nickname"'), 'D v0.1.0-draft created.v1 파일은 수정하지 않음(nickname 필드 유지)');
  const draftTypes = walk(draftDir).filter((f) => f.endsWith('.schema.json') && f.includes(`${path.sep}events${path.sep}`)).map((f) => readJson(f).properties.type.const);
  const clash = eventSchemas.map((f) => readJson(f).properties.type.const).filter((t) => draftTypes.includes(t) && !REDEFINED.includes(t));
  check(clash.length === 0, 'D 그 밖의 기존 이벤트 type 재정의 없음', clash.join(','));
}

// ---------- E. scopes ----------
const dScopes = readYaml(path.join(draftDir, 'auth-service', 'scopes.yaml'));
const eScopes = readYaml(path.join(ROOT, 'auth-service', 'scopes.yaml'));
for (const s of dScopes.scopes) check(deepEqual(s, eScopes.scopes.find((x) => x.name === s.name)), `E scope ${s.name} 보존`);
check(dScopes.audiences.every((a) => eScopes.audiences.includes(a)) && deepEqual(dScopes.clients, eScopes.clients), 'E audiences 상위집합·clients 동일');

// ---------- F. 결정 참조 ----------
const md = fs.readFileSync(path.join(ROOT, 'DECISIONS_PENDING.md'), 'utf8');
const defined = new Set([...md.matchAll(/^\|\s*([A-Z][A-Z0-9]*-[A-Z]?\d+)\s*\|/gm)].map((m) => m[1]));
const used = new Map();
const collect = (n, f) => { if (Array.isArray(n)) n.forEach((x) => collect(x, f)); else if (n && typeof n === 'object') for (const [k, v] of Object.entries(n)) { if (k === 'x-pending-decision' || k === 'x-decision') [].concat(v).forEach((id) => used.set(id, (used.get(id) || new Set()).add(rel(f)))); collect(v, f); } };
for (const f of files) if (/\.(json|ya?ml)$/.test(f) && !f.includes(`${path.sep}examples${path.sep}`)) collect(f.endsWith('.json') ? readJson(f) : readYaml(f), f);
for (const [id, where] of [...used].sort()) check(defined.has(id), `F 결정 ID ${id} 정의됨 (${where.size}개 파일에서 참조)`);
for (const q of ['Q-04', 'Q-05', 'Q-07', 'Q-08', 'Q-09']) check(used.has(q), `F ${q} 가 계약에서 참조됨`);

// ---------- G. 확정값 ----------
const vis = eUser.components.schemas.Visibility.enum;
check(deepEqual(vis, ['PUBLIC', 'FOLLOWERS', 'PRIVATE']), 'G Q-04 공개 범위 3단계');
const pf = eUser.components.schemas.ProfileFieldVisibility;
check(deepEqual(pf.required, ['nickname', 'image', 'bio', 'level']), 'G Q-04 항목: 닉네임·이미지·자기소개·레벨');
const getPublic = eUser.paths['/api/v1/profiles/{userId}'].get;
const search = eUser.paths['/api/v1/profiles'].get;
const searchBadRequest = search.responses['400'];
const problem = searchBadRequest.content?.['application/problem+json'];
check(problem?.schema?.$ref === '#/components/schemas/Problem', 'G 프로필 검색 400 Problem 스키마');
for (const field of ['cursor', 'query', 'limit']) {
  const code = field === 'cursor' ? 'PAGINATION_CURSOR_INVALID' : 'VALIDATION_FAILED';
  const pointer = `#/query/${field}`;
  const value = problem?.examples?.[field]?.value;
  check(searchBadRequest.description?.includes(code) && searchBadRequest.description.includes(pointer)
    && value?.status === 400 && value.instance === '/api/v1/profiles' && value.code === code
    && value.type === `urn:team-jegl:problem:${code.toLowerCase().replaceAll('_', '-')}`
    && deepEqual(value.errors, [{ pointer, code: 'INVALID_VALUE' }]),
  `G 프로필 검색 400 ${field} 설명 및 예시: ${code} ${pointer}`);
}
const anon = (op) => (op.security || eUser.security).some((r) => Object.keys(r).length === 0);
check(!anon(getPublic) && !anon(search), 'G Q-04 비로그인 노출 없음(타인 조회·검색에 익명 security 없음)');
const nick = eUser.components.schemas.Nickname;
const re = new RegExp(nick.pattern, 'u');
const okNick = (s) => { const n = [...s].length; return n >= nick.minLength && n <= nick.maxLength && re.test(s); };
const { ProfilePatch, Profile, AiProfileUpsertRequest, CompatibleNickname } = eUser.components.schemas;
const patchNick = ProfilePatch.properties.nickname;
check(patchNick.anyOf?.[0].$ref === '#/components/schemas/Nickname'
  && patchNick.anyOf[1].$ref === '#/components/schemas/Profile/properties/nickname'
  && Profile.properties.nickname.maxLength === 64, 'G 기존 닉네임 조회 및 동일 값 재전송 호환');
check(AiProfileUpsertRequest.properties.nickname.$ref === '#/components/schemas/CompatibleNickname'
  && search.parameters.find(p => p.name === 'query').schema.$ref === '#/components/schemas/CompatibleNickname'
  && CompatibleNickname.minLength === 2 && CompatibleNickname.maxLength === 20
  && CompatibleNickname.pattern === nick.pattern, 'G 검색·AI 표시명 2~20자 유지');
const samples = { '가나': true, 'ab': true, 'abc_123': true, '등산러_2026': true, 'u_0123abcd': true, ['가'.repeat(10)]: true, ['a'.repeat(11)]: false, ['a'.repeat(20)]: false, 'a': false, ['a'.repeat(21)]: false, 'ab-c': false, 'ab c': false, 'ㄱㄴ': false, '漢字': false };
for (const [s, want] of Object.entries(samples)) check(okNick(s) === want, `G Q-05 닉네임 ${JSON.stringify(s)} → ${want ? '허용' : '거부'}`);
check(!/409[^\n]*중복/.test(JSON.stringify(eUser.paths['/api/v1/profiles/me'].patch.responses['409'])), 'G Q-05 닉네임 중복 허용(중복 409 없음)');

// ---------- H. E1-D09 ----------
const stateEventTypes = [
  'content.catalog.item-registered', 'content.catalog.item-approved', 'content.catalog.item-rejected',
  'social.relationship.follow-requested', 'social.relationship.follow-created', 'social.relationship.follow-deleted',
  'social.relationship.block-created', 'social.relationship.block-deleted',
  'social.group.invitation-created',
  'social.group.member-joined', 'social.group.member-left', 'social.group.role-changed',
].map((name) => `${name}.v2`).sort();
const v2Files = eventSchemas.filter((file) => file.endsWith('.v2.schema.json'));
const v2Types = v2Files.map((file) => readJson(file).properties.type.const).sort();
check(deepEqual(v2Types, stateEventTypes), 'H E1-D09 상태 변경 v2 12종만 정의됨');

for (const file of v2Files) {
  const v2 = readJson(file);
  const type = v2.properties.type.const;
  const v1 = readJson(file.replace(/\.v2\.schema\.json$/, '.v1.schema.json'));
  const data = v2.$defs.data;
  check(data.required.filter((key) => key === 'version').length === 1 &&
    deepEqual(omit(data.properties.version ?? {}, ['description']), { type: 'integer', minimum: 1 }),
    `H ${type} version 필수, 1 이상의 정수`);

  const expected = structuredClone(v1);
  expected.$id = v1.$id.replace(/\.v1$/, '.v2');
  expected.properties.type.const = v1.properties.type.const.replace(/\.v1$/, '.v2');
  expected.properties.dataschema.const = expected.$id;
  const versioned = structuredClone(v2);
  versioned.$defs.data.required = data.required.filter((key) => key !== 'version');
  delete versioned.$defs.data.properties.version;
  check(deepEqual(omit(versioned, ['title', 'description']), omit(expected, ['title', 'description'])),
    `H ${type} version과 계약 식별자 외 v1 제약 유지`);

  const examples = path.join(path.dirname(file), '..', 'examples', type);
  const valid = readJson(path.join(examples, 'valid-basic.json'));
  const missing = structuredClone(valid);
  delete missing.data.version;
  const zero = structuredClone(valid);
  zero.data.version = 0;
  const fractional = structuredClone(valid);
  fractional.data.version = 1.5;
  check(Number.isInteger(valid.data.version) && valid.data.version >= 1 &&
    deepEqual(readJson(path.join(examples, 'invalid-missing-version.json')), missing) &&
    deepEqual(readJson(path.join(examples, 'invalid-zero-version.json')), zero) &&
    deepEqual(readJson(path.join(examples, 'invalid-fractional-version.json')), fractional),
    `H ${type} 예시는 version 누락·0·소수만 변형`);
}

console.log(`\n합계: PASS ${pass} / FAIL ${fail}`);
process.exit(fail ? 1 : 0);
