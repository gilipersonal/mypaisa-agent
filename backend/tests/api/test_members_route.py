"""`GET /v1/members` (MA-412) over household-v5 as the seed writes it into the fakes: the signed-in member and the
household's members with the names the seed wrote, a stranger refused 403, and the shipped app, with no member signed
in, refused 401. Every person here is made up."""

import pytest
from fastapi.testclient import TestClient

from mypaisa_agent.api.deps import get_current_member
from tests.fakes import FakeStore, TickingClock
from tests.golden.seeded import app_for, asking, seeded


@pytest.fixture(scope="module")
def world() -> tuple[FakeStore, TickingClock]:
    return seeded()


def test_ma412_the_owner_gets_the_household_named_as_the_seed_wrote_it(world: tuple[FakeStore, TickingClock]) -> None:
    with asking(app_for(*world), "akash") as client:
        response = client.get("/v1/members")
    assert response.status_code == 200, response.text
    assert response.json() == {
        "me": "akash",
        "members": [
            {"id": "akash", "name": "Akash", "role": "owner"},
            {"id": "mashu", "name": "Mashu", "role": "member"},
            {"id": "mani", "name": "Mani", "role": "member"},
        ],
    }


def test_ma412_a_member_is_answered_as_themselves(world: tuple[FakeStore, TickingClock]) -> None:
    with asking(app_for(*world), "mani") as client:
        body = client.get("/v1/members").json()
    assert body["me"] == "mani"
    assert [m["id"] for m in body["members"]] == ["akash", "mashu", "mani"]


def test_ma412_someone_the_household_does_not_hold_is_refused_403(world: tuple[FakeStore, TickingClock]) -> None:
    with asking(app_for(*world), "stranger") as client:
        response = client.get("/v1/members")
    assert response.status_code == 403
    assert response.json()["type"] == "about:blank#not_a_member"
    assert "Akash" not in response.text


def test_ma412_with_no_member_signed_in_the_shipped_app_refuses_401(world: tuple[FakeStore, TickingClock]) -> None:
    app = app_for(*world)
    assert get_current_member not in app.dependency_overrides
    with TestClient(app, base_url="http://test") as client:
        response = client.get("/v1/members", headers={"X-Member": "akash"}, params={"member": "akash"})
    assert response.status_code == 401
    assert response.json()["type"] == "about:blank#unauthenticated"
    assert "Akash" not in response.text
