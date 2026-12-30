#!/usr/bin/env python3
"""Validate the Activity envelope proposal, event schemas, examples, and pending decision markers."""

import argparse
from collections import Counter
from copy import deepcopy
import json
from pathlib import Path
import re
import subprocess
import unittest

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

PIN = '00acb0329a3ebe0de375d39c2b87ab29e7a492d2'
ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = ROOT.parents[2]
DECISIONS_DOC = REPO_ROOT / 'docs/common-platfom/DECISIONS.md'
EVENTS = ROOT / 'activity-service/events'
SCHEMAS = 'common-contracts/src/main/resources/schemas'
UPSTREAM_EXAMPLES = 'common-contracts/src/test/resources/examples/cloudevent-envelope'
SOURCE = '/activity-service'
TOPIC = 'activity.record.events'
TYPES = tuple(f'activity.record.{verb}.v1' for verb in ('created', 'verified', 'corrected'))
DEFINED_EVENT_TYPES = ('activity.record.created.v1', 'activity.record.corrected.v1')
EXPECTED_TOP_PROPERTIES = {'source', 'type', 'subject', 'dataschema', 'data'}
EXPECTED_TARGET_FIELDS = {'namespace', 'type', 'id'}
EXPECTED_VERIFICATION_FIELDS = {'status', 'level'}
EXPECTED_DATA_REQUIRED = {
    'activity.record.created.v1': {
        'recordId',
        'activityType',
        'userId',
        'target',
        'viewedOn',
        'visibility',
        'platform',
        'verification',
        'recordedAt',
    },
    'activity.record.corrected.v1': {
        'recordId',
        'activityType',
        'userId',
        'target',
        'recordVersion',
        'correctionId',
        'previousViewedOn',
        'viewedOn',
        'correctedAt',
    },
}
EXPECTED_ENUMS = {
    'visibility': ['PRIVATE', 'FOLLOWERS', 'PUBLIC'],
    'platform': ['WEB', 'PROJECT_B'],
    'verification.status': [
        'SELF_REPORTED',
        'PENDING',
        'VERIFIED',
        'NOT_VERIFIED',
        'REVIEW_REQUIRED',
        'INVALIDATED',
    ],
    'verification.level': [
        'SELF_REPORTED',
        'EVIDENCE_ATTACHED',
        'PEER_CONFIRMED',
        'EXTERNAL_VERIFIED',
    ],
}
EXPECTED_INVALID = {
    'activity.record.created.v1': {
        'additional-property': 'schema:$.data',
        'missing-correlationid': 'schema:$',
        'partitionkey-mismatch': 'partitionkey',
        'subject-mismatch': 'subject',
        'wrong-source': 'schema:$.source',
    },
    'activity.record.corrected.v1': {
        'missing-correlationid': 'schema:$',
        'version-1': 'schema:$.data.recordVersion',
        'wrong-dataschema': 'schema:$.dataschema',
    },
}


def load_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def git(repo, *args):
    return subprocess.check_output(
        ['git', '--no-replace-objects', '-C', repo, *args], timeout=15,
    )


def load_pinned(repo, path):
    return json.loads(git(repo, 'show', f'{PIN}:{path}'))


def validator(schema, registry=Registry()):
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(
        schema, registry=registry, format_checker=Draft202012Validator.FORMAT_CHECKER,
    )


def record_errors(checker, topic, key, event):
    errors = [f'schema:{error.json_path}' for error in checker.iter_errors(event)]
    if errors:
        return errors
    record_id = event['data']['recordId']
    if topic != TOPIC:
        errors.append('topic')
    if event['subject'] != f'record/{record_id}':
        errors.append('subject')
    if event['partitionkey'] != record_id:
        errors.append('partitionkey')
    if key != record_id:
        errors.append('Kafka key')
    return errors


def redelivery_errors(checker, original, redelivery):
    errors = record_errors(checker, *redelivery)
    if redelivery[2]['id'] != original[2]['id']:
        errors.append('redelivery id')
    return errors


def collect_markers(node, key):
    found = set()
    if isinstance(node, dict):
        if key in node:
            val = node[key]
            if isinstance(val, list):
                found.update(val)
            else:
                found.add(val)
        for value in node.values():
            found.update(collect_markers(value, key))
    elif isinstance(node, list):
        for item in node:
            found.update(collect_markers(item, key))
    return found


def parse_decision_sections(markdown_text):
    sections = {}
    section_rows = {}
    current = None
    row_re = re.compile(r'^\|\s*([A-Za-z][A-Za-z0-9-]*)\s*\|')
    for line in markdown_text.splitlines():
        if line.startswith('## '):
            current = line[3:].strip()
            sections[current] = set()
            section_rows[current] = {}
            continue
        if current is None:
            continue
        match = row_re.match(line)
        if match and match.group(1) != 'ID':
            cells = [cell.strip() for cell in line.strip().strip('|').split('|')]
            sections[current].add(match.group(1))
            section_rows[current][match.group(1)] = cells
    return sections, section_rows


def parse_decisions_doc_ids(markdown_text):
    ids = set()
    row_re = re.compile(r'^\|\s*([A-Za-z][A-Za-z0-9-]*)\s*\|')
    for line in markdown_text.splitlines():
        match = row_re.match(line)
        if match and match.group(1) != 'ID':
            ids.add(match.group(1))
    return ids


class ActivityEnvelope(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.base = load_pinned(cls.repo, f'{SCHEMAS}/cloudevent-envelope-1.3.0.schema.json')
        cls.proposed = load_json(
            ROOT / 'platform-common/schemas/cloudevent-envelope-1.4.0-proposed.schema.json',
        )
        cls.before = validator(cls.base)
        cls.after = validator(cls.proposed)
        cls.sample = load_pinned(cls.repo, f'{UPSTREAM_EXAMPLES}/valid-challenge-completed.json')
        cls.registry = Registry().with_resource(
            cls.proposed['$id'], Resource.from_contents(cls.proposed),
        )
        cls.event_schemas = {
            event_type: load_json(EVENTS / 'schemas' / f'{event_type}.schema.json')
            for event_type in DEFINED_EVENT_TYPES
        }
        cls.event_checkers = {
            event_type: validator(schema, cls.registry)
            for event_type, schema in cls.event_schemas.items()
        }

    def test_schema_only_adds_activity_to_both_patterns(self):
        proposed = deepcopy(self.proposed)
        self.assertEqual(proposed.pop('x-base'), self.base['$id'])
        self.assertEqual(proposed['$id'], self.base['$id'].removesuffix('1.3.0') + '1.4.0')
        self.assertEqual(proposed['title'], self.base['title'].replace('1.3.0', '1.4.0'))
        proposed['$id'] = self.base['$id']
        proposed['title'] = self.base['title']
        for field in ('source', 'type'):
            pattern = proposed['properties'][field]['pattern']
            self.assertEqual(pattern.count('|activity|'), 1)
            proposed['properties'][field]['pattern'] = pattern.replace('|activity|', '|')
        self.assertEqual(proposed, self.base)

    def test_existing_envelope_verdicts_match(self):
        upstream_paths = git(self.repo, 'ls-tree', '-r', '--name-only', PIN, UPSTREAM_EXAMPLES)
        examples = {
            path: load_pinned(self.repo, path)
            for path in upstream_paths.decode().splitlines() if path.endswith('.json')
        }
        for path in sorted(ROOT.parent.rglob('examples/**/*.json')):
            if path.is_relative_to(ROOT):
                continue
            event = load_json(path)
            if 'specversion' in event or 'cloudevent-envelope' in path.parent.name:
                examples[str(path.relative_to(ROOT.parent))] = event

        counts = Counter()
        for path, event in examples.items():
            with self.subTest(path=path):
                before = self.before.is_valid(event)
                self.assertEqual(self.after.is_valid(event), before)
                counts[before] += 1
        self.assertGreater(counts[True], 0)
        self.assertGreater(counts[False], 0)
        print(f'기존 봉투 판정 동일 {sum(counts.values())}건 (통과 {counts[True]}, 거부 {counts[False]})')

    def test_activity_names_and_version_boundaries(self):
        frozen = [
            validator(load_pinned(self.repo, f'{SCHEMAS}/{name}.schema.json'))
            for name in (
                'cloudevent-envelope', 'cloudevent-envelope-1.1.0',
                'cloudevent-envelope-1.2.0', 'cloudevent-envelope-1.3.0',
            )
        ]
        for event_type in TYPES:
            # Envelope-only sample. The production data schema is checked separately.
            event = self.sample | {
                'source': SOURCE,
                'type': event_type,
                'dataschema': f'urn:team-jegl:contracts:activity-service:event:{event_type}',
                'subject': f"record/{self.sample['partitionkey']}",
                'data': {},
            }
            with self.subTest(event_type=event_type):
                self.after.validate(event)
                for checker in frozen:
                    self.assertEqual({err.json_path for err in checker.iter_errors(event)},
                                     {'$.source', '$.type'}, checker.schema['$id'])
                for field, value in (
                    ('source', TOPIC), ('source', '/activity'), ('source', '/unknown-service'),
                    ('type', TOPIC), ('type', event_type.removesuffix('.v1')),
                    ('type', event_type.removesuffix('1') + '0'), ('specversion', '1.4.0'),
                ):
                    with self.subTest(field=field, value=value):
                        self.assertEqual(
                            {err.json_path for err in self.after.iter_errors(event | {field: value})},
                            {f'$.{field}'},
                        )

    def test_event_schemas_metadata_and_envelope_ref(self):
        for event_type, schema in self.event_schemas.items():
            with self.subTest(event_type=event_type):
                self.assertEqual(schema['$schema'], 'https://json-schema.org/draft/2020-12/schema')
                self.assertEqual(schema['$id'], f'urn:team-jegl:contracts:activity-service:event:{event_type}')
                self.assertEqual(schema['allOf'], [{'$ref': self.proposed['$id']}])
                self.assertEqual(schema['x-topic'], TOPIC)
                self.assertEqual(schema['x-producer'], 'activity-service')
                self.assertEqual(schema['x-partition-key'], '/data/recordId')
                self.assertIn('correlationid', schema['required'])
                self.assertEqual(set(schema['properties'].keys()), EXPECTED_TOP_PROPERTIES)
                self.assertEqual(schema['properties']['source']['const'], SOURCE)
                self.assertEqual(schema['properties']['type']['const'], event_type)
                self.assertEqual(schema['properties']['dataschema']['const'], schema['$id'])
                self.assertFalse(schema['$defs']['data']['additionalProperties'])
        for consumer in self.event_schemas['activity.record.created.v1']['x-consumers']:
            self.assertIn('예정', consumer)

    def test_event_data_schema_fields_and_enums(self):
        for event_type, schema in self.event_schemas.items():
            with self.subTest(event_type=event_type):
                data = schema['$defs']['data']
                expected_fields = EXPECTED_DATA_REQUIRED[event_type]
                self.assertEqual(set(data['required']), expected_fields)
                self.assertEqual(len(data['required']), len(expected_fields))
                self.assertEqual(set(data['properties'].keys()), expected_fields)
                self.assertFalse(data['additionalProperties'])

                props = data['properties']
                self.assertEqual(props['activityType']['const'], 'CONTENT_VIEWING')

                target = props['target']
                self.assertEqual(set(target['required']), EXPECTED_TARGET_FIELDS)
                self.assertEqual(set(target['properties'].keys()), EXPECTED_TARGET_FIELDS)
                self.assertFalse(target['additionalProperties'])
                self.assertEqual(target['properties']['namespace']['const'], 'platform')
                self.assertEqual(target['properties']['type']['const'], 'content')

                if event_type == 'activity.record.created.v1':
                    self.assertEqual(props['visibility']['enum'], EXPECTED_ENUMS['visibility'])
                    self.assertEqual(props['platform']['enum'], EXPECTED_ENUMS['platform'])
                    verification = props['verification']
                    self.assertEqual(set(verification['required']), EXPECTED_VERIFICATION_FIELDS)
                    self.assertEqual(set(verification['properties'].keys()), EXPECTED_VERIFICATION_FIELDS)
                    self.assertFalse(verification['additionalProperties'])
                    self.assertEqual(
                        verification['properties']['status']['enum'],
                        EXPECTED_ENUMS['verification.status'],
                    )
                    self.assertEqual(
                        verification['properties']['level']['enum'],
                        EXPECTED_ENUMS['verification.level'],
                    )
                elif event_type == 'activity.record.corrected.v1':
                    self.assertEqual(props['recordVersion']['type'], 'integer')
                    self.assertEqual(props['recordVersion']['minimum'], 2)

    def test_event_examples_and_transport_rules(self):
        for event_type in DEFINED_EVENT_TYPES:
            checker = self.event_checkers[event_type]
            example_dir = EVENTS / 'examples' / event_type
            valid_paths = sorted(example_dir.glob('valid-*.json'))
            self.assertGreater(len(valid_paths), 0, f'No valid examples for {event_type}')
            for path in valid_paths:
                with self.subTest(event_type=event_type, example=path.name):
                    event = load_json(path)
                    record_id = event['data']['recordId']
                    self.assertEqual(record_errors(checker, TOPIC, record_id, event), [])
                    self.assertEqual(
                        {err.json_path for err in self.before.iter_errors(event)},
                        {'$.source', '$.type'},
                    )
                    self.assertEqual(record_errors(checker, 'content.catalog.events', record_id, event), ['topic'])
                    self.assertEqual(record_errors(checker, TOPIC, event['data']['userId'], event), ['Kafka key'])
                    original = (TOPIC, record_id, event)
                    self.assertEqual(redelivery_errors(checker, original, deepcopy(original)), [])
                    self.assertEqual(
                        redelivery_errors(
                            checker,
                            original,
                            (TOPIC, record_id, event | {'id': '019b6c00-0000-7000-8000-ffffffffffff'}),
                        ),
                        ['redelivery id'],
                    )

            invalid_paths = {
                path.stem.removeprefix('invalid-'): path
                for path in example_dir.glob('invalid-*.json')
            }
            self.assertEqual(invalid_paths.keys(), EXPECTED_INVALID[event_type].keys())
            for name, path in sorted(invalid_paths.items()):
                with self.subTest(event_type=event_type, invalid=name):
                    event = load_json(path)
                    errors = record_errors(checker, TOPIC, event['data'].get('recordId'), event)
                    self.assertIn(EXPECTED_INVALID[event_type][name], errors)

    def test_decision_and_pending_decision_markers_defined(self):
        sections, section_rows = parse_decision_sections(
            (ROOT / 'DECISIONS_PENDING.md').read_text(encoding='utf-8'),
        )
        decided_heading = next(h for h in sections if h.startswith('1.'))
        pending_heading = next(h for h in sections if h.startswith('2.'))
        decided = sections[decided_heading]
        pending = sections[pending_heading]
        decisions_doc_ids = parse_decisions_doc_ids(DECISIONS_DOC.read_text(encoding='utf-8'))
        self.assertTrue(
            decided.issubset(decisions_doc_ids),
            f'DECISIONS.md에 없는 결정 ID: {decided - decisions_doc_ids}',
        )
        self.assertTrue({'D-V41-125', 'D-V41-126'}.issubset(decided))
        self.assertTrue({'AC-D08', 'AC-D09'}.issubset(pending))
        for pending_id, cells in section_rows[pending_heading].items():
            with self.subTest(pending_id=pending_id):
                self.assertEqual(len(cells), 5, f'{pending_id} 행은 5개 열(ID·항목·정할 시점·사유·기본 동작)이어야 함')
                self.assertTrue(cells[2], f'{pending_id} 정할 시점 누락')
                self.assertTrue(cells[4], f'{pending_id} 확정 전 기본 동작 누락')
        referenced_decided = set()
        referenced_pending = set()
        for schema in self.event_schemas.values():
            referenced_decided.update(collect_markers(schema, 'x-decision'))
            referenced_pending.update(collect_markers(schema, 'x-pending-decision'))
        self.assertTrue(referenced_decided)
        self.assertTrue(referenced_pending)
        self.assertTrue({'D-V41-125', 'D-V41-126'}.issubset(referenced_decided))
        self.assertTrue(referenced_decided.issubset(decided), f'Undefined x-decision: {referenced_decided - decided}')
        self.assertTrue(
            referenced_decided.issubset(decisions_doc_ids),
            f'DECISIONS.md에 없는 x-decision: {referenced_decided - decisions_doc_ids}',
        )
        self.assertEqual(referenced_pending, pending)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('platform_common_repo', help=f'local repository containing {PIN}')
    ActivityEnvelope.repo = parser.parse_args().platform_common_repo
    unittest.main(argv=[__file__], verbosity=2)
