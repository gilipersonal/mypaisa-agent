"""MA-463 (docs/backend/files-design.md §12): the seed's `link`, which figures a record's kept files gave.

Every figure is matched to exactly one on record before anything is written; a second run writes nothing; the owner's
household needs his hand; and no day, amount or file name is ever printed. Every figure here is made up."""

import asyncio
import json
from collections.abc import Callable
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest

from mypaisa_agent.domain.audit import AuditAction
from mypaisa_agent.domain.household import SeededFrom
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import RecordState, RecordStatus
from mypaisa_agent.seed import cli
from mypaisa_agent.seed.guards import KeepTarget
from mypaisa_agent.seed.keep import KeepPorts, KeepRefusedError
from mypaisa_agent.seed.link import Linked, link_sources, match_sources, read_sources
from mypaisa_agent.wealth.ledger import Entry
from tests.fakes import FakeStore
from tests.unit.test_seed_keep import DEV_ENV, LOCAL_ENV, PID, kept, ports_over, store_with

RECORD = "sbi_fd"
DAY = date(2026, 1, 5)


def entry(seq: int, day: str, amount: str, kind: EventType = EventType.CONTRIBUTION) -> Entry:
    return Entry(seq, kind, date.fromisoformat(day), Decimal(amount), seq)


STANDING = (
    entry(2, "2026-01-05", "500"),
    entry(3, "2026-02-05", "500.00"),
    entry(4, "2026-02-05", "200", EventType.WITHDRAWAL),
    entry(5, "2026-03-05", "75"),
    entry(6, "2026-03-05", "75"),
    entry(7, "2026-03-05", "75", EventType.VALUATION),
)


def said(document_id: str, day: str, amount: str, what: str = "in", **place: str) -> dict[str, str]:
    return {"document_id": document_id, "day": day, "amount": amount, "what": what, **place}


def matched(*figures: dict[str, str]) -> dict[str, list[str]]:
    gave = match_sources(read_sources(json.dumps(figures).encode()), STANDING, {"rate": Decimal(7)})
    return {document_id: [g.what for g in of] for document_id, of in gave.items()}


def test_ma463_each_figure_is_matched_to_the_one_on_record_and_two_files_may_share_one() -> None:
    assert matched(
        said("a", "2026-01-05", "500"),
        said("a", "2026-02-05", "200.0", "out"),
        said("b", "2026-02-05", "500"),
        said("b", "2026-01-05", "500"),
        said("b", "2026-03-05", "75", "balance"),
        {"document_id": "b", "field": "rate"},
    ) == {"a": ["event.2", "event.4"], "b": ["event.3", "event.2", "event.7", "rate"]}


def test_ma463_two_alike_on_one_day_are_matched_in_order_only_by_a_file_that_shows_both() -> None:
    twin = said("a", "2026-03-05", "75")
    assert matched(twin, twin) == {"a": ["event.5", "event.6"]}
    with pytest.raises(KeepRefusedError, match="1 of 1"):
        matched(twin)
    with pytest.raises(KeepRefusedError, match="3 of 3"):
        matched(twin, twin, twin)


@pytest.mark.parametrize(
    "wrong",
    [
        said("a", "2026-01-06", "500"),
        said("a", "2026-01-05", "501"),
        said("a", "2026-01-05", "500", "out"),
        {"document_id": "a", "field": "principal"},
    ],
)
def test_ma463_a_figure_not_on_record_refuses_the_run_naming_its_place_and_nothing_else(wrong: dict[str, str]) -> None:
    with pytest.raises(KeepRefusedError) as refused:
        matched(said("a", "2026-02-05", "500"), wrong)
    assert str(refused.value) == "1 of 2 match no figure on record, or more than one: entries 1"


def test_ma463_the_same_detail_twice_from_one_file_is_refused() -> None:
    detail = {"document_id": "a", "field": "rate"}
    with pytest.raises(KeepRefusedError, match="entries 1"):
        matched(detail, detail)


@pytest.mark.parametrize(
    "wrong",
    [
        {"document_id": "a"},
        {"document_id": "a", "day": "2026-01-05"},
        {**said("a", "2026-01-05", "500"), "field": "rate"},
        said("a", "2026-01-05", "500", "sideways"),
        said("a", "2026-01-05", "500", top="0.5"),
        said("a", "2026-01-05", "500", top="0.9", height="0.3"),
        {**said("a", "2026-01-05", "98765"), "note": "x"},
    ],
)
def test_ma463_a_sources_file_that_does_not_read_is_refused_without_its_words(wrong: dict[str, str]) -> None:
    with pytest.raises(KeepRefusedError, match=r"^the sources file cannot be read: entries 1$"):
        read_sources(json.dumps([said("a", "2026-01-05", "500"), wrong]).encode())


@pytest.mark.parametrize(("content", "words"), [(b"{", "cannot be read"), (b"[]", "names no figure")])
def test_ma463_no_list_and_an_empty_one_are_refused(content: bytes, words: str) -> None:
    with pytest.raises(KeepRefusedError, match=words):
        read_sources(content)


# ---------- linking ----------


def with_rate(marker: SeededFrom | None = SeededFrom.HOUSEHOLD_V5) -> FakeStore:
    """The deposit with its rate on record, made up."""
    store = store_with(marker)
    store.of(PID).states[RECORD] = RecordState(
        record_id=RECORD,
        value=Money(amount=Decimal(1000), currency="INR"),
        as_of=DAY,
        opened_on=DAY,
        status=RecordStatus.OPEN,
        attrs={"rate": Decimal("7.1")},
        attrs_as_of={"rate": DAY},
        seq=1,
    )
    return store


def run(store: FakeStore, sources: list[dict[str, Any]], *, hand: bool = False) -> Linked:
    figures = read_sources(json.dumps(sources).encode())
    return asyncio.run(link_sources(ports_over(store), portfolio_id=PID, record_id=RECORD, figures=figures, hand=hand))


def test_ma463_the_link_is_written_once_with_one_audit_row_and_a_second_run_writes_nothing() -> None:
    store = with_rate()
    document_id = kept(store)
    sources = [{"document_id": document_id, "field": "rate", "top": "0.4", "height": "0.05"}]
    assert run(store, sources) == Linked(figures=1, files=1, new=1)
    rows = [r for r in store.of(PID).audit if r.action is AuditAction.LINK]
    assert len(rows) == 1
    assert rows[0].actor == "system:migration"
    assert run(store, sources) == Linked(figures=1, files=1, new=0)
    assert [r for r in store.of(PID).audit if r.action is AuditAction.LINK] == rows


def test_ma463_a_file_not_kept_with_the_record_refuses_the_run_before_any_link() -> None:
    store = with_rate()
    document_id = kept(store)
    before = list(store.of(PID).audit)
    with pytest.raises(KeepRefusedError, match="1 of the files are not kept with record sbi_fd: doc_gone"):
        run(store, [{"document_id": document_id, "field": "rate"}, {"document_id": "doc_gone", "field": "rate"}])
    assert store.of(PID).audit == before


def test_ma463_the_owners_household_no_household_and_no_record_are_refused() -> None:
    store = with_rate(SeededFrom.OWNER)
    document_id = kept(store, hand=True)
    sources = [{"document_id": document_id, "field": "rate"}]
    with pytest.raises(KeepRefusedError, match="his own hand"):
        run(store, sources)
    assert run(store, sources, hand=True).new == 1
    with pytest.raises(KeepRefusedError, match="seed it first"):
        run(FakeStore(), sources)
    with pytest.raises(KeepRefusedError, match="no record sbi_fd"):
        run(store_with(), sources)


# ---------- the command ----------


def connecting(store: FakeStore) -> Callable[[KeepTarget], KeepPorts]:
    def connect(_: KeepTarget) -> KeepPorts:
        return ports_over(store)

    return connect


def test_ma463_the_command_prints_ids_and_counts_never_a_figure_or_a_name(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    store = with_rate()
    document_id = kept(store)
    monkeypatch.setattr(cli, "connect_keep", connecting(store))
    sources = tmp_path / "private-sources-name.json"
    argv = ["link", "--target", "local", "--record", RECORD, "--file", str(sources)]
    assert cli.main(argv, LOCAL_ENV, interactive=False) == 1  # not there
    sources.write_text(json.dumps([{"document_id": document_id, "field": "rate"}]))
    assert cli.main(argv, {**LOCAL_ENV, "CLAUDECODE": "1"}, interactive=False) == 0
    sources.write_text(json.dumps([said(document_id, "2026-09-09", "98765")]))
    assert cli.main(argv, LOCAL_ENV, interactive=False) == cli.EXIT_REFUSED
    out, err = capsys.readouterr()
    assert out == "linked record sbi_fd in mypaisa-local-core: 1 figures from 1 files; 1 new links, 0 already there\n"
    assert "nothing written" in err
    for private in ("private-sources-name", "98765", "2026-09-09"):
        assert private not in out + err


def test_ma463_the_command_refuses_dev_under_claude_before_anything_is_read(monkeypatch: pytest.MonkeyPatch) -> None:
    def no_connection(_: KeepTarget) -> KeepPorts:
        raise AssertionError

    monkeypatch.setattr(cli, "connect_keep", no_connection)
    argv = ["link", "--target", "dev", "--record", RECORD, "--file", "/nowhere.json"]
    assert cli.main(argv, {**DEV_ENV, "CLAUDECODE": "1"}, interactive=True) == cli.EXIT_REFUSED
    assert cli.main(argv, DEV_ENV, interactive=False) == cli.EXIT_REFUSED
    assert cli.main(["link", "--target", "local"], LOCAL_ENV, interactive=True) == cli.EXIT_REFUSED  # usage
