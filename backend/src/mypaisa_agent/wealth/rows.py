"""How a record reads in a row (MA-388, home-slice-design §6.2): whose it is, how a joint one is shared, the quiet note
under it and the figure an admin corrects in place, as the stub writes them (`web/src/lib/stub/overview.ts`
`ownerNames`, `jointLine`, `sharedAs`, `assetNote`; `asset-sheet.ts` `valueEditOf`). Home's largest assets use them,
and MA-217's Assets do. What a pension is, and when it opens or pays from, is said here for its row and its page alike
(MA-471).

A record's fields are read from its view's attributes (`state.attrs`), each in its stored shape: text, a date as ISO
text, money in the record's own currency, a number as a `Decimal` (a rate is a percentage)."""

from collections.abc import Sequence
from decimal import Decimal
from typing import NamedTuple

from mypaisa_agent.domain.home import Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.numbers import decimal_text
from mypaisa_agent.domain.overview import RecordEdit
from mypaisa_agent.domain.records import Owner
from mypaisa_agent.wealth.fx import CURRENCY_SYMBOL
from mypaisa_agent.wealth.record_words import BEING_BUILT
from mypaisa_agent.wealth.rounding import WIDE, js_round
from mypaisa_agent.wealth.totals import amount_of, member_name
from mypaisa_agent.wealth.valuation import PENSIONS
from mypaisa_agent.wealth.words import day_label, short_day

# The classes whose value an admin corrects in place: a home, a pension, cash. A priced holding's value follows its
# units, and a deposit's its terms, so they have none (`asset-sheet.ts` `valueEditOf`).
EDITABLE_CLASSES = frozenset({"property", "pensions", "cash"})
EVEN_WITHIN = Decimal("0.01")  # shares this close are "each" the same (`overview.ts` `sharedAs`)


def text_attr(holding: Holding, name: str) -> str | None:
    """The record's text or date field `name` (a date as ISO text), or None when it has none."""
    value = holding.state.attrs.get(name)
    return value if isinstance(value, str) else None


def money_attr(holding: Holding, name: str) -> Decimal | None:
    """The record's money field `name`, in its own currency, or None."""
    value = holding.state.attrs.get(name)
    return value.amount if isinstance(value, Money) else None


def number_attr(holding: Holding, name: str) -> Decimal | None:
    """The record's number field `name` (a decimal, an int or a rate), or None."""
    value = holding.state.attrs.get(name)
    return value if isinstance(value, Decimal) else None


def flag_attr(holding: Holding, name: str) -> bool:
    """The record's true-or-false field `name`; False when it has none."""
    return holding.state.attrs.get(name) is True


def is_pension(holding: Holding) -> bool:
    return holding.spec.grouping.class_name == PENSIONS


def pays_income(holding: Holding) -> bool:
    """Whether the pension pays an income instead of holding a pot: it says how much a year, and is worth nothing now.
    One with a pot is drawn by its pot, so no money a total counts is missing from its page."""
    paid = money_attr(holding, "income_year")
    return is_pension(holding) and paid is not None and paid > 0 and amount_of(holding).is_zero()


def opens_text(holding: Holding) -> str | None:
    """When a pension opens, "opens at 57", or when its income starts, "from 65"; None for a record that has no age."""
    age = number_attr(holding, "unlocks_at")
    if age is None:
        return None
    return f"{'from' if pays_income(holding) else 'opens at'} {decimal_text(age)}"


def name_of(holding: Holding) -> str:
    """The record's name, else its id: every record the seed writes has a name, and an id is never empty."""
    return text_attr(holding, "name") or holding.record.record_id


def member_of(h: HouseholdFigures, member_id: str) -> Member | None:
    return next((m for m in h.members if m.member_id == member_id), None)


def name_of_member(h: HouseholdFigures, member_id: str) -> str:
    """What the household calls the member, else the id as the record names it."""
    member = member_of(h, member_id)
    return member_name(member) if member is not None else member_id


def owner_names(h: HouseholdFigures, owners: Sequence[Owner]) -> str:
    """The owners by name: "Akash", "Akash and Mashu"."""
    return " and ".join(name_of_member(h, o.member) for o in owners)


def joint_line(h: HouseholdFigures, owners: Sequence[Owner]) -> str | None:
    """Each owner's name and share for a joint record, "Akash 50% · Mashu 50%"; None for one owner."""
    if len(owners) < 2:  # noqa: PLR2004 - joint is two or more
        return None
    return " · ".join(f"{name_of_member(h, o.member)} {decimal_text(o.share_pct)}%" for o in owners)


def shared_as(h: HouseholdFigures, owners: Sequence[Owner]) -> str:
    """How a joint record is shared: "50% each" when it is shared equally, else each owner's name and share."""
    first = owners[0].share_pct if owners else Decimal(0)
    if all(abs(WIDE.subtract(o.share_pct, first)) < EVEN_WITHIN for o in owners):
        return f"{decimal_text(js_round(first))}% each"
    return joint_line(h, owners) or ""


def asset_note(h: HouseholdFigures, holding: Holding) -> str:
    """The quiet line under a largest asset: a joint record's valuation day ("valued 30 Apr · overdue") or account;
    else whose it is, with when a pension opens or the account it is held in."""
    owners = holding.record.owners
    if len(owners) > 1:
        valued = text_attr(holding, "valued")
        if not valued:
            account = text_attr(holding, "account")
            return account if account is not None else "joint"
        due = text_attr(holding, "valuation_due")
        overdue = due is not None and due < h.today.isoformat()
        return f"valued {short_day(valued)}{' · overdue' if overdue else ''}"
    who = owner_names(h, owners)
    opens = opens_text(holding)
    if opens is not None:
        return f"{who} · {opens}"
    account = text_attr(holding, "account")
    return f"{who} · {account}" if account else who


def value_edit(reader: Reader, holding: Holding, note: str) -> RecordEdit | None:
    """An asset's value as an admin corrects it in place (MA-201), in the record's own currency: a property's (not one
    being built), a pension's or cash's. None for a reader who does not write, and for any other record."""
    record = holding.record
    if (
        not reader.member.writes
        or record.kind in BEING_BUILT
        or holding.spec.grouping.class_name not in EDITABLE_CLASSES
    ):
        return None
    valued = text_attr(holding, "valued")
    return RecordEdit(
        record_id=record.record_id,
        field="value",
        kind="amount",
        label=f"Value of {name_of(holding)}",
        current=decimal_text(amount_of(holding)),
        lead=CURRENCY_SYMBOL[record.ccy],
        currency=record.ccy,
        note=note,
        sub=f"Valued {day_label(valued, with_year=True)}" if valued else None,
    )


class Statement(NamedTuple):
    """A card's last statement: its day (when known), its balance, the day it was due and how it was paid."""

    day: str | None
    balance: Decimal
    due: str
    paid: str


def statement_of(holding: Holding) -> Statement | None:
    """The card's last statement, when the record holds one: a balance, a due day and how it was paid."""
    balance = money_attr(holding, "statement_balance")
    due = text_attr(holding, "statement_due")
    paid = text_attr(holding, "statement_paid")
    if balance is None or due is None or paid is None:
        return None
    return Statement(text_attr(holding, "statement_date"), balance, due, paid)


# What JavaScript's `.` does not match: a pattern's `.*` stops at any of these (`overview.ts`, `home-charts.ts`).
LINE_TERMINATORS = frozenset("\n\r\u2028\u2029")


def _within_a_line(text: str) -> bool:
    return not LINE_TERMINATORS.intersection(text)


def short_name(name: str) -> str:
    """A record's name before its lender, "Mortgage" from "Mortgage · Nationwide": `name.replace(/ · .*$/, '')`."""
    at = name.find(" · ")
    while at >= 0:
        if _within_a_line(name[at + 3 :]):
            return name[:at]
        at = name.find(" · ", at + 1)
    return name


# What a loan's brackets may say of how it is paid, which is not what tells it apart from another: whole words, in small
# letters.
HOW_PAID = (
    "pre emi",
    "preemi",
    "emi",
    "interest only",
    "fixed",
    "variable",
    "floating",
    "tracker",
    "repayment",
    "offset",
)


def _is_how_paid(part: str) -> bool:
    words = " ".join("".join(c if c.isalnum() else " " for c in part.lower()).split())
    return any(f" {said} " in f" {words} " for said in HOW_PAID)


def place_in(inside: str) -> str:
    """What in a loan's brackets says which loan it is, "Lake View" of "Lake View, pre-EMI": its first part that is not
    how it is paid; "" where every part is (MA-496)."""
    return next((p for part in inside.split(",") if (p := part.strip()) and not _is_how_paid(p)), "")


def runoff_name(name: str) -> str:
    """A loan's name as the run-off writes it, "X, the Y" for "X (Y)" (`name.replace(/ \\((.+)\\)$/, ', the $1')`):
    the leftmost " (" whose inside is not empty."""
    if not name.endswith(")"):
        return name
    at = name.find(" (")
    while at >= 0:
        inside = name[at + 2 : -1]
        if inside and _within_a_line(inside):
            return f"{name[:at]}, the {inside}"
        at = name.find(" (", at + 1)
    return name
