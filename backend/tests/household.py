"""A small household for the record tests (MA-27, MA-33): its kinds, its members and drafts to register. Made-up
figures in household-v5's shape; nothing here is anyone's own."""

from datetime import UTC, date, datetime
from decimal import Decimal

from mypaisa_agent.domain.kinds import (
    SYSTEM_EVENTS,
    EventType,
    FieldSpec,
    FieldType,
    Grouping,
    KindSpec,
    Liquidity,
    Side,
    ValuationMethod,
)
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.records import EventDraft, OpeningDraft, Owner, RecordDraft

PID = "p1"
OTHER_PID = "p2"
T0 = datetime(2026, 12, 2, 9, 0, tzinfo=UTC)
DAY0 = date(2026, 12, 2)  # T0's day in London: the household's today, and nothing is dated after it
OPENED = date(2026, 1, 1)  # the savings pots' opening: every event on them is dated on or after it

ARUN = Member(member_id="arun", role=Role.OWNER)
PRIYA = Member(member_id="priya", role=Role.ADMIN)
MEERA = Member(member_id="meera", role=Role.MEMBER)  # shares nothing
KABIR = Member(member_id="kabir", role=Role.MEMBER, share_detail=True)
GUEST = Member(member_id="guest", role=Role.VIEWER)
HOUSEHOLD = (ARUN, PRIYA, MEERA, KABIR, GUEST)


def as_principal(member: Member, portfolio_id: str = PID) -> Principal:
    return Principal(portfolio_id=portfolio_id, member_id=member.member_id)


def gbp(amount: str) -> Money:
    return Money(amount=Decimal(amount), currency="GBP")


def money(amount: str, ccy: Currency) -> Money:
    return Money(amount=Decimal(amount), currency=ccy)


# Every event a kind may list but a maturity; a system event (MA-452's kind upgrade) no kind lists, and an amendment
# (MA-459) only a backdated one.
EVERY_EVENT_BUT_MATURITY = tuple(
    e for e in EventType if e not in {EventType.MATURITY, EventType.AMENDMENT} and e not in SYSTEM_EVENTS
)

SAVINGS = KindSpec(
    kind="savings",
    version=1,
    side=Side.ASSET,
    fields=(
        FieldSpec(name="institution", type=FieldType.TEXT, required=True, editable=True),
        FieldSpec(name="rate", type=FieldType.RATE, editable=True),
        FieldSpec(name="opened_on", type=FieldType.DATE),
        FieldSpec(name="isa", type=FieldType.BOOL),
    ),
    valuation=ValuationMethod.LAST_FIGURE,
    events=EVERY_EVENT_BUT_MATURITY,
    grouping=Grouping(class_name="cash", liquidity=Liquidity.LIQUID),
)

FIXED_DEPOSIT = KindSpec(
    kind="fixed_deposit",
    version=1,
    side=Side.ASSET,
    fields=(
        FieldSpec(name="principal", type=FieldType.MONEY, required=True, editable=True),
        FieldSpec(name="rate", type=FieldType.RATE, required=True, editable=True),
        FieldSpec(name="maturity_date", type=FieldType.DATE, required=True, editable=True),
        FieldSpec(name="term_months", type=FieldType.INT),
        FieldSpec(name="bank", type=FieldType.TEXT),
    ),
    valuation=ValuationMethod.FIXED_MATURITY,
    events=(
        EventType.OPENING,
        EventType.VALUATION,
        EventType.CORRECTION,
        EventType.INTEREST,
        EventType.RATE_CHANGE,
        EventType.MATURITY,
    ),
    grouping=Grouping(class_name="deposit", liquidity=Liquidity.FIXED_TERM, country="IN"),
)

KINDS = (SAVINGS, FIXED_DEPOSIT)


def savings_draft(
    for_member: Member = ARUN,
    *,
    owners: tuple[Owner, ...] | None = None,
    value: str = "2050.00",
    institution: str = "Monzo",
    opened: date = OPENED,
) -> RecordDraft:
    return RecordDraft(
        kind="savings",
        for_member=for_member.member_id,
        owners=owners,
        country="GB",
        ccy="GBP",
        attrs={"institution": institution, "rate": Decimal("4.1"), "opened_on": date(2024, 4, 6)},
        opening=OpeningDraft(effective_date=opened, value=gbp(value)),
    )


def deposit_draft(for_member: Member = ARUN, *, principal: str = "100000.00") -> RecordDraft:
    return RecordDraft(
        kind="fixed_deposit",
        for_member=for_member.member_id,
        ccy="INR",
        attrs={
            "principal": money(principal, "INR"),
            "rate": Decimal("7.25"),
            "maturity_date": date(2028, 3, 31),
            "term_months": 36,
            "bank": "SBI",
        },
        opening=OpeningDraft(effective_date=date(2025, 3, 31)),
    )


def joint(a: Member, a_pct: str, b: Member, b_pct: str) -> tuple[Owner, ...]:
    return (Owner(member=a.member_id, share_pct=Decimal(a_pct)), Owner(member=b.member_id, share_pct=Decimal(b_pct)))


def txn(event_type: EventType, amount: str, day: date, ccy: Currency = "GBP") -> EventDraft:
    return EventDraft(type=event_type, effective_date=day, payload={"amount": money(amount, ccy)})


def valuation(amount: str, day: date, ccy: Currency = "GBP") -> EventDraft:
    return EventDraft(type=EventType.VALUATION, effective_date=day, payload={"value": money(amount, ccy)})


def rate_change(rate: str, day: date) -> EventDraft:
    return EventDraft(type=EventType.RATE_CHANGE, effective_date=day, payload={"rate": Decimal(rate)})


def correction(field: str, value: object, day: date = DAY0) -> EventDraft:
    return EventDraft.model_validate(
        {
            "type": EventType.CORRECTION,
            "effective_date": day,
            "payload": {"field": field, "value": value},
            "source": "inline_edit",
        }
    )
