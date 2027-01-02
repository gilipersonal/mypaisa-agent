"""The islands built by hand with every part and every optional field (MA-497): for the mask's tests, the services' and
the wire's, which need each shape once and no household behind it. Every name and figure is made up."""

from decimal import Decimal

from mypaisa_agent.domain.bits import Bit, Change, Tags
from mypaisa_agent.domain.isles import (
    Isle,
    IslePart,
    Isles,
    IslesOf,
    IslesOfKind,
    IsleSoon,
    IsleStone,
    IsleThing,
    IsleType,
)
from mypaisa_agent.domain.overview import Fig

TODAY = "2026-12-02"


def gbp(amount: str) -> Fig:
    return Fig(amount=Decimal(amount), currency="GBP")


def inr(amount: str) -> Fig:
    return Fig(amount=Decimal(amount), currency="INR")


ROSE = Change(way="up", good=True, fig=gbp("90"), pct="9%", size="small", note=(Bit(text="paid "), Bit(fig=gbp("990"))))

PENSION = IsleThing(
    id="northgate",
    name="Northgate pension · Willow plc",
    short="Northgate · Bela",
    href="/assets/northgate",
    fig=gbp("1080"),
    alt=inr("118994"),
    note="Bela · from age 57",
    part=Decimal(1),
    up=Decimal("0.0833"),
    down=Decimal(0),
    pays="2041-03-15",
    gone=Decimal("0.25"),
    locked=True,
    tags=Tags(nature="movable", liquidity="locked_in", when="from 57", says="Locked in until age 57"),
    change=ROSE,
    who=("akash", "mashu"),
    where="GB",
    what="workplace_pension",
    form="silver",  # no pension has one: here so that every field is filled once
    held="Willow plc",
)
HALF_BUILT = IsleThing(
    id="lake",
    name="Flat, Lake View",
    short="Flat, Lake View",
    href="/assets/lake",
    fig=gbp("270"),
    note="Bela · being built",
    part=Decimal("0.25"),
    built=False,
    drawn=Decimal("0.3"),
    who=("mashu",),
    where="IN",
    what="building",
    handover="2029-06",
)
STONE = IsleStone(
    id="car",
    name="Car loan · Harbour Bank",
    short="Car loan",
    href="/debts/car",
    fig=gbp("540"),
    part=Decimal("0.4"),
    on="property",
    repaid=Decimal("0.375"),
)


def isle(kind_of: IsleThing = PENSION) -> Isle:
    return Isle(
        id="pensions",
        tone="c2",
        label="Pensions",
        count="2 pensions",
        fig=gbp("1350"),
        alt=inr("148743"),
        brief="£1.4k",
        pct="75% of what we own",
        part=Decimal(1),
        changes=(ROSE,),
        who=(IslePart(id="mashu", label="Mashu", fig=gbp("810"), share=Decimal("0.6"), count=2),),
        where=(IslePart(id="GB", label="UK", fig=gbp("1080"), share=Decimal("0.8"), count=1),),
        soon=(IsleSoon(id="locked_in", label="Locked in", fig=gbp("1080"), share=Decimal("0.8"), count=1),),
        types=(
            IsleType(what="workplace_pension", count=1, fig=gbp("1080")),
            IsleType(what="building", count=1, fig=gbp("270")),
        ),
        href="/assets/kind/pensions",
        things=(kind_of, HALF_BUILT),
    )


def part_of(member: str = "mashu", label: str = "Mashu") -> IslesOf:
    return IslesOf(
        id=member,
        label=label,
        fig=gbp("1000"),
        alt=inr("110180"),
        pct="56%",
        share=Decimal(1),
        count="3 records",
        kinds=(
            IslesOfKind(id="pensions", share=Decimal("0.81"), of_isle=Decimal("0.6"), fig=gbp("810"), brief="£810"),
            IslesOfKind(id="cash", share=Decimal(0), of_isle=Decimal(0), fig=gbp("0"), brief="£0"),
        ),
    )


def full_isles() -> Isles:
    """Home's: with the stones."""
    return Isles(today=TODAY, kinds=(isle(),), stones=(STONE,), members=(part_of(),), places=(part_of("GB", "UK"),))


def asset_isles() -> Isles:
    """Assets': the same with none."""
    return full_isles().model_copy(update={"stones": None})
