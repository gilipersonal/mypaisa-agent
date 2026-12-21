"""From a household-v5 figure set to what the seed writes (MA-110; home-slice-design §5 and §12; Arun's answers of
11 Dec 2026): pure, with no I/O and no clock of its own. A file the seed cannot write in full is refused whole, with
every fault named by the record's id and the key (or a key path), never a value, so nothing is written.

**What it reads.** The household's settings (`growth_policy`'s rates, as percentages), the day's rates (`fx`: its day,
its source, and the pound's rates to the rupee, the dollar and the euro, each required; with `clock.prices_as_of`, the
close the figures are at; MA-388), its members, and each asset and debt as one record, its id the file's own. Every key
of a member, an asset or a debt is in the household-v5 schema's closed lists or the record is refused; a key that is not
a field of its kind is refused too (a new version of the kind takes it, never a dropped key). Keys worked out by code
(an XIRR, a rate a maturity implies, the window a return is worked out over: `growth.from`, and `growth.to` unless it
dates an XIRR record's figure) and keys other stories own are left out and counted in `left_out`, never dropped without
a word; a left-out day is still checked as a day. Money with more than two decimal places is refused, never rounded; a
rate is the file's fraction times 100, rounded half to even to 6 places.

**The record's events, and their dates.** T is the clock's today, never after London's real today. F, the day of the
record's figure, is `valued` (kept too as the record's `valued` field, kinds version 2, MA-388); else, for a deposit or
policy past its maturity, its maturity date (a `valued` it gives must be that day); else `growth.to` for an XIRR record;
else T. Dated figures are a property's purchase, a deposit's or policy's principal on its opening day, a loan's
principal on its first payment (its draw date is not on record), and a pension's or a property's dated earlier values
(§12), each with what it was (`what`) as its valuation's `note` (MA-217, Arun's Q1 b). Such a record's one undated
earlier value is kept as its kind's `undated_value` and `undated_note` (kinds version 3); a second is refused. Dated
flows are the record's own `growth.flows` (positive put in: a contribution, or a buy with units; negative taken out: a
withdrawal, or a sell with units) and a loan's overpayments, as prepayments. Nothing is dated after F, and
F not after T. The opening is the earliest of them: a dated figure on that day (the first in file order), or an empty
opening when a flow comes first or that figure carries a note (an opening holds none, so the figure follows it as a
valuation the same day, MA-217), or else the file's figure on F. The rest follow by date, figures before flows on one
day, then the file's figure on F, then, for a deposit or policy past its maturity, a `maturity` event: the record is
matured, keeps its maturity value as its last figure, and leaves the totals (Arun's answer A5). Every event says
`migration`."""

import json
import re
from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from datetime import date
from decimal import ROUND_HALF_EVEN, Context, Decimal
from typing import NoReturn, cast

from pydantic import ValidationError

from mypaisa_agent.domain.household import HouseholdSettings
from mypaisa_agent.domain.kinds import (
    FIGURE,
    MAX_RATE,
    MAX_TEXT,
    MONTH_PATTERN,
    DraftValue,
    EventType,
    FieldType,
    GrowthMethod,
    KindSpec,
    KindViolation,
    Liquidity,
    Side,
    storable,
)
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import MINOR_UNITS, Currency, Money
from mypaisa_agent.domain.rates import POUND, DayRates
from mypaisa_agent.domain.records import EventDraft, EventSource, OpeningDraft, Owner, RecordDraft, RecordStatus
from mypaisa_agent.seed.catalogue import newest
from mypaisa_agent.seed.errors import SeedFileError
from mypaisa_agent.wealth.valuation import MATURITY_DATE, NOTE, carries_maturity

SOURCE = EventSource.MIGRATION
# A record's or member's id: printable ASCII with no space and no '#', as ID_PATTERN says, and at most 96 characters,
# so every idempotency key the seed makes from it (`seed:event:<id>:<seq>`) stays within a key's 128.
ID_CHARS = re.compile(r'[!"$-~]{1,96}')
DAY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
CENT = Decimal("0.01")
RATE_PLACES = Decimal("0.000001")
_WIDE = Context(prec=200, rounding=ROUND_HALF_EVEN)  # exact for any number the table stores
COUNTRIES: Mapping[str, str] = {"UK": "GB", "IN": "IN"}  # ISO 3166-1: the United Kingdom is GB (Arun's answer A4)
CURRENCIES = frozenset(MINOR_UNITS)
WORKED_OUT = "worked out by code, MA-217"
OWN_STORY = "no story seeds it yet"

# The top of the file: what is read, and what is left out with its reason.
TOP_READ = frozenset({"schema", "clock", "fx", "members", "assets", "debts", "growth_policy"})
TOP_LEFT: Mapping[str, str] = {
    "about": "text about the set",
    "totals": "read only by the tests",
    "dependants": OWN_STORY,
    "payment_schedules": OWN_STORY,
    "income": "MA-96",
    "budget": "MA-96, MA-220",
    "plans": "MA-222",
    "pot_projection": "phase 7",
}
CLOCK_LEFT: Mapping[str, str] = {"today_label": "a label", "prices_label": "a label"}
CLOCK_READ = frozenset({"today", "prices_as_of"})
# The day's rates (MA-388, Arun's answer D1): each pound rate the household's currencies need, by the file's pair name.
FX_READ = frozenset({"as_of", "source", "rates"})
FX_RATES: Mapping[str, Currency] = {"GBPINR": "INR", "GBPUSD": "USD", "GBPEUR": "EUR"}
FX_LEFT: Mapping[str, str] = dict.fromkeys(("USDINR", "USDPLN"), "a cross rate: the household's rates are to the pound")
POLICY_READ = frozenset({"default_rate", "property_cagr", "classes"})
POLICY_LEFT: Mapping[str, str] = {"pot_simple_rate": "phase 7", "note": "a note"}
MEMBER_READ = frozenset({"id", "name", "role", "admin", "access"})
MEMBER_LEFT: Mapping[str, str] = {"called": "MA-96, MA-220", "salary_net_month_gbp": "MA-96, MA-220"}

# The household-v5 schema's closed lists of an asset's and a debt's keys (docs/design/figures/household_v5.py).
ASSET_KEYS = frozenset(
    [
        "id",
        "kind",
        "name",
        "country",
        "ccy",
        "owners",
        "value",
        "liquidity",
        "bought",
        "opened",
        "principal",
        "units",
        "nav",
        "price",
        "sip",
        "invested",
        "xirr",
        "xirr_note",
        "premium_year",
        "premium_due",
        "credited",
        "rent_month",
        "value_note",
        "on_maturity",
        "compounding",
        "account",
        "valued",
        "valued_was",
        "valuation_due",
        "rate",
        "matures",
        "at_maturity",
        "sum_assured",
        "unlocks_at",
        "joint_holders",
        "stale",
        "estimate",
        "estimate_basis",
        "growth",
        "earlier_values",
        "avg_cost",
        "cost_total",
        "owner_estimate",
        "premium_years",
        "monthly_payout",
        "rate_implied_by_maturity",
        "at_completion",
        "premium_frequency",
        "premiums_until",
        "payout_text",
        "expected_possession",
        "area_sqft",
    ]
)
DEBT_KEYS = frozenset(
    [
        "id",
        "kind",
        "name",
        "country",
        "ccy",
        "owners",
        "balance",
        "autopay",
        "principal",
        "term_months",
        "first_payment",
        "payment_day",
        "payments_made",
        "overpaid",
        "linked",
        "payment",
        "rate",
        "rate_note",
        "ends",
        "statement",
        "next_statement",
        "paid_from",
        "estimate",
        "estimate_basis",
        "planned_payoff",
        "sanctioned",
        "sanction_after_top_up",
        "pre_emi_schedule",
        "payment_change",
        "value_note",
    ]
)
# Read for the record itself, not as an attribute.
ASSET_OWN = frozenset(
    {"id", "kind", "country", "ccy", "owners", "value", "liquidity", "valued", "growth", "earlier_values", "stale"}
)
DEBT_OWN = frozenset({"id", "kind", "country", "ccy", "owners", "balance", "overpaid"})
ASSET_LEFT: Mapping[str, str] = dict.fromkeys(
    ("xirr", "xirr_note", "rate_implied_by_maturity", "valued_was"), WORKED_OUT
)
DEBT_LEFT: Mapping[str, str] = {"pre_emi_schedule": "MA-209"}
# A key of the file stored under another field's name, or spread over several (a nested object's key, then its field).
RENAMED: Mapping[str, str] = {"units": "units_held", "matures": MATURITY_DATE}
NESTED: Mapping[str, Mapping[str, str]] = {
    "area_sqft": {"rera_carpet": "area_sqft_rera_carpet", "super_built_up": "area_sqft_super_built_up"},
    "statement": {
        "date": "statement_date",
        "balance": "statement_balance",
        "minimum": "statement_minimum",
        "due": "statement_due",
        "paid": "statement_paid",
    },
    "next_statement": {"date": "next_statement_date", "due": "next_statement_due"},
    "payment_change": {"from": "payment_change_from", "amount": "payment_change_amount"},
}
PAIRS: Mapping[str, tuple[str, str]] = {"bought": ("bought_on", "bought_for"), "sip": ("sip_amount", "sip_day")}

GROWTH_READ = frozenset({"method", "flows"})
GROWTH_DAYS = frozenset({"from", "to"})  # each null or a day; counted as left out, but for an XIRR figure's `to`
GROWTH_LEFT = frozenset(
    [
        "rate",
        "note",
        "value_until_maturity",
        "at_maturity",
        "contract_rate",
        "maturity_irr",
        "valuations",
        "cashflows",
        "observed_cagr",
        "payments_xirr",
    ]
)
GROWTH_CLASS: Mapping[str, GrowthMethod] = {
    "fixed_maturity": GrowthMethod.FIXED_MATURITY,
    "xirr": GrowthMethod.XIRR_OR_DEFAULT,
    "default": GrowthMethod.XIRR_OR_DEFAULT,
    "valuation_xirr": GrowthMethod.VALUATION_XIRR,
    "valuation_cagr": GrowthMethod.VALUATION_CAGR,
    "none": GrowthMethod.NONE,
}
VALUATION_GROWTH = frozenset({GrowthMethod.VALUATION_XIRR, GrowthMethod.VALUATION_CAGR})
FLOW_KEYS = frozenset({"date", "amount", "units"})
FIGURE_KEY: Mapping[Side, str] = {Side.ASSET: "value", Side.DEBT: "balance"}  # the record's figure in the file
EARLIER_KEYS = frozenset({"value", "as_of", "what"})
UNDATED_VALUE, UNDATED_NOTE = "undated_value", "undated_note"  # a valuation record's one undated value (kinds v3)


@dataclass(frozen=True, slots=True)
class PlannedRecord:
    """One record as the seed writes it: its draft (the opening at seq 1), its events from seq 2, and what its view
    must hold after the last: the file's figure, on F, at `status`."""

    record_id: str
    draft: RecordDraft
    events: tuple[EventDraft, ...]
    figure: Money
    figure_on: date
    status: RecordStatus

    @property
    def event_count(self) -> int:
        return 1 + len(self.events)


@dataclass(frozen=True, slots=True)
class SeedPlan:
    """Everything the seed writes into one household, in the order it writes it."""

    portfolio_id: str
    today: date
    household: HouseholdSettings
    rates: DayRates
    kinds: tuple[KindSpec, ...]
    members: tuple[Member, ...]
    records: tuple[PlannedRecord, ...]
    left_out: Mapping[str, int]

    def counts(self) -> dict[str, int]:
        """How many of each item the plan writes: the numbers the seed may print."""
        events = sum(r.event_count for r in self.records)
        return {
            "household": 1,
            "rates": 1,
            "kinds": len(self.kinds),
            "members": len(self.members),
            "records": len(self.records),
            "events": events,
            "appended": events - len(self.records),
        }


def build_plan(
    figures: Mapping[str, object], catalogue: Sequence[KindSpec], *, portfolio_id: str, real_today: date
) -> SeedPlan:
    """The plan for `figures`, or a `SeedFileError` naming every fault. `real_today` is London's today, which the
    file's clock may not be after."""
    return _Planner(catalogue, real_today).plan(figures, portfolio_id)


# ---------- reading values ----------


def _obj(value: object) -> dict[str, object] | None:
    return cast("dict[str, object]", value) if isinstance(value, dict) else None


def _list(value: object) -> list[object] | None:
    return cast("list[object]", value) if isinstance(value, list) else None


def _number(value: object) -> Decimal | None:
    """A finite `Decimal` or a whole `int` as a `Decimal`; never a bool."""
    if isinstance(value, bool):
        return None
    if isinstance(value, int):
        return Decimal(value)
    if isinstance(value, Decimal) and value.is_finite():
        return value
    return None


def _day(value: object) -> date | None:
    """A calendar day written YYYY-MM-DD, and nothing else."""
    if not isinstance(value, str) or DAY.fullmatch(value) is None:
        return None
    try:
        return date.fromisoformat(value)
    except ValueError:
        return None


def _plain(number: Decimal) -> Decimal:
    """`number` with no trailing zeros, and a whole number with no exponent (6, never 6.000000 or 1E+1)."""
    if number == number.to_integral_value():
        return number.quantize(Decimal(1), context=_WIDE)
    return number.normalize(_WIDE)


def _flow_parts(value: object) -> tuple[object, object, object] | None:
    """A flow's date, amount and units (None when not given): `[date, amount]`, `[date, amount, units]` or
    `{"date", "amount", "units"?}` (Arun's answer A1)."""
    parts = _list(value)
    if parts is not None and len(parts) in {2, 3}:
        return parts[0], parts[1], parts[2] if len(parts) == 3 else None  # noqa: PLR2004 - the form with units
    item = _obj(value)
    if item is not None and {"date", "amount"} <= set(item) <= FLOW_KEYS:
        return item["date"], item["amount"], item.get("units")
    return None


# ---------- the plan ----------


class _Stop(Exception):  # noqa: N818 - not an error of its own: the record's fault is already recorded
    """A fault after which the rest of one record, or of the file, cannot be read."""


@dataclass(slots=True)
class _Dated:
    """A dated figure or flow of one record: its day, its place in the file, the key it came from, and its event."""

    day: date
    order: int
    key: str
    event: EventType
    payload: dict[str, DraftValue]


@dataclass(slots=True)
class _Record:
    """One record being read."""

    rid: str
    side: Side
    spec: KindSpec
    item: dict[str, object]
    ccy: Currency
    attrs: dict[str, DraftValue] = field(default_factory=dict[str, DraftValue])
    figures: list[_Dated] = field(default_factory=list[_Dated])
    flows: list[_Dated] = field(default_factory=list[_Dated])
    order: int = 0

    def at(self, key: str) -> str:
        return f"{self.rid}.{key}"

    def next(self) -> int:
        self.order += 1
        return self.order

    @property
    def block(self) -> str:
        return "assets" if self.side is Side.ASSET else "debts"


class _Planner:
    def __init__(self, catalogue: Sequence[KindSpec], real_today: date) -> None:
        self.catalogue = tuple(catalogue)
        self.kinds = newest(catalogue)
        self.real_today = real_today
        self.faults: list[str] = []
        self.left: Counter[str] = Counter()
        self.members: dict[str, Member] = {}
        self.record_ids: set[str] = set()
        self.today = real_today

    def fault(self, where: str, what: str) -> None:
        self.faults.append(f"{where}: {what}")

    def stop(self, where: str, what: str) -> NoReturn:
        """Record the fault and stop reading the record (or the file)."""
        self.fault(where, what)
        raise _Stop

    def leave(self, path: str, why: str) -> None:
        self.left[f"{path} ({why})"] += 1

    def plan(self, figures: Mapping[str, object], portfolio_id: str) -> SeedPlan:
        try:
            self._top(figures)
            self.today, prices_close = self._clock(figures.get("clock"))
            household = self._household(figures.get("growth_policy"))
            rates = self._rates(figures.get("fx"), prices_close)
            members = self._members(figures.get("members"))
        except _Stop:
            raise SeedFileError(self.faults) from None
        records = self._records(figures)
        if self.faults:
            raise SeedFileError(self.faults)
        return SeedPlan(
            portfolio_id=portfolio_id,
            today=self.today,
            household=household,
            rates=rates,
            kinds=self.catalogue,
            members=members,
            records=records,
            left_out=dict(sorted(self.left.items())),
        )

    # ---------- the top of the file, its clock and its settings ----------

    def _top(self, figures: Mapping[str, object]) -> None:
        for key in figures:
            if key in TOP_LEFT:
                self.leave(key, TOP_LEFT[key])
            elif key not in TOP_READ:
                self.fault(f"$.{key}", "a key the seed does not read")
        for key in sorted(TOP_READ - set(figures)):
            self.fault(f"$.{key}", "missing")
        if self.faults:
            raise _Stop

    def _clock(self, raw: object) -> tuple[date, date | None]:
        """The clock's today, and the close the figures are at (`prices_as_of`, when given), neither after today."""
        clock = _obj(raw)
        if clock is None:
            self.stop("$.clock", "not an object")
        for key in clock:
            if key in CLOCK_LEFT:
                self.leave(f"clock.{key}", CLOCK_LEFT[key])
            elif key not in CLOCK_READ:
                self.fault(f"$.clock.{key}", "a key the seed does not read")
        today = _day(clock.get("today"))
        if today is None:
            self.stop("$.clock.today", "not a day, YYYY-MM-DD")
        if today > self.real_today:
            self.stop("$.clock.today", "after today in London: the seed writes nothing dated in the future")
        if "prices_as_of" not in clock:
            return today, None
        prices = _day(clock["prices_as_of"])
        if prices is None:
            self.stop("$.clock.prices_as_of", "not a day, YYYY-MM-DD")
        if prices > today:
            self.stop("$.clock.prices_as_of", "after the clock's today")
        return today, prices

    def _rates(self, raw: object, prices_close: date | None) -> DayRates:
        """The day's rates (MA-388): `fx.as_of`, not after the clock's today; `fx.source`; and each of `FX_RATES`, a
        number above 0 the table stores, as units to £1. A cross rate is left out and counted; any other is refused."""
        fx = _obj(raw)
        if fx is None:
            self.stop("$.fx", "not an object")
        before = len(self.faults)
        for key in fx:
            if key not in FX_READ:
                self.fault(f"$.fx.{key}", "a key the seed does not read")
        for key in sorted(FX_READ - set(fx)):
            self.fault(f"$.fx.{key}", "missing")
        day = _day(fx.get("as_of"))
        if "as_of" in fx and day is None:
            self.fault("$.fx.as_of", "not a day, YYYY-MM-DD")
        elif day is not None and day > self.today:
            self.fault("$.fx.as_of", "after the clock's today")
        source = fx.get("source")
        if "source" in fx and (not isinstance(source, str) or not source.strip() or len(source) > MAX_TEXT):
            self.fault("$.fx.source", "not text of 1 to 500 characters")
        per_pound = self._pound_rates(fx.get("rates")) if "rates" in fx else None
        if len(self.faults) > before or day is None or not isinstance(source, str) or per_pound is None:
            raise _Stop
        return DayRates(day=day, per_pound=per_pound, source=source, prices_close=prices_close)

    def _pound_rates(self, raw: object) -> dict[Currency, Decimal] | None:
        listed = _obj(raw)
        if listed is None:
            self.fault("$.fx.rates", "not an object")
            return None
        per_pound: dict[Currency, Decimal] = {POUND: Decimal(1)}
        for pair, value in listed.items():
            where = f"$.fx.rates.{pair}"
            if pair in FX_LEFT:
                self.leave(f"fx.rates.{pair}", FX_LEFT[pair])
            elif pair not in FX_RATES:
                self.fault(where, "a rate the seed does not read")
            else:
                number = _number(value)
                if number is None or number <= 0 or not storable(number):
                    self.fault(where, "a number above 0 the table stores")
                else:
                    per_pound[FX_RATES[pair]] = _plain(number)
        for pair in sorted(set(FX_RATES) - set(listed)):
            self.fault(f"$.fx.rates.{pair}", "missing: the seed needs the pound's rate to each currency it holds")
        return per_pound

    def _household(self, raw: object) -> HouseholdSettings:
        policy = _obj(raw)
        if policy is None:
            self.stop("$.growth_policy", "not an object")
        for key in policy:
            if key in POLICY_LEFT:
                self.leave(f"growth_policy.{key}", POLICY_LEFT[key])
            elif key not in POLICY_READ:
                self.fault(f"$.growth_policy.{key}", "a key the seed does not read")
        self._classes(policy.get("classes"))
        default = self._rate("$.growth_policy.default_rate", policy.get("default_rate"))
        cagr = self._rate("$.growth_policy.property_cagr", policy.get("property_cagr"))
        if default is None or cagr is None:
            raise _Stop
        return HouseholdSettings(default_growth_pct=default, property_cagr_pct=cagr)

    def _classes(self, raw: object) -> None:
        """Each growth class names only kinds of the catalogue, each growing by that class's method there."""
        classes = _obj(raw)
        if classes is None:
            self.fault("$.growth_policy.classes", "not an object")
            return
        methods = {m.value: m for m in GrowthMethod}
        for name, kinds in classes.items():
            where = f"$.growth_policy.classes.{name}"
            listed = _list(kinds)
            if name not in methods or listed is None:
                self.fault(where, "not a growth method naming a list of kinds")
                continue
            for kind in listed:
                spec = self.kinds.get(kind) if isinstance(kind, str) else None
                if spec is None:
                    self.fault(where, "names something that is not a kind: a record's growth is its kind's")
                elif spec.growth is not methods[name]:
                    self.fault(where, f"{spec.kind} grows by {spec.growth} in the catalogue")

    # ---------- the members ----------

    def _members(self, raw: object) -> tuple[Member, ...]:
        listed = _list(raw)
        if listed is None:
            self.stop("$.members", "not a list")
        for index, item in enumerate(listed):
            try:
                member = self._member(index, item)
            except _Stop:
                continue
            if member.member_id in self.members:
                self.fault(member.member_id, "a member id is used twice")
            self.members[member.member_id] = member
        if sum(1 for m in self.members.values() if m.role is Role.OWNER) != 1:
            self.fault("$.members", "a household has exactly one owner")
        if self.faults:
            raise _Stop
        return tuple(self.members.values())

    def _member(self, index: int, raw: object) -> Member:
        item = _obj(raw)
        if item is None:
            self.stop(f"$.members[{index}]", "not an object")
        mid = item.get("id")
        if not isinstance(mid, str) or ID_CHARS.fullmatch(mid) is None:
            self.stop(f"$.members[{index}].id", "an id of 1 to 96 printable characters, no space and no '#'")
        for key in item:
            if key in MEMBER_LEFT:
                self.leave(f"members[].{key}", MEMBER_LEFT[key])
            elif key not in MEMBER_READ:
                self.fault(f"{mid}.{key}", "a key the seed does not read")
        role = self._role(mid, item)
        name = item.get("name")
        if not isinstance(name, str):
            self.stop(f"{mid}.name", "not text")
        try:
            return Member(member_id=mid, role=role, share_detail=False, display_name=name)
        except ValidationError as e:
            for error in e.errors(include_url=False, include_input=False, include_context=False):
                self.fault(f"{mid}.{'.'.join(str(p) for p in error['loc']) or 'id'}", error["msg"])
            raise _Stop from None

    def _role(self, mid: str, item: Mapping[str, object]) -> Role:
        """`owner` (an admin), `member` (an admin when `admin` or `access` says so) or `viewer`."""
        admin, access = item.get("admin"), item.get("access")
        if not isinstance(admin, bool):
            self.stop(f"{mid}.admin", "true or false")
        if access not in {None, "admin", "standard"}:
            self.stop(f"{mid}.access", "admin or standard")
        role, admin_says = item.get("role"), admin or access == "admin"
        if role == "owner":
            if not admin:
                self.stop(f"{mid}.admin", "the household's owner is an admin")
            return Role.OWNER
        if role == "member":
            return Role.ADMIN if admin_says else Role.MEMBER
        if role != "viewer":
            self.stop(f"{mid}.role", "owner, member or viewer")
        if admin_says:
            self.stop(f"{mid}.admin", "a viewer is never an admin")
        return Role.VIEWER

    # ---------- the records ----------

    def _records(self, figures: Mapping[str, object]) -> tuple[PlannedRecord, ...]:
        blocks = ((Side.ASSET, figures.get("assets")), (Side.DEBT, figures.get("debts")))
        lists: list[tuple[Side, list[object]]] = []
        for side, raw in blocks:
            listed = _list(raw)
            if listed is None:
                self.fault(f"$.{'assets' if side is Side.ASSET else 'debts'}", "not a list")
                continue
            lists.append((side, listed))
            for item in listed:
                rid = (_obj(item) or {}).get("id")
                if isinstance(rid, str) and ID_CHARS.fullmatch(rid):
                    if rid in self.record_ids:
                        self.fault(rid, "a record id is used twice")
                    self.record_ids.add(rid)
        planned: list[PlannedRecord] = []
        for side, listed in lists:
            for index, item in enumerate(listed):
                try:
                    planned.append(self._record(side, index, item))
                except _Stop:
                    continue
        return tuple(planned)

    def _record(self, side: Side, index: int, raw: object) -> PlannedRecord:
        before = len(self.faults)
        rec = self._head(side, index, raw)
        owners = self._owners(rec)
        figure = self._money(rec.at(FIGURE_KEY[side]), rec.item.get(FIGURE_KEY[side]), rec.ccy)
        self._attrs(rec, owners)
        self._dated_figures(rec)
        self._flows(rec)
        matured_on = self._matured(rec)
        figure_on, figure_key = self._figure_day(rec, matured_on)
        self._growth_class(rec, figure_key)
        if len(self.faults) > before or figure is None:
            raise _Stop
        opening_day, opening_value, events = self._events(rec, figure, figure_on, figure_key, matured_on)
        if len(self.faults) > before:
            raise _Stop
        opening = (opening_day, opening_value)
        return self._planned(rec, owners, opening, events, (figure, figure_on, matured_on))

    def _head(self, side: Side, index: int, raw: object) -> _Record:
        block = "assets" if side is Side.ASSET else "debts"
        item = _obj(raw)
        if item is None:
            self.stop(f"$.{block}[{index}]", "not an object")
        rid = item.get("id")
        if not isinstance(rid, str) or ID_CHARS.fullmatch(rid) is None:
            self.stop(f"$.{block}[{index}].id", "an id of 1 to 96 printable characters, no space and no '#'")
        kind = item.get("kind")
        spec = self.kinds.get(kind) if isinstance(kind, str) else None
        if spec is None or spec.side is not side:
            self.stop(f"{rid}.kind", f"not a kind of {block} the catalogue holds")
        ccy = item.get("ccy")
        if not isinstance(ccy, str) or ccy not in CURRENCIES:
            self.stop(f"{rid}.ccy", "not a currency the household holds")
        rec = _Record(rid=rid, side=side, spec=spec, item=item, ccy=ccy)
        schema_keys = ASSET_KEYS if side is Side.ASSET else DEBT_KEYS
        for key in item:
            if key not in schema_keys:
                self.fault(rec.at(key), "a key the seed does not read")
        return rec

    def _owners(self, rec: _Record) -> tuple[Owner, ...]:
        listed = _list(rec.item.get("owners"))
        if not listed:
            self.stop(rec.at("owners"), "a list of [member, share] pairs")
        owners: list[Owner] = []
        for index, raw in enumerate(listed):
            where = rec.at(f"owners[{index}]")
            pair = _list(raw) or []
            member, share = (pair[0], _number(pair[1])) if len(pair) == 2 else (None, None)  # noqa: PLR2004 - a pair
            if not isinstance(member, str) or member not in self.members:
                self.stop(where, "an owner is a member of the household")
            if share is None:
                self.stop(where, "a share is a number")
            try:
                owners.append(Owner(member=member, share_pct=share))
            except ValidationError:
                self.stop(where, "a share is more than 0 and at most 100")
        return tuple(owners)

    # ---------- attributes ----------

    def _attrs(self, rec: _Record, owners: Sequence[Owner]) -> None:
        own = ASSET_OWN if rec.side is Side.ASSET else DEBT_OWN
        left = ASSET_LEFT if rec.side is Side.ASSET else DEBT_LEFT
        for key, value in rec.item.items():
            if key in own or key not in (ASSET_KEYS if rec.side is Side.ASSET else DEBT_KEYS):
                continue
            if key in left:
                self.leave(f"{rec.block}[].{key}", left[key])
            elif key in NESTED:
                self._nested(rec, key, value)
            elif key in PAIRS:
                self._pair(rec, key, value)
            elif key == "joint_holders":
                self._joint_holders(rec, value, owners)
            elif key == "linked":
                self._linked(rec, value)
            elif key == "paid_from":
                self._paid_from(rec, value)
            else:
                self._field(rec, key, RENAMED.get(key, key), value)
        try:
            rec.spec.coerce_attrs(rec.attrs, rec.ccy)
        except KindViolation as e:
            self.fault(rec.rid, str(e))

    def _field(self, rec: _Record, key: str, name: str, value: object) -> None:
        spec = rec.spec.field(name)
        if spec is None:
            self.fault(rec.at(key), f"not a field of {rec.spec.kind}: a new version of the kind takes it")
            return
        converted = self._value(rec.at(key), spec.type, value, rec.ccy)
        if converted is not None:
            rec.attrs[name] = converted

    def _nested(self, rec: _Record, key: str, value: object) -> None:
        item = _obj(value)
        if item is None:
            self.fault(rec.at(key), "not an object")
            return
        names = NESTED[key]
        for sub, inner in item.items():
            if sub not in names:
                self.fault(rec.at(f"{key}.{sub}"), "a key the seed does not read")
            else:
                self._field(rec, f"{key}.{sub}", names[sub], inner)

    def _pair(self, rec: _Record, key: str, value: object) -> None:
        pair = _list(value)
        if pair is None or len(pair) != 2:  # noqa: PLR2004 - a pair
            self.fault(rec.at(key), "a pair")
            return
        first, second = PAIRS[key]
        self._field(rec, f"{key}[0]", first, pair[0])
        self._field(rec, f"{key}[1]", second, pair[1])

    def _joint_holders(self, rec: _Record, value: object, owners: Sequence[Owner]) -> None:
        """Members who hold the account with no share of it: each a member, none an owner; stored as the JSON of
        their ids, as an audit row's owners are."""
        holders = _list(value)
        if holders is None or not all(isinstance(h, str) and h in self.members for h in holders):
            self.fault(rec.at("joint_holders"), "a list of the household's members")
            return
        if any(o.member in holders for o in owners):
            self.fault(rec.at("joint_holders"), "an owner is not also a joint holder")
            return
        self._field(rec, "joint_holders", "joint_holders", json.dumps(holders, separators=(",", ":")))

    def _linked(self, rec: _Record, value: object) -> None:
        """One or more record ids separated by commas, each a record of the file."""
        ids = [x.strip() for x in value.split(",")] if isinstance(value, str) else []
        if not ids or not all(x in self.record_ids for x in ids):
            self.fault(rec.at("linked"), "names a record the file does not hold")
            return
        self._field(rec, "linked", "linked", value)

    def _paid_from(self, rec: _Record, value: object) -> None:
        if not isinstance(value, str) or value not in self.members:
            self.fault(rec.at("paid_from"), "not a member of the household")
            return
        self._field(rec, "paid_from", "paid_from", value)

    # ---------- values ----------

    def _value(self, where: str, kind: FieldType, value: object, ccy: Currency) -> DraftValue | None:  # noqa: PLR0911 - one return per type
        match kind:
            case FieldType.MONEY:
                return self._money(where, value, ccy)
            case FieldType.RATE:
                return self._rate(where, value)
            case FieldType.DECIMAL | FieldType.INT:
                return self._decimal(where, value, whole=kind is FieldType.INT)
            case FieldType.DATE:
                day = _day(value)
                return day.isoformat() if day is not None else self._none(where, "not a day, YYYY-MM-DD")
            case FieldType.MONTH:
                ok = isinstance(value, str) and MONTH_PATTERN.fullmatch(value) is not None
                return cast("str", value) if ok else self._none(where, "not a month, YYYY-MM")
            case FieldType.TEXT:
                ok = isinstance(value, str) and bool(value.strip()) and len(value) <= MAX_TEXT
                return cast("str", value) if ok else self._none(where, "not text of 1 to 500 characters")
            case FieldType.BOOL:
                return value if isinstance(value, bool) else self._none(where, "not true or false")
            case FieldType.INSIDE:  # an investment account is moved by the lead, never read from a figure file (MA-459)
                return self._none(where, "an account's parts, which no figure file holds")

    def _none(self, where: str, what: str) -> None:
        self.fault(where, what)

    def _money(self, where: str, value: object, ccy: Currency) -> Money | None:
        """Money in `ccy`, refused (never rounded) with more than two decimal places."""
        number = _number(value)
        if number is None or not storable(number):
            return self._none(where, "not an amount of money")
        if _WIDE.quantize(number, CENT) != number:
            return self._none(where, "money has at most two decimal places")
        try:
            return Money(amount=number, currency=ccy)
        except ValidationError:
            return self._none(where, "more digits than a figure holds")

    def _rate(self, where: str, value: object) -> Decimal | None:
        """The file's fraction as a percentage, rounded half to even to 6 places (0.07050000000000001 is 7.05). A
        number the table cannot store (1E+300, or 5,000 digits) is refused before any sum is made with it (R1-f5)."""
        number = _number(value)
        if number is None or not storable(number):
            return self._none(where, "not a rate")
        pct = _plain(_WIDE.quantize(_WIDE.multiply(number, Decimal(100)), RATE_PLACES))
        if not Decimal(0) <= pct <= MAX_RATE:
            return self._none(where, "a rate is from 0 to 1 (0% to 100%)")
        return pct

    def _decimal(self, where: str, value: object, *, whole: bool) -> Decimal | None:
        number = _number(value)
        if number is None or not storable(number):
            return self._none(where, "not a number the table stores")
        if whole and number != number.to_integral_value():
            return self._none(where, "not a whole number")
        return _plain(number)

    # ---------- dates and events ----------

    def _dated_figures(self, rec: _Record) -> None:
        """A property's purchase, a deposit's or policy's principal on its opening day, a loan's principal on its
        first payment, and a valuation kind's dated earlier values (§12), in that order."""
        firsts = (("bought_on", "bought_for", "bought"), ("opened", "principal", "opened"))
        if rec.side is Side.DEBT:
            firsts = (("first_payment", "principal", "first_payment"),)
        for day_field, money_field, key in firsts:
            day, money = rec.attrs.get(day_field), rec.attrs.get(money_field)
            if isinstance(day, str) and isinstance(money, Money):
                self._add_figure(rec, date.fromisoformat(day), key, money)
        self._earlier_values(rec)

    def _add_figure(self, rec: _Record, day: date, key: str, money: Money, note: str | None = None) -> None:
        event = EventType.VALUATION if rec.side is Side.ASSET else EventType.BALANCE_CHECKPOINT
        payload: dict[str, DraftValue] = {FIGURE: money}
        if note is not None:  # only an asset's earlier value carries one, so only a valuation does (MA-217)
            payload[NOTE] = note
        rec.figures.append(_Dated(day, rec.next(), key, event, payload))

    def _earlier_values(self, rec: _Record) -> None:
        """A valuation record's earlier values (§12): each dated one a valuation with its `what` as its note, and its
        one undated one kept as `undated_value` and `undated_note` (MA-217, Arun's Q1 b). Any other record's are left
        out and counted. A `what` is text of 1 to 500 characters wherever it is given."""
        raw = rec.item.get("earlier_values")
        if raw is None:
            return
        listed = _list(raw)
        if listed is None:
            self.fault(rec.at("earlier_values"), "not a list")
            return
        undated = False
        for index, entry in enumerate(listed):
            key = f"earlier_values[{index}]"
            item = _obj(entry)
            if item is None or not {"value", "as_of"} <= set(item) <= EARLIER_KEYS:
                self.fault(rec.at(key), "not {value, as_of, what}")
                continue
            undated = self._earlier(rec, key, item, undated=undated)

    def _earlier(self, rec: _Record, key: str, item: Mapping[str, object], *, undated: bool) -> bool:
        """One earlier value; whether an undated one of a valuation record has been read, this one included."""
        money = self._money(rec.at(f"{key}.value"), item["value"], rec.ccy)
        what = self._value(rec.at(f"{key}.what"), FieldType.TEXT, item["what"], rec.ccy) if "what" in item else None
        note = what if isinstance(what, str) else None
        valued = rec.spec.growth in VALUATION_GROWTH
        if item["as_of"] is None and valued:
            if undated:
                self.fault(rec.at(key), f"a second undated value: a {rec.spec.kind} keeps one ({UNDATED_VALUE})")
            self._undated(rec, key, money, note)
            return True
        if item["as_of"] is None:
            self.leave(f"{rec.block}[].earlier_values[]", "undated")
        elif not valued:
            self.leave(f"{rec.block}[].earlier_values[]", "only a pension's or a property's dated values, §12")
        else:
            day = _day(item["as_of"])
            if day is None:
                self.fault(rec.at(f"{key}.as_of"), "not a day, YYYY-MM-DD")
            elif money is not None:
                self._add_figure(rec, day, key, money, note)
        return undated

    def _undated(self, rec: _Record, key: str, money: Money | None, note: str | None) -> None:
        """A valuation record's one undated earlier value, as its kind's fields (kinds version 3, MA-217)."""
        if rec.spec.field(UNDATED_VALUE) is None or rec.spec.field(UNDATED_NOTE) is None:
            self.fault(rec.at(key), f"not a field of {rec.spec.kind}: a new version of the kind takes it")
            return
        if money is not None and UNDATED_VALUE not in rec.attrs:
            rec.attrs[UNDATED_VALUE] = money
            if note is not None:
                rec.attrs[UNDATED_NOTE] = note

    def _flows(self, rec: _Record) -> None:
        if rec.side is Side.ASSET:
            growth = _obj(rec.item.get("growth")) or {}
            flows = growth.get("flows", [])
            listed = _list(flows)
            if listed is None:
                self.fault(rec.at("growth.flows"), "not a list")
                return
            for index, raw in enumerate(listed):
                self._flow(rec, index, raw)
        else:
            self._overpaid(rec)

    def _flow(self, rec: _Record, index: int, raw: object) -> None:
        """One of the record's own flows (Arun's answer A1): positive put in, negative taken out, never zero; with
        units it is a buy or a sell, without them a contribution or a withdrawal."""
        key = f"growth.flows[{index}]"
        where = rec.at(key)
        parts = _flow_parts(raw)
        if parts is None:
            self.fault(where, "not [date, amount], [date, amount, units] or {date, amount, units}")
            return
        day, amount = _day(parts[0]), _number(parts[1])
        units = None if parts[2] is None else _number(parts[2])
        if day is None:
            self.fault(where, "its date is not a day, YYYY-MM-DD")
        if amount is None or amount.is_zero():
            self.fault(where, "its amount is a number other than zero: positive put in, negative taken out")
        if parts[2] is not None and (units is None or units <= 0 or not storable(units)):
            self.fault(where, "its units are a number more than zero")
        if day is None or amount is None or amount.is_zero() or (parts[2] is not None and units is None):
            return
        money = self._money(f"{where}.amount", amount.copy_abs(), rec.ccy)
        if amount > 0:
            event = EventType.CONTRIBUTION if units is None else EventType.BUY
        else:
            event = EventType.WITHDRAWAL if units is None else EventType.SELL
        if not rec.spec.accepts(event):
            self.fault(where, f"a {rec.spec.kind} takes no {event}")
        if money is None:
            return
        payload: dict[str, DraftValue] = {"amount": money}
        if units is not None:
            payload["units"] = units
        rec.flows.append(_Dated(day, rec.next(), key, event, payload))

    def _overpaid(self, rec: _Record) -> None:
        """A loan's overpayments, each `[date, amount, note]`, as prepayments; the loan needs its first payment and
        its principal, so the prepayments follow its opening."""
        raw = rec.item.get("overpaid")
        if raw is None:
            return
        listed = _list(raw)
        if listed is None:
            self.fault(rec.at("overpaid"), "not a list")
            return
        if "first_payment" not in rec.attrs or "principal" not in rec.attrs:
            self.fault(rec.at("overpaid"), "a loan with overpayments needs its first_payment and principal")
        for index, entry in enumerate(listed):
            key = f"overpaid[{index}]"
            parts = _list(entry)
            if parts is None or len(parts) != 3:  # noqa: PLR2004 - [date, amount, note]
                self.fault(rec.at(key), "not [date, amount, note]")
                continue
            day = _day(parts[0])
            money = self._money(rec.at(f"{key}[1]"), parts[1], rec.ccy)
            note = parts[2]
            if day is None:
                self.fault(rec.at(f"{key}[0]"), "not a day, YYYY-MM-DD")
            if money is not None and money.amount <= 0:
                self.fault(rec.at(f"{key}[1]"), "an overpayment is more than zero")
            if not isinstance(note, str) or not note.strip() or len(note) > MAX_TEXT:
                self.fault(rec.at(f"{key}[2]"), "not text of 1 to 500 characters")
            elif day is not None and money is not None and money.amount > 0:
                payload: dict[str, DraftValue] = {"amount": money, "note": note}
                rec.flows.append(_Dated(day, rec.next(), key, EventType.PREPAYMENT, payload))

    def _matured(self, rec: _Record) -> date | None:
        """The maturity date, for a deposit or policy past it on T (Arun's answer A5): it is recorded matured and
        leaves the totals. The file's `stale` must say the same, both ways, so the totals agree with the file's."""
        maturity = rec.attrs.get(MATURITY_DATE)
        matured_on = None
        if carries_maturity(rec.spec) and isinstance(maturity, str) and date.fromisoformat(maturity) <= self.today:
            matured_on = date.fromisoformat(maturity)
        stale = rec.item.get("stale", False)
        if not isinstance(stale, bool):
            self.fault(rec.at("stale"), "true or false")
        elif stale and matured_on is None:
            self.fault(rec.at("stale"), "only a deposit or policy past its maturity date is left out of the totals")
        elif matured_on is not None and not stale:
            self.fault(rec.at("matures"), "past, so the record is matured and out of the totals: mark it stale")
        return matured_on

    def _growth(self, rec: _Record, figure_key: str) -> dict[str, object]:
        """The record's growth object, its keys checked: `from` and `to` are each null or a day (R1-f6), and, but for
        an XIRR record's `to` that dates its figure, are counted as left out: the window a return is worked out over is
        MA-217's."""
        if rec.side is Side.DEBT or "growth" not in rec.item:
            return {}
        growth = _obj(rec.item["growth"])
        if growth is None:
            self.fault(rec.at("growth"), "not an object")
            return {}
        for key, value in growth.items():
            if key in GROWTH_LEFT:
                self.leave(f"assets[].growth.{key}", "a note" if key == "note" else WORKED_OUT)
            elif key in GROWTH_DAYS:
                if value is not None and _day(value) is None:
                    self.fault(rec.at(f"growth.{key}"), "not a day, YYYY-MM-DD")
                elif figure_key != f"growth.{key}":
                    self.leave(f"assets[].growth.{key}", WORKED_OUT)
            elif key not in GROWTH_READ:
                self.fault(rec.at(f"growth.{key}"), "a key the seed does not read")
        return growth

    def _growth_class(self, rec: _Record, figure_key: str) -> None:
        """The record grows by its kind's method: a record's growth is its kind's (home-slice-design §12)."""
        method = self._growth(rec, figure_key).get("method")
        if method is None:
            return
        if not isinstance(method, str) or method not in GROWTH_CLASS:
            self.fault(rec.at("growth.method"), "not a growth method")
        elif GROWTH_CLASS[method] is not rec.spec.growth:
            self.fault(rec.at("growth.method"), f"a {rec.spec.kind} grows by {rec.spec.growth}")

    def _figure_day(self, rec: _Record, matured_on: date | None) -> tuple[date, str]:
        """F: `valued`; else the maturity date of a matured record; else `growth.to` of an XIRR record; else T. A
        day after T is refused, and so is a matured record's `valued` on any day but its maturity date (R1-f4): its
        figure is its maturity value, and its maturity event comes last. A `growth.to` that is no day is `_growth`'s
        fault."""
        day, key = self.today, "clock.today"
        growth = _obj(rec.item.get("growth")) or {}
        xirr_to = _day(growth.get("to")) if growth.get("method") == "xirr" else None
        if "valued" in rec.item:
            valued = _day(rec.item["valued"])
            if valued is None:
                self.fault(rec.at("valued"), "not a day, YYYY-MM-DD")
            elif matured_on is not None and valued != matured_on:
                self.fault(rec.at("valued"), "a matured record is valued on its maturity date (matures)")
            else:
                rec.attrs["valued"] = valued.isoformat()  # the kind's `valued` field (kinds version 2, MA-388)
            day, key = valued or self.today, "valued"
        elif matured_on is not None:
            day, key = matured_on, "matures"
        elif xirr_to is not None:
            day, key = xirr_to, "growth.to"
        if day > self.today:
            self.fault(rec.at(key), "after the clock's today")
        return day, key

    def _events(
        self, rec: _Record, figure: Money, figure_on: date, figure_key: str, matured_on: date | None
    ) -> tuple[date, Money, list[_Dated]]:
        """The opening's day and figure, then every other event in the order it is recorded."""
        for dated in (*rec.figures, *rec.flows):
            if dated.day > figure_on:
                self.fault(rec.at(dated.key), f"dated after the record's figure ({figure_key})")
        figures = sorted(rec.figures, key=lambda d: (d.day, d.order))
        flows = sorted(rec.flows, key=lambda d: (d.day, d.order))
        opening_day = min([d.day for d in (*figures, *flows)] + [figure_on])
        rest: list[_Dated] = []
        first = figures[0] if figures and figures[0].day == opening_day else None
        if first is not None and NOTE not in first.payload:
            opening_value = cast("Money", first.payload[FIGURE])
            rest, carries_figure = figures[1:], False
        elif first is not None or (flows and flows[0].day == opening_day):
            # an empty opening: a flow comes first, or the first figure carries a note, which an opening cannot hold
            opening_value, rest, carries_figure = Money(amount=Decimal(0), currency=rec.ccy), figures, False
        else:
            opening_value, carries_figure = figure, True
        ordered = sorted(
            [*rest, *flows],
            key=lambda d: (d.day, d.event not in (EventType.VALUATION, EventType.BALANCE_CHECKPOINT), d.order),
        )
        if not carries_figure:
            self._add_figure(rec, figure_on, figure_key, figure)
            ordered.append(rec.figures[-1])
        if matured_on is not None:  # F is the maturity date (`_figure_day`), so nothing is dated after this event
            ordered.append(_Dated(matured_on, rec.next(), "matures", EventType.MATURITY, {}))
        for dated in ordered:
            if not rec.spec.accepts(dated.event):
                self.fault(rec.at(dated.key), f"a {rec.spec.kind} takes no {dated.event}")
        return opening_day, opening_value, ordered

    def _planned(
        self,
        rec: _Record,
        owners: tuple[Owner, ...],
        opening: tuple[date, Money],
        events: Sequence[_Dated],
        end: tuple[Money, date, date | None],
    ) -> PlannedRecord:
        (opening_day, opening_value), (figure, figure_on, matured_on) = opening, end
        try:
            draft = RecordDraft(
                kind=rec.spec.kind,
                kind_version=rec.spec.version,
                for_member=owners[0].member,
                owners=owners,
                country=self._country(rec),
                ccy=rec.ccy,
                liquidity=self._liquidity(rec),
                attrs=rec.attrs,
                opening=OpeningDraft(effective_date=opening_day, value=opening_value, source=SOURCE),
            )
            drafts = tuple(
                EventDraft(type=d.event, effective_date=d.day, payload=d.payload, source=SOURCE) for d in events
            )
        except ValidationError as e:
            for error in e.errors(include_url=False, include_input=False, include_context=False):
                self.fault(rec.at(".".join(str(p) for p in error["loc"]) or "record"), error["msg"])
            raise _Stop from None
        status = RecordStatus.MATURED if matured_on is not None else RecordStatus.OPEN
        return PlannedRecord(
            record_id=rec.rid, draft=draft, events=drafts, figure=figure, figure_on=figure_on, status=status
        )

    def _country(self, rec: _Record) -> str:
        """ISO 3166-1: UK is GB. Every record of a kind held in one country is in that country."""
        given = rec.item.get("country")
        country = COUNTRIES.get(given, "") if isinstance(given, str) else ""
        if not country:
            self.stop(rec.at("country"), "UK or IN")
        if rec.spec.grouping.country and country != rec.spec.grouping.country:
            self.stop(rec.at("country"), f"every {rec.spec.kind} is in {rec.spec.grouping.country}")
        return country

    def _liquidity(self, rec: _Record) -> Liquidity | None:
        """An asset's, as the stub's `liquidityOf` reads it: liquid (or matured) is liquid; else one with a maturity
        date is fixed-term; else locked. A debt takes its kind's."""
        if rec.side is Side.DEBT:
            return None
        text = rec.item.get("liquidity")
        if not isinstance(text, str):
            self.stop(rec.at("liquidity"), "not text")
        if text in {"liquid", "matured"}:
            return Liquidity.LIQUID
        return Liquidity.FIXED_TERM if MATURITY_DATE in rec.attrs else Liquidity.LOCKED
