"""What Home is composed from (MA-388, home-slice-design §4): the household's figures as one read, and who reads them.

`services/home.py` reads them (members, rates, kinds, records and their views, all in the household's partition) and
the wealth maths composes the documents from them (`wealth/home.py`, `wealth/own_owe.py`). Pure: no I/O."""

from datetime import date

from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.kinds import KindSpec
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.rates import DayRates
from mypaisa_agent.domain.records import Record, RecordState

HOUSEHOLD_VIEW = "household"


class Holding(DomainModel):
    """One open record with its view, and the spec at `record.kind`, `record.kind_version`."""

    record: Record
    state: RecordState
    spec: KindSpec


class HouseholdFigures(DomainModel):
    """`members` is every member, ordered by `joined_at`, then `member_id`; `holdings` every record whose view is open,
    assets and debts, ordered by `record.created_at`, then `record_id`; `today` the household's day, on
    Europe/London."""

    members: tuple[Member, ...]
    holdings: tuple[Holding, ...]
    rates: DayRates
    today: date


class Reader(DomainModel):
    """Who asks, as the household's members say, and the tabs they have (`access.tabs(member, members)`)."""

    member: Member
    tabs: tuple[str, ...]
