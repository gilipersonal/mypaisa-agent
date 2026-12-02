#!/usr/bin/env python3
"""A stand-in for the real figure-set check, for scripts/privacy_gate.py's selftest only (MA-378).

    python3 -I household_v5.py check <file>

It refuses a file that is not a household-v5 with a list of members, as the real check would."""

import json
import sys

if len(sys.argv) != 3 or sys.argv[1] != "check":
    sys.exit("usage: household_v5.py check <file>")
try:
    with open(sys.argv[2], encoding="utf-8") as f:
        doc = json.load(f)
except (OSError, ValueError) as err:
    sys.exit(f"household_v5 check: cannot read {sys.argv[2]}: {type(err).__name__}")
if not isinstance(doc, dict) or doc.get("schema") != "household-v5" or not isinstance(doc.get("members"), list):
    sys.exit("household_v5 check: not a household-v5 with members")
print("household_v5 check: ok")
