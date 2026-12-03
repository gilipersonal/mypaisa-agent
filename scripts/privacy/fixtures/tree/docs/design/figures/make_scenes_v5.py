"""A stand-in for the real scenes generator, for scripts/privacy_gate.py's selftest only (MA-380). Every name and
figure here is made up. It prints a tiny scenes-v5 on stdout; the selftest edits one line of it to plant a fault."""

import json

SCENES = {
    "schema": "scenes-v5",
    "clock": {"today": "2026-01-15"},
    "emi": {"record": "loan_a", "payment": 1200, "note": "made up, ref 0042"},
}

print(json.dumps(SCENES, indent=2))
raise SystemExit(0)
