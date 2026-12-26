#!/usr/bin/env python3
"""Exercise D-V41-123 against the opening contract for one reservation."""

from collections import Counter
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
            if op is COMP and code == failure['code'] and not failure['storeResult']:
                return result
            self.saved[key] = result
        return self.saved[key]

    def compensate(self, body):
        failure = self.policy['preconditionFailure']
        if self.bound is not None and body != self.bound:
            problem = example(COMP, 409, failure['code'].lower())
            return 422, dict(problem, status=422, code='IDEMPOTENCY_KEY_MISMATCH',
                             title='IDEMPOTENCY_KEY_MISMATCH',
                             type='urn:team-jegl:problem:idempotency-key-mismatch')
        if COMP['operationId'] in self.saved:
            return 409, self.saved[COMP['operationId']]
        if self.state != self.policy['requiredState']:
            self.counts.update(failure['effects'])
            if failure['bindBody']:
                self.bound = body
            return failure['status'], self.reject(COMP, failure['code'])
        pending = self.policy['pending']
        if pending['bindBody']:
            self.bound = body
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
        status, response = model.compensate(body)
        self.assertEqual(status, expected)
        self.validate(COMP, status, response)
        if status == 202:
            self.assertEqual(response['result'], 'APPROVAL_PENDING')
            self.assertEqual(response['reservationId'], model.key)
            self.assertEqual(model.counts, {'approvals': 1})
        else:
            self.assertTrue(response['instance'].endswith(f'/{model.key}/compensate'))
            self.assertEqual(response['status'], status)
            self.assertEqual(response['code'], 'ASSET_COMPENSATION_PRECONDITION_FAILED'
                             if status == 409 else 'IDEMPOTENCY_KEY_MISMATCH')

    def transition(self, policy, body=BODY):
        model = Reservation(policy=policy)
        self.check(model, 409)
        self.assertFalse(model.counts)
        confirmed = example(CONFIRM, 200, 'confirmed')
        self.validate(CONFIRM, 200, confirmed)
        model.state = confirmed['result']
        self.assertEqual(model.key, confirmed['reservationId'])
        self.check(model, 202, body)
        self.check(model, 202, body)
        self.check(model, 422, {'reason': 'CHANGED'})
        self.assertEqual(model.counts, {'approvals': 1})

    def test_retry_after_confirm(self):
        self.transition(POLICY)

    def test_body_bound_only_on_pending(self):
        self.transition(POLICY, {'reason': 'REVISED'})

    def test_storing_precondition_failure_breaks_retry(self):
        failure = dict(POLICY['preconditionFailure'], storeResult=True)
        with self.assertRaisesRegex(AssertionError, '409 != 202'):
            self.transition(dict(POLICY, preconditionFailure=failure))

    def test_released(self):
        model = Reservation('RELEASED')
        self.check(model, 409)
        self.check(model, 409, {'reason': 'REVISED'})
        self.assertFalse(model.saved)
        self.assertFalse(model.counts)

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
