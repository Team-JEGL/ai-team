#!/usr/bin/env python3
"""Validate producer fixtures against the exact platform-common Git object."""

import argparse
from copy import deepcopy
import itertools
import json
from pathlib import Path
import subprocess
import unittest

from jsonschema import Draft202012Validator
from referencing import Registry, Resource
import yaml


PIN = '00acb0329a3ebe0de375d39c2b87ab29e7a492d2'
ROOT = Path(__file__).resolve().parent.parent
TYPE = 'asset.reservation.changed.v1'
TOPIC = 'asset.transaction.events'
EVENTS = ROOT / 'asset-service/events'
EXAMPLES = EVENTS / 'examples' / TYPE
SCHEMAS = 'common-contracts/src/main/resources/schemas'
UPSTREAM_EXAMPLES = 'common-contracts/src/test/resources/examples/cloudevent-envelope'
TRANSITIONS = {
    (None, 'RESERVED'),
    ('RESERVED', 'CONFIRMED'),
    ('RESERVED', 'RELEASED'),
    ('CONFIRMED', 'COMPENSATED'),
}


def load_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def load_pinned(repo, path):
    return json.loads(subprocess.check_output(
        ['git', '--no-replace-objects', '-C', repo, 'show', f'{PIN}:{path}'], timeout=15,
    ))


def validator(schema, registry=Registry()):
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(
        schema, registry=registry, format_checker=Draft202012Validator.FORMAT_CHECKER,
    )


def record_errors(checker, topic, key, event):
    errors = [f'schema:{error.json_path}' for error in checker.iter_errors(event)]
    if errors:
        return errors
    reservation_id = event['data']['reservationId']
    if topic != TOPIC:
        errors.append('topic')
    if event['subject'] != f'reservation/{reservation_id}':
        errors.append('subject')
    if event['partitionkey'] != reservation_id:
        errors.append('partitionkey')
    if key != reservation_id:
        errors.append('Kafka key')
    return errors


def redelivery_errors(checker, original, redelivery):
    errors = record_errors(checker, *redelivery)
    if redelivery[2]['id'] != original[2]['id']:
        errors.append('redelivery id')
    return errors


class ProducerContract(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        schema = load_json(EVENTS / 'schemas' / f'{TYPE}.schema.json')
        cls.schema = schema
        cls.envelopes = {
            version: load_pinned(cls.repo, f'{SCHEMAS}/cloudevent-envelope-{version}.schema.json')
            for version in ('1.1.0', '1.2.0', '1.3.0')
        }
        envelope = cls.envelopes['1.3.0']
        if schema['allOf'] != [{'$ref': envelope['$id']}]:
            raise ValueError('Producer must reference the pinned 1.3.0 envelope')
        registry = Registry().with_resource(envelope['$id'], Resource.from_contents(envelope))
        cls.checker = validator(schema, registry)
        cls.valid = {path.stem: load_json(path) for path in sorted(EXAMPLES.glob('valid-*.json'))}

    def test_valid_examples(self):
        self.assertEqual(self.schema['x-topic'], TOPIC)
        self.assertEqual(self.schema['x-producer'], 'asset-service')
        self.assertEqual(self.schema['x-partition-key'], '/data/reservationId')
        self.assertEqual(len(self.valid), len(TRANSITIONS))
        self.assertEqual(len({event['id'] for event in self.valid.values()}), len(TRANSITIONS))
        self.assertEqual({
            (event['data']['previousStatus'], event['data']['reservationStatus'])
            for event in self.valid.values()
        }, TRANSITIONS)
        for name, event in self.valid.items():
            with self.subTest(name=name):
                self.assertEqual(event['dataschema'], self.schema['$id'])
                self.assertEqual(record_errors(
                    self.checker, TOPIC, event['data']['reservationId'], event,
                ), [])

    def test_invalid_examples(self):
        expected_errors = {
            'approval-pending': 'schema:$.data',
            'dataschema': 'schema:$.dataschema',
            'existing-reservation': 'schema:$.data',
            'no-transition': 'schema:$.data',
            'partitionkey': 'partitionkey',
            'reservation-absent': 'schema:$.data',
            'reservation-fenced': 'schema:$.data',
            'source': 'schema:$.source',
            'subject': 'subject',
            'type': 'schema:$.type',
        }
        paths = {p.stem.removeprefix('invalid-'): p for p in EXAMPLES.glob('invalid-*.json')}
        self.assertEqual(paths.keys(), expected_errors.keys())
        for name, path in sorted(paths.items()):
            with self.subTest(name=name):
                event = load_json(path)
                errors = record_errors(self.checker, TOPIC, event['data'].get('reservationId'), event)
                self.assertIn(expected_errors[name], errors)

    def test_openapi_transition_matrix(self):
        components = yaml.safe_load(
            (ROOT / 'asset-service/openapi/asset-opening.openapi.yaml').read_text(encoding='utf-8'),
        )['components']['schemas']
        statuses = components['ExistingReservation']['properties']['reservationStatus']['enum']
        status_names = ('Reserved', 'Confirmed', 'Released', 'Compensated')
        self.assertEqual(set(statuses), {
            components[name]['properties']['result']['const'] for name in status_names
        })
        self.assertEqual(self.envelopes['1.3.0']['$defs']['uuidV7']['pattern'],
                         components['Uuid7']['pattern'])
        sample = self.valid['valid-reserved']
        for old, new in itertools.product([None, *statuses], statuses):
            with self.subTest(old=old, new=new):
                event = sample | {'data': sample['data'] | {
                    'previousStatus': old, 'reservationStatus': new,
                }}
                self.assertEqual(self.checker.is_valid(event), (old, new) in TRANSITIONS)

    def test_payload_requires_both_uuid7_ids(self):
        event = self.valid['valid-reserved']
        for name in ('openingId', 'reservationId'):
            with self.subTest(field=name):
                data = event['data'].copy()
                del data[name]
                self.assertFalse(self.checker.is_valid(event | {'data': data}))
                data[name] = '00000000-0000-4000-8000-000000000000'
                self.assertFalse(self.checker.is_valid(event | {'data': data}))

    def test_transport_and_redelivery(self):
        event = self.valid['valid-reserved']
        key = event['data']['reservationId']
        original = (TOPIC, key, event)
        self.assertEqual(record_errors(self.checker, 'community.space.events', key, event), ['topic'])
        self.assertEqual(record_errors(self.checker, TOPIC, event['data']['openingId'], event),
                         ['Kafka key'])
        self.assertEqual(redelivery_errors(self.checker, original, deepcopy(original)), [])
        other_id = self.valid['valid-confirmed']['id']
        self.assertEqual(redelivery_errors(self.checker, original, (TOPIC, key, event | {
            'id': other_id,
        })), ['redelivery id'])

    def test_pinned_envelope_compatibility(self):
        upstream_asset = load_pinned(self.repo, f'{UPSTREAM_EXAMPLES}/valid-asset-reservation-changed.json')
        for attribute in ('source', 'type', 'dataschema'):
            self.assertEqual(upstream_asset[attribute], self.valid['valid-reserved'][attribute])
        self.assertEqual(upstream_asset['subject'], f"reservation/{upstream_asset['partitionkey']}")
        for version, envelope in self.envelopes.items():
            checker = validator(envelope)
            is_v130 = version == '1.3.0'
            for event in [upstream_asset, *self.valid.values()]:
                with self.subTest(version=version, event_id=event['id']):
                    self.assertEqual(checker.is_valid(event), is_v130)
        checker = validator(self.envelopes['1.3.0'])
        for name in (
            'valid-challenge-completed', 'valid-badge-awarded', 'valid-social-group-created',
            'valid-content-item-registered', 'valid-existing-social-follow-created',
            'valid-community-space-created', 'valid-asset-wallet-credited',
            'invalid-unlisted-source', 'invalid-unlisted-type', 'invalid-event-id-uuid-v4',
        ):
            with self.subTest(upstream=name):
                event = load_pinned(self.repo, f'{UPSTREAM_EXAMPLES}/{name}.json')
                self.assertEqual(checker.is_valid(event), name.startswith('valid-'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('platform_common_repo', help=f'local repository containing {PIN}')
    ProducerContract.repo = parser.parse_args().platform_common_repo
    unittest.main(argv=[__file__], verbosity=2)
