#!/usr/bin/env python3
"""Exercise D-V41-123 against the opening contract for one reservation."""

from collections import Counter
from copy import deepcopy
import json
from pathlib import Path
import unittest

from jsonschema import Draft202012Validator
import yaml


ROOT = Path(__file__).resolve().parent.parent
API = yaml.safe_load((ROOT / 'asset-service/openapi/asset-opening.openapi.yaml').read_text())
OPS = {path['post']['operationId']: path['post'] for path in API['paths'].values()}
COMP = OPS['compensateOpeningEntitlement']
CONFIRM = OPS['confirmOpeningEntitlement']
POLICY = COMP['x-compensation-policy']
BODY = COMP['requestBody']['content']['application/json']['examples']['abandoned']['value']


def media(op, status):
    response = op['responses'][str(status)]
    if '$ref' in response:
        response = API['components']['responses'][response['$ref'].split('/')[-1]]
    return next(iter(response['content'].values()))


def example(op, status, name):
    return media(op, status)['examples'][name]['value']


class Reservation:
    def __init__(self, state='RESERVED', policy=POLICY):
        self.key = example(CONFIRM, 200, 'confirmed')['reservationId']
        self.state = state
        self.policy = policy
        self.bound = None
        self.saved = {}
        self.counts = Counter()

    def reject(self, op, code):
        key = op['operationId']
        if key not in self.saved:
            failure = self.policy['preconditionFailure']
            result = example(op, 409, code.lower())
            if op is COMP and code == failure['code'] and not failure[self.state]['storeResult']:
                return result
            self.saved[key] = result
        return self.saved[key]

    def compensate(self, body):
        failure = self.policy['preconditionFailure']
        fingerprint = json.dumps(body, sort_keys=True)
        if self.bound is not None and fingerprint != self.bound:
            problem = example(COMP, 409, failure['code'].lower())
            return 422, dict(problem, status=422, code='IDEMPOTENCY_KEY_MISMATCH',
                             title='IDEMPOTENCY_KEY_MISMATCH',
                             type='urn:team-jegl:problem:idempotency-key-mismatch')
        if COMP['operationId'] in self.saved:
            return 409, self.saved[COMP['operationId']]
        if self.state != self.policy['requiredState']:
            self.counts.update(failure['effects'])
            if failure[self.state]['bindBody']:
                self.bound = fingerprint
            return failure['status'], self.reject(COMP, failure['code'])
        pending = self.policy['pending']
        if pending['bindBody']:
            self.bound = fingerprint
        if self.counts['approvals'] < pending['maxPerReservation']:
            self.counts['approvals'] += 1
        status = pending['status']
        response = example(COMP, status, 'approvalPending')
        self.counts.update(pending['effects'])
        return status, response


class CompensationTest(unittest.TestCase):
    def validate(self, op, status, response):
        schema = media(op, status)['schema']
        Draft202012Validator({'components': API['components'], 'allOf': [schema]}).validate(response)

    def check(self, model, expected, body=BODY):
        before = deepcopy(vars(model))
        status, response = model.compensate(body)
        if expected == 422:
            self.assertEqual(vars(model), before)
            self.assertEqual(response['title'], response['code'])
        else:
            self.assertEqual(model.bound, json.dumps(BODY, sort_keys=True), 'fingerprint')
        self.assertEqual(status, expected)
        self.validate(COMP, status, response)
        if status == 202:
            self.assertEqual(response['result'], 'APPROVAL_PENDING')
            self.assertEqual(response['reservationId'], model.key)
            self.assertEqual(model.counts, {'approvals': 1})
            self.assertFalse(model.saved)
        else:
            self.assertTrue(response['instance'].endswith(f'/{model.key}/compensate'))
            self.assertEqual(response['status'], status)
            self.assertEqual(response['code'], 'ASSET_COMPENSATION_PRECONDITION_FAILED'
                             if status == 409 else 'IDEMPOTENCY_KEY_MISMATCH')

        return response

    def early(self, model):
        self.check(model, 409)
        self.assertFalse(model.saved, 'RESERVED result')
        self.assertFalse(model.counts)
        self.check(model, 422, {'reason': 'CHANGED'})

    def test_retry_after_confirm(self):
        model = Reservation()
        self.early(model)
        confirmed = example(CONFIRM, 200, 'confirmed')
        self.validate(CONFIRM, 200, confirmed)
        model.state = confirmed['result']
        self.assertEqual(model.key, confirmed['reservationId'])
        self.check(model, 422, {'reason': 'CHANGED'})
        self.check(model, 202)
        self.check(model, 202)
        self.check(model, 422, {'reason': 'CHANGED'})

    def test_first_after_confirm(self):
        model = Reservation('CONFIRMED')
        self.check(model, 202)
        self.check(model, 422, {'reason': 'CHANGED'})
        self.check(model, 202)

    def released(self, model):
        original = self.check(model, 409)
        self.assertEqual(model.saved, {COMP['operationId']: original}, 'RELEASED result')
        self.assertEqual(self.check(model, 409), original)
        self.check(model, 422, {'reason': 'CHANGED'})
        self.assertFalse(model.counts)

    def test_release_after_early_request(self):
        model = Reservation()
        self.early(model)
        model.state = 'RELEASED'
        self.check(model, 422, {'reason': 'CHANGED'})
        self.released(model)

    def test_first_after_release(self):
        self.released(Reservation('RELEASED'))

    def test_invalid_policies(self):
        for state, field, value, check, message in [
            ('RESERVED', 'storeResult', True, self.early, 'RESERVED result'),
            ('RESERVED', 'bindBody', False, self.early, 'fingerprint'),
            ('RELEASED', 'storeResult', False, self.released, 'RELEASED result'),
        ]:
            with self.subTest(state=state, field=field):
                policy = deepcopy(POLICY)
                policy['preconditionFailure'][state][field] = value
                with self.assertRaisesRegex(AssertionError, message):
                    check(Reservation(state, policy))

    def test_other_rejections_replay(self):
        for command, code in [('reserve', 'ASSET_RESERVE_REJECTED'),
                              ('confirm', 'ASSET_CONFIRM_REJECTED'),
                              ('release', 'ASSET_RESERVATION_ALREADY_CONFIRMED')]:
            with self.subTest(command=command):
                op = OPS[command + 'OpeningEntitlement']
                model = Reservation()
                original = model.reject(op, code)
                self.validate(op, 409, original)
                self.assertEqual(original['code'], code)
                model.state = 'RELEASED'
                self.assertEqual(model.saved[op['operationId']], original)
                self.assertEqual(model.reject(op, None), original)


if __name__ == '__main__':
    unittest.main()
