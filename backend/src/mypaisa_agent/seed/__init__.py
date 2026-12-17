"""The seed (MA-110, ARCHITECTURE §17.1): a household-v5 figure set written into one household through the one write
service, as the system (`system:migration`, `domain/system.py`), with an audit row for every write.

Run through `scripts/seed.sh local|dev`, which runs `python -m mypaisa_agent.seed`. Its parts:

- `figures.py` reads the file: every number a `Decimal` or an `int`, never a float;
- `catalogue.py` loads the kinds, which are data (`kinds.json`), never code;
- `plan.py` works out, with no I/O, everything the seed writes, and refuses a file it cannot write in full;
- `run.py` writes only what is missing, never rewrites, and checks every record against the file after writing;
- `guards.py` refuses prod, an endpoint off this machine, a stray table, and the owner's figures or emptying dev's
  table by anyone but him (MA-431);
- `wiring.py` is the seed's composition root: the one module of it that imports the registry and boto3 (an
  import-linter contract), refuses a dev client that would not reach AWS's own DynamoDB in us-east-1, and empties
  dev's table for `--replace` (MA-431);
- `cli.py` is the command, `__main__.py` its entry.

Nothing imports the seed (import-linter, `backend/pyproject.toml`), and no request can act as the system: the api
never imports `domain/system.py` (import-linter) and never names `SystemActor` or `Writer` through any module (an ast
walk in `tests/unit/test_layer_contracts.py`)."""
