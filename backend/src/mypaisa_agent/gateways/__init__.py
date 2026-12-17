"""The adapters to services outside the table (MA-185; docs/backend/auth-design.md §5.5): Cognito's calls and the
caller check (`cognito.py`), the broker key from SSM (`ssm.py`) and Google's signing keys (`google_keys.py`). Each
implements a port of `repositories/identity.py`.

They may import the domain, the ports, core, boto3 and the standard library; never the api, the services, the
registry, the seed or the handlers. Only the composition roots import them: `api/container.py` and a handler that
wraps the api (MA-266's `handlers/api.py`); the Cognito triggers import identity and SSM's client alone. The services
reach them through the ports alone. lint-imports holds each of these."""
