"""MA-428's ledger checks: each tests what its fix does, on a mutated copy where it can (lessons 3, 16)."""

from __future__ import annotations

import importlib.util
import json
import pathlib
import subprocess
import sys

REPO = pathlib.Path(__file__).resolve().parents[2]
API = "infra/modules/mypaisa/api.tf"
ESCAPED = 'method_path = "${replace(aws_api_gateway_resource.proxy["auth"].path, "/", "~1")}/${aws_api_gateway_method.proxy["auth"].http_method}"'  # noqa: E501
PLAIN = 'method_path = "${trimprefix(aws_api_gateway_resource.proxy["auth"].path, "/")}/${aws_api_gateway_method.proxy["auth"].http_method}"'  # noqa: E501


def guard():
    spec = importlib.util.spec_from_file_location("infra_guard_check", REPO / "scripts" / "infra_guard_check.py")
    mod = importlib.util.module_from_spec(spec)
    sys.modules["infra_guard_check"] = mod
    spec.loader.exec_module(mod)
    return mod


def r0f1() -> bool:
    """The sign-in method setting is escaped with ~1, and the method-path check refuses MA-428's plain path."""
    g = guard()
    # The sign-in setting is off dev until MA-430 (Arun, 15 Dec 2026: "Yes remove throttle, I want dev up"); the check
    # still holds the form MA-428 settled on when that setting is planted back.
    text = (REPO / API).read_text() + g.SIGN_IN_METHOD_SETTING
    if text.count(ESCAPED) != 1:
        return False
    held = all(ok for ok, _ in g.method_path_contract({API: text}))
    planted = text.replace(ESCAPED, PLAIN)
    bites = not all(ok for ok, _ in g.method_path_contract({API: planted}))
    return held and bites


def r1a1() -> bool:
    """A method path the reader cannot read is refused, not skipped (R1-a1)."""
    g = guard()
    text = ((REPO / API).read_text() + g.SIGN_IN_METHOD_SETTING).replace(ESCAPED, "method_path = local.p")
    try:
        g.method_path_contract({API: text})
    except g.Refused as exc:
        return "method_path lines this reader can read" in str(exc)
    return False


def r1a2() -> bool:
    """The gate's own `alarms` mode fails on MA-428's plain path, on a copy of the repo (R1-a2)."""
    import shutil
    import tempfile

    with tempfile.TemporaryDirectory() as tmp:
        copy = pathlib.Path(tmp) / "repo"
        for part in ("scripts", "infra/modules"):
            shutil.copytree(REPO / part, copy / part)
        api = copy / API
        api.write_text(api.read_text() + guard().SIGN_IN_METHOD_SETTING.replace(ESCAPED, PLAIN))
        run = subprocess.run([sys.executable, str(copy / "scripts" / "infra_guard_check.py"), "alarms"], capture_output=True, text=True, check=False)  # noqa: E501
        return run.returncode == 1 and "WRONG" in run.stdout


def r1b1() -> bool:
    """MA-429 is traced under a phase epic, with its estimate and its PLAN bullet (R1-b1)."""
    trace = json.loads((REPO / "docs" / "trace.json").read_text())
    row = next((r for r in trace["items"] if r["key"] == "MA-429"), None)
    roadmap = json.loads((REPO / "docs" / "roadmap.json").read_text())
    estimates = roadmap.get("estimates", roadmap)
    return bool(row and row.get("epic") == "MA-10" and "MA-429" in estimates and "(MA-429, bug)" in (REPO / "PLAN.md").read_text())  # noqa: E501


CHECKS = {"r0-f1": r0f1, "r1-a1": r1a1, "r1-a2": r1a2, "r1-b1": r1b1}

if __name__ == "__main__":
    name = sys.argv[1] if len(sys.argv) > 1 else ""
    if name not in CHECKS:
        print(f"usage: checks.py {'|'.join(CHECKS)}")
        sys.exit(2)
    ok = CHECKS[name]()
    print(f"{name}: {'holds' if ok else 'BROKEN'}")
    sys.exit(0 if ok else 1)
