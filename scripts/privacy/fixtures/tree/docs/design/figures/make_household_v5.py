#!/usr/bin/env python3
"""A stand-in for the real generator, for scripts/privacy_gate.py's selftest only (MA-378). Every name and figure
here is made up. It prints a tiny household-v5 on stdout; the selftest edits one line of it to plant a fault."""

import json

HOUSEHOLD = {
    "schema": "household-v5",
    "about": "A made-up household for the privacy gate's selftest",
    "clock": {"today": "2026-01-15"},
    "members": [{"id": "member_a", "name": "Member A", "access": "admin"}],
    "assets": [
        {
            "id": "savings_a",
            "kind": "savings_account",
            "account": "Savings 0042",
            "amount": 250000,
            "note": "made up, ref 0042",
        }
    ],
    "totals": {"by_year": {"2026": 1}},
}

print(json.dumps(HOUSEHOLD, indent=2))
raise SystemExit(0)
