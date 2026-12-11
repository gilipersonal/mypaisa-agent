"""MA-388: how a record reads in a row (home-slice-design §6.2): whose it is, how a joint one is shared, its note, the
figure an admin corrects in place, the card's statement, and household-v5's board words (Arun's answer D3: ported as
they are). The words are the stub's (`overview.ts`, `asset-sheet.ts`, `home-charts.ts`)."""

from decimal import Decimal

import pytest

from mypaisa_agent.domain.home import Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.wealth.record_words import BEING_BUILT, LEADS, SHORT_LOANS, SHORT_NAMES, lead_of
from mypaisa_agent.wealth.rows import (
    Statement,
    asset_note,
    flag_attr,
    joint_line,
    money_attr,
    name_of,
    name_of_member,
    number_attr,
    owner_names,
    runoff_name,
    shared_as,
    short_name,
    statement_of,
    text_attr,
    value_edit,
)
from tests.unit.test_wealth_totals import v5_figures

H = v5_figures()
SAVE = "Save writes a correction with its audit row."


def holding(record_id: str) -> Holding:
    (found,) = [x for x in H.holdings if x.record.record_id == record_id]
    return found


def with_attrs(x: Holding, **attrs: object) -> Holding:
    """`x` with attributes changed; a value of None removes the attribute."""
    changed = {k: v for k, v in {**x.state.attrs, **attrs}.items() if v is not None}
    return x.model_copy(update={"state": x.state.model_copy(update={"attrs": changed})})


def owned_by(x: Holding, *owners: tuple[str, str]) -> Holding:
    shares = tuple(Owner(member=m, share_pct=Decimal(p)) for m, p in owners)
    return x.model_copy(update={"record": x.record.model_copy(update={"owners": shares})})


def reader(member_id: str, role: Role) -> Reader:
    return Reader(member=Member(member_id=member_id, role=role), tabs=())


def test_ma388_ac2_whose_a_record_is() -> None:
    assert owner_names(H, holding("home").record.owners) == "Akash and Mashu"
    assert owner_names(H, holding("cash_2").record.owners) == "Akash"
    assert name_of_member(H, "someone") == "someone"  # an owner the household does not list reads as their id
    assert joint_line(H, holding("home").record.owners) == "Akash 50% · Mashu 50%"
    assert joint_line(H, holding("property_1").record.owners) == "Akash 33.34% · Mashu 33.33% · Mani 33.33%"
    assert joint_line(H, holding("cash_2").record.owners) is None


def test_ma388_ac2_a_joint_record_is_shared_each_alike_only_within_a_hundredth() -> None:
    assert shared_as(H, holding("home").record.owners) == "50% each"
    assert shared_as(H, holding("property_1").record.owners) == "Akash 33.34% · Mashu 33.33% · Mani 33.33%"
    near = owned_by(holding("home"), ("akash", "50.004"), ("mashu", "49.996"))
    assert shared_as(H, near.record.owners) == "50% each"
    assert shared_as(H, ()) == "0% each"


def test_ma388_ac2_an_assets_note() -> None:
    assert asset_note(H, holding("home")) == "valued 30 Apr"  # due Sun 6 Dec, after today
    assert asset_note(H, holding("pune")) == "valued 15 Jan · overdue"
    assert asset_note(H, holding("savings_account_12")) == "joint"
    assert asset_note(H, holding("share_2")) == "Demat · HDFC Securities"
    assert asset_note(H, holding("pension_arun")) == "Akash · unlocks at 57"
    assert asset_note(H, holding("share_1")) == "Akash · ISA"
    assert asset_note(H, holding("cash_2")) == "Akash"
    assert asset_note(H, with_attrs(holding("home"), valuation_due=None)) == "valued 30 Apr"


def test_ma388_ac2_an_admin_corrects_a_home_a_pension_or_cash_in_place() -> None:
    admin = reader("akash", Role.OWNER)
    edit = value_edit(admin, holding("home"), SAVE)
    assert edit is not None
    assert edit.model_dump(exclude_none=True) == {
        "record_id": "home",
        "field": "value",
        "kind": "amount",
        "label": "Value of Home, Reading",
        "current": "415000",
        "lead": "£",
        "currency": "GBP",
        "note": SAVE,
        "sub": "Valued Thu 30 Apr 2026",
    }
    pune = value_edit(reader("priya", Role.ADMIN), holding("pune"), SAVE)
    assert pune is not None
    assert (pune.lead, pune.currency, pune.current) == ("₹", "INR", "11000000")
    cash = value_edit(admin, holding("cash_2"), SAVE)
    assert cash is not None
    assert cash.sub is None  # never valued: no "Valued" line
    assert value_edit(admin, holding("pension_arun"), SAVE) is not None


def test_ma388_ac2_no_pencil_for_a_member_a_flat_being_built_or_a_priced_holding() -> None:
    admin = reader("akash", Role.OWNER)
    assert value_edit(reader("mashu", Role.MEMBER), holding("home"), SAVE) is None
    assert value_edit(reader("guest", Role.VIEWER), holding("home"), SAVE) is None
    assert value_edit(admin, holding("property_under_construction_1"), SAVE) is None
    assert value_edit(admin, holding("share_1"), SAVE) is None
    assert value_edit(admin, holding("saver"), SAVE) is None


def test_ma388_ac2_a_cards_statement_needs_its_balance_due_day_and_payment() -> None:
    card = holding("card")
    assert statement_of(card) == Statement("2026-11-01", Decimal(1458), "2026-11-20", "in full")
    assert statement_of(with_attrs(card, statement_date=None)) == Statement(
        None, Decimal(1458), "2026-11-20", "in full"
    )
    assert statement_of(with_attrs(card, statement_paid=None)) is None
    assert statement_of(holding("mortgage")) is None


def test_ma388_ac2_attributes_are_read_in_their_stored_shapes() -> None:
    saver = holding("saver")
    assert text_attr(saver, "maturity_date") == "2026-12-14"
    assert money_attr(saver, "at_maturity") == Decimal(10460)
    assert number_attr(saver, "rate") == Decimal("4.6")
    assert text_attr(saver, "at_maturity") is None
    assert money_attr(saver, "rate") is None
    assert number_attr(saver, "name") is None
    assert flag_attr(holding("mortgage"), "autopay") is True
    assert flag_attr(holding("hdfc"), "autopay") is False
    assert flag_attr(saver, "autopay") is False
    assert name_of(saver) == "Fixed-rate saver · Nationwide"
    assert name_of(with_attrs(saver, name=None)) == "saver"


@pytest.mark.parametrize(
    ("name", "short"),
    [
        ("Mortgage · Nationwide", "Mortgage"),
        ("Home loan · HDFC (Pune flat)", "Home loan"),
        ("Barclaycard", "Barclaycard"),
        ("A · B · C", "A"),
        ("A · B\nC · D", "A · B\nC"),  # JavaScript's `.` stops at a line break, so the match moves on
        ("A · B\nC", "A · B\nC"),
    ],
)
def test_ma388_ac2_a_short_name_is_the_part_before_the_lender(name: str, short: str) -> None:
    assert short_name(name) == short


@pytest.mark.parametrize(
    ("name", "shown"),
    [
        ("Home loan · HDFC (Pune flat)", "Home loan · HDFC, the Pune flat"),
        ("Home loan · SBI (Merlin Ivy, pre-EMI)", "Home loan · SBI, the Merlin Ivy, pre-EMI"),
        ("Car loan · Close Brothers", "Car loan · Close Brothers"),
        ("A (b) (c)", "A, the b) (c"),  # the leftmost " (" whose inside is not empty
        ("A ()", "A ()"),
        ("A (b\nc) (d)", "A (b\nc), the d"),
        ("A (b) x", "A (b) x"),
    ],
)
def test_ma388_ac2_a_loans_bracket_reads_as_the(name: str, shown: str) -> None:
    assert runoff_name(name) == shown


def test_ma388_ac2_household_v5s_board_words_are_ported_as_they_are() -> None:
    assert LEADS == {
        "home": "HM",
        "pune": "FP",
        "pension_arun": "AV",
        "sipp_asha": "VG",
        "balanced": "BA",
        "monzo_savings": "MZ",
    }
    assert SHORT_NAMES == {"saver": "the saver", "sbi_fd": "the SBI deposit"}
    assert SHORT_LOANS == {"hdfc": "HDFC loan"}
    assert {"property_under_construction"} == BEING_BUILT
    assert lead_of("home", "Home, Reading") == "HM"
    assert lead_of("car", "Car loan · Close Brothers") == "CA"
    assert lead_of("x", "12 Élan Street") == "LA"  # ASCII letters only, as the stub's /[^A-Za-z]/
    assert lead_of("x", "42") == ""


def test_ma388_ac2_the_household_has_the_figures_the_rows_read() -> None:
    assert isinstance(H, HouseholdFigures)
    assert isinstance(holding("saver").state.attrs["at_maturity"], Money)
