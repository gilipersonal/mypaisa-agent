"""How a long list is shortened (MA-465, the pick 1a): five rows or fewer stay whole; a longer one shows its first three
on the page and opens the rest over it. A kind's rows also carry the line for those left out, so the figures on the page
still add up to the kind's total."""

from collections.abc import Sequence
from decimal import Decimal
from typing import Final, NamedTuple

from mypaisa_agent.domain.assets import GroupRest, KindNoun
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.wealth.home import money as fig
from mypaisa_agent.wealth.rounding import WIDE, ZERO, js_round, sum_of

WHOLE_ROWS: Final = 5
FIRST_ROWS: Final = 3


def first_rows(n: int) -> int:
    """How many of a list's `n` rows stay on the page."""
    return n if n <= WHOLE_ROWS else FIRST_ROWS


class Fold(NamedTuple):
    """A kind's rows as shown, in their order, what one and many are called, and the kind's total in the head's
    currency."""

    shown: Sequence[Decimal]
    noun: KindNoun
    total: Decimal
    head: Currency

    def _rest(self, left: int, on_page: Sequence[Decimal]) -> GroupRest | None:
        if left <= 0:
            return None
        return GroupRest(
            label=f"The other {left} {self.noun.one if left == 1 else self.noun.many}",
            total=fig(max(ZERO, WIDE.subtract(self.total, js_round(sum_of(on_page)))), self.head),
        )

    def rest(self) -> GroupRest | None:
        """The line for the rows after the first: so many more, and the kind's total less the first rows'."""
        n = first_rows(len(self.shown))
        return self._rest(len(self.shown) - n, self.shown[:n])

    def rest_if(self, i: int) -> GroupRest | None:
        """The line row `i` leaves when it is chosen and shown after the first ones (S14); none for one of the first."""
        n = first_rows(len(self.shown))
        return None if i < n else self._rest(len(self.shown) - n - 1, [*self.shown[:n], self.shown[i]])
