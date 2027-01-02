"""Home, pick a month (MA-477, docs/backend/home-month-design.md §1): one read of the household's figures, composed by
the wealth maths (`wealth/home_page.py`), with its islands (MA-497, `wealth/isles.py`). They need what each record rose
by, which its events say, so the read is Assets' own (`AssetsReader.read_home`). Home is every record's for any reader;
the islands name each one they hold, so a viewer's are of the records shared with them, as Assets' are.

A viewer's document is masked here, from the role the household's members give them (§3.13): every amount 0 and every
amount label on the line's scale hidden. A share stays while it divides one hidden amount by another, and so do the
places, so the line and the bars are still drawn. What is owed against what is owned goes: Debts shows a viewer what is
owed (the owner, 20 Dec 2026), so that one share would give them the total, and every share of the total its part. A
payout's share of the soonest ones goes too (MA-481): their card has one size of figure and no strip. So does a loan's
part of what is owed (MA-484): with no amounts there is no bar of the loans. The soonest payouts are everyone's, and the
later ones are listed only where the viewer could open the record (`openable`, MA-504), by the rule Assets keeps
(`domain/access.py`): `more` still counts them all.

The house (MA-504) is drawn to what is owed of what is owned, so a viewer's has no length at all: it is as wide as it
can be, names no loan, and says that every one is drawn alike (`even`). What a member or a country has of a kind, how
wide one of the largest is beside the first, how much of its loan a home being built has drawn, which beside what Debts
says is owed gives the loan's limit, and a loan's part of what is paid each month go as well. What is paid each month is
Debts' own, and keeps its months and which way it went; what is ready to spend is an amount like any other.

What the net worth rose by keeps only which way it went (MA-492). It rises by exactly what the debts fall by, and a
viewer reads the debts: that amount over the per cent is the net worth, a size says about which per cent it was, and the
note says it in words. What the debts fell by is the debts' own, and stays as it is."""

from mypaisa_agent.domain.access import reads_asset, sharers
from mypaisa_agent.domain.home import HouseholdFigures
from mypaisa_agent.domain.home_page import Home, House, Month, Payouts, Pick
from mypaisa_agent.domain.members import Member, Principal
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.services.assets import AssetsReader
from mypaisa_agent.services.home import masks
from mypaisa_agent.services.masking import mask_document, mask_isles
from mypaisa_agent.wealth.isles import compose_home_page
from mypaisa_agent.wealth.rounding import ONE


def masked_home(doc: Home) -> Home:
    """Home as a viewer reads it."""

    def alone(month: Month) -> Month:
        rose = month.net_change and month.net_change.model_copy(update={"pct": None, "size": None, "note": ()})
        shares = {"owed_share": None, "owed_pct": None, "ours_pct": None}
        return month.model_copy(update={**shares, "net_change": rose})

    def unsized(payouts: Payouts | None) -> Payouts | None:
        if payouts is None:
            return None
        listed = {"items": payouts.items, "rest": payouts.rest}
        unshared = {k: tuple(p.model_copy(update={"share": None}) for p in held) for k, held in listed.items()}
        return payouts.model_copy(update=unshared)

    def undrawn(pick: Pick) -> Pick:
        kinds = tuple(s.model_copy(update={"of": None}) for s in pick.own.kinds)
        rows = tuple(r.model_copy(update={"side": None, "drawn": None}) for r in pick.largest.rows)
        return pick.model_copy(
            update={
                "own": pick.own.model_copy(update={"kinds": kinds}),
                "largest": pick.largest.model_copy(update={"rows": rows}),
            }
        )

    unparted = {"part": None, "part_pct": None, "pays": None}
    hidden = mask_document(doc)
    page = hidden.page and hidden.page.model_copy(
        update={
            "months": tuple(alone(m) for m in hidden.page.months),
            "payouts": unsized(hidden.page.payouts),
            "loans": tuple(loan.model_copy(update=unparted) for loan in hidden.page.loans),
            "picks": tuple(undrawn(p) for p in hidden.page.picks),
            "house": hidden.page.house and House(wide=ONE, loans=(), even=True),
            "isles": hidden.page.isles and mask_isles(hidden.page.isles),
        }
    )
    return hidden.model_copy(update={"masked": True, "page": page})


def openable(doc: Home, viewer: Member, figures: HouseholdFigures) -> Home:
    """Home with its later payouts only where `viewer` could open the record, as `GET /v1/assets` lists it; how many
    come later stays, for the sheet to say how many it does not name."""
    if doc.page is None or doc.page.payouts is None:
        return doc
    shared = sharers(figures.members)
    opens = {h.record.record_id for h in figures.holdings if reads_asset(viewer, h.record, shared)}
    payouts = doc.page.payouts
    rest = tuple(p for p in payouts.rest if p.id in opens)
    page = doc.page.model_copy(update={"payouts": payouts.model_copy(update={"rest": rest})})
    return doc.model_copy(update={"page": page})


class HomePageService:
    def __init__(self, reader: AssetsReader) -> None:
        self._reader = reader

    async def home(self, principal: Principal, view: str, currency: Currency) -> Home:
        """Home for `view` in `currency`; a view the reader has no tab for is the household's (S1)."""
        reader, figures, records = await self._reader.read_home(principal)
        doc = compose_home_page(figures, reader, view, currency, records)
        return masked_home(openable(doc, reader.member, figures)) if masks(reader) else doc
