"""In-memory stand-ins for the repository ports, so a service is tested with no AWS."""

import asyncio
from dataclasses import dataclass, field
from typing import Any

from botocore.exceptions import ClientError


@dataclass(frozen=True)
class FakeProbe:
    name: str
    fails: bool = False
    delay_s: float = 0.0

    async def check(self) -> None:
        if self.delay_s:
            await asyncio.sleep(self.delay_s)
        if self.fails:
            msg = f"{self.name} unreachable"
            raise ConnectionError(msg)


def client_error(code: str, operation: str, message: str | None = None, **extra: object) -> ClientError:
    """A botocore ClientError as DynamoDB raises it, with `extra` beside its Error (CancellationReasons, say)."""
    response: dict[str, Any] = {"Error": {"Code": code, "Message": message or f"{code} happened"}, **extra}
    return ClientError(response, operation)  # pyright: ignore[reportArgumentType]


@dataclass
class FakeDynamoClient:
    """Stands in for boto3's DynamoDB client in the registry's unit tests: it records every call and answers from
    `answers`, or raises `fails` when set. It has a `scan`, so a test can prove the registry never reaches it."""

    answers: dict[str, dict[str, Any]] = field(default_factory=dict[str, dict[str, Any]])
    fails: Exception | None = None
    calls: list[tuple[str, dict[str, Any]]] = field(default_factory=list[tuple[str, dict[str, Any]]])

    def _answer(self, operation: str, kwargs: dict[str, Any]) -> dict[str, Any]:
        self.calls.append((operation, kwargs))
        if self.fails is not None:
            raise self.fails
        return self.answers.get(operation, {})

    def get_item(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("get_item", kwargs)

    def put_item(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("put_item", kwargs)

    def query(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("query", kwargs)

    def transact_write_items(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("transact_write_items", kwargs)

    def scan(self, **kwargs: Any) -> dict[str, Any]:
        return self._answer("scan", kwargs)

    def get_paginator(self, name: str) -> object:
        self.calls.append(("get_paginator", {"name": name}))
        return object()
