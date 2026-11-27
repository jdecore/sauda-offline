#!/usr/bin/env python3
"""Validate the Sauda dataset against schema/order.schema.json.

Checks, for train/valid/eval:
  * every row is a 3-message chat (system, user, assistant)
  * the assistant content parses as one JSON object and validates against the schema
  * original_message equals the user message
  * lang/buyer_country and unit/quantity are coherent
  * prompts are unique across all splits (train/valid/eval disjoint)

Exit code 1 on any error. Prints a small report used by the README.
"""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
SCHEMA = json.loads((ROOT / "schema" / "order.schema.json").read_text(encoding="utf-8"))

COUNTRY_FOR_LANG = {"roman-urdu": {"PK"}, "urdu": {"PK"}, "zh": {"CN"}, "es": {"ES", "MX"}}
UNITS = {"bori", "maund", "kg", "MT", "container"}

try:
    import jsonschema  # type: ignore
except ImportError:  # pragma: no cover - fallback path
    jsonschema = None


def manual_validate(obj: dict) -> list[str]:
    errors: list[str] = []
    required = set(SCHEMA["required"])
    props = SCHEMA["properties"]
    if set(obj) != required:
        errors.append(f"keys {sorted(set(obj) ^ required)} differ from schema")
    for key, spec in props.items():
        if key not in obj:
            continue
        value = obj[key]
        if "enum" in spec and value not in spec["enum"]:
            errors.append(f"{key}={value!r} not in enum")
        if spec.get("type") == "number" and not isinstance(value, (int, float)):
            errors.append(f"{key} is not a number")
    return errors


def validate_file(path: Path) -> tuple[list[str], Counter]:
    errors: list[str] = []
    langs: Counter = Counter()
    lines = path.read_text(encoding="utf-8").splitlines()
    if not lines:
        return [f"{path.name}: empty"], langs
    for i, line in enumerate(lines, 1):
        where = f"{path.name}:{i}"
        try:
            row = json.loads(line)
        except json.JSONDecodeError as exc:
            errors.append(f"{where}: invalid JSON ({exc})")
            continue
        messages = row.get("messages")
        if not isinstance(messages, list) or [m.get("role") for m in messages] != ["system", "user", "assistant"]:
            errors.append(f"{where}: messages are not [system, user, assistant]")
            continue
        try:
            obj = json.loads(messages[2]["content"])
        except (json.JSONDecodeError, TypeError) as exc:
            errors.append(f"{where}: assistant content is not JSON ({exc})")
            continue
        if not isinstance(obj, dict):
            errors.append(f"{where}: assistant JSON is not an object")
            continue
        if jsonschema is not None:
            try:
                jsonschema.validate(obj, SCHEMA)
            except jsonschema.ValidationError as exc:  # type: ignore[attr-defined]
                errors.append(f"{where}: schema: {exc.message}")
        else:
            errors.extend(f"{where}: {e}" for e in manual_validate(obj))
        if obj.get("original_message") != messages[1]["content"]:
            errors.append(f"{where}: original_message != user content")
        lang = obj.get("lang")
        langs[lang] += 1
        if lang not in COUNTRY_FOR_LANG:
            errors.append(f"{where}: unknown lang {lang!r}")
        elif obj.get("buyer_country") not in COUNTRY_FOR_LANG[lang]:
            errors.append(f"{where}: buyer_country {obj.get('buyer_country')!r} not valid for {lang}")
        if obj.get("unit") is not None and obj["unit"] not in UNITS:
            errors.append(f"{where}: bad unit {obj['unit']!r}")
        if (obj.get("quantity") is None) != (obj.get("unit") is None):
            errors.append(f"{where}: quantity/unit must be both set or both null")
        if obj.get("incoterm") == "EXW" and obj.get("destination_port") is not None:
            errors.append(f"{where}: EXW with a destination port")
    return errors, langs


def main() -> int:
    all_prompts: dict[str, str] = {}
    report = {}
    total_errors: list[str] = []
    for split in ("train", "valid", "eval"):
        path = DATA / f"{split}.jsonl"
        if not path.exists():
            print(f"missing {path}", file=sys.stderr)
            return 1
        errors, langs = validate_file(path)
        total_errors.extend(errors)
        sizes = Counter()
        for line in path.read_text(encoding="utf-8").splitlines():
            sizes["rows"] += 1
        report[split] = {"rows": sizes["rows"], "langs": dict(sorted(langs.items()))}
        for line in path.read_text(encoding="utf-8").splitlines():
            prompt = json.loads(line)["messages"][1]["content"]
            if prompt in all_prompts:
                total_errors.append(f"{split}: prompt also in {all_prompts[prompt]}: {prompt[:50]!r}")
            all_prompts[prompt] = split

    print(json.dumps(report, indent=2))
    print(f"unique prompts: {len(all_prompts)}")
    if total_errors:
        print(f"FAIL: {len(total_errors)} error(s)")
        for err in total_errors[:25]:
            print(" -", err)
        return 1
    print("OK: 100% schema-valid, splits disjoint")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
