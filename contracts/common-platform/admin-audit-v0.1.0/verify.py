"""Validate representative V41-C2 audit records and targeted regressions."""

import json
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker


def main():
    schema_path = Path(__file__).with_name("schemas") / "admin-audit-record.schema.json"
    schema = json.loads(schema_path.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    formats = FormatChecker()
    if not {"date-time", "uuid"} <= formats.checkers.keys():
        raise RuntimeError("Install jsonschema[format] to enable date-time and UUID checks")
    validator = Draft202012Validator(schema, format_checker=formats)

    audit = {
        "actor": {"type": "USER", "id": "01900000-0000-7000-8000-000000000001"},
        "target": {
            "namespace": "platform",
            "type": "account",
            "id": "01900000-0000-7000-8000-000000000002",
        },
        "action": "ACCOUNT_SUSPENDED",
        "reason": "POLICY_VIOLATION",
        "time": "2026-12-07T00:00:00Z",
        "before": {"state": "ACCOUNT_ACTIVE"},
        "after": {"state": "ACCOUNT_SUSPENDED"},
        "requestId": "01900000-0000-7000-8000-000000000003",
        "correlationid": "01900000-0000-7000-8000-000000000004",
    }
    flag = {
        **audit,
        "action": "FEATURE_FLAG_CHANGED",
        "target": {**audit["target"], "type": "feature-flag"},
        "reason": "OPERATOR_APPROVED",
        "before": {"enabled": None},
        "after": {"enabled": True},
    }
    valid = [
        audit,
        {**audit, "before": {"state": "VALUE_REDACTED"}},
        flag,
        {**flag, "after": {"enabled": False}},
        {**flag, "before": flag["after"], "after": flag["before"]},
    ]
    invalid = {
        f"missing {field}": {key: value for key, value in audit.items() if key != field}
        for field in audit
    }
    invalid.update({
        "request body": {**audit, "requestBody": {"token": "synthetic"}},
        "raw snapshot": {**audit, "before": {"state": "ACCOUNT_ACTIVE", "email": "synthetic"}},
        "free-text reason": {**audit, "reason": "A free-text reason"},
        "non-UTC time": {**audit, "time": "2026-12-07T09:00:00+09:00"},
        "invalid calendar date": {**audit, "time": "2026-02-30T09:00:00Z"},
        "non-v7 request ID": {**audit, "requestId": "01900000-0000-4000-8000-000000000003"},
        "sub-millisecond time": {**audit, "time": "2026-12-07T09:00:00.1234Z"},
        "flag string value": {**flag, "after": {"enabled": "true"}},
        "flag target with another action": {**flag, "action": audit["action"]},
        "flag target ID is a name": {**flag, "target": {**flag["target"], "id": "example-flag"}},
        "flag target ID is not UUID v7": {
            **flag, "target": {**flag["target"], "id": "01900000-0000-4000-8000-000000000002"},
        },
        "flag action with another target": {**flag, "target": audit["target"]},
        "flag without flag snapshot": {**flag, "before": audit["before"]},
        "domain with flag snapshot": {**audit, "before": flag["before"]},
        "flag with extra configuration": {**flag, "after": {"enabled": True, "config": {}}},
    })
    for value in (None, True, False):
        invalid[f"flag unchanged ({value})"] = {
            **flag, "before": {"enabled": value}, "after": {"enabled": value},
        }
    for record in valid:
        validator.validate(record)
    for name, record in invalid.items():
        if validator.is_valid(record):
            raise ValueError(f"Unexpectedly accepted: {name}")
    print(f"PASS: Draft 2020-12 schema, {len(valid)} valid and {len(invalid)} invalid records")


if __name__ == "__main__":
    main()
