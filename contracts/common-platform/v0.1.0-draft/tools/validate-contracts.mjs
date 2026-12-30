#!/usr/bin/env node
// Team-JEGL 계약 검증 스크립트 (초안). 의존성 없는 Node.js(>=20) 스크립트 + YAML 파서 1개.
//
//   node tools/validate-contracts.mjs [contractsDir] [--yaml <path-to-yaml-package-entry>]
//     [--platform-common <git-repository-containing-the-pinned-envelope>]
//
// YAML 파서: 'yaml'(eemeli/yaml) 패키지를 import 하거나 --yaml 로 진입 파일 경로를 준다.
// 검사 항목
//   1. 모든 .json/.yaml 파싱
//   2. JSON Schema: $schema 2020-12, $id 유일성, 이벤트 스키마 dataschema const == $id, x-topic ↔ type 접두어
//   3. 예시: examples/<name>/valid-*.json 은 통과, invalid-*.json 은 실패해야 함 (스키마 오류 + 의미 검사)
//      의미 검사(이벤트): partitionkey == x-partition-key 가 가리키는 data 값 == subject 의 ID
//   4. OpenAPI: 3.1.x, 로컬 $ref 해석, operationId 유일, path 파라미터 선언, 2xx 응답 존재,
//      media-type examples 를 스키마로 검증(x-invalid-examples 는 expectError 사유로 거부돼야 함), security scope ∈ auth-service/scopes.yaml,
//      공통 컴포넌트 복사본 == platform-common 원본
//
// 한계: 아래 SUPPORTED 키워드만 구현한 부분 검증기다(ajv 등 정식 구현 아님). 지원하지 않는 검증 키워드가
// 스키마에 나오면 '미지원 키워드' 오류로 실패시켜 조용히 통과하는 일을 막는다. format 은 assertion 으로 취급한다.
// 서비스 저장소 CI 에서는 ajv(2020-12) + OpenAPI 린터(예: Redocly/Spectral)로 대체할 것을 권장한다.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const platformCommonIdx = args.indexOf('--platform-common');
let platformCommonRepo;
if (platformCommonIdx >= 0) {
  platformCommonRepo = args[platformCommonIdx + 1];
  if (!platformCommonRepo || platformCommonRepo.startsWith('--')) {
    console.error('--platform-common <Git 저장소 경로>가 필요합니다.');
    process.exit(2);
  }
  args.splice(platformCommonIdx, 2);
}
const yamlIdx = args.indexOf('--yaml');
const yamlPath = yamlIdx >= 0 ? args.splice(yamlIdx, 2)[1] : null;
const ROOT = path.resolve(args[0] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
let YAML;
try { YAML = yamlPath ? await import(pathToFileURL(yamlPath).href) : await import('yaml'); }
catch (e) { console.error('YAML 파서를 불러오지 못함. --yaml <yaml/dist/index.js 경로> 지정 필요:', e.message); process.exit(2); }

// ---------- 결과 수집 ----------
const results = { pass: 0, fail: 0, lines: [] };
const ok = (msg) => { results.pass++; results.lines.push(`PASS  ${msg}`); };
const bad = (msg) => { results.fail++; results.lines.push(`FAIL  ${msg}`); };
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

// ---------- 파일 수집·파싱 ----------
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    return d.isDirectory() ? (d.name === 'node_modules' ? [] : walk(p)) : [p];
  });
}
const files = walk(ROOT);
const parsed = new Map();
for (const f of files) {
  if (!/\.(json|ya?ml)$/.test(f)) continue;
  try {
    const text = fs.readFileSync(f, 'utf8');
    parsed.set(f, f.endsWith('.json') ? JSON.parse(text) : YAML.parse(text, { uniqueKeys: true }));
    ok(`parse ${rel(f)}`);
  } catch (e) { bad(`parse ${rel(f)}: ${e.message.split('\n')[0]}`); }
}

// ---------- JSON Schema 2020-12 부분 검증기 ----------
const SUPPORTED = new Set(['$ref', 'type', 'enum', 'const', 'minLength', 'maxLength', 'pattern', 'format',
  'minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'items', 'prefixItems',
  'minItems', 'maxItems', 'uniqueItems', 'properties', 'required', 'additionalProperties', 'patternProperties',
  'minProperties', 'maxProperties', 'propertyNames', 'dependentRequired', 'allOf', 'anyOf', 'oneOf', 'not',
  'if', 'then', 'else']);
const ANNOTATIONS = new Set(['$schema', '$id', '$defs', '$comment', 'title', 'description', 'default', 'examples',
  'example', 'readOnly', 'writeOnly', 'deprecated', 'contentMediaType', 'contentEncoding', 'discriminator',
  'xml', 'externalDocs']);
const unsupportedSeen = new Set();

const registry = new Map(); // $id -> schema document
const ASSET_ENVELOPE_PIN = '00acb0329a3ebe0de375d39c2b87ab29e7a492d2';
const ASSET_ENVELOPE_ID = 'urn:team-jegl:contracts:platform-common:schema:cloudevent-envelope:1.3.0';
const ASSET_ENVELOPE_PATH = 'common-contracts/src/main/resources/schemas/cloudevent-envelope-1.3.0.schema.json';
const deepEqual = (a, b) => {
  if (a === b) return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => deepEqual(a[k], b[k]));
};
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'number') : typeof v);
const typeMatches = (t, v) => { const a = typeOf(v); return t === a || (t === 'number' && a === 'integer'); };
const FORMATS = {
  'date-time': (s) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(s) && !Number.isNaN(Date.parse(s)),
  date: (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z')),
  uuid: (s) => /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(s),
  email: (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),
  uri: (s) => /^[a-zA-Z][a-zA-Z0-9+.-]*:[^\s]*$/.test(s),
  'uri-reference': (s) => !/\s/.test(s),
};
function pointerGet(doc, ptr) {
  if (ptr === '' || ptr === '#') return doc;
  const parts = ptr.replace(/^#?\//, '').split('/').map((p) => decodeURIComponent(p).replace(/~1/g, '/').replace(/~0/g, '~'));
  let cur = doc;
  for (const p of parts) { if (cur == null || !(p in cur)) return undefined; cur = cur[p]; }
  return cur;
}
function resolveRef(ref, rootDoc) {
  const [base, frag = ''] = ref.split('#');
  const doc = base ? registry.get(base) : rootDoc;
  if (!doc) return { error: `해석 불가 $ref ${ref}` };
  const target = pointerGet(doc, frag);
  return target === undefined ? { error: `해석 불가 $ref ${ref}` } : { schema: target, root: doc };
}

function validate(schema, inst, root, at = '') {
  if (schema === true) return [];
  if (schema === false) return [`${at || '/'}: false 스키마`];
  const errs = [];
  const E = (m) => errs.push(`${at || '/'}: ${m}`);
  for (const k of Object.keys(schema)) {
    if (!SUPPORTED.has(k) && !ANNOTATIONS.has(k) && !k.startsWith('x-')) { unsupportedSeen.add(k); E(`미지원 키워드 ${k}`); }
  }
  if (schema.$ref) {
    const r = resolveRef(schema.$ref, root);
    if (r.error) E(r.error); else errs.push(...validate(r.schema, inst, r.root, at));
  }
  if (schema.type !== undefined) {
    const ts = [].concat(schema.type);
    if (!ts.some((t) => typeMatches(t, inst))) E(`type ${ts.join('|')} 기대, ${typeOf(inst)} 받음`);
  }
  if (schema.enum && !schema.enum.some((e) => deepEqual(e, inst))) E(`enum ${JSON.stringify(schema.enum)} 위반: ${JSON.stringify(inst)}`);
  if ('const' in schema && !deepEqual(schema.const, inst)) E(`const ${JSON.stringify(schema.const)} 위반: ${JSON.stringify(inst)}`);
  if (typeof inst === 'string') {
    const len = [...inst].length;
    if (schema.minLength !== undefined && len < schema.minLength) E(`minLength ${schema.minLength}`);
    if (schema.maxLength !== undefined && len > schema.maxLength) E(`maxLength ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(inst)) E(`pattern ${schema.pattern} 위반: ${JSON.stringify(inst)}`);
    if (schema.format) { const f = FORMATS[schema.format]; if (!f) E(`미지원 format ${schema.format}`); else if (!f(inst)) E(`format ${schema.format} 위반: ${JSON.stringify(inst)}`); }
  }
  if (typeof inst === 'number') {
    if (schema.minimum !== undefined && inst < schema.minimum) E(`minimum ${schema.minimum} 위반: ${inst}`);
    if (schema.maximum !== undefined && inst > schema.maximum) E(`maximum ${schema.maximum} 위반: ${inst}`);
    if (schema.exclusiveMinimum !== undefined && inst <= schema.exclusiveMinimum) E(`exclusiveMinimum ${schema.exclusiveMinimum}`);
    if (schema.exclusiveMaximum !== undefined && inst >= schema.exclusiveMaximum) E(`exclusiveMaximum ${schema.exclusiveMaximum}`);
    if (schema.multipleOf !== undefined && Math.abs(inst / schema.multipleOf - Math.round(inst / schema.multipleOf)) > 1e-9) E(`multipleOf ${schema.multipleOf}`);
  }
  if (Array.isArray(inst)) {
    const pre = schema.prefixItems || [];
    pre.forEach((s, i) => { if (i < inst.length) errs.push(...validate(s, inst[i], root, `${at}/${i}`)); });
    if (schema.items !== undefined) inst.slice(pre.length).forEach((v, i) => errs.push(...validate(schema.items, v, root, `${at}/${i + pre.length}`)));
    if (schema.minItems !== undefined && inst.length < schema.minItems) E(`minItems ${schema.minItems}`);
    if (schema.maxItems !== undefined && inst.length > schema.maxItems) E(`maxItems ${schema.maxItems}`);
    if (schema.uniqueItems && inst.some((v, i) => inst.findIndex((w) => deepEqual(v, w)) !== i)) E('uniqueItems 위반');
  }
  if (inst !== null && typeof inst === 'object' && !Array.isArray(inst)) {
    const keys = Object.keys(inst);
    for (const r of schema.required || []) if (!(r in inst)) E(`필수 속성 누락 ${r}`);
    if (schema.minProperties !== undefined && keys.length < schema.minProperties) E(`minProperties ${schema.minProperties}`);
    if (schema.maxProperties !== undefined && keys.length > schema.maxProperties) E(`maxProperties ${schema.maxProperties}`);
    for (const [k, deps] of Object.entries(schema.dependentRequired || {})) if (k in inst) for (const d of deps) if (!(d in inst)) E(`dependentRequired ${k}→${d}`);
    const props = schema.properties || {};
    const pats = Object.entries(schema.patternProperties || {}).map(([p, s]) => [new RegExp(p, 'u'), s]);
    for (const k of keys) {
      const child = `${at}/${k}`;
      let matched = false;
      if (k in props) { matched = true; errs.push(...validate(props[k], inst[k], root, child)); }
      for (const [re, s] of pats) if (re.test(k)) { matched = true; errs.push(...validate(s, inst[k], root, child)); }
      if (!matched && schema.additionalProperties !== undefined) {
        if (schema.additionalProperties === false) E(`허용되지 않은 속성 ${k}`);
        else errs.push(...validate(schema.additionalProperties, inst[k], root, child));
      }
      if (schema.propertyNames) errs.push(...validate(schema.propertyNames, k, root, `${child}(name)`));
    }
  }
  for (const s of schema.allOf || []) errs.push(...validate(s, inst, root, at));
  if (schema.anyOf && !schema.anyOf.some((s) => validate(s, inst, root, at).length === 0)) E('anyOf 중 일치 없음');
  if (schema.oneOf) {
    const n = schema.oneOf.filter((s) => validate(s, inst, root, at).length === 0).length;
    if (n !== 1) E(`oneOf 정확히 1개 일치 필요, ${n}개 일치`);
  }
  if (schema.not && validate(schema.not, inst, root, at).length === 0) E('not 위반');
  if (schema.if !== undefined) {
    const cond = validate(schema.if, inst, root, at).length === 0;
    if (cond && schema.then !== undefined) errs.push(...validate(schema.then, inst, root, at).map((m) => `${m} (if→then)`));
    if (!cond && schema.else !== undefined) errs.push(...validate(schema.else, inst, root, at).map((m) => `${m} (if→else)`));
  }
  return errs;
}

// ---------- 2. JSON Schema 등록·메타 검사 ----------
const schemaFiles = [...parsed.keys()].filter((f) => f.endsWith('.schema.json'));
for (const f of schemaFiles) {
  const s = parsed.get(f);
  if (s.$schema !== 'https://json-schema.org/draft/2020-12/schema') bad(`schema ${rel(f)}: $schema 가 2020-12 아님`);
  if (!s.$id) { bad(`schema ${rel(f)}: $id 없음`); continue; }
  if (registry.has(s.$id)) bad(`schema ${rel(f)}: $id 중복 ${s.$id}`);
  registry.set(s.$id, s);
}
if (platformCommonRepo) {
  const ref = `${ASSET_ENVELOPE_PIN}:${ASSET_ENVELOPE_PATH}`;
  try {
    const schema = JSON.parse(execFileSync('git', [
      '--no-replace-objects', '-C', platformCommonRepo, 'show', ref,
    ], { encoding: 'utf8', timeout: 15_000, stdio: ['ignore', 'pipe', 'pipe'] }));
    if (schema.$schema !== 'https://json-schema.org/draft/2020-12/schema' || schema.$id !== ASSET_ENVELOPE_ID) {
      throw new Error('봉투의 $schema 또는 $id 불일치');
    }
    if (registry.has(schema.$id)) throw new Error(`$id 중복 ${schema.$id}`);
    registry.set(schema.$id, schema);
    ok(`schema platform-common ${ref}`);
  } catch (e) {
    bad(`schema platform-common ${ref}: ${e.message.split('\n')[0]}`);
  }
}
for (const f of schemaFiles) {
  const s = parsed.get(f);
  if (!s.$id?.includes(':event:')) continue;
  const name = path.basename(f, '.schema.json');
  const problems = [];
  if (!s.$id.endsWith(`:event:${name}`)) problems.push('$id 와 파일명 불일치');
  if (s.properties?.dataschema?.const !== s.$id) problems.push('dataschema const ≠ $id');
  if (s.properties?.type?.const !== name) problems.push('type const ≠ 파일명');
  // EVENT_CONTRACT_PLAN §5는 예약 집계 이벤트를 Asset 거래 토픽에 명시적으로 배정한다.
  if (name === 'asset.reservation.changed.v1') {
    if (s['x-producer'] !== 'asset-service' || s['x-topic'] !== 'asset.transaction.events') {
      problems.push('asset.reservation.changed.v1 라우팅은 asset-service / asset.transaction.events여야 함');
    }
  } else if (!s['x-topic'] || !name.startsWith(s['x-topic'].replace(/\.events$/, '.'))) {
    problems.push(`x-topic ${s['x-topic']} 과 type 접두어 불일치`);
  }
  if (s.properties?.source?.const !== `/${s['x-producer']}`) problems.push('source const ≠ /x-producer');
  if (!f.split(path.sep).includes(s['x-producer'])) problems.push('생산 서비스 디렉터리가 아님');
  if (!/^\/data\/[A-Za-z]+$/.test(s['x-partition-key'] || '')) problems.push('x-partition-key 형식 오류');
  if (s['x-event-time'] && !/^\/data\/[A-Za-z]+$/.test(s['x-event-time'])) problems.push('x-event-time 형식 오류');
  problems.length ? bad(`event-schema ${rel(f)}: ${problems.join('; ')}`) : ok(`event-schema ${rel(f)} 메타 일관성`);
}

// ---------- 3. 예시 검증 ----------
function semanticErrors(schema, inst) {
  const errs = [];
  const ptr = schema['x-partition-key'];
  if (ptr && inst && typeof inst === 'object') {
    const key = pointerGet(inst, ptr);
    if (inst.partitionkey !== key) errs.push(`의미: partitionkey(${inst.partitionkey}) ≠ ${ptr}(${key})`);
    const subjId = typeof inst.subject === 'string' ? inst.subject.split('/')[1] : undefined;
    if (subjId !== key) errs.push(`의미: subject ID(${subjId}) ≠ ${ptr}(${key})`);
  }
  const timePtr = schema['x-event-time'];
  if (timePtr && inst && typeof inst === 'object') {
    const evTime = pointerGet(inst, timePtr);
    if (inst.time !== evTime) errs.push(`의미: time(${inst.time}) ≠ ${timePtr}(${evTime})`);
  }
  return errs;
}
const exampleFiles = [...parsed.keys()].filter((f) => /[\\/]examples[\\/][^\\/]+[\\/](valid|invalid)-[^\\/]+\.json$/.test(f));
for (const f of exampleFiles) {
  const name = path.basename(path.dirname(f));
  const schemaFile = path.join(path.dirname(path.dirname(path.dirname(f))), 'schemas', `${name}.schema.json`);
  const schema = parsed.get(schemaFile);
  if (!schema) { bad(`example ${rel(f)}: 대응 스키마 ${rel(schemaFile)} 없음`); continue; }
  const errs = [...validate(schema, parsed.get(f), schema), ...semanticErrors(schema, parsed.get(f))];
  const expectValid = path.basename(f).startsWith('valid-');
  if (expectValid) errs.length ? bad(`example ${rel(f)} 통과 기대: ${errs.slice(0, 3).join(' | ')}`) : ok(`example ${rel(f)} 통과`);
  else errs.length ? ok(`example ${rel(f)} 실패 기대 → 거부됨: ${errs[0]}`) : bad(`example ${rel(f)} 실패 기대인데 통과`);
}

// ---------- 4. OpenAPI ----------
const scopeDoc = [...parsed.entries()].find(([f]) => rel(f) === 'auth-service/scopes.yaml')?.[1];
const knownScopes = new Set((scopeDoc?.scopes || []).map((s) => s.name));
const commonFile = [...parsed.keys()].find((f) => rel(f) === 'platform-common/openapi/common-components.yaml');
const common = commonFile ? parsed.get(commonFile) : null;
const opIds = new Map();
const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace'];

function collectRefs(node, out = []) {
  if (Array.isArray(node)) node.forEach((n) => collectRefs(n, out));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) { if (k === '$ref' && typeof v === 'string') out.push(v); else collectRefs(v, out); }
  return out;
}
const deref = (doc, obj) => { let o = obj, n = 0; while (o && o.$ref && n++ < 10) o = pointerGet(doc, o.$ref.slice(1)); return o; };

const oasFiles = [...parsed.entries()].filter(([, d]) => d && typeof d === 'object' && typeof d.openapi === 'string');
for (const [f, doc] of oasFiles) {
  const name = rel(f);
  const problems = [];
  if (!/^3\.1\.\d+$/.test(doc.openapi)) problems.push(`openapi ${doc.openapi} (3.1.x 필요)`);
  if (!doc.info?.title || !doc.info?.version) problems.push('info.title/version 없음');
  for (const r of collectRefs(doc)) {
    if (!r.startsWith('#/')) problems.push(`외부 $ref 금지(자체 완결): ${r}`);
    else if (pointerGet(doc, r.slice(1)) === undefined) problems.push(`해석 불가 $ref ${r}`);
  }
  // 컴포넌트 스키마의 미지원 키워드 검사 (빈 인스턴스 대신 정적 스캔)
  const scan = (node, at) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach((n, i) => scan(n, `${at}/${i}`));
    for (const k of Object.keys(node)) if (!SUPPORTED.has(k) && !ANNOTATIONS.has(k) && !k.startsWith('x-')) problems.push(`미지원 스키마 키워드 ${k} @ ${at}`);
    for (const k of ['properties', 'patternProperties', '$defs']) if (node[k]) for (const [pk, pv] of Object.entries(node[k])) scan(pv, `${at}/${k}/${pk}`);
    for (const k of ['items', 'additionalProperties', 'not', 'if', 'then', 'else', 'propertyNames']) if (node[k] && typeof node[k] === 'object') scan(node[k], `${at}/${k}`);
    for (const k of ['allOf', 'anyOf', 'oneOf', 'prefixItems']) if (node[k]) node[k].forEach((n, i) => scan(n, `${at}/${k}/${i}`));
  };
  for (const [k, s] of Object.entries(doc.components?.schemas || {})) scan(s, `#/components/schemas/${k}`);

  let exampleCount = 0;
  for (const [p, item] of Object.entries(doc.paths || {})) {
    if (!p.startsWith('/api/v1/')) problems.push(`경로 ${p} 가 /api/v1/ 로 시작하지 않음`);
    const tmplParams = [...p.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
    for (const m of METHODS) {
      const op = item[m];
      if (!op) continue;
      const where = `${m.toUpperCase()} ${p}`;
      if (!op.operationId) problems.push(`${where}: operationId 없음`);
      else if (opIds.has(op.operationId)) problems.push(`${where}: operationId ${op.operationId} 중복(${opIds.get(op.operationId)})`);
      else opIds.set(op.operationId, name);
      const params = [...(item.parameters || []), ...(op.parameters || [])].map((x) => deref(doc, x));
      for (const t of tmplParams) if (!params.some((x) => x?.in === 'path' && x.name === t && x.required === true)) problems.push(`${where}: path 파라미터 ${t} 선언 없음`);
      const codes = Object.keys(op.responses || {});
      if (!codes.some((c) => /^[23]\d\d$/.test(c))) problems.push(`${where}: 2xx/3xx 응답 없음`);
      // x-oauth-standard: OAuth/OIDC 표준 엔드포인트(리다이렉트·logout_token 등)는 RFC 오류 형식을 따르므로 Problem 규칙 예외
      if (!op['x-oauth-standard']) for (const c of codes.filter((c) => /^[45]/.test(c))) {
        const resp = deref(doc, op.responses[c]);
        if (!resp?.content?.['application/problem+json']) problems.push(`${where} ${c}: application/problem+json 아님`);
      }
      for (const req of op.security || doc.security || []) for (const sc of Object.values(req).flat()) if (!knownScopes.has(sc)) problems.push(`${where}: 미등록 scope ${sc}`);
      // media-type examples 검증
      const media = [];
      const rb = deref(doc, op.requestBody);
      for (const [mt, mo] of Object.entries(rb?.content || {})) media.push([`${where} request ${mt}`, mo]);
      for (const c of codes) for (const [mt, mo] of Object.entries(deref(doc, op.responses[c])?.content || {})) media.push([`${where} ${c} ${mt}`, mo]);
      for (const [label, mo] of media) {
        for (const [exName, ex] of Object.entries(mo.examples || {})) {
          const exv = deref(doc, ex);
          if (!mo.schema) continue;
          exampleCount++;
          const errs = validate(mo.schema, exv.value, doc);
          errs.length ? problems.push(`${label} example ${exName}: ${errs.slice(0, 3).join(' | ')}`) : ok(`openapi ${name} ${label} example ${exName} 스키마 일치`);
        }
        for (const [exName, ex] of Object.entries(mo['x-invalid-examples'] || {})) {
          const errs = mo.schema ? validate(mo.schema, ex.value, doc) : [];
          if (!ex.expectError || !errs.some((e) => e.includes(ex.expectError))) problems.push(`${label} 무효 예시 ${exName}: '${ex.expectError}' 거부 기대, 결과: ${errs.join(' | ') || '통과'}`);
          else ok(`openapi ${name} ${label} 무효 예시 ${exName} 거부됨: ${ex.expectError}`);
        }
      }
    }
  }
  // 공통 컴포넌트 드리프트
  if (common && f !== commonFile) {
    for (const sec of ['securitySchemes', 'schemas', 'parameters', 'headers', 'responses']) {
      for (const [k, v] of Object.entries(common.components?.[sec] || {})) {
        const mine = doc.components?.[sec]?.[k];
        if (mine === undefined) problems.push(`공통 components.${sec}.${k} 누락`);
        else if (!deepEqual(mine, v)) problems.push(`공통 components.${sec}.${k} 가 원본과 다름`);
      }
    }
  }
  problems.length ? problems.forEach((m) => bad(`openapi ${name}: ${m}`)) : ok(`openapi ${name} 구조 검사 (예시 ${exampleCount}개 포함)`);
}

// ---------- 5. 서비스 간 교차 검사 (web-bff 등) ----------
// 서비스 이름 = contracts/ 바로 아래 디렉터리
const svcOf = (f) => rel(f).split('/')[0];
const opIndex = new Map(); // service -> operationId -> {op, doc}
for (const [f, doc] of oasFiles) {
  const m = new Map();
  for (const item of Object.values(doc.paths || {})) for (const mth of METHODS) if (item[mth]?.operationId) m.set(item[mth].operationId, { op: item[mth], doc });
  opIndex.set(svcOf(f), m);
}
const scopeByName = new Map((scopeDoc?.scopes || []).map((s) => [s.name, s]));
const TOKEN_FIELD = /token|jwt|bearer/i;
const ALLOWED_TOKEN_FIELDS = new Set(['csrfToken']);
for (const [f, doc] of oasFiles) {
  const name = rel(f);
  const svc = svcOf(f);
  const problems = [];
  let checks = 0;
  // 5-1 x-copied-from: 하위 서비스 원본과 동일해야 함
  for (const [k, s] of Object.entries(doc.components?.schemas || {})) {
    const from = s['x-copied-from'];
    if (!from) continue;
    checks++;
    const [srcSvc, ptr] = from.split('#');
    const srcDoc = oasFiles.find(([g]) => svcOf(g) === srcSvc)?.[1];
    const orig = srcDoc && pointerGet(srcDoc, ptr);
    const mine = { ...s }; delete mine['x-copied-from'];
    if (!orig) problems.push(`x-copied-from 원본 없음: ${from}`);
    else if (!deepEqual(mine, orig)) problems.push(`schemas.${k} 가 원본 ${from} 과 다름`);
  }
  // 5-2 x-downstream: 하위 operation 존재 + 그 scope 를 web-bff 가 얻을 수 있어야 함
  for (const [p, item] of Object.entries(doc.paths || {})) for (const m of METHODS) {
    const op = item[m];
    if (!op?.['x-downstream']) continue;
    for (const d of op['x-downstream']) {
      checks++;
      const target = opIndex.get(d.service)?.get(d.operationId);
      if (!target) { problems.push(`${op.operationId}: x-downstream ${d.service}.${d.operationId} 없음`); continue; }
      const reqs = target.op.security || target.doc.security || [];
      // 대안(OR) 중 하나라도 web-bff 가 만족 가능하면 통과
      const satisfiable = reqs.some((r) => Object.values(r).flat().every((sc) => {
        const s = scopeByName.get(sc);
        return s && (s.kind === 'user' || s.kind === 'oidc' || (s.kind === 'service' && (s.clients || []).includes(svc)));
      }));
      if (!satisfiable) problems.push(`${op.operationId}: ${d.service}.${d.operationId} 의 scope 를 ${svc} 가 얻을 수 없음`);
    }
  }
  // 5-3 브라우저 대상 문서: Bearer 미사용, 상태 변경 CSRF 필수, 응답에 토큰 필드 없음
  if (doc.info?.['x-browser-facing']) {
    const visited = new Set();
    const scanResp = (node, where) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) return node.forEach((n) => scanResp(n, where));
      if (node.$ref) { if (visited.has(node.$ref)) return; visited.add(node.$ref); scanResp(pointerGet(doc, node.$ref.slice(1)), where); }
      for (const pk of Object.keys(node.properties || {})) if (TOKEN_FIELD.test(pk) && !ALLOWED_TOKEN_FIELDS.has(pk)) problems.push(`${where}: 응답 스키마에 토큰 필드 ${pk}`);
      for (const [k, v] of Object.entries(node)) if (typeof v === 'object') scanResp(v, where);
    };
    for (const [p, item] of Object.entries(doc.paths || {})) for (const m of METHODS) {
      const op = item[m];
      if (!op) continue;
      checks++;
      const where = `${m.toUpperCase()} ${p}`;
      const reqs = op.security || doc.security || [];
      if (reqs.some((r) => 'platformOidc' in r)) problems.push(`${where}: 브라우저 대상 API가 Bearer(platformOidc) 사용`);
      const internal = op['x-oauth-standard'] && !reqs.some((r) => 'bffSession' in r);
      if (!['get', 'head', 'options'].includes(m) && !internal && (!reqs.length || !reqs.every((r) => 'csrfToken' in r && 'bffSession' in r))) problems.push(`${where}: 상태 변경 요청인데 세션+CSRF 필수 아님`);
      for (const [c, r] of Object.entries(op.responses || {})) {
        const resp = deref(doc, r);
        for (const h of Object.keys(resp?.headers || {})) if (/^(authorization|x-.*token)$/i.test(h)) problems.push(`${where} ${c}: 토큰성 응답 헤더 ${h}`);
        scanResp(resp, `${where} ${c}`);
      }
    }
  }
  if (checks) problems.length ? problems.forEach((m) => bad(`cross ${name}: ${m}`)) : ok(`cross ${name} 교차 검사 ${checks}건 (복사본·하위 operation·브라우저 규칙)`);
}

// 재동의 판정표: 가입 동의 계약이 있으면 필수. 조합 누락·중복과 발급 금지 규칙을 검사한다.
const authDoc = oasFiles.find(([f]) => rel(f) === 'auth-service/openapi/auth-service.openapi.yaml')?.[1];
if (authDoc?.components?.schemas?.RegistrationConsents) {
  const gate = [...parsed.entries()].find(([f]) => rel(f) === 'auth-service/consent-gate-cases.yaml')?.[1];
  const problems = [];
  // 축을 줄여 조합 검사를 피하지 못하도록 값 목록을 여기서 고정한다.
  const axes = {
    enforcement: [true, false],
    principals: ['HUMAN', 'ADMINISTRATOR'],
    steps: ['AUTHORIZE', 'CODE_EXCHANGE', 'REFRESH'],
    consents: ['VALID', 'NONE', 'PROVISIONAL', 'ADULT_ONLY', 'TERMS_ONLY', 'LOOKUP_FAILED'],
  };
  let combos = 0;
  if (!gate) problems.push('auth-service/consent-gate-cases.yaml 없음');
  else {
    for (const [k, v] of Object.entries(axes)) if (!deepEqual(gate[k], v)) problems.push(`${k} 값 목록이 다름`);
    for (const e of axes.enforcement) for (const p of axes.principals) for (const s of axes.steps) for (const c of axes.consents) {
      combos++;
      const where = `강제=${e} ${p} ${s} ${c}`;
      const hit = (gate.rules || []).filter((r) => r.enforcement?.includes(e) && r.principals?.includes(p) && r.steps?.includes(s) && r.consents?.includes(c));
      if (hit.length !== 1) { problems.push(`${where}: 규칙 ${hit.length}개`); continue; }
      const issue = !e || c === 'VALID';
      const denied = c === 'LOOKUP_FAILED' ? 'UNAVAILABLE' : s === 'AUTHORIZE' ? 'CONSENT_PAGE' : 'INVALID_GRANT';
      const want = issue ? 'ISSUE' : denied;
      if (hit[0].expect !== want) problems.push(`${where}: ${want} 기대, ${hit[0].expect}`);
    }
    const age = `만 ${gate.adultMinimumAge}세 이상`;
    if (gate.adultMinimumAge !== 19) problems.push('adultMinimumAge 는 19(D-B17)');
    for (const [f, doc] of oasFiles) {
      const media = doc.paths?.['/api/v1/registration-requirements']?.get?.responses?.['200']?.content?.['application/json'];
      for (const [n, ex] of Object.entries(media?.examples || {})) if (!ex.value.adultConfirmation.text.includes(age)) problems.push(`${rel(f)} 예시 ${n}: 성인 확인 문구에 '${age}' 없음`);
    }
  }
  if (gate) {
    const same = (label, got, want) => { if (!deepEqual(got, want)) problems.push(`${label}: ${JSON.stringify(want)} 기대, ${JSON.stringify(got)}`); };
    // 강제는 기본 OFF 이고 탈퇴 즉시 차단까지 확인해야 켤 수 있다.
    same('enforcementDefault', gate.enforcementDefault, false);
    same('enforcementPrerequisites', gate.enforcementPrerequisites, ['OFFICIAL_VERSIONS_CURRENT', 'GATE_READY_ON_ALL_AUTH_INSTANCES', 'REFUSER_WITHDRAWAL_READY', 'WITHDRAWAL_IMMEDIATE_REJECTION_VERIFIED']);
    // 재동의의 15분 허용이 탈퇴로 번지지 않아야 한다.
    same('existingAccessToken', gate.existingAccessToken, {
      reconsentRequired: { expect: 'ALLOW_UNTIL_EXPIRY', maxMinutes: 15 },
      withdrawn: { expect: 'REJECT_IMMEDIATELY', maxMinutes: 0 },
    });
    same('withdrawnRequests', gate.withdrawnRequests, [
      ['ACCESS_TOKEN', 401, 'AUTH_UNAUTHENTICATED'], ['AUTH_SESSION', 302, 'LOGIN_REQUIRED'], ['CODE_EXCHANGE', 400, 'invalid_grant'],
      ['REFRESH', 400, 'invalid_grant'], ['BFF_SESSION', 401, 'BFF_SESSION_REQUIRED'],
    ].map(([target, status, code]) => ({ target, status, code, lookupFailed: 503 })));
    same('submissions', gate.submissions, [
      ['REGISTER', 'ACCEPTED', 202, 'VERIFICATION_PENDING', 2], ['REGISTER', 'REPLAY_SAME_KEY', 202, 'VERIFICATION_PENDING', 0],
      ['REGISTER', 'CONCURRENT_SAME_KEY', 409, 'IDEMPOTENCY_REQUEST_IN_PROGRESS', 0], ['REGISTER', 'EXISTING_EMAIL', 202, 'VERIFICATION_PENDING', 0],
      ['REGISTER', 'VERSION_MISMATCH', 409, 'AUTH_REGISTRATION_CONSENT_OUTDATED', 0], ['REGISTER', 'STORE_FAILED', 503, 'DEPENDENCY_UNAVAILABLE', 0],
      ['RECONSENT', 'ACCEPTED', 303, 'RESUME_AUTHORIZATION', 2], ['RECONSENT', 'DUPLICATE', 303, 'RESUME_AUTHORIZATION', 0],
      ['RECONSENT', 'VERSION_MISMATCH', 409, 'SHOW_CURRENT_UNCHECKED', 0], ['RECONSENT', 'STORE_FAILED', 503, 'SHOW_RETRY', 0],
    ].map(([operation, situation, status, code, records]) => ({ operation, situation, status, code, records })));
  }
  // 가입 응답이 제출 결과 표를 모두 표현하는지, 공개 조회의 한도가 Auth/BFF 사이에서 맞는지 검사한다.
  const bffDoc = oasFiles.find(([f]) => rel(f) === 'web-bff/openapi/web-bff.openapi.yaml')?.[1];
  const policies = [];
  for (const [n, doc, reg] of [['auth-service', authDoc, '/api/v1/accounts'], ['web-bff', bffDoc, '/api/v1/registrations']]) {
    const post = doc?.paths?.[reg]?.post?.responses || {};
    const conflictCodes = Object.values(post['409']?.content?.['application/problem+json']?.examples || {}).map((e) => e.value.code).sort();
    if (!deepEqual(conflictCodes, ['AUTH_REGISTRATION_CONSENT_OUTDATED', 'IDEMPOTENCY_REQUEST_IN_PROGRESS'])) problems.push(`${n} 가입 409 예시 코드: ${conflictCodes.join(', ') || '없음'}`);
    if (!post['503']) problems.push(`${n} 가입 503 없음`);
    const get = doc?.paths?.['/api/v1/registration-requirements']?.get;
    for (const [status, code] of [['429', 'RATE_LIMITED'], ['503', 'DEPENDENCY_UNAVAILABLE']]) {
      const r = get?.responses?.[status];
      if (r?.headers?.['Retry-After']?.required !== true) problems.push(`${n} 가입 요건 ${status}: 필수 Retry-After 없음`);
      if (!Object.values(r?.content?.['application/problem+json']?.examples || {}).some((e) => e.value.code === code)) problems.push(`${n} 가입 요건 ${status}: ${code} 예시 없음`);
    }
    policies.push(get?.['x-request-policy'] || {});
  }
  const [ap, bp] = policies;
  const positive = (o, keys, n) => keys.forEach((k) => { if (!Number.isInteger(o[k]) || o[k] < 1) problems.push(`${n} x-request-policy.${k} 없음 또는 1 미만`); });
  positive(ap, ['clientPerMinute', 'concurrentPerInstance', 'timeoutMs'], 'auth-service');
  positive(bp, ['sourcePerMinute', 'totalPerMinute', 'concurrentPerInstance', 'timeoutMs'], 'web-bff');
  if (!(bp.sourcePerMinute <= bp.totalPerMinute && bp.totalPerMinute <= ap.clientPerMinute)) problems.push('요청 한도는 출처별 <= BFF 전체 <= Auth 여야 함');
  if (!(ap.timeoutMs < bp.timeoutMs)) problems.push('시간 제한은 Auth < BFF 여야 함');
  if (bp.automaticRetries !== 0) problems.push('BFF 자동 재시도는 0 이어야 함');
  problems.length ? problems.forEach((m) => bad(`consent-gate: ${m}`)) : ok(`consent-gate 재동의 판정 ${combos}개 조합`);
}

// 공통 OpenAPI Problem 과 JSON Schema problem-details 의 규칙 일치 (주석 제외 비교)
if (common) {
  const strip = (o) => JSON.parse(JSON.stringify(o, (k, v) => (['description', '$schema', '$id', 'title', '$defs'].includes(k) ? undefined : v)));
  const js = [...parsed.entries()].find(([f]) => rel(f) === 'platform-common/schemas/problem-details.schema.json')?.[1];
  if (js) {
    const a = strip(common.components.schemas.Problem); delete a.properties.errors.items;
    const b = strip(js); delete b.properties.errors.items; delete b.additionalProperties;
    deepEqual(a, b) && deepEqual(strip(common.components.schemas.FieldError), strip(js.$defs.fieldError))
      ? ok('Problem: OpenAPI 공통 컴포넌트 == JSON Schema 원본') : bad('Problem: OpenAPI 공통 컴포넌트와 JSON Schema 원본 불일치');
  }
}
if (unsupportedSeen.size) bad(`미지원 JSON Schema 키워드 사용: ${[...unsupportedSeen].join(', ')}`);

console.log(results.lines.join('\n'));
console.log(`\n합계: PASS ${results.pass} / FAIL ${results.fail}`);
process.exit(results.fail ? 1 : 0);
