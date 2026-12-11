"""The household's sums for a view (MA-388, home-slice-design §6.2), worked out as the stub works them out
(`web/src/lib/stub/sums.ts` `totals` and `netWorth`, `overview.ts` `inDisplay`): everything in pounds at the day's
rates, what is owned and owed each rounded once, net worth their difference, and every split rounded by largest
remainder so its parts add up to the total shown.

A member's own view shows the household's split for them, so the figure is the same in both places; what they owe is
what they own less it. The split is worked out over every member, as the stub does; `members` lists those who are not
viewers (§4.5: a viewer has no figures of their own to show), each with their part of it."""

from collections.abc import Sequence
from decimal import Decimal
from typing import NamedTuple

from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures
from mypaisa_agent.domain.kinds import Liquidity, Side
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.rates import POUND, DayRates
from mypaisa_agent.wealth.fx import convert, to_gbp
from mypaisa_agent.wealth.rounding import WIDE, js_round, largest_remainder, sum_of
from mypaisa_agent.wealth.shares import weight

UK = "GB"
INDIA = "IN"
RUPEE: Currency = "INR"


class MemberNet(NamedTuple):
    member_id: str
    name: str
    net: Decimal


class Totals(NamedTuple):
    """Whole units: pounds from `totals`, the display currency from `in_display`; `ind_inr` is India's own rupee sum
    (rupee records owned less rupee records owed) in both."""

    own: Decimal
    owe: Decimal
    net: Decimal
    uk: Decimal
    ind: Decimal
    ind_inr: Decimal
    members: tuple[MemberNet, ...]
    liquid: Decimal
    fixed: Decimal
    locked: Decimal
    n_liquid: int
    n_fixed: int
    n_assets: int
    n_debts: int


class Weighed(NamedTuple):
    """A holding with how much of it counts in the view, and that part in pounds."""

    holding: Holding
    weight: Decimal
    gbp: Decimal


def member_name(member: Member) -> str:
    """What the household calls a member: their display name, else their id."""
    return member.display_name or member.member_id


def assets_of(h: HouseholdFigures) -> list[Holding]:
    return [x for x in h.holdings if x.spec.side is Side.ASSET]


def debts_of(h: HouseholdFigures) -> list[Holding]:
    return [x for x in h.holdings if x.spec.side is Side.DEBT]


def amount_of(holding: Holding) -> Decimal:
    """The record's figure, in its own currency: an asset's value, a debt's balance."""
    return holding.state.value.amount


def gbp_of(holding: Holding, rates: DayRates) -> Decimal:
    return to_gbp(amount_of(holding), holding.record.ccy, rates)


def weighed(holdings: Sequence[Holding], view: str, rates: DayRates) -> list[Weighed]:
    """The holdings that count in `view` (weight above 0), in their order, each with its weight and its pounds."""
    out: list[Weighed] = []
    for x in holdings:
        w = weight(x.record.owners, view)
        if w > 0:
            out.append(Weighed(x, w, WIDE.multiply(gbp_of(x, rates), w)))
    return out


def rupees(items: Sequence[Weighed]) -> Decimal:
    """The view's part of the rupee records among `items`, in rupees, unrounded."""
    return sum_of([WIDE.multiply(amount_of(x.holding), x.weight) for x in items if x.holding.record.ccy == RUPEE])


def totals(h: HouseholdFigures, view: str) -> Totals:
    """`view`'s sums in pounds, whole. `view` is the household or a member's id: a member who owns nothing has zeros."""
    assets, debts = assets_of(h), debts_of(h)
    held, owing = weighed(assets, view, h.rates), weighed(debts, view, h.rates)

    # The household's split by member, rounded so it adds up; a member's own view shows the same figure for them.
    household = WIDE.subtract(
        js_round(sum_of([gbp_of(a, h.rates) for a in assets])), js_round(sum_of([gbp_of(d, h.rates) for d in debts]))
    )
    raw = [
        WIDE.subtract(
            sum_of([x.gbp for x in weighed(assets, m.member_id, h.rates)]),
            sum_of([x.gbp for x in weighed(debts, m.member_id, h.rates)]),
        )
        for m in h.members
    ]
    split = largest_remainder(raw, household)
    mine = next((i for i, m in enumerate(h.members) if m.member_id == view), None)

    own = js_round(sum_of([x.gbp for x in held]))
    net = WIDE.subtract(own, js_round(sum_of([x.gbp for x in owing]))) if mine is None else split[mine]

    def net_in(country: str) -> Decimal:
        return WIDE.subtract(
            sum_of([x.gbp for x in held if x.holding.record.country == country]),
            sum_of([x.gbp for x in owing if x.holding.record.country == country]),
        )

    uk, ind = largest_remainder([net_in(UK), net_in(INDIA)], net)
    ind_inr = WIDE.subtract(js_round(rupees(held)), js_round(rupees(owing)))

    members = (
        tuple(
            MemberNet(m.member_id, member_name(m), split[i])
            for i, m in enumerate(h.members)
            if m.role is not Role.VIEWER
        )
        if view == HOUSEHOLD_VIEW
        else ()
    )

    def of(liquidity: Liquidity) -> list[Weighed]:
        return [x for x in held if x.holding.record.liquidity is liquidity]

    liquid = js_round(sum_of([x.gbp for x in of(Liquidity.LIQUID)]))
    fixed = js_round(sum_of([x.gbp for x in of(Liquidity.FIXED_TERM)]))
    return Totals(
        own=own,
        owe=WIDE.subtract(own, net),
        net=net,
        uk=uk,
        ind=ind,
        ind_inr=ind_inr,
        members=members,
        liquid=liquid,
        fixed=fixed,
        locked=WIDE.subtract(WIDE.subtract(own, liquid), fixed),
        n_liquid=len(of(Liquidity.LIQUID)),
        n_fixed=len(of(Liquidity.FIXED_TERM)),
        n_assets=len(held),
        n_debts=len(owing),
    )


def net_worth(h: HouseholdFigures, currency: Currency, view: str = HOUSEHOLD_VIEW) -> Decimal:
    """Net worth as Home's hero shows it: the view's pound total, rounded once, and in any other currency that total at
    the day's rate, rounded once (`sums.ts` `netWorth`)."""
    net = totals(h, view).net
    return net if currency == POUND else convert(net, POUND, currency, h.rates)


def in_display(t: Totals, currency: Currency, rates: DayRates) -> Totals:
    """The totals in the currency the member reads them in, each the pound total at the day's rate, rounded once
    (£444,951 is ₹5,00,56,988). In rupees, India is its own rupee sum; in every currency the last part of each split is
    the rest, so each split still adds up (`overview.ts` `inDisplay`). Counts are unchanged."""
    if currency == POUND:
        return t

    def x(n: Decimal) -> Decimal:
        return convert(n, POUND, currency, rates)

    net, own, liquid, fixed = x(t.net), x(t.own), x(t.liquid), x(t.fixed)
    first = [x(m.net) for m in t.members[:-1]]
    nets = [*first, WIDE.subtract(net, sum_of(first))] if t.members else []
    ind = t.ind_inr if currency == RUPEE else x(t.ind)
    return t._replace(
        net=net,
        own=own,
        owe=WIDE.subtract(own, net),
        ind=ind,
        uk=WIDE.subtract(net, ind),
        liquid=liquid,
        fixed=fixed,
        locked=WIDE.subtract(WIDE.subtract(own, liquid), fixed),
        members=tuple(m._replace(net=n) for m, n in zip(t.members, nets, strict=True)),
    )
