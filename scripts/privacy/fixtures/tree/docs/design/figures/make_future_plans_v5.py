"""A stand-in for the real future-plans generator, for scripts/privacy_gate.py's selftest only (MA-380). Every name
and figure here is made up. It prints a tiny future-plans-v5 on stdout; the selftest edits one line of it to plant a
fault."""

import json

PLANS = {
    "schema": "future-plans-v5",
    "base": {"when": "2026-01-15", "start": 90000, "fan": [{"year": 2027, "p50": 95000}]},
    "assumptions": [{"id": "pot", "name": "made up, ref 0042", "rate": 0.03}],
}

print(json.dumps(PLANS, indent=2))
raise SystemExit(0)
