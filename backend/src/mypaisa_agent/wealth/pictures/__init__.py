"""An asset's page as one picture (MA-489; docs/backend/asset-page-design.md §3), a module a family of drawings.
Pure: imports only the domain and the rest of the wealth maths."""

from collections.abc import Mapping, Sequence

from mypaisa_agent.wealth.asset_sheet import builder_of
from mypaisa_agent.wealth.pictures.common import Made, Maker, View
from mypaisa_agent.wealth.pictures.deposits import payouts, steps
from mypaisa_agent.wealth.pictures.graphs import account, pension
from mypaisa_agent.wealth.pictures.holdings import holding, plan
from mypaisa_agent.wealth.pictures.homes import flat, home
from mypaisa_agent.wealth.pictures.slices import one_slice
from mypaisa_agent.wealth.pictures.terms import term

__all__ = ["View", "picture_of"]

# Each kind of sheet's drawings, the first that has something to say; a record none of them can draw is its slice.
DRAWN: Mapping[str, Sequence[Maker]] = {
    "account": (account,),
    "fund": (plan, holding),
    "deposit": (steps, term),
    "mis": (payouts, term),
    "property": (home,),
    "building": (flat,),
    "pension": (pension,),
    "cash": (one_slice,),
    "holding": (holding,),
    "other": (steps, term, holding),
}


def picture_of(v: View) -> Made | None:
    makers = (*DRAWN[builder_of(v.s.holding)], one_slice)
    return next((made for make in makers if (made := make(v)) is not None), None)
