"""The clock and the id source the services take, as the system gives them. Tests pass their own (`tests/fakes.py`)."""

import uuid
from datetime import UTC, datetime


class SystemClock:
    def now(self) -> datetime:
        return datetime.now(UTC)


class RandomIds:
    def new_id(self) -> str:
        return uuid.uuid4().hex
