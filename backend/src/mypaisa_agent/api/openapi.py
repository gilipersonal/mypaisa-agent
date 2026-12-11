"""The API's OpenAPI 3.1 schema, written to `backend/openapi.json` for the web app's typed client (MA-194).

    uv run python -m mypaisa_agent.api.openapi > openapi.json

`tests/api/test_openapi.py` fails while the committed file differs from what the app serves, so the doors' types can
never drift from the API.
"""

import json

from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings

# Where DynamoDB Local would answer: the container is built (a client made with the dummy pair, so no credential is
# looked up) and never called; the schema does not depend on it.
NOWHERE = "http://127.0.0.1:8000"


def schema() -> str:
    # A fixed version and environment, so the file changes only when the API does.
    app = create_app(Settings(environment="local", version="0", dynamodb_endpoint=NOWHERE))
    return json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n"


if __name__ == "__main__":  # pragma: no cover - a command, run by hand when a route changes
    print(schema(), end="")  # noqa: T201 - the command's output is the schema
