"""The seed (MA-110, ARCHITECTURE §17.1): a household-v5 figure set written into one household through the one write
service, as the system (`system:migration`, `domain/system.py`), with an audit row for every write.

Run through `scripts/seed.sh local|dev`, which runs `python -m mypaisa_agent.seed`. Its parts:

- `figures.py` reads the file: every number a `Decimal` or an `int`, never a float;
- `catalogue.py` loads the kinds, which are data (`kinds.json`), never code;
- `plan.py` works out, with no I/O, everything the seed writes, and refuses a file it cannot write in full;
- `run.py` writes only what is missing, never rewrites, and checks every record against the file after writing;
- `guards.py` refuses prod, an endpoint off this machine, a stray table, and the owner's figures reaching dev;
- `wiring.py` is the seed's composition root: the one place it builds the registry's adapters;
- `cli.py` is the command, `__main__.py` its entry.

Nothing imports the seed, and the seed is the only caller that acts as the system (import-linter,
`backend/pyproject.toml`)."""
