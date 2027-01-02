"""The valuation methods and event handlers (ARCHITECTURE §4.8): a fixed, tested library that kind specs combine.

A record's state is the fold of its events, in the order they were recorded, through its kind's method. The same
`apply` builds the view as each event is written and rebuilds it from scratch, so the two always agree.

**Dates.** No event is dated after the household's today (worked out by the write service on Europe/London and passed
in, so this library stays pure), nor before the record's opening date (`check_date`). The fold refuses an event dated
before the opening too. A backdated kind (MA-459) is the one exception: its payments, its balances and their
amendments may be dated before the opening, and nothing else may (`floor_of`, which both the service and the fold ask).

- **A payment between two days** (MA-471): a backdated pension's contribution or withdrawal may carry `since`, a day
  before its own: the money went in between the two, and no one day is known. No other kind's may (`takes_since`).
- **The figure, dated:** an opening, a balance checkpoint or a valuation sets the figure when its effective date is on
  or after the figure's current date (`as_of`); on the same day, the one recorded last wins. One dated earlier is kept
  in the history and moves nothing.
- **The figure, corrected:** a correction of the figure always wins, whatever its date: it corrects the figure that
  is there. It sets the figure and `figure_seq`, and `as_of` becomes the later of the current `as_of` and its date.
- **An entry, amended** (MA-459): an amendment replaces one payment's or one balance's amount and day
  (`wealth/ledger.py`). Amending a payment moves nothing. Amending a balance leaves the figure, its date and
  `figure_seq` as the newest balance on record then gives them, so `apply` reads the record's whole history for it.
- **Attributes, dated:** every attribute is dated at the opening (`attrs_as_of`). A rate change sets the rate only when
  its date is on or after the rate's current date, and dates the rate at its own; a back-dated one is kept in the
  ledger and moves nothing. A correction of a field always applies (it corrects what is there) and dates the field at
  the later of the field's date and its own.
- **last_figure:** the figure is the one the rules above leave. Money moving in or out (a contribution, a fee) is kept
  in the ledger and moves no figure until the next one is recorded. A kind that carries a maturity date (a date field
  named `maturity_date`: a deposit or a policy) takes a maturity event too, which marks the record matured and keeps
  its last figure, the maturity value, as it is; a kind with no maturity date takes none (MA-110, Arun's answer of
  11 Dec 2026).
- **fixed_maturity:** the figure is the principal as recorded, at its rate, to its maturity date: no accrual is worked
  out (that is the accrual method's, a later phase). The first valuation, checkpoint or correction of the figure wins
  over the principal, and from then on the rules above hold; a correction of the principal moves the figure while
  none has been recorded. A maturity event marks the record matured."""

from collections.abc import Iterable, Mapping, Sequence
from datetime import date
from decimal import Decimal

from mypaisa_agent.domain.kinds import (
    FIGURE,
    MAX_TEXT,
    SYSTEM_EVENTS,
    TRANSACTIONS,
    AttrValue,
    EventType,
    FieldSpec,
    FieldType,
    KindSpec,
    KindViolation,
    ValuationMethod,
    storable,
)
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.records import Event, RecordState, RecordStatus
from mypaisa_agent.wealth.ledger import AMOUNT, SINCE, TARGET, entries, newest_balance, target_of

PRINCIPAL = "principal"
RATE = "rate"
MATURITY_DATE = "maturity_date"
NOTE = "note"
# What a pension's provider says of it that `check_facts` holds together (MA-474).
STARTED = "started"
FORECAST_AGE = "forecast_age"
FORECASTS = ("forecast_pot", "forecast_income")
# What a home is (MA-503): the words a property's `form` takes, those `wealth/what.py` draws it by.
FORM = "form"
FORMS = ("house", "flat", "villa", "plot")
FORM_SAYS = "A home is one of these: house, flat, villa or plot."

# The events each method handles; a kind accepts a subset of its method's. A last_figure kind that carries a maturity
# date takes a maturity as well (`handled`, MA-110).
# A system event (a kind upgrade, MA-452) is no method's to handle: no spec lists it, so `append_event` refuses one.
# An amendment is no method's either: a backdated kind alone takes one (`handled`, MA-459).
HANDLED: Mapping[ValuationMethod, frozenset[EventType]] = {
    ValuationMethod.LAST_FIGURE: frozenset(EventType) - {EventType.MATURITY, EventType.AMENDMENT} - SYSTEM_EVENTS,
    ValuationMethod.FIXED_MATURITY: frozenset(EventType) - {EventType.AMENDMENT} - SYSTEM_EVENTS,
}
# What a backdated kind may date before its record's opening (MA-459): its payments, its balances and their amendments.
BACKDATED_EVENTS = TRANSACTIONS | {EventType.VALUATION, EventType.BALANCE_CHECKPOINT, EventType.AMENDMENT}
# What a pension may say was paid between two days, no one of them known (MA-471).
PENSIONS = "pensions"
SPREAD_EVENTS = frozenset({EventType.CONTRIBUTION, EventType.WITHDRAWAL})
# The fields a method reads, with their types: a kind of that method declares each, required.
NEEDS: Mapping[ValuationMethod, Mapping[str, FieldType]] = {
    ValuationMethod.LAST_FIGURE: {},
    ValuationMethod.FIXED_MATURITY: {PRINCIPAL: FieldType.MONEY, RATE: FieldType.RATE, MATURITY_DATE: FieldType.DATE},
}
# What a record that has ended still takes: a correction of a figure or a field, or of one payment or balance.
CORRECTIONS = frozenset({EventType.CORRECTION, EventType.AMENDMENT})
CLOSING_STATUSES = frozenset({RecordStatus.CLOSED, RecordStatus.SOLD})


def carries_maturity(spec: KindSpec) -> bool:
    """Whether the kind's records carry a maturity date: a date field named `maturity_date`, as `fixed_maturity` reads
    it, required or not (MA-110)."""
    field = spec.field(MATURITY_DATE)
    return field is not None and field.type is FieldType.DATE


def handled(spec: KindSpec) -> frozenset[EventType]:
    """The events the kind's method handles for it: its method's, a maturity for a last_figure kind that carries a
    maturity date (MA-110), and an amendment for a backdated kind (MA-459)."""
    events = HANDLED[spec.valuation]
    if spec.backdated:
        events |= {EventType.AMENDMENT}
    if spec.valuation is ValuationMethod.LAST_FIGURE and carries_maturity(spec):
        return events | {EventType.MATURITY}
    return events


def check_kind(spec: KindSpec) -> None:
    """A spec combines only what the library has: events its method handles, and the fields its method reads. Only a
    last_figure kind is backdated (MA-459): a deposit's figure is worked out from its opening."""
    if spec.backdated and spec.valuation is not ValuationMethod.LAST_FIGURE:
        msg = f"{spec.valuation} takes nothing dated before the opening"
        raise KindViolation(msg)
    unhandled = sorted(set(spec.events) - handled(spec))
    if unhandled:
        msg = f"{spec.valuation} does not handle {', '.join(unhandled)}"
        raise KindViolation(msg)
    for name, kind in NEEDS[spec.valuation].items():
        field = spec.field(name)
        if field is None or field.type is not kind or not field.required:
            msg = f"{spec.valuation} needs a required {kind} field named {name}"
            raise KindViolation(msg)
    if spec.accepts(EventType.RATE_CHANGE):
        field = spec.field(RATE)
        if field is None or field.type is not FieldType.RATE:
            msg = "a kind that takes a rate change has a rate field"
            raise KindViolation(msg)


def check_upgrade(was: KindSpec, newer: KindSpec) -> None:
    """A record of kind `was` may move to `newer` (MA-452): the same kind, side and valuation method, every field of
    `was` kept with its type, every event `was` takes still taken, and a backdated kind still backdated (MA-459), so
    every event already in the record's ledger folds the same way under `newer`. A `KindViolation` naming what differs,
    never a value."""
    if (newer.kind, newer.side, newer.valuation) != (was.kind, was.side, was.valuation):
        msg = f"{newer.kind} {newer.version} is not the same kind, side and valuation as {was.kind} {was.version}"
        raise KindViolation(msg)
    changed = [f.name for f in was.fields if (kept := newer.field(f.name)) is None or kept.type is not f.type]
    if changed:
        msg = f"{newer.kind} {newer.version} drops or retypes {', '.join(changed)}"
        raise KindViolation(msg)
    dropped = sorted(set(was.events) - set(newer.events))
    if dropped:
        msg = f"{newer.kind} {newer.version} no longer takes {', '.join(dropped)}"
        raise KindViolation(msg)
    if was.backdated and not newer.backdated:
        msg = f"{newer.kind} {newer.version} no longer takes an event dated before its record's opening"
        raise KindViolation(msg)


# ---------- checking what is about to be written ----------


def opening_payload(
    spec: KindSpec, attrs: Mapping[str, object], value: Money | None, ccy: Currency
) -> dict[str, AttrValue]:
    """The opening event's payload: the record's attributes as its kind types them, and its figure when it has one."""
    payload: dict[str, AttrValue] = dict(spec.coerce_attrs(attrs, ccy))
    if value is not None:
        payload[FIGURE] = _money(FIGURE, value, ccy)
    elif spec.valuation is ValuationMethod.LAST_FIGURE:
        msg = f"a {spec.kind} opens with its figure"
        raise KindViolation(msg)
    return payload


def floor_of(spec: KindSpec, event_type: EventType, state: RecordState) -> date | None:
    """The earliest day an event of this type may carry on a record in `state`: its opening, or none for a backdated
    kind's payments, balances and amendments (MA-459). The write service and the fold both ask here, so neither takes
    what the other refuses."""
    return None if spec.backdated and event_type in BACKDATED_EVENTS else state.opened_on


def check_date(day: date, *, today: date, opened_on: date | None = None) -> None:
    """An event's effective date: never after the household's `today`, and never before the record's opening (none
    for the opening itself, nor where `floor_of` says so). A `KindViolation`, so the caller is told what they sent
    cannot be taken."""
    if day > today:
        msg = "an event is dated today or earlier, never in the future"
        raise KindViolation(msg)
    if opened_on is not None and day < opened_on:
        msg = "an event is dated on or after its record's opening"
        raise KindViolation(msg)


def check_facts(attrs: Mapping[str, AttrValue], *, today: date) -> None:
    """What a record says of itself, held together (MA-474): a day it `started` is today or earlier, a provider's
    forecast is never on record without the age it is for, which the page says beside it, and a home's `form` is one of
    the words there is a picture of (MA-503). A `KindViolation`."""
    started = attrs.get(STARTED)
    if isinstance(started, str) and started > today.isoformat():
        msg = "a start date is today or earlier, never in the future"
        raise KindViolation(msg)
    if FORECAST_AGE not in attrs and any(name in attrs for name in FORECASTS):
        msg = "a forecast names the age it is for"
        raise KindViolation(msg)
    if FORM in attrs and attrs[FORM] not in FORMS:
        raise KindViolation(FORM_SAYS)


def check_event(  # noqa: PLR0913 - the event and the record it is appended to
    spec: KindSpec,
    state: RecordState,
    event_type: EventType,
    payload: Mapping[str, object],
    ccy: Currency,
    *,
    day: date,
) -> dict[str, AttrValue]:
    """The payload of an event dated `day` appended to a record in `state`, typed against its kind, or a
    `KindViolation`."""
    if not spec.accepts(event_type):
        msg = f"a {spec.kind} does not take {event_type}"
        raise KindViolation(msg)
    if event_type is EventType.OPENING:
        msg = "a record opens once"
        raise KindViolation(msg)
    if state.status is not RecordStatus.OPEN and event_type not in CORRECTIONS:
        msg = f"the record is {state.status}: only a correction is taken"
        raise KindViolation(msg)
    if SINCE in payload and takes_since(spec, event_type):
        rest = {k: v for k, v in payload.items() if k != SINCE}
        return _payload(spec, event_type, rest, ccy) | {SINCE: _since(payload[SINCE], day, ccy)}
    return _payload(spec, event_type, payload, ccy)


def takes_since(spec: KindSpec, event_type: EventType) -> bool:
    """Whether an event of this type may say it was paid between two days (MA-471): a contribution to, or a withdrawal
    from, a pension that is backdated. An investment account's payments each have their one day, as its curve and its
    XIRR read them."""
    return spec.backdated and spec.grouping.class_name == PENSIONS and event_type in SPREAD_EVENTS


def _since(value: object, day: date, ccy: Currency) -> AttrValue:
    """The first of the two days a payment dated `day` was made between, as its ISO text: a day before the last."""
    since = FieldSpec(name=SINCE, type=FieldType.DATE).coerce(value, ccy)
    if str(since) >= day.isoformat():
        msg = "since is a day before the payment's own"
        raise KindViolation(msg)
    return since


def _payload(
    spec: KindSpec, event_type: EventType, payload: Mapping[str, object], ccy: Currency
) -> dict[str, AttrValue]:
    match event_type:
        case EventType.BALANCE_CHECKPOINT | EventType.VALUATION:
            # a valuation may say what it was, in words (MA-217); the fold reads only the figure
            _keys(payload, {FIGURE}, frozenset({NOTE}) if event_type is EventType.VALUATION else frozenset())
            return {FIGURE: _money(FIGURE, payload[FIGURE], ccy)} | _note(payload)
        case EventType.CORRECTION | EventType.AMENDMENT:
            amends = event_type is EventType.AMENDMENT
            return _amendment(payload, ccy) if amends else _correction(spec, payload, ccy)
        case EventType.RATE_CHANGE:
            _keys(payload, {RATE})
            rate = spec.field(RATE)
            if rate is None:  # check_kind refuses such a spec; a guard for one written before it did
                msg = f"a {spec.kind} has no rate"
                raise KindViolation(msg)
            return {RATE: rate.coerce(payload[RATE], ccy)}
        case EventType.MATURITY:
            _keys(payload, set())
            return {}
        case EventType.CLOSURE:
            _keys(payload, {"status"})
            status = payload["status"]
            if status not in {s.value for s in CLOSING_STATUSES}:
                msg = "a closure's status is closed or sold"
                raise KindViolation(msg)
            return {"status": str(status)}
        case _:
            return _transaction(payload, ccy)


def _keys(payload: Mapping[str, object], required: set[str], optional: frozenset[str] = frozenset()) -> None:
    missing = sorted(required - set(payload))
    if missing:
        msg = f"the event needs {', '.join(missing)}"
        raise KindViolation(msg)
    unknown = sorted(set(payload) - required - optional)
    if unknown:
        msg = f"the event takes no {', '.join(unknown)}"
        raise KindViolation(msg)


def _money(name: str, value: object, ccy: Currency) -> Money:
    if not isinstance(value, Money):
        msg = f"{name} is money in {ccy}"
        raise KindViolation(msg)
    if value.currency != ccy:
        msg = f"{name} is in {value.currency}, but the record is held in {ccy}"
        raise KindViolation(msg)
    return value


def _correction(spec: KindSpec, payload: Mapping[str, object], ccy: Currency) -> dict[str, AttrValue]:
    _keys(payload, {"field", FIGURE})
    name = payload["field"]
    if not isinstance(name, str):
        msg = "a correction names its field"
        raise KindViolation(msg)
    if name == FIGURE:
        return {"field": FIGURE, FIGURE: _money(FIGURE, payload[FIGURE], ccy)}
    field = spec.field(name)
    if field is None:
        msg = f"a {spec.kind} has no field {name}"
        raise KindViolation(msg)
    if not field.editable:
        msg = f"{name} is not corrected in place"
        raise KindViolation(msg)
    return {"field": name, FIGURE: field.coerce(payload[FIGURE], ccy)}


def _amendment(payload: Mapping[str, object], ccy: Currency) -> dict[str, AttrValue]:
    """The entry amended, by its event's seq, and its amount as corrected; the event's own date is its day as
    corrected. Whether the target stands is `wealth/ledger.py`'s `check_amendment`, which reads the history."""
    _keys(payload, {TARGET, AMOUNT})
    target = payload[TARGET]
    if isinstance(target, bool) or not isinstance(target, int | Decimal) or not storable(Decimal(target)):
        msg = "an amendment names its event by its number"
        raise KindViolation(msg)
    if Decimal(target) != Decimal(target).to_integral_value() or Decimal(target) < 1:
        msg = "an amendment names its event by its number"
        raise KindViolation(msg)
    amount = _money(AMOUNT, payload[AMOUNT], ccy)
    if amount.amount <= 0:
        msg = "an amended amount is more than zero"
        raise KindViolation(msg)
    return {TARGET: Decimal(target), AMOUNT: amount}


def _transaction(payload: Mapping[str, object], ccy: Currency) -> dict[str, AttrValue]:
    _keys(payload, {"amount"}, frozenset({"units", NOTE}))
    amount = _money("amount", payload["amount"], ccy)
    if amount.amount <= 0:
        msg = "a transaction's amount is more than zero; its type says which way it moves"
        raise KindViolation(msg)
    out: dict[str, AttrValue] = {"amount": amount}
    units = payload.get("units")
    if units is not None:
        if isinstance(units, bool) or not isinstance(units, int | Decimal) or not Decimal(units) > 0:
            msg = "units are a number more than zero"
            raise KindViolation(msg)
        if not storable(Decimal(units)):
            msg = "units have at most 38 significant digits, in the range the table stores"
            raise KindViolation(msg)
        out["units"] = Decimal(units)
    return out | _note(payload)


def _note(payload: Mapping[str, object]) -> dict[str, AttrValue]:
    """The event's note, when it carries one: text of at most 500 characters."""
    note = payload.get(NOTE)
    if note is None:
        return {}
    if not isinstance(note, str) or len(note) > MAX_TEXT:
        msg = "a note is text of at most 500 characters"
        raise KindViolation(msg)
    return {NOTE: note}


# ---------- the fold ----------


def apply(spec: KindSpec, state: RecordState | None, event: Event, history: Sequence[Event] = ()) -> RecordState:
    """`state` with `event` applied. The first event is the opening, at seq 1; each after it is the next seq.
    `history` is every event before this one, which only an amendment reads (MA-459): one applied without it is a
    `ValueError`, never a figure worked out from part of the ledger."""
    if state is None:
        return _open(spec, event)
    if event.seq != state.seq + 1 or event.record_id != state.record_id:
        msg = f"event {event.seq} does not follow event {state.seq} of the same record"
        raise ValueError(msg)
    if event.type is EventType.OPENING:
        msg = "a record opens once"
        raise ValueError(msg)
    day = event.effective_date
    floor = floor_of(spec, event.type, state)
    if floor is not None and day < floor:
        msg = f"event {event.seq} is dated before its record's opening"
        raise ValueError(msg)
    value, as_of, figure_seq = (
        _amended(state, event, history) if event.type is EventType.AMENDMENT else _figure(state, event)
    )
    attrs, attrs_as_of = dict(state.attrs), dict(state.attrs_as_of)
    status = state.status
    match event.type:
        case EventType.CORRECTION if event.payload["field"] != FIGURE:
            name = str(event.payload["field"])
            attrs[name] = event.payload[FIGURE]  # a correction applies: it corrects what is there
            attrs_as_of[name] = max(attrs_as_of.get(name, state.opened_on), day)
            if spec.valuation is ValuationMethod.FIXED_MATURITY and name == PRINCIPAL and figure_seq is None:
                value, as_of = _principal(attrs), max(as_of, day)
        case EventType.RATE_CHANGE if day >= attrs_as_of.get(RATE, state.opened_on):
            attrs[RATE] = event.payload[RATE]
            attrs_as_of[RATE] = day
        case EventType.MATURITY:
            status = RecordStatus.MATURED
        case EventType.CLOSURE:
            status = RecordStatus(str(event.payload["status"]))
        case _:
            # a figure (above, an amendment's too), a back-dated rate change, money moving, or a kind upgrade
            # (MA-452): kept in the ledger, nothing moved
            pass
    return RecordState(
        record_id=state.record_id,
        value=value,
        as_of=as_of,
        status=status,
        attrs=attrs,
        seq=event.seq,
        figure_seq=figure_seq,
        opened_on=state.opened_on,
        attrs_as_of=attrs_as_of,
    )


def _figure(state: RecordState, event: Event) -> tuple[Money, date, int | None]:
    """The figure, its date and its event once `event` is applied. A correction of the figure wins whatever its date,
    and the figure's date becomes the later of the two; a dated figure wins when it is dated on or after the current
    one (on the same day, the one recorded last), or when none has been recorded yet."""
    figure, day = event.figure, event.effective_date
    if figure is None:
        return state.value, state.as_of, state.figure_seq
    if event.type is EventType.CORRECTION:
        return figure, max(state.as_of, day), event.seq
    if state.figure_seq is None or day >= state.as_of:
        return figure, day, event.seq
    return state.value, state.as_of, state.figure_seq


def _amended(state: RecordState, event: Event, history: Sequence[Event]) -> tuple[Money, date, int | None]:
    """The figure, its date and its event once `event` amends an entry (MA-459): as they were for a payment, and the
    newest balance's for a balance, whose `figure_seq` is the last event that set it."""
    if [e.seq for e in history] != list(range(1, event.seq)) or any(e.record_id != state.record_id for e in history):
        msg = f"event {event.seq} is an amendment, applied with its record's every event before it"
        raise ValueError(msg)
    standing = entries((*history, event))
    amended = next(e for e in standing if e.seq == target_of(event))
    newest = newest_balance(standing)
    if not amended.is_balance or newest is None:
        return state.value, state.as_of, state.figure_seq
    return Money(amount=newest.amount, currency=state.value.currency), newest.day, newest.set_by


def _open(spec: KindSpec, event: Event) -> RecordState:
    if event.type is not EventType.OPENING or event.seq != 1:
        msg = "a record's first event is its opening, at seq 1"
        raise ValueError(msg)
    attrs = {k: v for k, v in event.payload.items() if k != FIGURE}
    figure = event.figure
    if figure is None and spec.valuation is ValuationMethod.LAST_FIGURE:
        msg = "a last_figure record's opening carries its figure"
        raise ValueError(msg)
    return RecordState(
        record_id=event.record_id,
        value=figure if figure is not None else _principal(attrs),
        as_of=event.effective_date,
        status=RecordStatus.OPEN,
        attrs=attrs,
        seq=1,
        figure_seq=1 if figure is not None else None,
        opened_on=event.effective_date,
        attrs_as_of=dict.fromkeys(attrs, event.effective_date),
    )


def _principal(attrs: Mapping[str, AttrValue]) -> Money:
    principal = attrs.get(PRINCIPAL)
    if not isinstance(principal, Money):
        msg = "a fixed_maturity record holds its principal"
        raise TypeError(msg)
    return principal


def fold(spec: KindSpec, events: Iterable[Event]) -> RecordState:
    """A record's state rebuilt from all of its events, from nothing."""
    state: RecordState | None = None
    seen: list[Event] = []
    for event in sorted(events, key=lambda e: e.seq):
        state = apply(spec, state, event, seen)
        seen.append(event)
    if state is None:
        msg = "a record has at least its opening event"
        raise ValueError(msg)
    return state
