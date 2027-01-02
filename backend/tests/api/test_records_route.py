"""MA-459 (docs/backend/investments-design.md §9.2, §10): `PATCH /v1/records/{record_id}`, the first route that writes
to the records, over household-v5 as the seed writes it into the fakes. Every pencil a page shows either saves or says
why it does not; a member, a viewer and another household write nothing and learn nothing; four fields and no other;
and no refusal carries an amount. Every figure is made up."""

import asyncio
import copy
import json
import re
import uuid
from collections.abc import Iterator
from datetime import date
from pathlib import Path
from typing import Any, NamedTuple, cast

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.core.config import Settings
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.records import EventSource, OpeningDraft, RecordDraft
from mypaisa_agent.seed.catalogue import load_catalogue, newest
from mypaisa_agent.services.records import RecordWriteService
from mypaisa_agent.wealth.asset_sheet import builder_of
from mypaisa_agent.wealth.valuation import fold
from tests.accounts import ACCOUNT, NOW
from tests.debt_worlds import WORLDS
from tests.fakes import CountingIds, FakeHousehold, FakeStore, TickingClock
from tests.golden.seeded import asking, container, seeded, with_viewer
from tests.golden.test_investments_golden import LISTED, Case
from tests.household import gbp, txn, valuation
from tests.pensions import BOARD, board
from tests.pensions import NOW as PENSIONS_NOW
from tests.seedkit import PORTFOLIO

ORIGIN = "http://localhost:5173"
GOLDEN = Path(__file__).resolve().parents[1] / "golden"
V5_DOCUMENTS = ("home", "assets", "debts")  # the golden documents composed from household-v5
INVESTMENTS = "investments"  # and those composed from the made-up accounts of `tests/accounts.py`
PENSIONS = "pensions"  # MA-471: the made-up pensions of `tests/pensions.py`, and household-v5's own as `v5.<id>`
TRAILS = "trails"  # MA-469: parts of the Assets page and of sheets, which carry no pencil
HOME_PAGE = "home-page"  # MA-477: Home, pick a month, whose rows open their records and carry no pencil
PIECES = "pieces"
ISLES = "isles"  # MA-497: the islands of Assets, whose records open their pages and carry no pencil
DEBT_DRAWN = "debt-drawn"  # MA-496: what Debts is drawn from; a `world.*` file is a whole document, with its pencils
PICTURES = "pictures"  # MA-489: household-v5's records as their page draws them, a pencil on each figure it says
CURRENCY_THEN_DIGIT = re.compile(r"[£₹$€]\s?[0-9]")
type Response = Any  # starlette's TestClient answers httpx2's Response, which this project does not import


class Pencil(NamedTuple):
    record_id: str
    field: str
    kind: str
    current: str


def pencils_in(value: object) -> Iterator[Pencil]:
    """Every `RecordEdit` in a document, however deep it sits and whatever key holds it."""
    if isinstance(value, dict):
        held = cast("dict[str, object]", value)
        if {"recordId", "field", "current"} <= held.keys():
            yield Pencil(*(str(held[k]) for k in ("recordId", "field", "kind", "current")))
        for inner in held.values():
            yield from pencils_in(inner)
    elif isinstance(value, list):
        for inner in cast("list[object]", value):
            yield from pencils_in(inner)


def pencils_of(file: Path) -> set[Pencil]:
    return set(pencils_in(json.loads(file.read_text(encoding="utf-8"))))


def golden_pencils(folder: str) -> set[Pencil]:
    return {p for file in (GOLDEN / folder).glob("*.json") for p in pencils_of(file)}


def app_on(store: FakeStore, clock: TickingClock) -> FastAPI:
    """The shipped app over the fakes, taking a write from the web's own origin."""
    settings = Settings(environment="local", version="0.0.0-test", web_origin=ORIGIN, session_cookie_secure=False)
    return create_app(settings, container(store, clock))


class World:
    def __init__(self) -> None:
        self.store, self.clock = seeded()
        with_viewer(self.store)
        self.app = app_on(self.store, self.clock)

    @property
    def household(self) -> FakeHousehold:
        return self.store.of(PORTFOLIO)

    def size(self) -> tuple[int, int, int]:
        return size_of(self.store)


def size_of(store: FakeStore, portfolio_id: str = PORTFOLIO) -> tuple[int, int, int]:
    """The events, the audit rows and the requests on file: what a refusal leaves as it was."""
    h = store.of(portfolio_id)
    return sum(len(e) for e in h.events.values()), len(h.audit), len(h.requests)


@pytest.fixture
def world() -> World:
    return World()


def body(field: str = "value", value: str = "416000", seen: str = "415000") -> dict[str, object]:
    """A request's four fields: by default the home's value corrected from what it stands at."""
    return {"field": field, "value": value, "seen": seen, "requestId": str(uuid.uuid4())}


def patch(client: TestClient, record_id: str, sent: object) -> Response:
    return client.patch(f"/v1/records/{record_id}", json=sent, headers={"Origin": ORIGIN})


def code(response: Response) -> tuple[int, str]:
    return response.status_code, str(response.json()["type"]).removeprefix("about:blank#")


# ---------- every pencil a page shows ----------


def another(p: Pencil) -> str:
    """A value this pencil's figure may take, and not the one it has."""
    # A number of its own shape, and what a home is (MA-503), one of a few words.
    shaped = {"account_number": "556677001234", "form": "flat" if p.current == "villa" else "villa"}
    if p.field in shaped:
        return shaped[p.field]
    match p.kind:
        case "amount":
            return "123456.78" if p.current != "123456.78" else "123456.79"
        case "rate":
            return "5.25"
        case "shares":
            return "7"
        case "date":
            return {"maturity_date": "2060-01-15", "ends": "2060-01-15"}.get(p.field, "2012-03-14")
        case _:
            return "Made up words"


def held_back(world: World) -> set[tuple[str, str]]:
    """§9.2's list, worked out from the records and the sheets they are drawn as, not from the code under test."""
    held: set[tuple[str, str]] = set()
    specs = world.household.kinds
    for record_id, record in world.household.records.items():
        state = world.household.states[record_id]
        spec = specs[record.kind, record.kind_version]
        if "units_held" in state.attrs:
            held.add((record_id, "units"))
        if record.kind == "mis":
            held.add((record_id, "principal"))
        if spec.side == "asset" and builder_of(Holding(record=record, state=state, spec=spec)) == "deposit":
            held |= {(record_id, f) for f in ("principal", "rate", "opened", "maturity_date")}
    return held


def test_ma459_every_pencil_in_every_golden_document_saves_or_is_held_back_and_says_why(world: World) -> None:
    pencils = {p for folder in (*V5_DOCUMENTS, PICTURES) for p in golden_pencils(folder)}
    assert {p.field for p in pencils} >= {"value", "units", "principal", "rate", "opened", "bought", "account_number"}
    held = held_back(world)
    wrong: list[str] = []
    saved = 0
    with asking(world.app, "akash") as client:
        for p in sorted(pencils):
            r = patch(client, p.record_id, body(p.field, another(p), p.current))
            if (p.record_id, p.field) in held:
                if code(r) != (400, "figure_follows"):
                    wrong.append(f"{p.record_id} {p.field}: held back, answered {r.status_code} {r.text}")
            elif r.status_code != 200 or r.json()["changed"] is not True:
                wrong.append(f"{p.record_id} {p.field}: {r.status_code} {r.text}")
            else:
                saved += 1
                record = world.household.records[p.record_id]  # and its own page still reads (MA-505 QA2-d2)
                side = world.household.kinds[record.kind, record.kind_version].side
                if client.get(f"/v1/{side}s/{p.record_id}").status_code != 200:
                    wrong.append(f"{p.record_id} {p.field}: saved, and its page cannot be read")
        assert wrong == []
        assert saved > 0
        for path in ("/v1/overview", "/v1/own-owe", "/v1/assets", "/v1/debts"):  # and every page still reads
            assert client.get(path).status_code == 200, path
    kept = [e for events in world.household.events.values() for e in events if e.source is EventSource.INLINE_EDIT]
    assert len(kept) == saved


def test_ma459_no_golden_folder_is_left_unread() -> None:
    folders = {p.name for p in GOLDEN.iterdir() if p.is_dir() and not p.name.startswith("__")}
    assert folders == {*V5_DOCUMENTS, INVESTMENTS, PENSIONS, TRAILS, HOME_PAGE, PIECES, PICTURES, ISLES, DEBT_DRAWN}
    assert golden_pencils(HOME_PAGE) == golden_pencils(PIECES) == golden_pencils(ISLES) == set()


@pytest.mark.parametrize("case", [c for c in LISTED if pencils_of(GOLDEN / INVESTMENTS / c.file)], ids=lambda c: c.file)
def test_ma459_every_pencil_in_every_investment_golden_saves(case: Case) -> None:
    """None of an account's is held back. Each is saved on the household as the document found it: the head's and the
    newest balance's are one figure, so one saved moves the other."""
    drawn = case.household()
    wrong: list[str] = []
    for p in sorted(pencils_of(GOLDEN / INVESTMENTS / case.file)):
        store = copy.deepcopy(drawn.store)
        with asking(app_on(store, TickingClock(NOW)), "akash") as client:
            r = patch(client, p.record_id, body(p.field, another(p), p.current))
        if r.status_code != 200 or r.json()["changed"] is not True:
            wrong.append(f"{p.record_id} {p.field}: {r.status_code} {r.text}")
        elif store.of(PORTFOLIO).states[p.record_id] != fold(ACCOUNT, store.of(PORTFOLIO).events[p.record_id]):
            wrong.append(f"{p.record_id} {p.field}: the view is not the fold of its events")
    assert wrong == []


def test_ma471_ac3_every_pencil_in_every_pension_golden_saves(world: World) -> None:
    """The value, the number, the provider, the employer and the fund: none is held back."""
    held = board()
    pencils = golden_pencils(PENSIONS)
    assert {p.field for p in pencils} == {"value", "account_number", "held_with", "employer", "fund"}
    wrong: list[str] = []
    for app, mine in (
        (world.app, {p for p in pencils if p.record_id not in BOARD}),
        (app_on(held.store, TickingClock(PENSIONS_NOW)), {p for p in pencils if p.record_id in BOARD}),
    ):
        assert mine
        with asking(app, "akash") as client:
            for p in sorted(mine):
                r = patch(client, p.record_id, body(p.field, another(p), p.current))
                if r.status_code != 200 or r.json()["changed"] is not True:
                    wrong.append(f"{p.record_id} {p.field}: {r.status_code} {r.text}")
    assert wrong == []


@pytest.mark.parametrize("name", ["cases", "cards", "hard"])
def test_ma496_every_pencil_on_a_made_up_debt_saves(name: str) -> None:
    """The hard cases of a debt's page: interest only, below its interest, off its terms, cleared and closed."""
    held = WORLDS[name]()
    ids = {i for i in held.store.of(PORTFOLIO).records if (GOLDEN / DEBT_DRAWN / f"world.{name}.{i}.json").exists()}
    pencils = {p for i in ids for p in pencils_of(GOLDEN / DEBT_DRAWN / f"world.{name}.{i}.json")}
    assert {p.record_id for p in pencils} == ids
    wrong: list[str] = []
    for p in sorted(pencils):
        store = copy.deepcopy(held.store)
        with asking(app_on(store, held.clock), "akash") as client:
            r = patch(client, p.record_id, body(p.field, another(p), p.current))
            if r.status_code != 200 or r.json()["changed"] is not True:
                wrong.append(f"{p.record_id} {p.field}: {r.status_code} {r.text}")
            elif client.get(f"/v1/debts/{p.record_id}").json().get("drawn") is None:
                wrong.append(f"{p.record_id} {p.field}: saved, and nothing is drawn")
    assert wrong == []


def test_ma459_the_investment_goldens_hold_pencils_on_payments_balances_and_fields() -> None:
    fields = {p.field for p in golden_pencils(INVESTMENTS)}
    assert {"value", "invested", "opened", "account_number"} <= fields
    assert {f.rsplit(".", 1)[-1] for f in fields if f.startswith("event.")} == {"amount", "day"}


def test_ma459_a_saved_figure_is_the_next_pencil_s_current(world: World) -> None:
    with asking(world.app, "akash") as client:
        (value,) = [p for p in pencils_in(client.get("/v1/assets/home").json()) if p.field == "value"]
        assert patch(client, "home", body("value", "416250.50", value.current)).status_code == 200
        (after,) = [p for p in pencils_in(client.get("/v1/assets/home").json()) if p.field == "value"]
        assert after.current == "416250.5"
        assert patch(client, "home", body("value", "417000", after.current)).status_code == 200


def test_ma459_the_answer_says_who_and_when_and_holds_no_figure(world: World) -> None:
    before = world.household.records["home"].version
    with asking(world.app, "akash") as client:
        r = patch(client, "home", body(value="416000.75"))
    assert r.status_code == 200, r.text
    assert r.json() == {
        "recordId": "home",
        "version": before + 1,
        "changed": True,
        "by": world.household.members["akash"].display_name,
        "day": "Wed 2 Dec",
        "time": "09:00",
    }
    assert "416000" not in r.text
    assert r.headers["cache-control"] == "no-store"


# ---------- who may ----------


@pytest.mark.parametrize("member_id", ["mashu", "guest"])
def test_ma459_a_member_and_a_viewer_get_one_answer_whether_or_not_the_record_exists(
    world: World, member_id: str
) -> None:
    before = world.size()
    asks = [("home", body()), ("no_such_record", body()), ("home", body("owners", "x", "y")), ("sbi_fd", body("rate"))]
    with asking(world.app, member_id) as client:
        answers = [patch(client, record_id, sent) for record_id, sent in asks]
    assert [code(r) for r in answers] == [(403, "not_a_writer")] * len(asks)
    assert len({r.text for r in answers}) == 1
    assert world.size() == before


def test_ma459_another_household_s_admin_is_told_no_such_record_and_writes_nowhere(world: World) -> None:
    world.store.add_member("elsewhere", Member(member_id="akash", role=Role.OWNER))  # even under the same member id
    before = world.size()
    with asking(world.app, "akash", portfolio_id="elsewhere") as client:
        answers = [patch(client, record_id, body()) for record_id in ("home", "no_such_record")]
    assert [code(r) for r in answers] == [(404, "not_found")] * 2
    assert answers[0].text == answers[1].text
    assert world.size() == before
    assert size_of(world.store, "elsewhere") == (0, 0, 0)


def test_ma459_a_stranger_to_the_household_is_not_a_member(world: World) -> None:
    with asking(world.app, "stranger") as client:
        assert code(patch(client, "home", body())) == (403, "not_a_member")


def test_ma459_with_no_session_nothing_is_read_or_written(world: World) -> None:
    before = world.size()
    with TestClient(world.app, base_url="http://test") as client:
        answers = [patch(client, record_id, body()) for record_id in ("home", "no_such_record")]
    assert [code(r) for r in answers] == [(401, "unauthenticated")] * 2
    assert world.size() == before


def test_ma459_another_site_s_page_and_a_form_are_refused(world: World) -> None:
    before = world.size()
    with asking(world.app, "akash") as client:
        r = client.patch("/v1/records/home", json=body(), headers={"Origin": "https://evil.example"})
        assert code(r) == (403, "origin_refused")
        r = client.patch("/v1/records/home", data={"field": "value"}, headers={"Origin": ORIGIN})
        assert code(r) == (415, "unsupported_media")
    assert world.size() == before


# ---------- four fields, and no other ----------


@pytest.mark.parametrize(
    "extra",
    [
        *({k: "x"} for k in ("owners", "status", "kind", "currency", "recordId", "member", "actor", "via", "version")),
        {"day": "2020-01-01"},
        {"effectiveDate": "2020-01-01"},
        {"request_id": str(uuid.uuid4())},  # the field's name in the code is no second way in
        {"__proto__": {}},
    ],
)
def test_ma459_a_field_beside_the_four_is_refused(world: World, extra: dict[str, object]) -> None:
    before = world.size()
    with asking(world.app, "akash") as client:
        assert code(patch(client, "home", body() | extra)) == (422, "invalid_request")
    assert world.size() == before


SHAPES: dict[str, object] = {
    "a list": [body()],
    "nothing": {},
    "no seen": {k: v for k, v in body().items() if k != "seen"},
    "no request id": {k: v for k, v in body().items() if k != "requestId"},
    "a number for the value": body() | {"value": 416000},
    "a float for the value": body() | {"value": 416000.5},
    "a null value": body() | {"value": None},
    "a list for the value": body() | {"value": ["416000"]},
    "an amount's parts": body() | {"value": {"amount": "416000", "currency": "GBP"}},
    "a request id that is none": body() | {"requestId": "again"},
    "a value past reading": body() | {"value": "9" * 1001},
    "a field past reading": body() | {"field": "f" * 101},
}


@pytest.mark.parametrize("name", SHAPES)
def test_ma459_a_body_of_another_shape_is_refused(world: World, name: str) -> None:
    before = world.size()
    with asking(world.app, "akash") as client:
        r = patch(client, "home", SHAPES[name])
    assert code(r) == (422, "invalid_request")
    assert "416000" not in r.text  # what was sent is not said back
    assert world.size() == before


@pytest.mark.parametrize("key", ["field", "value", "seen"])
def test_ma459_half_a_character_is_refused_never_a_fault(world: World, key: str) -> None:
    before = world.size()
    sent = json.dumps(body() | {key: "PLANTED"}).replace("PLANTED", "\\ud800").encode()
    with asking(world.app, "akash") as client:
        r = client.patch(
            "/v1/records/home", content=sent, headers={"Origin": ORIGIN, "content-type": "application/json"}
        )
    assert r.status_code in {400, 409, 422}, r.text
    assert world.size() == before


@pytest.mark.parametrize(
    "field", ["owners", "status", "kind", "ccy", "details_from", "inside", "name", "valued", "event.1.amount", ""]
)
def test_ma459_a_figure_the_record_does_not_correct_in_place_is_refused(world: World, field: str) -> None:
    before = world.size()
    with asking(world.app, "akash") as client:
        r = patch(client, "home", body(field))
    assert code(r) == (400, "not_correctable")
    assert not field or field not in r.json()["detail"].split()
    assert world.size() == before


# ---------- a payment and a balance, through the route ----------


def account_in(world: World, *, dated: bool = True) -> str:
    """An account of the household's: a balance, a payment before its opening and a later balance, events 1 to 3. With
    `dated` false, a balance and the total put in, with no dates."""
    c = container(world.store, world.clock)
    writes = RecordWriteService(
        kinds=c.kinds, records=c.records, members=c.members, uow=c.uow, clock=c.clock, ids=CountingIds("account")
    )
    spec = newest(load_catalogue())["investment_account"]
    world.household.kinds.setdefault((spec.kind, spec.version), spec)
    who = Principal(portfolio_id=PORTFOLIO, member_id="akash")
    draft = RecordDraft(
        kind=spec.kind,
        for_member="akash",
        country="GB",
        ccy="GBP",
        attrs={"name": "Made up ISA"} if dated else {"name": "Made up ISA", "invested": gbp("900")},
        opening=OpeningDraft(effective_date=date(2026, 6, 1), value=gbp("1000")),
    )
    rid = asyncio.run(writes.register(who, draft, "account")).record.record_id
    if not dated:
        return rid
    for seq, event in enumerate(
        (txn(EventType.CONTRIBUTION, "500", date(2025, 3, 4)), valuation("1700.50", date(2026, 11, 30))), start=1
    ):
        asyncio.run(writes.append_event(who, rid, event, seq, f"account-{seq}"))
    return rid


def test_ma459_every_pencil_on_an_account_s_sheet_saves_from_the_current_it_was_sent_with(world: World) -> None:
    """Each pencil is read afresh before it is used: the head's and the newest balance's are one figure."""
    rid = account_in(world)

    def sheet(client: TestClient) -> dict[str, Pencil]:
        return {p.field: p for p in pencils_in(client.get(f"/v1/assets/{rid}").json())}

    days = {"event.1.day": "2026-06-02", "event.2.day": "2025-03-05", "event.3.day": "2026-11-29"}
    with asking(world.app, "akash") as client:
        fields = sorted(sheet(client))
        assert {"value", "opened", "held_with", *days, *(f"event.{n}.amount" for n in (1, 2, 3))} <= set(fields)
        for field in fields:
            p = sheet(client)[field]
            r = patch(client, rid, body(field, days.get(field, another(p)), p.current))
            assert (r.status_code, r.json().get("changed")) == (200, True), f"{field}: {r.text}"
    state = world.household.states[rid]
    spec = world.household.kinds["investment_account", 1]
    assert state == fold(spec, world.household.events[rid])


def test_ma459_the_total_put_in_saves_on_an_account_with_no_dated_payment(world: World) -> None:
    rid = account_in(world, dated=False)
    with asking(world.app, "akash") as client:
        (put_in,) = [p for p in pencils_in(client.get(f"/v1/assets/{rid}").json()) if p.field == "invested"]
        r = patch(client, rid, body("invested", "950.50", put_in.current))
    assert (r.status_code, r.json().get("changed")) == (200, True), r.text
    assert world.household.states[rid].attrs["invested"] == gbp("950.50")


def test_ma459_a_payment_s_amount_and_day_and_the_balance_save_through_the_route(world: World) -> None:
    rid = account_in(world)
    with asking(world.app, "akash") as client:
        for field, value, seen in (
            ("event.2.amount", "512.37", "500"),
            ("event.2.day", "2025-03-05", "2025-03-04"),
            ("event.3.amount", "1705", "1700.5"),
            ("value", "1712.37", "1705"),
        ):
            r = patch(client, rid, body(field, value, seen))
            assert (r.status_code, r.json().get("changed")) == (200, True), r.text
    state = world.household.states[rid]
    assert (state.value, state.as_of) == (gbp("1712.37"), date(2026, 11, 30))


@pytest.mark.parametrize(
    ("sent", "answer"),
    [
        (body("event.9.amount", "5", "4"), "not_correctable"),  # no such event
        (body("event.2.note", "5", "4"), "not_correctable"),
        (body("event.2.amount", "0", "500"), "does_not_fit_kind"),
        (body("event.2.amount", "-5", "500"), "does_not_fit_kind"),
        (body("event.2.day", "2026-12-03", "2025-03-04"), "does_not_fit_kind"),  # tomorrow
        (body("event.3.day", "2026-06-01", "2026-11-30"), "does_not_fit_kind"),  # another balance's day
    ],
)
def test_ma459_an_entry_s_refusals_through_the_route_write_nothing(
    world: World, sent: dict[str, object], answer: str
) -> None:
    rid = account_in(world)
    before = world.size()
    with asking(world.app, "akash") as client:
        r = patch(client, rid, sent)
    assert code(r) == (400, answer)
    assert not re.search(r"[0-9]", r.json()["detail"])
    assert world.size() == before


def test_ma459_no_record_of_a_kind_with_no_past_takes_an_entry_s_correction(world: World) -> None:
    """All but a pension's: since MA-471 its newest version lists its values and payments, as an account does."""
    before = world.size()
    pensions = {"workplace_pension", "sipp", "nps"}
    with asking(world.app, "akash") as client:
        for record_id in sorted(k for k, r in world.household.records.items() if r.kind not in pensions):
            for part, value in (("amount", "5"), ("day", "2026-06-01")):
                r = patch(client, record_id, body(f"event.1.{part}", value, "4"))
                assert code(r) == (400, "not_correctable"), record_id
    assert world.size() == before


# ---------- one Save, one write ----------


def test_ma459_the_same_request_twice_is_one_event_and_one_audit_row(world: World) -> None:
    events, audit, requests = world.size()
    sent = body()
    with asking(world.app, "akash") as client:
        first, again = patch(client, "home", sent), patch(client, "home", sent)
    assert (first.status_code, again.status_code) == (200, 200)
    assert again.json() == first.json() | {"changed": False}
    assert world.size() == (events + 1, audit + 1, requests + 1)
    assert world.household.events["home"][-1].type is EventType.CORRECTION


def test_ma459_a_stale_figure_is_409_and_writes_nothing(world: World) -> None:
    before = world.size()
    with asking(world.app, "akash") as client:
        assert code(patch(client, "home", body(seen="414999"))) == (409, "figure_moved")
    assert world.size() == before


# ---------- no refusal carries an amount ----------


def test_ma459_no_refusal_holds_an_amount_or_what_was_sent(world: World) -> None:
    said: list[str] = []
    with asking(world.app, "akash") as client:
        for record_id, sent in (
            ("home", body(seen="414999")),
            ("home", body(value="£416000")),
            ("home", body(value="416000.123")),
            ("home", body(value="-416000")),
            ("home", body("bought_on", "2199-01-01", "2021-06-18")),
            ("home", body("account_number", "416000GBP", "")),
            ("home", body("held_with", "£416000 " * 40, "")),
            ("home", body("£416000", "1", "1")),
            ("sbi_fd", body("principal", "416000", "500000")),
            ("sbi_fd", body("rate", "£416000", "7.1")),
            ("no_such_record", body()),
        ):
            r = patch(client, record_id, sent)
            assert r.status_code in {400, 404, 409}, r.text
            said.append(r.text)
    assert [t for t in said if CURRENCY_THEN_DIGIT.search(t) or "416000" in t or "415000" in t] == []
