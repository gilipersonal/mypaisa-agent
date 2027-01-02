"""The ruler a record's days stand on, and the one scale its figures share (MA-501, 1b; domain/pictures.py, "Through
time"). What a kind has a stop for is `timeline.py`'s and `timeline_terms.py`'s; how long and how high each is, is here
and nowhere else.

**Along:** the ruler runs from the first day there is, of a stop or a payment, to the later of its last stop and today,
by whole days. A stop whose day nobody knows, the age a pension opens at, stands at the end, and the days there are keep
to nine tenths of it, so that nothing is said of how far off it is.

**Up:** one scale for every stop and every try of the What if, from nothing to the largest figure of them all. A line
under a figure is how much of it is owed, or was put in. Each is a part of its own stop's figure, held to all of it. The
quarters of a deposit whose interest is paid on its last day are as large as what is in it by then, interest and all,
though each one's figure is what was put in (`Stop.drawn`).

A viewer is sent no size and no line (`UNDRAWN`, services/masking.py); how far along, and how much of a term has gone,
are days and are kept."""

from collections.abc import Callable, Sequence
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.assets import Bit, PaymentWay, TriedTime, WhatIf
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.domain.pictures import Picture, Shows, SliceDraw, StopMark, TimeFlow, Timeline, TimePair, TimeStop
from mypaisa_agent.wealth.asset_sheet import month_year
from mypaisa_agent.wealth.pictures.common import Made, View
from mypaisa_agent.wealth.pictures.deposits import days_from, long_day
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, clamp_share

DRAWN_TO: Final = Decimal("0.0001")
DATED: Final = Decimal("0.9")  # how much of the ruler the days have, with a stop after them that has none
NOW: Final = "now"


class Stop(NamedTuple):
    """A stop before it is placed: `day` its own, or none, and then `on` the day it stands at, or neither for the
    ruler's end, with `label` and `short` in the words the record has for it. `under` is how much of `fig` is owed, or
    was put in. A figure a month is worth nothing by itself, so it is not `sized`. `drawn` is what the stop is drawn as
    large as where that is not its figure: a deposit's interest that is in, and is paid on its last day."""

    id: str
    mark: StopMark
    name: str
    text: tuple[Bit, ...]
    day: str | None = None
    done: bool = True
    on: str | None = None
    label: str | None = None
    short: str | None = None
    fig: Fig | None = None
    sized: bool = True
    drawn: Decimal | None = None
    about: bool = False
    under: Decimal | None = None
    quiet: tuple[Bit, ...] | None = None
    pairs: tuple[TimePair, ...] = ()
    lights: tuple[str, ...] = ()

    @property
    def stands(self) -> str | None:
        return self.day or self.on

    @property
    def worth(self) -> Decimal | None:
        """What it is drawn as large as; None for one with no figure, or none that has a size."""
        if self.fig is None or not self.sized:
            return None
        return self.fig.amount if self.drawn is None else self.drawn


class Try(NamedTuple):
    """What a stop of the What if makes of the record's figure, and how much of that is under the line."""

    value: Decimal
    under: Decimal | None = None


class Tale(NamedTuple):
    """A record through its days: its stops, soonest first, the payments that are no stop, each try of its What if, and
    the day its term began and ends, when it has one."""

    shows: Shows
    stops: Sequence[Stop]
    flows: Sequence[tuple[str, PaymentWay]] = ()
    tries: Sequence[Try] = ()
    term: tuple[str, str] | None = None
    share: SliceDraw | None = None


type Teller = Callable[[View, Made], Tale]


def lit(p: Picture, *keys: str) -> tuple[str, ...]:
    """Those of `keys` the picture has a sentence for: a record with no loan has none to light."""
    told = {x.key for x in p.says}
    return tuple(key for key in keys if key in told)


def soonest(stops: Sequence[Stop]) -> tuple[Stop, ...]:
    """The stops in the order of their days; two on one day as they came, and one with no day at all last."""
    return tuple(sorted(stops, key=lambda s: (s.stands is None, s.stands or "")))


def _four(n: Decimal) -> Decimal:
    return n.quantize(DRAWN_TO, context=WIDE)


class _Ruler(NamedTuple):
    first: str
    days: int
    room: Decimal

    def at(self, day: str | None) -> Decimal:
        if day is None:
            return ONE
        if not self.days:  # one day is all there is: the end of it, or its start when something comes after
            return ONE if self.room == ONE else ZERO
        return _four(WIDE.multiply(self.room, clamp_share(Decimal(days_from(self.first, day)), Decimal(self.days))))


def _ruler(tale: Tale, today: str) -> _Ruler:
    stands = [s.stands for s in tale.stops if s.stands is not None]
    days = [*stands, *(day for day, _ in tale.flows), today]
    first, last = min(days), max(days)
    return _Ruler(first, days_from(first, last), ONE if len(stands) == len(tale.stops) else DATED)


def _under(under: Decimal | None, value: Decimal) -> Decimal | None:
    return None if under is None else _four(clamp_share(under, value))


def _here(stops: Sequence[Stop]) -> int:
    """The stop whose figure is the page's own: `now` where a kind has one, else the newest that has come."""
    now = next((i for i, s in enumerate(stops) if s.id == NOW), None)
    return now if now is not None else max((i for i, s in enumerate(stops) if s.done), default=0)


def through(v: View, made: Made, tale: Tale) -> Made:
    """The picture with its ruler, and its What if with each try on the ruler's scale."""
    ruler, what_if = _ruler(tale, v.r.today), made.what_if
    figures = [n for s in tale.stops if (n := s.worth) is not None]
    top = max([*figures, *(t.value for t in tale.tries)], default=ZERO)

    def size(n: Decimal) -> Decimal:
        return _four(clamp_share(n, top))

    def gone(day: str | None) -> Decimal | None:
        if tale.term is None or day is None:
            return None
        opened, matures = tale.term
        return _four(clamp_share(Decimal(days_from(opened, day)), Decimal(days_from(opened, matures))))

    def placed(s: Stop) -> TimeStop:
        value, day = s.worth, s.stands
        return TimeStop(
            id=s.id,
            mark=s.mark,
            name=s.name,
            label=s.label or ("" if day is None else long_day(day)),
            short=s.short or ("" if day is None else month_year(day)),
            day=s.day,
            done=s.done,
            fig=s.fig,
            about=s.about,
            text=s.text,
            quiet=s.quiet,
            pairs=s.pairs,
            at=ruler.at(day),
            size=None if value is None else size(value),
            line=None if value is None else _under(s.under, value),
            gone=gone(day),
            lights=s.lights,
        )

    time = Timeline(
        shows=tale.shows,
        here=_here(tale.stops),
        today=ruler.at(v.r.today),
        stops=tuple(placed(s) for s in tale.stops),
        flows=tuple(TimeFlow(day=day, at=ruler.at(day), way=way) for day, way in tale.flows),
        share=tale.share,
    )
    tried = [TriedTime(size=size(t.value), line=_under(t.under, t.value)) for t in tale.tries]
    return Made(
        made.picture.model_copy(update={"time": time}),
        _tried(what_if, tried) if what_if is not None and tried else what_if,
    )


def _tried(w: WhatIf, tried: Sequence[TriedTime]) -> WhatIf:
    stops = tuple(s.model_copy(update={"time": t}) for s, t in zip(w.stops, tried, strict=True))
    return w.model_copy(update={"stops": stops})
