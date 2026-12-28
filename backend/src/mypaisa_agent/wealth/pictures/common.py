"""What every picture is worked out from (MA-489)."""

from collections.abc import Callable
from typing import NamedTuple

from mypaisa_agent.domain.asset_sheet import AssetSheet
from mypaisa_agent.domain.assets import WhatIf
from mypaisa_agent.domain.pictures import Picture
from mypaisa_agent.wealth.asset_sheet import Sheet
from mypaisa_agent.wealth.trail_sheet import Read


class View(NamedTuple):
    """A record's page as it is drawn today (`sheet`), with what it was composed from: `s` as the sheet's builders read
    it, `r` as its trail does. A picture takes a figure, a pencil or a file from `sheet` where one is there."""

    s: Sheet
    r: Read
    sheet: AssetSheet

    @property
    def what_if(self) -> WhatIf | None:
        return None if self.sheet.trail is None else self.sheet.trail.what_if


class Made(NamedTuple):
    """The picture, and the record's What if with what the picture draws at each stop (`heights` or `steps`) and the
    figure each answer stands in for (`WhatIfOut.key`); None leaves the What if as the trail has it."""

    picture: Picture
    what_if: WhatIf | None = None


type Maker = Callable[[View], Made | None]
