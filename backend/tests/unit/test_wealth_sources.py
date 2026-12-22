"""MA-463 and MA-464: where each figure on a sheet came from, what each kept file gave, and the whole history opened in
place, on the board's made-up accounts and the seed's made-up deposit. The files are made up."""

from datetime import datetime, timedelta
from decimal import Decimal

import pytest

from mypaisa_agent.domain.asset_sheet import (
    AssetSheet,
    EventsSection,
    FilesSection,
    History,
    HistoryRow,
    KeyDetailsSection,
    LedgerSection,
    PayoutSection,
    PayoutsSection,
    StatsSection,
)
from mypaisa_agent.domain.assets import Bit, RowSource
from mypaisa_agent.domain.documents import DocumentLink, Mime
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.records import Event
from mypaisa_agent.domain.sources import Gave, SourceLink, event_name
from mypaisa_agent.services.masking import mask_document
from mypaisa_agent.wealth.asset_sheet import compose_asset
from mypaisa_agent.wealth.ledger import entries
from tests.accounts import NOW, Accounts, Board, account, amended
from tests.unit.test_wealth_asset_sheet import read
from tests.unit.test_wealth_asset_sheet_files import link as kept

LINKED = NOW + timedelta(days=1)
FLOWS = "2026-07-06:100 2026-08-06:200 2026-09-07:300 2026-10-06:-50"
BALANCES = "2026-08-31:320 2026-11-30:600"


def file(name: bytes, record_id: str = "x", mime: Mime = Mime.PNG) -> DocumentLink:
    return kept(name, NOW, record_id=record_id, mime=mime)


ONE, TWO = file(b"one"), file(b"two")


def held(board: Board | None = None) -> Accounts:
    return Accounts({"x": board or account(BALANCES, FLOWS)})


def named(a: Accounts) -> dict[str, str]:
    """Each payment's and balance's name, by its day."""
    _, figures = a.read("akash")
    return {e.day.isoformat(): event_name(e.seq) for e in entries(figures.history["x"])}


def gives(f: DocumentLink, *what: str, at: datetime = LINKED, top: str | None = None) -> SourceLink:
    place = {} if top is None else {"top": Decimal(top), "height": Decimal("0.05")}
    return SourceLink.of(f.record_id, f.document_id, at, tuple(Gave(what=w, **place) for w in what))


def sheet(
    a: Accounts, files: tuple[DocumentLink, ...], links: tuple[SourceLink, ...], who: str = "akash"
) -> AssetSheet:
    reader, figures = a.read(who)
    return compose_asset(figures, reader, "x", "GBP", files, links)


def payments(doc: AssetSheet) -> dict[str, RowSource | None]:
    """Each payment's mark, by the day its row says, whichever list holds it."""
    (ledger,) = [s for s in doc.sections if isinstance(s, LedgerSection)]
    assert ledger.payments is not None
    return {r.id: r.source for r in ledger.payments.runs}


def files_of(doc: AssetSheet) -> FilesSection:
    (found,) = [s for s in doc.sections if isinstance(s, FilesSection)]
    return found


def plain(bits: tuple[Bit, ...]) -> str:
    def said(b: Bit) -> str:
        return b.text or "" if b.fig is None else f"{b.fig.amount} {b.fig.currency}"

    return "".join(said(b) for b in bits)


def rows_of(history: History | None) -> list[HistoryRow]:
    assert history is not None
    return [r for y in history.years for r in y.rows]


def test_ma463_a_payment_names_its_file_and_the_newest_payments_file_is_the_first() -> None:
    a = held()
    n = named(a)
    links = (gives(ONE, n["2026-07-06"], n["2026-08-06"]), gives(TWO, n["2026-09-07"], n["2026-11-30"], top="0.4"))
    doc = sheet(a, (ONE, TWO), links)
    assert payments(doc) == {
        n["2026-07-06"]: RowSource(kind="file", file=ONE.document_id, n=2),
        n["2026-08-06"]: RowSource(kind="file", file=ONE.document_id, n=2),
        n["2026-09-07"]: RowSource(kind="file", file=TWO.document_id, n=1),
        n["2026-10-06"]: RowSource(kind="typed"),
    }
    said = {r.id: (r.label, plain(r.gave)) for r in files_of(doc).rows}
    assert said[ONE.document_id] == (
        "Picture 2 of 2",
        "Gave 2 payments, 300 GBP in: Mon 6 Jul 2026 to Thu 6 Aug 2026.",
    )
    assert said[TWO.document_id] == (
        "Picture 1 of 2",
        "Gave 1 payment, 300 GBP in: Mon 7 Sep 2026, and the balance of Mon 30 Nov 2026.",
    )
    marks = next(r for r in files_of(doc).rows if r.id == TWO.document_id).marks
    assert [(m.id, m.top, m.height) for m in marks] == [
        (n["2026-11-30"], Decimal("0.4000"), Decimal("0.0500")),
        (n["2026-09-07"], Decimal("0.4000"), Decimal("0.0500")),
    ]


def test_ma463_with_no_file_tied_no_row_says_typed_in() -> None:
    a = held()
    assert set(payments(sheet(a, (ONE,), ())).values()) == {None}
    (row,) = files_of(sheet(a, (ONE,), ())).rows
    assert (row.label, row.gave, row.marks) == (None, (), ())


def test_ma463_a_payment_corrected_after_its_file_was_tied_says_so() -> None:
    a = held()
    n = named(a)
    target = int(n["2026-07-06"].removeprefix("event."))
    before = gives(ONE, n["2026-07-06"], at=NOW - timedelta(days=30))
    a.add("x", amended(target, "2026-07-06", "150"))
    changed = payments(sheet(a, (ONE,), (before,)))[n["2026-07-06"]]
    assert changed == RowSource(kind="file", file=ONE.document_id, n=1, changed=True)
    after = gives(ONE, n["2026-07-06"], at=NOW + timedelta(days=30))
    same = payments(sheet(a, (ONE,), (after,)))[n["2026-07-06"]]
    assert same == RowSource(kind="file", file=ONE.document_id, n=1)


def test_ma463_a_file_the_reader_may_not_open_has_no_id_and_no_number() -> None:
    a = held()
    n = named(a)
    doc = sheet(a, (), (gives(ONE, n["2026-07-06"]),))
    assert payments(doc)[n["2026-07-06"]] == RowSource(kind="file")
    assert ONE.document_id not in doc.model_dump_json()


def test_ma463_the_later_link_of_a_figure_stands() -> None:
    a = held()
    n = named(a)
    links = (gives(ONE, n["2026-07-06"]), gives(TWO, n["2026-07-06"], at=LINKED + timedelta(hours=1)))
    doc = sheet(a, (ONE, TWO), links)
    assert payments(doc)[n["2026-07-06"]] == RowSource(kind="file", file=TWO.document_id, n=1)
    assert next(r for r in files_of(doc).rows if r.id == ONE.document_id).gave == ()


def test_ma463_a_name_that_stands_no_longer_gives_nothing() -> None:
    doc = sheet(held(), (ONE,), (gives(ONE, "event.999"),))
    assert set(payments(doc).values()) == {None}


def test_ma463_the_xirrs_payments_carry_the_same_marks() -> None:
    a = held()
    n = named(a)
    doc = sheet(a, (ONE,), (gives(ONE, n["2026-07-06"]),))
    cells = next(s for s in doc.sections if s.kind == "returns").cells
    chip = next(c.chip for c in cells if c.id == "xirr")
    assert chip is not None
    assert chip.working.payments is not None
    assert [r.source.kind if r.source else None for r in chip.working.payments.rows] == [
        "file",
        "typed",
        "typed",
        "typed",
    ]


def test_ma464_the_history_counts_what_came_from_where() -> None:
    a = Accounts()
    reader, figures = a.read("akash")
    paid = [e for e in entries(figures.history["isa"]) if not e.is_balance]
    pdf = file(b"pdf", "isa", Mime.PDF)
    links = (gives(pdf, *(event_name(e.seq) for e in paid[:40])),)
    doc = compose_asset(figures, reader, "isa", "GBP", (pdf,), links)
    (ledger,) = [s for s in doc.sections if isinstance(s, LedgerSection)]
    assert ledger.payments is not None
    assert ledger.payments.history is not None
    assert plain(ledger.payments.history.foot) == "40 from 1 file · 3 typed in"
    assert files_of(doc).rows[0].label == "File"
    masked = mask_document(doc)
    (ledger,) = [s for s in masked.sections if isinstance(s, LedgerSection)]
    assert ledger.payments is not None
    rows = rows_of(ledger.payments.history)
    assert {(r.fig.amount, r.edits) for r in rows} == {(Decimal(0), None)}
    assert {m.fig.amount for m in files_of(masked).rows[0].marks if m.fig} == {Decimal(0)}


def test_ma464_a_deposits_payouts_lead_to_the_slip_that_gave_its_terms() -> None:
    reader, a = read()
    slip = file(b"slip", "mis_1")
    terms = gives(slip, "principal", "rate", "opened")
    doc = compose_asset(a, reader, "mis_1", "GBP", (slip,), (terms,))
    (events,) = [s for s in doc.sections if isinstance(s, EventsSection)]
    assert events.history is not None
    assert events.history.worked is not None
    assert events.history.worked.title == "Worked out from the deposit\u2019s slip"
    assert events.history.worked.source == RowSource(kind="file", file=slip.document_id, n=1)
    assert all(r.source is None for r in rows_of(events.history))
    (row,) = files_of(doc).rows
    assert plain(row.gave) == "Gave the amount, the rate and the opening date."
    assert [(m.id, m.label, m.fig is None, m.text) for m in row.marks] == [
        ("principal", "Amount", False, None),
        ("rate", "Rate", True, "7.3%"),
        ("opened", "Opening date", True, "Wed 2 Apr 2025"),
    ]


def details(doc: AssetSheet) -> dict[str, RowSource]:
    """The mark on the head's figure, on every figure under it and on every key detail that has one."""
    out = {} if doc.value_source is None else {"value": doc.value_source}
    for s in doc.sections:
        if isinstance(s, StatsSection | PayoutSection | PayoutsSection):
            out |= {f"stat {x.id}": x.source for x in s.stats if x.source is not None}
        if isinstance(s, KeyDetailsSection):
            out |= {f"detail {x.id}": x.source for x in s.rows if x.source is not None}
    return out


@pytest.mark.parametrize("who", ["akash", "mashu"])
def test_ma466_every_figure_of_a_monthly_deposit_opens_the_slip_it_was_read_from(who: str) -> None:
    reader, a = read(who)
    slip = file(b"slip", "mis_1")
    gave = gives(slip, "principal", "rate", "opened", "maturity_date", "monthly_payout")
    doc = compose_asset(a, reader, "mis_1", "GBP", (slip,), (gave,))

    def at(mark: str) -> RowSource:
        return RowSource(kind="file", file=slip.document_id, n=1, mark=mark)

    assert details(doc) == {
        "value": at("principal"),
        "stat payout": at("monthly_payout"),
        "stat rate": at("rate"),
        "stat opened": at("opened"),
        "detail opened": at("opened"),
        "detail matures": at("maturity_date"),
    }
    (row,) = files_of(doc).rows
    assert {m.id for m in row.marks} == {m.mark for m in details(doc).values()}
    assert plain(row.gave) == ("Gave the amount, the rate, the opening date, the maturity date and the monthly payout.")


def test_ma466_a_term_deposits_figures_open_its_receipt_and_one_it_did_not_give_has_no_mark() -> None:
    reader, a = read()
    receipt = file(b"receipt", "fixed_deposit_3")
    gave = gives(receipt, "principal", "opened", "maturity_date", "at_maturity")
    doc = compose_asset(a, reader, "fixed_deposit_3", "GBP", (receipt,), (gave,))
    assert set(details(doc)) == {"value", "stat at", "stat matures", "detail opened", "detail matures"}


def test_ma466_a_figure_worked_out_from_the_receipt_is_not_said_to_be_on_it() -> None:
    reader, a = read()
    receipt = file(b"receipt", "sbi_fd")
    gave = gives(receipt, "principal", "opened", "at_maturity")
    doc = compose_asset(a, reader, "sbi_fd", "GBP", (receipt,), (gave,))
    assert set(details(doc)) == {"stat principal", "stat opened", "detail opened"}


def test_ma466_a_propertys_price_and_day_open_the_deed_they_were_read_from() -> None:
    reader, a = read()
    deed = file(b"deed", "home")
    doc = compose_asset(a, reader, "home", "GBP", (deed,), (gives(deed, "bought_for", "bought_on"),))
    assert {k: v.mark for k, v in details(doc).items()} == {"stat bought": "bought_for", "detail opened": "bought_on"}


def test_ma466_a_detail_corrected_after_its_slip_was_tied_says_so() -> None:
    reader, a = read()
    slip = file(b"slip", "mis_1")
    history = a.history["mis_1"]
    fixed = history[0].model_copy(
        update={
            "seq": history[-1].seq + 1,
            "type": EventType.CORRECTION,
            "payload": {"field": "rate", "value": Decimal("7.4")},
            "recorded_at": LINKED + timedelta(days=1),
        }
    )
    later = a.model_copy(update={"history": {**a.history, "mis_1": (*history, fixed)}})
    marks = details(compose_asset(later, reader, "mis_1", "GBP", (slip,), (gives(slip, "rate", "opened"),)))
    assert marks["stat rate"].changed
    assert not marks["stat opened"].changed


def test_ma466_with_no_figure_tied_no_deposit_figure_has_a_mark() -> None:
    reader, a = read()
    assert details(compose_asset(a, reader, "mis_1", "GBP", (file(b"slip", "mis_1"),))) == {}


def test_ma466_a_slip_the_reader_may_not_open_has_no_id_and_no_mark_to_light() -> None:
    reader, a = read()
    doc = compose_asset(a, reader, "mis_1", "GBP", (), (gives(file(b"slip", "mis_1"), "rate"),))
    assert details(doc) == {"stat rate": RowSource(kind="file")}


def test_ma463_an_events_own_file_is_its_source() -> None:
    a = held()
    n = named(a)
    reader, figures = a.read("akash")

    def with_file(e: Event) -> Event:
        mine = event_name(e.seq) == n["2026-09-07"]
        return e.model_copy(update={"document_id": ONE.document_id}) if mine else e

    history = {"x": tuple(with_file(e) for e in figures.history["x"])}
    doc = compose_asset(figures.model_copy(update={"history": history}), reader, "x", "GBP", (ONE,))
    assert payments(doc)[n["2026-09-07"]] == RowSource(kind="file", file=ONE.document_id, n=1)


def test_ma463_a_link_of_another_record_is_a_fault() -> None:
    reader, figures = held().read("akash")
    with pytest.raises(ValueError, match="its own record's files"):
        compose_asset(figures, reader, "x", "GBP", (), (gives(file(b"one", "y"), "event.1"),))
