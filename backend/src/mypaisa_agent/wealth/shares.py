"""How much of a record counts in a view (MA-388, home-slice-design §6.1; `web/src/lib/stub/sums.ts` `weight`): all of
it for the household, the member's share in that member's view, and none of it in the view of a member who owns none."""

from collections.abc import Sequence
from decimal import Decimal

from mypaisa_agent.domain.home import HOUSEHOLD_VIEW
from mypaisa_agent.domain.records import FULL_SHARE, Owner
from mypaisa_agent.wealth.rounding import ONE, WIDE, ZERO


def weight(owners: Sequence[Owner], view: str) -> Decimal:
    """1 for the household; else `view`'s `share_pct / 100`; else 0."""
    if view == HOUSEHOLD_VIEW:
        return ONE
    return next((WIDE.divide(o.share_pct, FULL_SHARE) for o in owners if o.member == view), ZERO)
