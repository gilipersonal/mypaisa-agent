"""The pieces more than one of the wealth documents is made of: what a kind is called, a piece of a sentence (MA-459), a
rise or a fall (MA-492) and a record's two tags (MA-491). `domain/assets.py` and `domain/isles.py` (MA-497) build on
them, as `api/schemas/bits.py` holds the wire's. Pure: no I/O."""

from typing import Literal

from pydantic import model_validator

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.overview import Fig

KindId = Literal["property", "pensions", "investments", "deposits", "cash"]
GroupTone = Literal["c1", "c2", "c3", "c4", "c5"]

# What a record is, as its picture says it (MA-503): the door draws that thing and no other. The web holds the same
# words (`web/src/lib/wealth/what.ts`); `wealth/what.py` says which a record gets.
AssetWhat = Literal[
    "house",
    "flat",
    "villa",
    "plot",
    "building",
    "savings_account",
    "cash",
    "fixed_deposit",
    "fixed_saver",
    "mis",
    "kvp",
    "ppf",
    "life_policy",
    "ulip",
    "rent_deposit",
    "share",
    "mutual_fund",
    "oeic",
    "etf",
    "commodity",
    "investment_account",
    "workplace_pension",
    "sipp",
    "nps",
]
DebtWhat = Literal[
    "mortgage",
    "home_loan",
    "home_loan_building",
    "car_loan",
    "personal_loan",
    "bnpl",
    "credit_card",
    "other_loan",
]
What = Literal[AssetWhat, DebtWhat]
# A variation its picture takes: silver where a commodity is that and not gold, and for a loan the home it bought.
Form = Literal["silver", "house", "flat", "villa", "plot", "building"]


class Bit(DomainModel):
    """A piece of a sentence (MA-459): words or an amount, exactly one of them, so no amount sits in a string and
    masking the figures masks the sentence. `strong` is the piece the sentence turns on (MA-462)."""

    text: str | None = None
    fig: Fig | None = None
    strong: bool = False

    @model_validator(mode="after")
    def _one(self) -> Bit:
        if (self.text is None) == (self.fig is None):
            msg = "a piece of a sentence is words or an amount"
            raise ValueError(msg)
        return self


# ---------- a rise or a fall, and a record's two tags (MA-492, MA-491; docs/backend/asset-page-design.md) ----------

ChangeSize = Literal["small", "medium", "large"]
NatureId = Literal["immovable", "movable"]
LiquidityId = Literal["liquid", "marketable", "fixed_term", "locked_in", "illiquid"]


class Change(DomainModel):
    """A figure that rose or fell (MA-492). `way` is where the figure went and `good` what that means for the household:
    a debt that came down is down and good. `fig` is by how much, its size alone; `pct` that of what it is measured
    against ("12.4%") and `size` how big it is, from the per cent and never from the pounds: under 10% small, 10% up to
    50% medium, 50% and over large. `words` stand beside it ("less owed by Oct 2045") and say by when, for anything that
    has not happened yet; `note` is what a press on it says. A figure that did not move has no `Change` at all; one
    with nothing on record to be measured against, as what a pension grew by, has one with no `pct` and no `size`."""

    way: Literal["up", "down"]
    good: bool
    fig: Fig
    pct: str | None = None
    size: ChangeSize | None = None
    words: str | None = None
    note: tuple[Bit, ...] = ()


class Tags(DomainModel):
    """A record's two tags (MA-491): whether it can be moved, and how soon it is money. `when` stands after the second
    word ("14 Apr 2027", "until 57", "until Apr 2034", "matured") and `says` is that in a sentence for this record
    ("Pays on Wed 14 Apr 2027."); both absent when there is nothing to add. What the words mean is the door's copy."""

    nature: NatureId
    liquidity: LiquidityId
    when: str | None = None
    says: str | None = None
