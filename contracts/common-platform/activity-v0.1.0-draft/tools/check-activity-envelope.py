#!/usr/bin/env python3
"""Compare the Activity envelope proposal with the pinned platform-common release schema."""

import argparse
from collections import Counter
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import unittest

from jsonschema import Draft202012Validator

PIN = '00acb0329a3ebe0de375d39c2b87ab29e7a492d2'
ROOT = Path(__file__).resolve().parent.parent
SCHEMAS = 'common-contracts/src/main/resources/schemas'
UPSTREAM_EXAMPLES = 'common-contracts/src/test/resources/examples/cloudevent-envelope'
SOURCE = '/activity-service'
TOPIC = 'activity.record.events'
TYPES = tuple(f'activity.record.{verb}.v1' for verb in ('created', 'verified', 'corrected'))


def load_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def git(repo, *args):
    return subprocess.check_output(
        ['git', '--no-replace-objects', '-C', repo, *args], timeout=15,
    )


def load_pinned(repo, path):
    return json.loads(git(repo, 'show', f'{PIN}:{path}'))


def validator(schema):
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema, format_checker=Draft202012Validator.FORMAT_CHECKER)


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
            # Envelope-only sample. The production data schema is a separate contract.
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


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('platform_common_repo', help=f'local repository containing {PIN}')
    ActivityEnvelope.repo = parser.parse_args().platform_common_repo
    unittest.main(argv=[__file__], verbosity=2)
