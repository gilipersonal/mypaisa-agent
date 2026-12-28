"""The household's sums for a view (MA-388, home-slice-design §6.2), worked out as the stub works them out
(`web/src/lib/stub/display.ts`), and the one rule for a figure that more than one page shows (MA-488).

The household's total of what is owned, or owed, is `total_of` its records: never rounded pounds converted, which put a
rupee total up to about 60 rupees out (MA-486). A member's is their part of that total (`member_shares`), so their own
view, and their line in every list by member, say one figure on Home, Assets and Debts, in every currency. Net worth is
what is owned less what is owed, for the household and for a member alike. Every split adds up to the total it is of
(`share_out`, `share_held`). Each share and percentage is of the pounds (`totals`)."""

from collections.abc import Callable, Sequence
from decimal import Decimal
from typing import NamedTuple

from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures
from mypaisa_agent.domain.kinds import Side
from mypaisa_agent.domain.members import Member, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.rates import POUND, DayRates
from mypaisa_agent.wealth.fx import convert, in_head, to_gbp
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO, js_round, largest_remainder, sum_of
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


# ---------- one figure, wherever it is shown (MA-488) ----------

type Worth = Callable[[Holding], Decimal]  # what is added up of a record, in its own currency


def counted(items: Sequence[Weighed], currency: Currency, rates: DayRates, worth: Worth = amount_of) -> Decimal:
    """The view's part of `items` in `currency`, unrounded: a record kept in it counts as it is, any other through the
    pound. `worth` is what counts of a record: its figure, or a loan's payment or its interest."""
    return sum_of(
        [in_head(WIDE.multiply(worth(x.holding), x.weight), x.holding.record.ccy, currency, rates) for x in items]
    )


def total_in(raw: Decimal, gbp: Decimal, currency: Currency, rates: DayRates) -> Decimal:
    """The one rule for a total, whole: in pounds and rupees `raw`, the records' own sum in it, rounded once; in dollars
    and euros `gbp`, their pound sum, rounded once, then converted, rounded once (the stub's `totalOf`)."""
    if currency in {POUND, RUPEE}:
        return js_round(raw)
    return convert(js_round(gbp), POUND, currency, rates)


def total_of(items: Sequence[Weighed], currency: Currency, rates: DayRates, worth: Worth = amount_of) -> Decimal:
    """`items` as one whole figure of `currency` (`total_in`)."""
    return total_in(counted(items, currency, rates, worth), counted(items, POUND, rates, worth), currency, rates)


def member_shares(
    h: HouseholdFigures, holdings: Sequence[Holding], currency: Currency, worth: Worth = amount_of
) -> dict[str, Decimal]:
    """Each member's part of the household's total of `holdings`: the one figure that is theirs on every page, in their
    own view and in every list by member (MA-488). The household's total is shared out over every member in their order,
    a viewer too, so the parts add up to it, nobody is given a unit of someone else's, and one who has nothing reads
    nothing. An owner the household no longer lists has their part as well, or the rest would be given it."""
    owners = [o.member for x in holdings for o in x.record.owners]
    ids = list(dict.fromkeys([*(m.member_id for m in h.members), *owners]))
    theirs = [counted(weighed(holdings, i, h.rates), currency, h.rates, worth) for i in ids]
    whole = total_of(weighed(holdings, HOUSEHOLD_VIEW, h.rates), currency, h.rates, worth)
    return dict(zip(ids, share_out(theirs, whole, currency), strict=True))


def figure_in(
    h: HouseholdFigures, holdings: Sequence[Holding], view: str, currency: Currency, worth: Worth = amount_of
) -> Decimal:
    """What `view` has of `holdings`, whole: the household's total, or the member's part of it (`member_shares`)."""
    if view == HOUSEHOLD_VIEW:
        return total_of(weighed(holdings, view, h.rates), currency, h.rates, worth)
    return member_shares(h, holdings, currency, worth).get(view, ZERO)


def owned_in(h: HouseholdFigures, view: str, currency: Currency) -> Decimal:
    """What `view` owns, in `currency`, on every page."""
    return figure_in(h, assets_of(h), view, currency)


def owed_in(h: HouseholdFigures, view: str, currency: Currency) -> Decimal:
    """What `view` owes, in `currency`, on every page."""
    return figure_in(h, debts_of(h), view, currency)


def by_liquidity(parts: Sequence[Decimal], total: Decimal, currency: Currency) -> tuple[Decimal, ...]:
    """What is liquid, on a fixed term and locked, of `total`: the first two each rounded on its own, and what is locked
    the rest. With nothing locked there is no rest to take the unit, so the two share the total."""
    return share_held(parts, [True, True, False], total, currency)


def part_of(  # noqa: PLR0913 - what is split, by what, and in which currency
    items: Sequence[Weighed],
    there: Callable[[Weighed], bool],
    total: Decimal,
    currency: Currency,
    rates: DayRates,
    *,
    alone: bool,
) -> Decimal:
    """What the items that are `there` have of `total`, the others having the rest. `alone` rounds theirs on its own, as
    what is kept in rupees is on a rupee page."""
    parts = [counted([x for x in items if there(x) is kept], currency, rates) for kept in (False, True)]
    return share_held(parts, [False, alone], total, currency)[1]


def in_display(h: HouseholdFigures, view: str, currency: Currency) -> Totals:
    """`view`'s sums in the currency the member reads them in, whole. What is owned and owed are the figures Assets and
    Debts show, and net worth the one less the other. Each split adds up: what is locked is the rest of what is owned,
    and the United Kingdom the rest of net worth. A country has its part of what is owned less its part of what is owed,
    and so has a member; `members` leaves a viewer out (§4.5: a viewer has no figures of their own to show). `view` is
    the household or a member's id: a member who owns nothing has zeros."""
    rates, today = h.rates, h.today.isoformat()
    assets, debts = assets_of(h), debts_of(h)
    held, owing = weighed(assets, view, rates), weighed(debts, view, rates)
    own, owe = owned_in(h, view, currency), owed_in(h, view, currency)
    net = WIDE.subtract(own, owe)

    def there(test: Callable[[Weighed], bool], owned: Decimal, owed: Decimal, ccy: Currency) -> Decimal:
        """What the records `test` keeps have of what is owned, less what they have of what is owed."""
        sides = ((held, owned), (owing, owed))
        return WIDE.subtract(*(part_of(x, test, n, ccy, rates, alone=ccy == RUPEE) for x, n in sides))

    def by_country() -> tuple[Decimal, Decimal]:
        """The United Kingdom's part of net worth and India's. In pounds net worth itself is what is split, as it has
        always been; a country that is neither is counted there, so neither is given it."""
        if currency != POUND:
            india = there(lambda x: x.holding.record.country == INDIA, own, owe, currency)
            return WIDE.subtract(net, india), india
        parts = {UK: ZERO, INDIA: ZERO, "": ZERO}
        for items, sign in ((held, ONE), (owing, -ONE)):
            for x in items:
                country = x.holding.record.country if x.holding.record.country in parts else ""
                parts[country] = WIDE.add(parts[country], WIDE.multiply(sign, x.gbp))
        kingdom, india, _ = share_out(list(parts.values()), net)
        return kingdom, india

    uk, ind = by_country()
    ind_inr = there(lambda x: x.holding.record.ccy == RUPEE, owned_in(h, view, RUPEE), owed_in(h, view, RUPEE), RUPEE)

    def of(side: CardTotal) -> list[Weighed]:
        return [x for x in held if side_of(x.holding, today) == side]

    sides: tuple[CardTotal, ...] = ("liquid", "fixed", "locked")
    liquid, fixed, locked = by_liquidity([counted(of(side), currency, rates) for side in sides], own, currency)
    members: tuple[MemberNet, ...] = ()
    if view == HOUSEHOLD_VIEW:
        owns, owes = member_shares(h, assets, currency), member_shares(h, debts, currency)
        members = tuple(
            MemberNet(m.member_id, member_name(m), WIDE.subtract(owns[m.member_id], owes[m.member_id]))
            for m in h.members
            if m.role is not Role.VIEWER
        )
    return Totals(
        own=own,
        owe=owe,
        net=net,
        uk=uk,
        ind=ind,
        ind_inr=ind_inr,
        members=members,
        liquid=liquid,
        fixed=fixed,
        locked=locked,
        n_liquid=len(of("liquid")),
        n_fixed=len(of("fixed")),
        n_assets=len(held),
        n_debts=len(owing),
    )


def totals(h: HouseholdFigures, view: str) -> Totals:
    """`view`'s sums in pounds, whole: what every share and percentage is of."""
    return in_display(h, view, POUND)


def net_worth(h: HouseholdFigures, currency: Currency, view: str = HOUSEHOLD_VIEW) -> Decimal:
    """Net worth as Home's hero shows it, in `currency`: what is owned less what is owed (`display.ts` `netWorth`)."""
    return in_display(h, view, currency).net


# ---------- splits that add up ----------


def share_out(parts: Sequence[Decimal], total: Decimal, currency: Currency = POUND) -> tuple[Decimal, ...]:
    """`parts` as whole numbers that add up to `total`, by largest remainder. When `total` is too far from the parts'
    own sum for that (a total in dollars is its rounded pounds converted), what is between them is first shared by the
    size of each part, so it is never given to one that has nothing, and one held the other way (an overdraft, a card
    in credit) moves no further than the rest. In pounds it is shared as soon as `total` is not their sum rounded."""
    whole, near = sum_of(parts), largest_remainder(parts, total)
    if currency == POUND:
        adds_up = js_round(whole) == total
    else:
        adds_up = sum_of(near) == total and not any(n for p, n in zip(parts, near, strict=True) if p == 0)
    sizes = [p.copy_abs() for p in parts]
    size, between = sum_of(sizes), WIDE.subtract(total, whole)
    if size == 0 or adds_up:
        return near
    return largest_remainder(
        [WIDE.add(p, WIDE.divide(WIDE.multiply(between, n), size)) for p, n in zip(parts, sizes, strict=True)], total
    )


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
