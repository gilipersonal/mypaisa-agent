"""MA-388: What we own and owe, composed from household-v5 (home-slice-design §6.5; `home-charts.ts` `buildOwnOwe`):
what is owned by kind and what is owed by loan on one scale, the kinds adding up to what is owned, the loans' names
told apart, the card paid in full listed, and the words for whose it is."""

from decimal import Decimal

from mypaisa_agent.domain.access import tabs
from mypaisa_agent.domain.home import HOUSEHOLD_VIEW, Holding, HouseholdFigures, Reader
from mypaisa_agent.domain.kinds import Grouping
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig, OwnOwe
from mypaisa_agent.wealth.own_owe import (
    KEY,
    KEY_NOTHING_OWED,
    compose_own_owe,
    kind_note,
    loan_note,
    ring_class,
    share_text,
)
from mypaisa_agent.wealth.rounding import WIDE, sum_of
from mypaisa_agent.wealth.totals import Weighed
from tests.unit.test_wealth_totals import emptied, v5_figures, without_its_bill

H = v5_figures()


def reader_for(h: HouseholdFigures, member_id: str) -> Reader:
    (member,) = [m for m in h.members if m.member_id == member_id]
    return Reader(member=member, tabs=tabs(member, h.members))


AKASH = reader_for(H, "akash")
MASHU = reader_for(H, "mashu")


def own_owe(view: str = HOUSEHOLD_VIEW, currency: Currency = "GBP", who: Reader = AKASH) -> OwnOwe:
    return compose_own_owe(H, who, view, currency)


def holding(record_id: str) -> Holding:
    (found,) = [x for x in H.holdings if x.record.record_id == record_id]
    return found


def only(*record_ids: str) -> HouseholdFigures:
    return H.model_copy(update={"holdings": tuple(x for x in H.holdings if x.record.record_id in record_ids)})


def test_ma388_ac1_what_we_own_and_owe_in_pounds() -> None:
    doc = own_owe()
    assert (doc.state, doc.aside, doc.own_label, doc.owe_label, doc.of_own) == (
        "ready",
        "27% of what we own is owed",
        "We own",
        "We owe",
        "of what we own",
    )
    assert (doc.own, doc.owe) == (
        Fig(amount=Decimal(1178527), currency="GBP"),
        Fig(amount=Decimal(319303), currency="GBP"),
    )
    assert doc.owe_share_text == "27%"
    assert doc.key == KEY
    assert not doc.nothing_owed
    assert not doc.masked
    assert doc.aria.startswith(
        "What we own, by kind: Property 55.6%, Pensions 17.2%, Investments 14.9%, Deposits 10.4%, Cash 1.8%. "
        "What we owe is 27% of what we own: Mortgage 69.9% of it, Home loan · SBI (Tattvam) 7.4% of it, "
    )
    assert doc.aria.endswith("Monzo Flex 0.1% of it.")


def test_ma388_ac2_the_kinds_add_up_to_what_is_owned_round_one_ring() -> None:
    doc = own_owe()
    assert [(k.id, k.label, k.note, k.fig.amount, k.tone) for k in doc.kinds] == [
        ("property", "Property", "5 homes", 654913, "c1"),
        ("pensions", "Pensions", "5 pensions", 202962, "c2"),
        ("investments", "Investments", "30 funds and shares", 176058, "c4"),
        ("deposits", "Deposits", "30 fixed terms", 122886, "c5"),
        ("cash", "Cash", "17 accounts and pots", 21708, "c3"),
    ]
    assert sum(k.fig.amount for k in doc.kinds) == doc.own.amount
    assert doc.kinds[0].start == 0
    for before, after in zip(doc.kinds, doc.kinds[1:], strict=False):
        assert after.start == WIDE.add(before.start, before.arc)
    assert abs(WIDE.subtract(sum_of([k.share for k in doc.kinds]), Decimal(1))) < Decimal("1E-50")
    assert all(k.share == k.arc for k in doc.kinds)  # owned is the larger, so it is the scale
    assert all(k.href == "/assets" for k in doc.kinds)


def test_ma388_ac2_the_loans_largest_first_each_told_apart() -> None:
    doc = own_owe()
    assert [(loan.id, loan.label, loan.note) for loan in doc.loans] == [
        ("mortgage", "Mortgage", "Ends Oct 2045"),
        ("home_loan_1", "Home loan · SBI (Tattvam)", "No end date"),  # two loans go by "Home loan": whole names
        ("home_loan_2", "Home loan · SBI (Merlin Ivy, pre-EMI)", "No end date"),
        ("car_loan_1", "Car finance", "No end date"),
        ("hdfc", "HDFC loan", "Ends Jul 2030"),  # household-v5's board word (D3)
        ("car", "Car loan", "Ends Feb 2029"),
        ("personal_loan_1", "Personal loan · HSBC", "No end date"),
        ("personal_loan_2", "Personal loan · Monzo", "No end date"),
        ("bnpl_1", "Monzo Flex", "Ends May 2027"),
    ]
    tattvam = doc.loans[1]
    assert tattvam.fig == Fig(amount=Decimal(2588000), currency="INR")  # in pounds, a rupee loan keeps its rupees
    assert tattvam.alt == Fig(amount=Decimal(23489), currency="GBP")
    assert doc.loans[0].alt is None
    assert doc.loans[0].start == 0
    assert all(loan.tone == "owed" and loan.href == "/debts" for loan in doc.loans)
    assert doc.loans[-1].share_text == "0.1%"
    mine = own_owe("akash")
    assert [loan.label for loan in mine.loans if loan.id.startswith("personal")] == ["Personal loan"]
    assert mine.loans[0].note == "Half · ends Oct 2045"
    assert mine.loans[0].fig.amount == 111540


def test_ma388_ac2_a_card_paid_in_full_is_listed_never_a_segment() -> None:
    doc = own_owe()
    assert [p.model_dump() for p in doc.paid] == [
        {
            "id": "card",
            "label": "Barclaycard",
            "note": "Paid in full",  # the day it was due is not the day it was paid (MA-496)
            "fig": {"amount": Decimal(0), "currency": "GBP", "pre": None, "post": None},
        }
    ]
    assert "card" not in [loan.id for loan in doc.loans]
    bare = H.model_copy(
        update={
            "holdings": tuple(
                x.model_copy(update={"state": x.state.model_copy(update={"attrs": {"name": "Barclaycard"}})})
                if x.record.record_id == "card"
                else x
                for x in H.holdings
            )
        }
    )
    assert compose_own_owe(bare, AKASH, HOUSEHOLD_VIEW, "GBP").paid[0].note == "Nothing owed"


def test_ma496_a_card_whose_statement_asked_for_nothing_was_not_paid_in_full() -> None:
    nothing = without_its_bill(H)
    assert compose_own_owe(nothing, AKASH, HOUSEHOLD_VIEW, "GBP").paid[0].note == "Nothing owed"


def test_ma388_ac3_whose_it_is_in_each_tab() -> None:
    assert own_owe("akash").own_label == "I own"
    assert own_owe("mashu").own_label == "Mashu owns"
    assert own_owe("mashu", who=MASHU).own_label == "I own"
    assert own_owe("akash", who=MASHU).own_label == "We own"  # no tab for it: the household's
    euros = own_owe("mashu", "EUR")
    assert (euros.aside, euros.own.amount, euros.owe.amount) == ("31% of what Mashu owns is owed", 443812, 139576)
    assert [(loan.label, loan.fig.amount) for loan in euros.loans] == [
        ("Mortgage", 130501),  # 130,501.8 on its own: the three add up to what is owed (MA-486)
        ("Personal loan", 8636),
        ("Monzo Flex", 439),
    ]


def test_ma388_ac3_in_dollars_and_euros_the_totals_are_the_pound_totals_converted() -> None:
    for currency in ("USD", "EUR"):
        doc = own_owe(currency=currency)
        assert doc.own.currency == doc.owe.currency == currency
        assert sum(k.fig.amount for k in doc.kinds) == doc.own.amount
        assert all(loan.alt is None and loan.fig.currency == currency for loan in doc.loans)
        assert sum(loan.fig.amount for loan in doc.loans) == doc.owe.amount
    assert own_owe(currency="EUR").own.amount == 1378877  # £1,178,527 at €1.17


def test_ma388_ac2_in_rupees_a_tie_for_the_last_rupee_goes_to_the_kind_listed_first() -> None:
    """In rupees the pensions and the cash both end in .58 exactly, and one rupee is left to give: the tie goes to the
    pensions, listed first, as `largestRemainder` breaks ties. The stub's binary floats give it to the cash; that is
    the stub's float artefact (home-slice-design §6.1), reported for the stub to fix, never copied here."""
    doc = own_owe(currency="INR")
    by_kind = {k.id: k.fig.amount for k in doc.kinds}
    assert by_kind["pensions"] == 22362334
    assert by_kind["cash"] == 2391772
    assert sum(by_kind.values()) == doc.own.amount == 129850155


def test_ma388_ac2_nothing_owed_and_nothing_at_all() -> None:
    debt_free = compose_own_owe(only("home", "cash_2", "card"), AKASH, HOUSEHOLD_VIEW, "GBP")
    assert debt_free.nothing_owed
    assert (debt_free.aside, debt_free.key, debt_free.paid) == ("Nothing is owed", KEY_NOTHING_OWED, ())
    assert debt_free.aria.endswith(". Nothing is owed.")
    empty = compose_own_owe(emptied(H), AKASH, HOUSEHOLD_VIEW, "INR")
    assert empty.model_dump(exclude={"own", "owe"}) == {
        "state": "empty",
        "aside": "No records yet",
        "own_label": "We own",
        "owe_label": "We owe",
        "of_own": "of what we own",
        "owe_share": Decimal(0),
        "owe_share_text": "0%",
        "kinds": (),
        "loans": (),
        "paid": (),
        "nothing_owed": True,
        "key": KEY,
        "aria": "Nothing owned or owed is on record yet",
        "masked": False,
    }
    assert empty.own == empty.owe == Fig(amount=Decimal(0), currency="INR")


def test_ma388_ac2_more_owed_than_owned_puts_the_loans_on_the_scale() -> None:
    doc = compose_own_owe(only("cash_2", "mortgage"), AKASH, HOUSEHOLD_VIEW, "GBP")
    assert doc.owe_share is not None
    assert doc.owe_share > 1
    assert doc.loans[0].arc == 1
    assert doc.kinds[0].arc < doc.kinds[0].share == 1


def test_ma388_ac2_each_kinds_note() -> None:
    def items(*record_ids: str, w: str = "1") -> list[Weighed]:
        return [Weighed(holding(r), Decimal(w), Decimal(0)) for r in record_ids]

    assert kind_note("property", items("home", "pune", w="0.5")) == "2 homes, half each"
    assert kind_note("property", items("home")) == "1 home"
    assert kind_note("pensions", items("pension_arun", "sipp_asha")) == "2, locked until 57"
    assert kind_note("pensions", items("pension_arun", "nps_1")) == "2 pensions"  # 57 and 60
    assert kind_note("investments", items("share_1")) == "1 fund or share"
    assert kind_note("deposits", items("saver")) == "1 fixed term"
    assert kind_note("cash", items("cash_2")) == "1 account or pot"
    assert kind_note("cash", items("cash_2", "pot")) == "2 accounts and pots"


def test_ma388_ac2_each_loans_note_and_a_share_in_words() -> None:
    assert loan_note(holding("mortgage"), Decimal(1)) == "Ends Oct 2045"
    assert loan_note(holding("mortgage"), Decimal("0.5")) == "Half · ends Oct 2045"
    assert loan_note(holding("mortgage"), Decimal("0.3334")) == "33% · ends Oct 2045"
    assert loan_note(holding("car_loan_1"), Decimal(1)) == "No end date"
    assert loan_note(holding("bnpl_1"), Decimal(1)) == "Ends May 2027"
    assert share_text(Decimal("0.741")) == "74.1%"
    assert share_text(Decimal("0.0004")) == "under 0.1%"
    assert share_text(Decimal(0)) == "0.0%"
    assert share_text(Decimal(1)) == "100.0%"


def test_ma388_ac2_an_asset_of_a_class_the_ring_does_not_name_sits_with_the_investments() -> None:
    silver = holding("silver")
    metals = Grouping(class_name="metals", liquidity=silver.record.liquidity)
    odd = silver.model_copy(update={"spec": silver.spec.model_copy(update={"grouping": metals})})
    assert ring_class(odd) == "investments"
    assert ring_class(holding("home")) == "property"
