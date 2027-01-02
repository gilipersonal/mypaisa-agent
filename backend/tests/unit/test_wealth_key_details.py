"""MA-452 (board Web v4 · Key details): every asset's and debt's sheet has its key details just above Files, always
the same rows in the same order, each "Not applicable" where the record has none; the account number in full, set in
fours, marked private; Read from naming the kept file it opens; an admin's pencil on every row but Read from, a Not
applicable row's included; none for a member who is not an admin. Read from household-v5 as the seed writes it, which
holds no account number; every filled value here is made up."""

from datetime import UTC, datetime

import pytest

from mypaisa_agent.api.schemas.assets import record_sheet_out
from mypaisa_agent.api.schemas.debts import debt_sheet_out
from mypaisa_agent.domain.asset_sheet import AssetSheet, FilesSection, KeyDetail, KeyDetailsSection
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.debt_sheet import DebtSheet
from mypaisa_agent.domain.documents import DocumentLink, Mime
from mypaisa_agent.domain.home import Holding
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.seed.catalogue import load_catalogue
from mypaisa_agent.wealth.asset_sheet import compose_asset
from mypaisa_agent.wealth.debt_sheet import compose_debt
from mypaisa_agent.wealth.key_details import before_files, grouped, key_details
from mypaisa_agent.wealth.words import day_label
from tests.unit.test_wealth_asset_sheet import asset_ids, changed, holding, read
from tests.unit.test_wealth_asset_sheet_files import link

ASSET_ROWS = ["account_number", "held_with", "scheme", "holders", "opened", "matures", "nominee", "read_from"]
DEBT_ROWS = [r for r in ASSET_ROWS if r != "nominee"]
# A property that stands says what it is too, after its scheme (MA-503).
HOMES = ("home", "pune", "property_1", "property_2")
HOME_ROWS = [*ASSET_ROWS[:3], "form", *ASSET_ROWS[3:]]
LABELS = [
    "Account number",
    "Held with",
    "Scheme or type",
    "In the names of",
    "Opened",
    "Matures or ends",
    "Nominee",
    "Read from",
]
NA = "Not applicable"
# Made up, never a household's: the board's own illustrative MIS.
NUMBER = "556677001234"
FILLED: dict[str, object] = {
    "account_number": NUMBER,
    "held_with": "Post Office, Rose Lane S.O",
    "scheme": "Monthly Income Scheme",
    "holders": "Akash and Mani, joint",
}
SHOWN_IN_FULL = "The account number shows in full to everyone who can open this record; Hide amounts hides it."
NOTHING_READ = "No document was read for these details."
# A pension lists its own details, only those it has (MA-471, `tests/unit/test_wealth_pension_sheet.py`).
PENSIONS = ("workplace_pension_1", "workplace_pension_2", "nps_1", "pension_arun", "sipp_asha")
DEBT_IDS = ("hdfc", "mortgage", "car", "card", "bnpl_1", "home_loan_1", "personal_loan_1")


def details_of(s: AssetSheet | DebtSheet) -> KeyDetailsSection:
    (found,) = [x for x in s.sections if isinstance(x, KeyDetailsSection)]
    return found


def row(section: KeyDetailsSection, row_id: str) -> KeyDetail:
    (found,) = [r for r in section.rows if r.id == row_id]
    return found


def asset(
    a: AssetFigures, record_id: str, member_id: str = "akash", files: tuple[DocumentLink, ...] = ()
) -> AssetSheet:
    reader, _ = read(member_id)
    return compose_asset(a, reader, record_id, "INR", files)


def debt(a: AssetFigures, record_id: str, member_id: str = "akash", currency: Currency = "INR") -> DebtSheet:
    reader, _ = read(member_id)
    return compose_debt(a, reader, record_id, currency)


def slip(record_id: str = "mis_1") -> DocumentLink:
    return link(b"a deposit slip", datetime(2026, 12, 19, 10, 30, tzinfo=UTC), mime=Mime.JPEG, record_id=record_id)


def at_version(a: AssetFigures, record_id: str, version: int) -> AssetFigures:
    """`a` with one record read at an older version of its kind, as a record written before MA-452 is."""
    spec = next(
        s
        for s in load_catalogue()
        if s.version == version
        and any(h.record.record_id == record_id and h.record.kind == s.kind for h in (*a.figures.holdings, *a.others))
    )

    def change(x: Holding) -> Holding:
        if x.record.record_id != record_id:
            return x
        return x.model_copy(update={"spec": spec, "record": x.record.model_copy(update={"kind_version": version})})

    figures = a.figures.model_copy(update={"holdings": tuple(change(x) for x in a.figures.holdings)})
    return a.model_copy(update={"figures": figures, "others": tuple(change(x) for x in a.others)})


# ---------- where it sits, and its rows ----------


@pytest.mark.parametrize("member_id", ["akash", "mashu"])
def test_ma452_every_assets_sheet_but_a_pensions_has_eight_rows_in_order_just_above_files(member_id: str) -> None:
    _, a = read(member_id)
    ids = [i for i in asset_ids() if i not in PENSIONS]
    assert len(ids) == 88
    for record_id in ids:
        s = asset(a, record_id, member_id)
        kinds = [x.kind for x in s.sections]
        assert kinds.count("details") == 1, record_id
        at = kinds.index("details")
        assert kinds[at + 1 :] in (["files"], []), record_id  # just above Files; last on a sheet with none
        section = details_of(s)
        assert [r.id for r in section.rows] == (HOME_ROWS if record_id in HOMES else ASSET_ROWS), record_id
        assert [r.label for r in section.rows if r.id != "form"] == LABELS, record_id
        assert section.title == "Key details"
        assert all(r.value for r in section.rows), record_id
        assert all(r.blank == (r.value == NA) for r in section.rows), record_id


def test_ma452_every_debts_sheet_has_seven_rows_with_no_nominee_just_above_files() -> None:
    _, a = read()
    for record_id in DEBT_IDS:
        s = debt(a, record_id)
        kinds = [x.kind for x in s.sections]
        assert kinds[-2:] == ["details", "files"], record_id
        assert [r.id for r in details_of(s).rows] == DEBT_ROWS, record_id
        assert row(details_of(s), "read_from").value == NA  # a debt keeps no files yet


def test_ma452_household_v5_holds_no_account_number_so_every_one_reads_not_applicable() -> None:
    """household-v5 is public: scripts/privacy_gate.py refuses a long run of digits in it, so no sheet shows one."""
    _, a = read()
    for record_id in asset_ids():
        if record_id in PENSIONS:
            assert "account_number" not in [r.id for r in details_of(asset(a, record_id)).rows], record_id
            continue
        number = row(details_of(asset(a, record_id)), "account_number")
        assert (number.value, number.blank, number.private) == (NA, True, False), record_id


def test_ma452_a_property_with_no_files_section_ends_with_its_key_details() -> None:
    _, a = read()
    s = asset(a, "property_1")
    assert not any(isinstance(x, FilesSection) for x in s.sections)
    assert s.sections[-1] == details_of(s)


def test_ma452_before_files_puts_the_details_just_above_files_or_last() -> None:
    details = KeyDetailsSection(kind="details", title="Key details", aside="", rows=())
    files = FilesSection(kind="files", aside="none yet", rows=())
    assert before_files(["a", files], details) == ("a", details, files)
    assert before_files(["a", "b"], details) == ("a", "b", details)
    assert before_files([], details) == (details,)


# ---------- the values ----------


def test_ma452_the_board_mis_filled_reads_every_row_and_its_account_number_in_fours() -> None:
    _, base = read()
    file = slip()
    a = changed(base, "mis_1", attrs={**FILLED, "details_from": file.document_id})
    section = details_of(asset(a, "mis_1", files=(file,)))
    values = {r.id: r.value for r in section.rows}
    assert values == {
        "account_number": "5566 7700 1234",
        "held_with": "Post Office, Rose Lane S.O",
        "scheme": "Monthly Income Scheme",
        "holders": "Akash and Mani, joint",
        "opened": "Wed 2 Apr 2025",
        "matures": "Tue 2 Apr 2030",
        "nominee": NA,
        "read_from": "slip.png, sent Sat 19 Dec 2026",
    }
    number = row(section, "account_number")
    assert (number.private, number.blank) == (True, False)
    assert number.edit is not None
    assert number.edit.current == NUMBER  # the record keeps the digits as given; the spaces are for reading
    read_from = row(section, "read_from")
    assert (read_from.document_id, read_from.note, read_from.edit) == (file.document_id, "opens the kept file", None)
    assert [r.id for r in section.rows if r.private] == ["account_number"]
    assert section.foot == SHOWN_IN_FULL
    assert section.aside == "tap a detail to correct it"


def test_ma452_with_no_account_number_and_nothing_read_the_foot_says_so() -> None:
    _, a = read()
    section = details_of(asset(a, "mis_1"))
    assert section.foot == NOTHING_READ
    filled = details_of(asset(changed(a, "mis_1", attrs={"account_number": NUMBER}), "mis_1"))
    assert filled.foot == f"{SHOWN_IN_FULL} {NOTHING_READ}"


def test_ma452_read_from_is_not_applicable_unless_it_names_a_kept_file_the_reader_may_open() -> None:
    _, base = read()
    file = slip()
    a = changed(base, "mis_1", attrs={"details_from": file.document_id})
    assert row(details_of(asset(a, "mis_1")), "read_from").value == NA  # not among the files the reader may open
    other = link(b"another file", datetime(2026, 12, 18, 9, tzinfo=UTC), record_id="mis_1")
    missing = row(details_of(asset(a, "mis_1", files=(other,))), "read_from")
    assert (missing.value, missing.blank, missing.document_id) == (NA, True, None)


def test_ma452_key_details_refuse_another_records_file() -> None:
    _, a = read()
    holding = next(h for h in a.figures.holdings if h.record.record_id == "mis_1")
    with pytest.raises(ValueError, match="their own record"):
        key_details(holding, True, (slip("sbi_fd"),))  # noqa: FBT003 - the composer's own flag


@pytest.mark.parametrize(
    ("number", "shown"),
    [
        ("556677001234", "5566 7700 1234"),
        ("5566 7700 1234", "5566 7700 1234"),
        ("12345", "1234 5"),
        ("SB12345678", "SB12 3456 78"),
        ("1234", "1234"),
    ],
)
def test_ma452_an_account_number_is_set_in_fours_its_own_spaces_dropped(number: str, shown: str) -> None:
    assert grouped(number) == shown


def test_ma452_a_property_opened_the_day_it_was_bought() -> None:
    _, a = read()
    bought_on = holding("home").state.attrs["bought_on"]
    assert isinstance(bought_on, str)
    home = details_of(asset(a, "home"))
    opened = row(home, "opened")
    assert (opened.value, opened.blank) == (day_label(bought_on, with_year=True), False)
    assert opened.note == "the day it was bought"
    assert opened.edit is not None
    assert (opened.edit.field, opened.edit.kind) == ("bought_on", "date")
    assert row(home, "matures").value == NA


def test_ma452_a_debts_end_is_its_day_or_its_month() -> None:
    _, a = read()
    bnpl = row(details_of(debt(a, "bnpl_1")), "matures")
    assert (bnpl.value, bnpl.edit) == ("May 2027", None)  # a month: no correction in place takes one yet
    dated = changed(a, "personal_loan_1", attrs={"ends": "2028-03-05"})
    loan = row(details_of(debt(dated, "personal_loan_1")), "matures")
    assert loan.value == "Sun 5 Mar 2028"
    assert loan.edit is not None
    assert (loan.edit.field, loan.edit.kind, loan.edit.current) == ("ends", "date", "2028-03-05")
    assert row(details_of(debt(a, "hdfc")), "opened").value == NA  # no debt kind holds the day it opened


# ---------- corrections in place ----------


def test_ma452_an_admin_corrects_every_row_but_read_from_not_applicable_ones_too() -> None:
    _, a = read()
    section = details_of(asset(a, "mis_1"))
    edits = {r.id: r.edit for r in section.rows}
    assert edits["read_from"] is None
    assert all(edits[i] is not None for i in ASSET_ROWS if i != "read_from")
    nominee = edits["nominee"]
    assert nominee is not None
    assert (nominee.record_id, nominee.field, nominee.kind, nominee.label, nominee.current) == (
        "mis_1",
        "nominee",
        "text",
        "Nominee",
        "",
    )
    matures = edits["matures"]
    assert matures is not None
    assert (matures.field, matures.kind, matures.current) == ("maturity_date", "date", "2030-04-02")
    number = edits["account_number"]
    assert number is not None
    assert number.note.startswith("Digits only; the spaces are put in for reading.")


def test_ma452_a_member_who_is_not_an_admin_reads_the_same_rows_and_no_pencil() -> None:
    _, a = read("mashu")
    admin_rows = details_of(asset(read()[1], "mis_1")).rows
    section = details_of(asset(a, "mis_1", "mashu"))
    assert section.aside == "as the record holds them"
    assert all(r.edit is None for r in section.rows)
    assert [r.model_copy(update={"edit": None}) for r in admin_rows] == list(section.rows)
    assert all(r.edit is None for r in details_of(debt(a, "hdfc", "mashu")).rows)


def test_ma452_a_record_written_before_its_kinds_key_details_shows_them_with_no_pencil() -> None:
    """A record at its kind's version 2 holds no key details field: every new row is Not applicable, and none names a
    field the record cannot hold; its own `opened` keeps its pencil."""
    _, a = read()
    old = at_version(a, "mis_1", 2)
    section = details_of(asset(old, "mis_1"))
    edits = {r.id: r.edit for r in section.rows}
    assert all(edits[i] is None for i in ("account_number", "held_with", "scheme", "holders", "nominee", "matures"))
    assert edits["opened"] is not None


# ---------- what a home is (MA-503) ----------


@pytest.mark.parametrize(
    ("record_id", "value", "note"),
    [
        ("home", "House", "from its country"),
        ("pune", "Flat", "from its name"),
        ("property_1", "Flat", "from its name"),
        ("property_2", "Flat", "from its country"),
    ],
)
def test_ma503_a_home_with_none_on_record_says_the_word_in_use_and_what_it_is_from(
    record_id: str, value: str, note: str
) -> None:
    _, a = read()
    form = row(details_of(asset(a, record_id)), "form")
    assert (form.label, form.value, form.note, form.blank) == ("Kind of home", value, note, False)
    assert form.edit is not None
    assert (form.edit.field, form.edit.kind, form.edit.label) == ("form", "text", "Kind of home")
    assert form.edit.current == "", "the pencil holds what the record does, which is nothing yet"
    assert form.edit.note.startswith("One word: house, flat, villa or plot.")


def test_ma503_r1_f107_the_kind_of_home_comes_after_the_scheme_and_before_the_names() -> None:
    _, a = read()
    assert [r.label for r in details_of(asset(a, "home")).rows] == [
        "Account number",
        "Held with",
        "Scheme or type",
        "Kind of home",
        "In the names of",
        "Opened",
        "Matures or ends",
        "Nominee",
        "Read from",
    ]


def test_ma503_a_home_told_what_it_is_says_it_with_no_note() -> None:
    _, a = read()
    form = row(details_of(asset(changed(a, "pune", attrs={"form": "villa"}), "pune")), "form")
    assert (form.value, form.note) == ("Villa", None)
    assert form.edit is not None
    assert form.edit.current == "villa"


def test_ma503_a_property_written_before_the_field_says_its_word_with_no_pencil_until_it_is_moved() -> None:
    _, a = read()
    form = row(details_of(asset(at_version(a, "pune", 4), "pune")), "form")
    assert (form.value, form.note, form.edit) == ("Flat", "from its name", None)


def test_ma503_who_is_not_an_admin_reads_what_a_home_is_and_no_pencil() -> None:
    _, a = read("mashu")
    form = row(details_of(asset(a, "home", "mashu")), "form")
    assert (form.value, form.edit) == ("House", None)


def test_ma503_a_home_being_built_has_no_such_row() -> None:
    _, a = read()
    section = details_of(asset(a, "property_under_construction_1"))
    assert [r.id for r in section.rows] == ASSET_ROWS


# ---------- the wire ----------


def test_ma452_the_wire_is_camel_case_with_its_flags_present_only_when_true() -> None:
    _, base = read()
    file = slip()
    a = changed(base, "mis_1", attrs={**FILLED, "details_from": file.document_id})
    wire = record_sheet_out(asset(a, "mis_1", files=(file,))).model_dump(mode="json", by_alias=True, exclude_none=True)
    (details,) = [x for x in wire["sections"] if x["kind"] == "details"]
    assert [x["kind"] for x in wire["sections"]][-2:] == ["details", "files"]
    rows = {r["id"]: r for r in details["rows"]}
    assert rows["account_number"] == {
        "id": "account_number",
        "label": "Account number",
        "value": "5566 7700 1234",
        "private": True,
        "edit": {
            "recordId": "mis_1",
            "field": "account_number",
            "kind": "text",
            "label": "Account number",
            "current": NUMBER,
            "note": "Digits only; the spaces are put in for reading. Save writes a correction with its audit row; "
            "nothing else on the record changes.",
        },
    }
    assert rows["read_from"] == {
        "id": "read_from",
        "label": "Read from",
        "value": "slip.png, sent Sat 19 Dec 2026",
        "note": "opens the kept file",
        "documentId": file.document_id,
    }
    assert rows["nominee"]["blank"] is True
    assert "blank" not in rows["held_with"]
    assert "private" not in rows["held_with"]
    debt_wire = debt_sheet_out(debt(base, "hdfc")).model_dump(mode="json", by_alias=True, exclude_none=True)
    (debt_details,) = [x for x in debt_wire["sections"] if x["kind"] == "details"]
    assert [r["id"] for r in debt_details["rows"]] == DEBT_ROWS
