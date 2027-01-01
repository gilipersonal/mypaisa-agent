"""An asset's page as one picture (MA-489; docs/backend/asset-page-design.md §3), a module a family of drawings, and the
same record through its days (MA-501, `timeline.py`). Pure: imports only the domain and the rest of the wealth maths."""

from collections.abc import Mapping, Sequence

from mypaisa_agent.wealth.asset_sheet import builder_of
from mypaisa_agent.wealth.pictures.common import Made, Maker, View
from mypaisa_agent.wealth.pictures.deposits import payouts, steps
from mypaisa_agent.wealth.pictures.graphs import account, pension
from mypaisa_agent.wealth.pictures.holdings import holding, plan
from mypaisa_agent.wealth.pictures.homes import flat, home
from mypaisa_agent.wealth.pictures.ruler import Teller, through
from mypaisa_agent.wealth.pictures.slices import one_slice
from mypaisa_agent.wealth.pictures.terms import term
from mypaisa_agent.wealth.pictures.timeline import (
    account_tale,
    flat_tale,
    holding_tale,
    home_tale,
    pension_tale,
    plan_tale,
    single_tale,
)
from mypaisa_agent.wealth.pictures.timeline_terms import payouts_tale, quarters_tale, term_tale

__all__ = ["View", "picture_of"]

type Drawn = tuple[Maker, Teller]

STEPS: Drawn = (steps, quarters_tale)
PAYOUTS: Drawn = (payouts, payouts_tale)
TERM: Drawn = (term, term_tale)
HOLDING: Drawn = (holding, holding_tale)
SLICE: Drawn = (one_slice, single_tale)
# Each kind of sheet's drawings, the first that has something to say, each with the days that go with it; a record none
# of them can draw is its slice.
DRAWN: Mapping[str, Sequence[Drawn]] = {
    "account": ((account, account_tale),),
    "fund": ((plan, plan_tale), HOLDING),
    "deposit": (STEPS, TERM),
    "mis": (PAYOUTS, TERM),
    "property": ((home, home_tale),),
    "building": ((flat, flat_tale),),
    "pension": ((pension, pension_tale),),
    "cash": (SLICE,),
    "holding": (HOLDING,),
    "other": (STEPS, TERM, HOLDING),
}


def picture_of(v: View) -> Made | None:
    for make, tell in (*DRAWN[builder_of(v.s.holding)], SLICE):
        if (made := make(v)) is not None:
            return through(v, made, tell(v, made))
    return None
