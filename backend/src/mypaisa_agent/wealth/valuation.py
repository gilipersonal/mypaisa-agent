"""The valuation methods and event handlers (ARCHITECTURE §4.8): a fixed, tested library that kind specs combine.

A record's state is the fold of its events, in the order they were recorded, through its kind's method. The same
`apply` builds the view as each event is written and rebuilds it from scratch, so the two always agree.

- **last_figure:** the figure is the last one recorded. An opening, a balance checkpoint, a valuation or a correction
  of the figure sets it; the one with the latest effective date wins, and on the same day the one recorded last. Money
  moving in or out (a contribution, a fee) is kept in the ledger and moves no figure until the next one is recorded.
- **fixed_maturity:** the figure is the principal as recorded, at its rate, to its maturity date: no accrual is worked
  out (that is the accrual method's, a later phase). A valuation, a checkpoint or a correction of the figure wins
  over the principal from then on, by the same rule as last_figure; a correction of the principal moves the figure
  while none has been recorded. A maturity event marks the record matured."""

from collections.abc import Iterable, Mapping
from decimal import Decimal

from mypaisa_agent.domain.kinds import (
    FIGURE,
    MAX_TEXT,
    AttrValue,
    EventType,
    FieldType,
    KindSpec,
    KindViolation,
    ValuationMethod,
)
from mypaisa_agent.domain.money import Currency, Money
from mypaisa_agent.domain.records import Event, RecordState, RecordStatus

PRINCIPAL = "principal"
RATE = "rate"
MATURITY_DATE = "maturity_date"

# The events each method handles; a kind accepts a subset of its method's.
HANDLED: Mapping[ValuationMethod, frozenset[EventType]] = {
    ValuationMethod.LAST_FIGURE: frozenset(EventType) - {EventType.MATURITY},
    ValuationMethod.FIXED_MATURITY: frozenset(EventType),
}
# The fields a method reads, with their types: a kind of that method declares each, required.
NEEDS: Mapping[ValuationMethod, Mapping[str, FieldType]] = {
    ValuationMethod.LAST_FIGURE: {},
    ValuationMethod.FIXED_MATURITY: {PRINCIPAL: FieldType.MONEY, RATE: FieldType.RATE, MATURITY_DATE: FieldType.DATE},
}
CLOSING_STATUSES = frozenset({RecordStatus.CLOSED, RecordStatus.SOLD})


def check_kind(spec: KindSpec) -> None:
    """A spec combines only what the library has: events its method handles, and the fields its method reads."""
    unhandled = sorted(set(spec.events) - HANDLED[spec.valuation])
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


def check_event(
    spec: KindSpec, state: RecordState, event_type: EventType, payload: Mapping[str, object], ccy: Currency
) -> dict[str, AttrValue]:
    """The payload of an event appended to a record in `state`, typed against its kind, or a `KindViolation`."""
    if not spec.accepts(event_type):
        msg = f"a {spec.kind} does not take {event_type}"
        raise KindViolation(msg)
    if event_type is EventType.OPENING:
        msg = "a record opens once"
        raise KindViolation(msg)
    if state.status is not RecordStatus.ACTIVE and event_type is not EventType.CORRECTION:
        msg = f"the record is {state.status}: only a correction is taken"
        raise KindViolation(msg)
    return _payload(spec, event_type, payload, ccy)


def _payload(
    spec: KindSpec, event_type: EventType, payload: Mapping[str, object], ccy: Currency
) -> dict[str, AttrValue]:
    match event_type:
        case EventType.BALANCE_CHECKPOINT | EventType.VALUATION:
            _keys(payload, {FIGURE})
            return {FIGURE: _money(FIGURE, payload[FIGURE], ccy)}
        case EventType.CORRECTION:
            return _correction(spec, payload, ccy)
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


def _transaction(payload: Mapping[str, object], ccy: Currency) -> dict[str, AttrValue]:
    _keys(payload, {"amount"}, frozenset({"units", "note"}))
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
        out["units"] = Decimal(units)
    note = payload.get("note")
    if note is not None:
        if not isinstance(note, str) or len(note) > MAX_TEXT:
            msg = "a note is text of at most 500 characters"
            raise KindViolation(msg)
        out["note"] = note
    return out


# ---------- the fold ----------


def apply(spec: KindSpec, state: RecordState | None, event: Event) -> RecordState:
    """`state` with `event` applied. The first event is the opening, at seq 1; each after it is the next seq."""
    if state is None:
        return _open(spec, event)
    if event.seq != state.seq + 1 or event.record_id != state.record_id:
        msg = f"event {event.seq} does not follow event {state.seq} of the same record"
        raise ValueError(msg)
    if event.type is EventType.OPENING:
        msg = "a record opens once"
        raise ValueError(msg)
    value, as_of, figure_seq = state.value, state.as_of, state.figure_seq
    attrs = dict(state.attrs)
    status = state.status
    figure = event.figure
    if figure is not None and (figure_seq is None or event.effective_date >= as_of):
        value, as_of, figure_seq = figure, event.effective_date, event.seq
    match event.type:
        case EventType.CORRECTION if event.payload["field"] != FIGURE:
            name = str(event.payload["field"])
            attrs[name] = event.payload[FIGURE]
            if spec.valuation is ValuationMethod.FIXED_MATURITY and name == PRINCIPAL and figure_seq is None:
                value, as_of = _principal(attrs), max(as_of, event.effective_date)
        case EventType.RATE_CHANGE:
            attrs[RATE] = event.payload[RATE]
        case EventType.MATURITY:
            status = RecordStatus.MATURED
        case EventType.CLOSURE:
            status = RecordStatus(str(event.payload["status"]))
        case _:
            pass  # a figure (above), or money moving: kept in the ledger, no figure moved
    return RecordState(
        record_id=state.record_id,
        value=value,
        as_of=as_of,
        status=status,
        attrs=attrs,
        seq=event.seq,
        figure_seq=figure_seq,
    )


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
        status=RecordStatus.ACTIVE,
        attrs=attrs,
        seq=1,
        figure_seq=1 if figure is not None else None,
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
    for event in sorted(events, key=lambda e: e.seq):
        state = apply(spec, state, event)
    if state is None:
        msg = "a record has at least its opening event"
        raise ValueError(msg)
    return state
