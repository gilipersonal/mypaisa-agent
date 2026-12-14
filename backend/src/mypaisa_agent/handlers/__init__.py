"""The Lambda entry points (MA-109; docs/backend/auth-design.md §4.5, §5.5): `cognito.py`, the broker's three Cognito
triggers, now; `api.py` with MA-266. Each is a composition root, named by its function's `image_config.command`, and
nothing imports this package: a lint-imports contract holds it."""
