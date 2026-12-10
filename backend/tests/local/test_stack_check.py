"""`stack.sh check`'s journey accepts only the reply to its own message (MA-387, review round 1, R1-a1): an earlier
run's reply, kept in the stream log, never passes."""

import json
from typing import Any

import httpx
import pytest

from local import stack_check


class FakeTable:
    def __init__(self, head: int) -> None:
        self.head = head

    def get_item(self, **_: Any) -> dict[str, Any]:
        return {"Item": {"seq": {"N": str(self.head)}}}


def transport(reply_to_own: bool, seen: dict[str, Any]) -> httpx.MockTransport:  # noqa: FBT001
    def handle(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if path == "/v1/auth/local":
            return httpx.Response(200, json={"token": "t", "member": "viewer_guest", "role": "viewer"})
        if path == "/v1/chat/messages":
            seen["client_id"] = json.loads(request.content)["client_id"]
            return httpx.Response(202, json={"client_id": seen["client_id"]})
        seen["after"] = request.url.params.get("after")
        old = {"id": "check-from-an-earlier-run", "text": stack_check.HELLO}
        frames = ["id: 1\nevent: message\ndata: " + json.dumps(old) + "\n\n"]
        if reply_to_own:
            own = {"id": seen["client_id"], "text": "this run's reply"}
            frames.append("id: 2\nevent: message\ndata: " + json.dumps(own) + "\n\n")
        return httpx.Response(200, text="".join(frames), headers={"content-type": "text/event-stream"})

    return httpx.MockTransport(handle)


def test_the_journey_returns_only_the_reply_to_its_own_message_read_after_the_head() -> None:
    seen: dict[str, Any] = {}
    with httpx.Client(transport=transport(reply_to_own=True, seen=seen)) as http:
        assert stack_check.journey(http, FakeTable(head=7)) == "this run's reply"  # pyright: ignore[reportUnknownMemberType]
    assert seen["after"] == "7"


def test_an_earlier_runs_reply_alone_never_passes(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(stack_check, "JOURNEY_TIMEOUT_S", 1.0)
    with (
        httpx.Client(transport=transport(reply_to_own=False, seen={})) as http,
        pytest.raises(stack_check.JourneyTimeoutError, match="no reply to check-"),
    ):
        stack_check.journey(http, FakeTable(head=0))  # pyright: ignore[reportUnknownMemberType]
