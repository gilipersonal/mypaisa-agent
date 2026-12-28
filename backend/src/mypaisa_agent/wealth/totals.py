"""The household's sums for a view (MA-388, home-slice-design §6.2), worked out as the stub works them out
(`web/src/lib/stub/sums.ts` `totals`, `display.ts` `inDisplay` and `netWorth`).

In pounds (`totals`): everything at the day's rates, what is owned and owed each rounded once, net worth their
difference, and every split rounded by largest remainder so its parts add up to the total shown. A member's own view
shows the household's split for them, so the figure is the same in both places; what they owe is what they own less it.
The split is worked out over every member, as the stub does; `members` lists those who are not viewers (§4.5: a viewer
has no figures of their own to show), each with their part of it. Every share and percentage is of these.

In any other currency (`in_display`, MA-486): the totals the Assets and Debts pages show of the same records, to the
unit, never the rounded pounds converted, which put a rupee total up to about 60 rupees out. What is owned is Assets'
total (`owned_in`), what is owed Debts' (`total_of`), and net worth the one less the other. A document in pounds is the
one thing MA-486 leaves as it was."""

from collections.abc import Sequence
from decimal import Decimal
from typing import NamedTuple

from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures
from mypaisa_agent.domain.kinds import Side
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.rates import POUND, DayRates
from mypaisa_agent.wealth.fx import convert, in_head, to_gbp
from mypaisa_agent.wealth.rounding import WIDE, ZERO, js_round, largest_remainder, sum_of
from mypaisa_agent.wealth.shares import weight
from mypaisa_agent.wealth.tags import CardTotal, side_of

UK = "GB"
INDIA = "IN"
RUPEE: Currency = "INR"


class MemberNet(NamedTuple):
    member_id: str
    name: str
    net: Decimal


class Totals(NamedTuple):
    """Whole units: pounds from `totals`, the page's currency from `in_display`; `ind_inr` is India's own rupee sum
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
    assets, debts, today = assets_of(h), debts_of(h), h.today.isoformat()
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

    def of(side: CardTotal) -> list[Weighed]:
        return [x for x in held if side_of(x.holding, today) == side]

    liquid = js_round(sum_of([x.gbp for x in of("liquid")]))
    fixed = js_round(sum_of([x.gbp for x in of("fixed")]))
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
        n_liquid=len(of("liquid")),
        n_fixed=len(of("fixed")),
        n_assets=len(held),
        n_debts=len(owing),
    )


# ---------- in the currency the member reads ----------


def counted(items: Sequence[Weighed], currency: Currency, rates: DayRates) -> Decimal:
    """The view's part of `items` in `currency`, unrounded: a record kept in it counts as it is, any other through the
    pound."""
    return sum_of(
        [in_head(WIDE.multiply(amount_of(x.holding), x.weight), x.holding.record.ccy, currency, rates) for x in items]
    )


def total_of(items: Sequence[Weighed], currency: Currency, rates: DayRates) -> Decimal:
    """`items` as one whole figure, as Assets and Debts total them (`assets.total_in`): in pounds and rupees the
    records' own sum, rounded once; in dollars and euros their pound sum, rounded once, then converted, rounded once."""
    if currency in {POUND, RUPEE}:
        return js_round(counted(items, currency, rates))
    return convert(js_round(sum_of([x.gbp for x in items])), POUND, currency, rates)


def owned_in(h: HouseholdFigures, view: str, currency: Currency) -> Decimal:
    """What `view` owns, in `currency`, as the Assets page says it (`assets.view_total`): the household's total, or a
    member's part of it, split over every member by largest remainder. In pounds a member's is their records' own sum,
    as `totals` has it."""
    assets, rates = assets_of(h), h.rates
    if view == HOUSEHOLD_VIEW or currency == POUND:
        return total_of(weighed(assets, view, rates), currency, rates)
    split = largest_remainder(
        [counted(weighed(assets, m.member_id, rates), currency, rates) for m in h.members],
        owned_in(h, HOUSEHOLD_VIEW, currency),
    )
    return next((part for m, part in zip(h.members, split, strict=True) if m.member_id == view), ZERO)


def in_display(h: HouseholdFigures, view: str, currency: Currency) -> Totals:
    """`view`'s sums in the currency the member reads them in, whole. In pounds they are `totals`. In any other, each
    total is worked out from the records, as Assets and Debts work out theirs, and each split still adds up to it: what
    is locked is the rest of what is owned, and the United Kingdom and the last member the rest of net worth. A country
    or a member has their part of what is owned less their part of what is owed, each split as Assets and Debts split
    it. Counts and `ind_inr` are the same in every currency."""
    t, rates, today = totals(h, view), h.rates, h.today.isoformat()
    if currency == POUND:
        return t
    held, owing = weighed(assets_of(h), view, rates), weighed(debts_of(h), view, rates)
    own, owe = owned_in(h, view, currency), total_of(owing, currency, rates)
    net = WIDE.subtract(own, owe)

    def india_of(items: Sequence[Weighed], total: Decimal) -> Decimal:
        there = [x for x in items if x.holding.record.country == INDIA]
        rest = [x for x in items if x.holding.record.country != INDIA]
        parts = [counted(rest, currency, rates), counted(there, currency, rates)]
        return share_held(parts, [False, currency == RUPEE], total, currency)[1]

    def of(side: CardTotal) -> Decimal:
        return js_round(counted([x for x in held if side_of(x.holding, today) == side], currency, rates))

    ind = WIDE.subtract(india_of(held, own), india_of(owing, owe))
    liquid, fixed = of("liquid"), of("fixed")
    return t._replace(
        own=own,
        owe=owe,
        net=net,
        ind=ind,
        uk=WIDE.subtract(net, ind),
        liquid=liquid,
        fixed=fixed,
        locked=WIDE.subtract(WIDE.subtract(own, liquid), fixed),
        members=_members_in(h, t.members, currency, own, owe) if t.members else (),
    )


def _members_in(
    h: HouseholdFigures, listed: Sequence[MemberNet], currency: Currency, own: Decimal, owe: Decimal
) -> tuple[MemberNet, ...]:
    """Net worth by member in `currency`: each one's part of `own`, as Assets' Whose and where says it, less their part
    of `owe`, as Debts' By member does. Both are split over every member, as `totals` splits, and the last one `listed`
    takes the unit a split in dollars or euros can leave, so they add up to net worth."""

    def split(holdings: Sequence[Holding], total: Decimal) -> tuple[Decimal, ...]:
        theirs = [weighed(holdings, m.member_id, h.rates) for m in h.members]
        return largest_remainder([counted(x, currency, h.rates) for x in theirs], total)

    owns, owes = split(assets_of(h), own), split(debts_of(h), owe)
    nets = {m.member_id: WIDE.subtract(a, b) for m, a, b in zip(h.members, owns, owes, strict=True)}
    left = WIDE.subtract(WIDE.subtract(own, owe), sum_of(list(nets.values())))
    last = listed[-1].member_id
    nets[last] = WIDE.add(nets[last], left)
    return tuple(m._replace(net=nets[m.member_id]) for m in listed)


def net_worth(h: HouseholdFigures, currency: Currency, view: str = HOUSEHOLD_VIEW) -> Decimal:
    """Net worth as Home's hero shows it, in `currency`: what is owned less what is owed (`display.ts` `netWorth`)."""
    return in_display(h, view, currency).net


# ---------- splits that add up ----------


def share_out(parts: Sequence[Decimal], total: Decimal, currency: Currency = POUND) -> tuple[Decimal, ...]:
    """`parts` as whole numbers that add up to `total`, by largest remainder, as Assets and Debts split theirs. When
    `total` is too far from the parts' own sum for that (a total in dollars is its rounded pounds converted), each part
    first takes its share of the total, so what is left over is never given to a part that has nothing. In pounds each
    part takes its share as soon as `total` is not their sum rounded, as it did before MA-486."""
    whole, near = sum_of(parts), largest_remainder(parts, total)
    if currency == POUND:
        adds_up = js_round(whole) == total
    else:
        adds_up = sum_of(near) == total and not any(n for p, n in zip(parts, near, strict=True) if p == 0)
    if whole == 0 or adds_up:
        return near
    return largest_remainder([WIDE.divide(WIDE.multiply(p, total), whole) for p in parts], total)


def share_held(
    parts: Sequence[Decimal], held: Sequence[bool], total: Decimal, currency: Currency
) -> tuple[Decimal, ...]:
    """`share_out`, with the parts that are `held` each rounded on its own and the others sharing what is left: a record
    kept in the page's currency reads its own balance, and a converted one takes the unit the rounding leaves. With
    nothing else to share it, every part does."""
    alone = [js_round(p) if keep else ZERO for p, keep in zip(parts, held, strict=True)]
    others = [ZERO if keep else p for p, keep in zip(parts, held, strict=True)]
    rest = WIDE.subtract(total, sum_of(alone))
    if rest < 0 or not any(others):
        return share_out(parts, total, currency)
    return tuple(WIDE.add(a, n) for a, n in zip(alone, share_out(others, rest, currency), strict=True))
