#!/usr/bin/env python3
"""개설 요청 상태·결과 조합 전수 검사 (Draft 2020-12).

OPENING_FLOW.md 1.1 표(O1~O14)를 기준(오라클)으로 읽고, 아래 두 스키마가 표와 정확히 같은 조합만 받는지 모든 조합을 대입해 확인한다.
  - OpenAPI components.schemas.SpaceOpening (조회 계약)
  - community.space.opening-settled.v1 이벤트의 data (종결 행만, status 대신 outcome)

대입 축: method 3 × status 8(이벤트는 outcome 2) × assetOutcome 7 × assetReservationId(null·UUID) × settledAt(null·시각, 조회만)
        × notReservedBasis(null·2종) × failureCode(null·5종). 조회 12,096건, 이벤트 1,512건.
표의 행이 서로 겹치지 않는지(한 조합이 두 행에 맞지 않는지)도 확인한다.

필요: python3, jsonschema>=4.18(Draft 2020-12, referencing), PyYAML. 새 설치 없이 이미 있는 환경에서 돌린다.
  python3 -I tools/check-opening-matrix.py [community-v0.1.0 폴더]
"""
import copy, itertools, json, pathlib, re, sys

import yaml
from jsonschema import Draft202012Validator
from referencing import Registry, Resource
from referencing.jsonschema import DRAFT202012

ROOT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent)
PASS = FAIL = 0


def check(cond, msg, detail=''):
    global PASS, FAIL
    if cond:
        PASS += 1
        print(f'PASS  {msg}')
    else:
        FAIL += 1
        print(f'FAIL  {msg}' + (f': {detail}' if detail else ''))


# ---- 1. 표 읽기 (오라클) ----
ROWS = []
for line in (ROOT / 'OPENING_FLOW.md').read_text(encoding='utf-8').split('\n'):
    if not re.match(r'^\|\s*O\d+\s*\|', line):
        continue
    c = [x.strip() for x in line.strip().strip('|').split('|')]
    ROWS.append({'id': c[0], 'method': set(c[1].split('·')), 'status': set(c[2].split('·')), 'assetOutcome': c[3],
                 'rid': c[4], 'settled': c[5], 'basis': c[6], 'failure': c[7]})
check([r['id'] for r in ROWS] == [f'O{i}' for i in range(1, 15)], 'OPENING_FLOW 1.1 표 O1~O14 읽음', [r['id'] for r in ROWS])

METHODS = ['PERMISSION', 'AI_EVENT', 'ENTITLEMENT_ITEM']
STATUSES = ['REQUESTED', 'ASSET_RESERVED', 'SPACE_DRAFTED', 'ASSET_CONFIRMED', 'RELEASING', 'COMPENSATING', 'COMPLETED', 'FAILED']
OUTCOMES = ['NONE', 'UNKNOWN', 'RESERVED', 'CONFIRMED', 'NOT_RESERVED', 'RELEASED', 'COMPENSATED']
BASES = [None, 'RESERVE_REJECTED', 'RESERVATION_FENCED']
FAILURES = [None, 'ENTITLEMENT_UNAVAILABLE', 'RESERVATION_FAILED', 'SPACE_CREATION_FAILED', 'CANCELLED', 'OPENING_ABANDONED']
RID, AT = '01a22161-fe80-7000-8000-00000000e7ff', '2026-12-07T00:00:00Z'


def field_ok(spec, value):
    if spec == '필수':
        return value is not None
    if spec == '금지':
        return value is None
    return value in spec.split('·')


def matching_rows(method, status, outcome, rid, settled, basis, failure, event):
    hits = []
    for r in ROWS:
        if method in r['method'] and status in r['status'] and outcome == r['assetOutcome'] and field_ok(r['rid'], rid) \
                and field_ok(r['basis'], basis) and field_ok(r['failure'], failure) and (event or field_ok(r['settled'], settled)):
            hits.append(r['id'])
    return hits


# ---- 2. 스키마 읽기 ----
class Loader(yaml.SafeLoader):
    pass


# YAML 1.2처럼 타임스탬프를 문자열로 둔다(T-0의 eemeli yaml과 같은 동작)
Loader.yaml_implicit_resolvers = {k: [r for r in v if r[0] != 'tag:yaml.org,2002:timestamp'] for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()}
oas = yaml.load((ROOT / 'community-service/openapi/community-service.openapi.yaml').read_text(encoding='utf-8'), Loader=Loader)
OAS_ID = 'urn:check:community-openapi'
res = copy.deepcopy(oas)
res['$id'] = OAS_ID
registry = Registry().with_resource(OAS_ID, Resource(res, specification=DRAFT202012))
for p in list((ROOT / 'community-service/events/schemas').glob('*.json')) + list((ROOT / 'platform-common/schemas').glob('*.json')):
    d = json.loads(p.read_text(encoding='utf-8'))
    registry = registry.with_resource(d['$id'], Resource(d, specification=DRAFT202012))
ev_schema = json.loads((ROOT / 'community-service/events/schemas/community.space.opening-settled.v1.schema.json').read_text(encoding='utf-8'))
ev_data_ref = {'$ref': ev_schema['$id'] + '#/$defs/data'}

so_validator = Draft202012Validator({'$ref': OAS_ID + '#/components/schemas/SpaceOpening'}, registry=registry)
ev_validator = Draft202012Validator(ev_data_ref, registry=registry)

# 스키마 분기 title 이 표의 행과 1:1 인지
so_titles = [b.get('title') for b in oas['components']['schemas']['SpaceOpening'].get('oneOf', [])]
ev_titles = [b.get('title') for b in ev_schema['$defs']['data'].get('oneOf', [])]
check(so_titles == [r['id'] for r in ROWS], 'SpaceOpening oneOf 분기 = 표 O1~O14', so_titles)
check(ev_titles == [r['id'] for r in ROWS if r['status'] & {'COMPLETED', 'FAILED'}], '이벤트 oneOf 분기 = 표의 종결 행', ev_titles)

ITEM = {'namespace': 'asset', 'type': 'item-instance', 'id': '01a22161-fe80-7000-8000-00000000e5ff'}
ACTOR = {'principal': {'type': 'USER', 'id': '01a22161-fe80-7000-8000-00000000a001'},
         'executedBy': {'type': 'USER', 'id': '01a22161-fe80-7000-8000-00000000a001'}, 'authority': None}


def base(method):
    return {'openingId': '01a22161-fe80-7000-8000-00000000e6ff', 'spaceId': '01a22161-fe80-7000-8000-00000000f1ff', 'type': 'CHANNEL',
            'method': method, 'entitlementItemRef': ITEM if method == 'ENTITLEMENT_ITEM' else None, 'requestedBy': ACTOR, 'createdAt': AT}


# ---- 3. 조회 계약 전수 대입 ----
total = overlaps = 0
mismatch = []
row_hits = {r['id']: 0 for r in ROWS}
for method, status, outcome, rid, settled, basis, failure in itertools.product(METHODS, STATUSES, OUTCOMES, [None, RID], [None, AT], BASES, FAILURES):
    inst = dict(base(method), status=status, assetOutcome=outcome, assetReservationId=rid, settledAt=settled, notReservedBasis=basis, failureCode=failure)
    hits = matching_rows(method, status, outcome, rid, settled, basis, failure, event=False)
    overlaps += len(hits) > 1
    for h in hits:
        row_hits[h] += 1
    expect = len(hits) == 1
    got = so_validator.is_valid(inst)
    total += 1
    if got != expect:
        mismatch.append((method, status, outcome, rid is not None, settled is not None, basis, failure, 'schema=' + ('valid' if got else 'invalid'), 'table=' + ('/'.join(hits) or '-')))
check(overlaps == 0, f'표의 행끼리 겹치지 않음(조회 {total}개 조합)')
check(all(v > 0 for v in row_hits.values()), '표의 모든 행이 적어도 한 조합에 쓰임', row_hits)
valid_cnt = sum(row_hits.values())
check(not mismatch, f'SpaceOpening 전수 대입 {total}건: 스키마 판정 == 표 (유효 {valid_cnt}, 무효 {total - valid_cnt})', mismatch[:5])

# 리뷰 지적 조합과 상태별 대표 위반(회귀)
named = [
    ('ASSET_RESERVED+NOT_RESERVED+RESERVATION_FENCED 거부', dict(status='ASSET_RESERVED', assetOutcome='NOT_RESERVED', assetReservationId=None, settledAt=None, notReservedBasis='RESERVATION_FENCED', failureCode=None), False),
    ('ASSET_CONFIRMED+NOT_RESERVED+RESERVE_REJECTED 거부', dict(status='ASSET_CONFIRMED', assetOutcome='NOT_RESERVED', assetReservationId=None, settledAt=None, notReservedBasis='RESERVE_REJECTED', failureCode=None), False),
    ('ASSET_RESERVED+RESERVED+예약 ID 없음 거부', dict(status='ASSET_RESERVED', assetOutcome='RESERVED', assetReservationId=None, settledAt=None, notReservedBasis=None, failureCode=None), False),
    ('ASSET_CONFIRMED+RESERVED 거부(확정 뒤 결과는 CONFIRMED)', dict(status='ASSET_CONFIRMED', assetOutcome='RESERVED', assetReservationId=RID, settledAt=None, notReservedBasis=None, failureCode=None), False),
    ('ASSET_CONFIRMED+CONFIRMED+예약 ID 유효', dict(status='ASSET_CONFIRMED', assetOutcome='CONFIRMED', assetReservationId=RID, settledAt=None, notReservedBasis=None, failureCode=None), True),
    ('SPACE_DRAFTED+UNKNOWN 거부', dict(status='SPACE_DRAFTED', assetOutcome='UNKNOWN', assetReservationId=None, settledAt=None, notReservedBasis=None, failureCode=None), False),
    ('RELEASING+NOT_RESERVED 거부(종결 전)', dict(status='RELEASING', assetOutcome='NOT_RESERVED', assetReservationId=None, settledAt=None, notReservedBasis='RESERVATION_FENCED', failureCode='RESERVATION_FAILED'), False),
    ('COMPLETED+NOT_RESERVED 거부', dict(status='COMPLETED', assetOutcome='NOT_RESERVED', assetReservationId=None, settledAt=AT, notReservedBasis='RESERVE_REJECTED', failureCode=None), False),
    ('FAILED+NOT_RESERVED+FENCED+ENTITLEMENT_UNAVAILABLE 거부(거부 확정은 RESERVE_REJECTED)', dict(status='FAILED', assetOutcome='NOT_RESERVED', assetReservationId=None, settledAt=AT, notReservedBasis='RESERVATION_FENCED', failureCode='ENTITLEMENT_UNAVAILABLE'), False),
    ('FAILED+NONE(개설권) 거부', dict(status='FAILED', assetOutcome='NONE', assetReservationId=None, settledAt=AT, notReservedBasis=None, failureCode='CANCELLED'), False),
]
for name, fields, want in named:
    check(so_validator.is_valid(dict(base('ENTITLEMENT_ITEM'), **fields)) == want, f'조회 회귀: {name}')

# ---- 4. 정산 이벤트 data 전수 대입 ----
total = 0
mismatch = []
ev_valid = 0
for method, outcome_st, outcome, rid, basis, failure in itertools.product(METHODS, ['COMPLETED', 'FAILED'], OUTCOMES, [None, RID], BASES, FAILURES):
    inst = dict(base(method), outcome=outcome_st, assetOutcome=outcome, assetReservationId=rid, notReservedBasis=basis, failureCode=failure, settledAt=AT)
    inst.pop('createdAt')
    hits = matching_rows(method, outcome_st, outcome, rid, AT, basis, failure, event=True)
    expect = len(hits) == 1
    ev_valid += expect
    got = ev_validator.is_valid(inst)
    total += 1
    if got != expect:
        mismatch.append((method, outcome_st, outcome, rid is not None, basis, failure, 'schema=' + ('valid' if got else 'invalid'), 'table=' + ('/'.join(hits) or '-')))
check(not mismatch, f'opening-settled.v1 data 전수 대입 {total}건: 스키마 판정 == 표의 종결 행 (유효 {ev_valid}, 무효 {total - ev_valid})', mismatch[:5])

# ---- 5. OpenAPI·이벤트 예시가 표의 어느 행에 맞는지 ----
for path, item in oas['paths'].items():
    for m, op in item.items():
        if m not in ('get', 'post') or not isinstance(op, dict):
            continue
        for code, r in op.get('responses', {}).items():
            for c in (r.get('content') or {}).values():
                if c.get('schema', {}).get('$ref') != '#/components/schemas/SpaceOpening':
                    continue
                for en, e in (c.get('examples') or {}).items():
                    v = e['value']
                    hits = matching_rows(v['method'], v['status'], v['assetOutcome'], v['assetReservationId'], v['settledAt'], v['notReservedBasis'], v['failureCode'], event=False)
                    check(len(hits) == 1 and so_validator.is_valid(v), f'OpenAPI 예시 {op["operationId"]} {code} {en} → {"/".join(hits) or "표에 없음"}')
for ex in sorted((ROOT / 'community-service/events/examples/community.space.opening-settled.v1').glob('*.json')):
    v = json.loads(ex.read_text(encoding='utf-8'))['data']
    hits = matching_rows(v.get('method'), v.get('outcome'), v.get('assetOutcome'), v.get('assetReservationId'), AT, v.get('notReservedBasis'), v.get('failureCode'), event=True)
    want = ex.name.startswith('valid-')
    check((len(hits) == 1) == want and ev_validator.is_valid(v) == want, f'이벤트 예시 {ex.name} → {"/".join(hits) or "표에 없음"} ({"유효" if want else "무효"} 기대)')

print(f'\n합계: PASS {PASS} / FAIL {FAIL}')
sys.exit(1 if FAIL else 0)
