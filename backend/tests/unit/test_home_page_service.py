"""Home, pick a month, from the service (MA-477, docs/backend/home-month-design.md §1, §3.13): composed once from the
household's figures for the view and the currency asked for, handed to a member as composed, and masked for a viewer
from the role the household gives them, never from the caller. The composer stands in here (`wealth/home_page.py` has
its own tests): it records what it was asked and answers a document with every part and every optional field."""

import asyncio
from decimal import Decimal
from typing import cast

import pytest

from mypaisa_agent.core.errors import NoRatesError, NotAMemberError
from mypaisa_agent.domain.asset_sheet import ChartTick
from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.bits import Bit
from mypaisa_agent.domain.home import HouseholdFigures, Reader
from mypaisa_agent.domain.home_page import (
    Bar,
    Home,
    HomeLoan,
    HomeMonths,
    House,
    HouseLoan,
    LargestCard,
    Line,
    LoanLeft,
    Month,
    Outgoing,
    OutgoingStep,
    OwnCard,
    OwnedRow,
    Payout,
    Payouts,
    PayoutStory,
    Pick,
    Slice,
    Stat,
    Total,
    TotalFig,
    WhoseCard,
)
from mypaisa_agent.domain.kinds import Side
from mypaisa_agent.domain.members import Member, Principal, Role
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig, ViewOption
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.services import home_page
from mypaisa_agent.services.assets import AssetsReader
from mypaisa_agent.services.home_page import HomePageService
from mypaisa_agent.services.masking import HIDDEN, mask_isles
from tests.fakes import FakeKinds, FakeMembers, FakeRates, FakeRecords, FakeSettings, FakeStore, FixedClock
from tests.golden.seeded import seeded, with_viewer
from tests.household import T0
from tests.isles_docs import full_isles
from tests.seedkit import PORTFOLIO


def gbp(amount: int, post: str | None = None) -> Fig:
    return Fig(amount=Decimal(amount), currency="GBP", post=post)


def month(label: str, owed: int, share: str) -> Month:
    return Month(
        label=label,
        owed=gbp(owed),
        net=gbp(9000 - owed),
        up=Decimal(share),
        owed_share=Decimal(share),
        owed_pct="20%",
        ours_pct="80%",
    )


PICK = Pick(
    id="all",
    own=OwnCard(
        title="What we own",
        fig=gbp(9000),
        note="at today's values",
        link="Assets",
        href="/assets",
        kinds=(
            Slice(
                id="kind:cash",
                label="Cash",
                tone="c3",
                fig=gbp(9000),
                share=Decimal(1),
                pct="100%",
                of=Decimal("0.5"),
            ),
        ),
    ),
    whose=WhoseCard(
        sub="Cash",
        sub_fig=gbp(9000),
        members=(Bar(id="member:akash", label="Akash", fig=gbp(9000), share=Decimal(1), pct="100%"),),
        countries=(Bar(id="country:GB", label="UK", fig=gbp(9000), share=Decimal(1), pct="100%"),),
    ),
    largest=LargestCard(
        title="Largest",
        rows=(
            OwnedRow(
                id="saver",
                name="Saver",
                tone="c3",
                note="4.1%",
                fig=gbp(9000),
                href="/assets/saver",
                what="savings_account",
                where="GB",
                form="silver",
                side=Decimal(1),
                drawn=Decimal("0.4"),
            ),
        ),
    ),
)

BOND = Payout(
    id="bond",
    name="Bond",
    href="/assets/bond",
    gets=gbp(700),
    whose="Akash",
    day="12 Jan 2027",
    at_month=1,
    so_far=gbp(700),
    ready=gbp(9700),
    on="2027-01-12",
    days=41,
    wait="in 6 weeks",
    place="Bond",
    what="fixed_deposit",
    where="GB",
    form="silver",
    share=Decimal(1),
    story=PayoutStory(rate="5%", put=gbp(600), earned=gbp(100), opened="12 Jan 2026", gone=Decimal("0.8")),
)


def full_home() -> Home:
    """A document with an amount in every place one can be."""
    page = HomeMonths(
        total=Total(
            label="Total wealth",
            kept="kept at today's value",
            figs=(TotalFig(currency="GBP", fig=gbp(9000)),),
            stats=(Stat(id="ready", label="Ready to spend", note="cash and investments", fig=gbp(9000)),),
        ),
        owed_label="Owed",
        net_label="Net worth",
        months=(month("Today", 1800, "0.2"), month("Jan 2027", 1700, "0.19")),
        debt="falls",
        line=Line(
            xs=(ChartTick(label="Today", at=Decimal(0)),),
            ys=(ChartTick(label="£1k", at=Decimal("0.5"), amount=True),),
            flat=gbp(500),
            flat_up=Decimal("0.1"),
            flat_text="has no end date on record",
            clear_text="Loans with an end date are clear by Feb 2027",
            clear_short="Loans that end are clear by Feb 2027",
        ),
        loans=(
            HomeLoan(
                id="car",
                name="Car loan",
                short="Car loan",
                href="/debts/car",
                what="car_loan",
                where="GB",
                form="house",
                whose="Akash",
                payment=gbp(100, " a month"),
                ends="Ends Feb 2027",
                end_label="Feb 2027",
                at_month=1,
                left=(LoanLeft(fig=gbp(1300), share=Decimal(1)),),
                part=Decimal(1),
                part_pct="100%",
                pays=Decimal(1),
            ),
        ),
        payouts=Payouts(
            items=(BOND,),
            rest=(BOND.model_copy(update={"id": "later", "href": "/assets/later", "so_far": gbp(1400)}),),
            total=gbp(700),
            more=1,
        ),
        picks=(PICK,),
        house=House(wide=Decimal("0.24"), loans=(HouseLoan(id="car", tall=Decimal("0.8333")),)),
        outgoing=Outgoing(
            steps=(
                OutgoingStep(at_month=0, fig=gbp(100)),
                OutgoingStep(at_month=1, fig=gbp(0), says=(Bit(fig=gbp(100)), Bit(text=" less than today")), none=True),
            ),
            interest=gbp(40),
        ),
        isles=full_isles(),
    )
    return Home(
        empty=False,
        head="Household · Wed 2 Dec",
        view="household",
        views=(ViewOption(id="household", label="Household"),),
        currency="GBP",
        rate="£1 = ₹110.18",
        foot="Figures from the records.",
        page=page,
    )


type Asked = list[tuple[str, str, Currency, int, int | None]]  # and how many of the records its islands are made from


@pytest.fixture
def asked(monkeypatch: pytest.MonkeyPatch) -> Asked:
    calls: Asked = []

    def compose(
        figures: HouseholdFigures, reader: Reader, view: str, currency: Currency, a: AssetFigures | None
    ) -> Home:
        told = None if a is None else len(a.figures.holdings)
        calls.append((reader.member.member_id, view, currency, len(figures.holdings), told))
        return full_home()

    monkeypatch.setattr(home_page, "compose_home_page", compose)
    return calls


@pytest.fixture(scope="module")
def store() -> FakeStore:
    held, _ = seeded()
    with_viewer(held)
    return held


def read(store: FakeStore, member_id: str, view: str = "household", currency: Currency = "GBP") -> Home:
    reader = AssetsReader(
        records=FakeRecords(store),
        kinds=FakeKinds(store),
        members=FakeMembers(store),
        household=FakeSettings(store),
        rates=FakeRates(store),
        clock=FixedClock(T0),
    )
    who = Principal(portfolio_id=PORTFOLIO, member_id=member_id)
    return asyncio.run(HomePageService(reader).home(who, view, currency))


@pytest.mark.parametrize("member_id", ["akash", "mashu"])
def test_ma477_ac1_a_member_reads_the_document_as_composed(store: FakeStore, asked: Asked, member_id: str) -> None:
    assert read(store, member_id, "mashu", "INR") == full_home()
    still_open = [s for s in store.of(PORTFOLIO).states.values() if s.status is RecordStatus.OPEN]
    assert asked == [(member_id, "mashu", "INR", len(still_open), len(still_open))]


def test_ma497_a_viewers_islands_are_made_from_what_is_shared_with_them(store: FakeStore, asked: Asked) -> None:
    """Home is every record's, as it always was; the islands, which name each one, are Assets' for the same reader."""
    states = store.of(PORTFOLIO).states
    sides = {(k.kind, k.version): k.side for k in store.of(PORTFOLIO).kinds.values()}
    owed = {i for i, r in store.of(PORTFOLIO).records.items() if sides[r.kind, r.kind_version] is Side.DEBT}
    still_open = {i for i, s in states.items() if s.status is RecordStatus.OPEN}
    read(store, "guest")
    [(_, _, _, whole, told)] = asked
    assert whole == len(still_open)
    assert told == len(still_open & owed) > 0, "nobody shares their detail with the viewer here"


def test_ma497_a_household_with_no_settings_still_has_its_home(asked: Asked) -> None:
    bare, _ = seeded()
    bare.of(PORTFOLIO).settings = None
    read(bare, "akash")
    assert [told for *_, told in asked] == [None]


def masked_by_hand(value: object) -> object:
    """A dumped document with every `Fig` at 0 and every amount label on a scale hidden, written out here once more so
    the services' own walk is not what checks itself."""
    if isinstance(value, dict):
        node = cast("dict[str, object]", value)
        out = {k: masked_by_hand(v) for k, v in node.items()}
        if {"amount", "currency"} <= node.keys():
            out["amount"] = Decimal(0)
        elif node.get("amount") is True:
            out["label"] = HIDDEN
        return out
    if isinstance(value, tuple | list):
        return [masked_by_hand(v) for v in cast("list[object]", value)]
    return value


def test_ma477_ac5_a_viewers_document_has_no_amount_and_keeps_every_share(store: FakeStore, asked: Asked) -> None:
    doc = read(store, "guest")
    assert [who for who, *_ in asked] == ["guest"]
    assert doc.masked
    expected = cast("dict[str, object]", masked_by_hand(full_home().model_dump()))
    page = cast("dict[str, list[dict[str, object]]]", expected["page"])
    for month_read in page["months"]:
        # Debts tells a viewer what is owed, so its share of what is owned would tell them that too.
        month_read |= {"owed_share": None, "owed_pct": None, "ours_pct": None}
    # The soonest to pay out add up to a total: nothing of a payout may hint at how much it pays (MA-481).
    payouts = cast("dict[str, dict[str, list[dict[str, object]]]]", expected["page"])["payouts"]
    for payout in payouts["items"]:
        payout |= {"share": None}
    # A later one is a record the viewer could open, and nobody shares theirs here: it is counted and not named.
    payouts["rest"] = []
    # Nor is a loan's part of what is owed: with no amounts there is no bar of the loans (MA-484).
    for loan in cast("dict[str, dict[str, list[dict[str, object]]]]", expected)["page"]["loans"]:
        loan |= {"part": None, "part_pct": None, "pays": None}
    # The house is drawn to what is owed of what is owned, the largest to the first of them, and a home being built to
    # its loan's limit (MA-504, MA-503).
    drawn = cast("dict[str, list[dict[str, dict[str, list[dict[str, object]]]]]]", expected["page"])
    for picked in drawn["picks"]:
        for kind in picked["own"]["kinds"]:
            kind |= {"of": None}
        for row in picked["largest"]["rows"]:
            row |= {"side": None, "drawn": None}
    cast("dict[str, object]", expected["page"])["house"] = {"wide": Decimal(1), "loans": (), "even": True}
    # The islands' lengths and words are `test_masking_isles.py`'s to hold.
    cast("dict[str, object]", expected["page"])["isles"] = mask_isles(full_isles()).model_dump()
    assert doc == Home.model_validate(expected | {"masked": True})


def test_ma504_a_viewer_has_a_house_only_where_there_is_one_to_draw() -> None:
    """Nothing owned has no house, for a viewer as for anyone; what was not there is not made up."""
    page = full_home().page
    assert page is not None
    bare = full_home().model_copy(update={"page": page.model_copy(update={"house": None, "outgoing": None})})
    seen = home_page.masked_home(bare).page
    assert seen is not None
    assert (seen.house, seen.outgoing) == (None, None)


def test_ma504_r1_f604_a_later_payout_a_viewer_may_open_has_no_amount_and_no_share() -> None:
    page = home_page.masked_home(full_home()).page
    assert page is not None
    assert page.payouts is not None
    [later] = page.payouts.rest
    assert (later.id, later.share) == ("later", None)
    assert {later.gets.amount, later.so_far.amount, later.ready.amount} == {0}


@pytest.mark.usefixtures("asked")
def test_ma477_ac5_who_is_masked_is_the_households_to_say(store: FakeStore) -> None:
    assert not read(store, "akash").masked
    assert read(store, "guest", view="akash").masked


@pytest.mark.usefixtures("asked")
def test_ma477_ac6_a_stranger_and_a_household_with_no_rates_are_refused(store: FakeStore) -> None:
    with pytest.raises(NotAMemberError):
        read(store, "stranger")
    bare = FakeStore()
    bare.add_member(PORTFOLIO, Member(member_id="akash", role=Role.OWNER, joined_at=T0))
    with pytest.raises(NoRatesError):
        read(bare, "akash")
