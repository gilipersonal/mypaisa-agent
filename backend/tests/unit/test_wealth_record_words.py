"""MA-217 S9: Assets' words keyed to record ids and kinds, ported as the stub has them (`record-parts.ts` LEADS,
SHOWN_NAME and KIND_WORD; `asset-sheet.ts` LONG), with the rule for any other record or kind."""

from mypaisa_agent.wealth.record_words import (
    KIND_WORDS,
    LEADS,
    LINKED_BY_ID,
    LONG_SUB,
    RECORD_LEADS,
    kind_word,
    lead_of,
    record_lead_of,
    shown_name,
)


def test_ma217_s9_assets_leads_are_the_boards_and_differ_from_homes() -> None:
    assert record_lead_of("ppfas", "Parag Parikh Flexi Cap Fund") == "PP"
    assert record_lead_of("silver", "iShares Physical Silver ETC") == "AG"
    assert record_lead_of("monzo_savings", "Monzo") == "MS"
    assert lead_of("monzo_savings", "Monzo") == "MZ"  # Home's own lead for the same id (`overview.ts`)
    assert len(RECORD_LEADS) == 21
    assert set(LEADS) <= set(RECORD_LEADS)


def test_ma217_s9_any_other_record_goes_by_the_first_two_letters_of_its_name() -> None:
    assert record_lead_of("mutual_fund_1", "Mutual funds · Akash") == "MU"
    assert record_lead_of("x", "12 Tata Steel") == "TA"
    assert record_lead_of("y", "₹ 9") == ""


def test_ma217_s9_a_shown_name_is_the_boards_where_it_differs() -> None:
    assert shown_name("ppfas", "Parag Parikh Flexi Cap Fund - Direct Growth") == "Parag Parikh Flexi Cap"
    assert shown_name("hdfc", "HDFC home loan") == "Home loan · HDFC"
    assert shown_name("nps_1", "NPS · Mashu") == "NPS · Mashu"
    assert LONG_SUB["ppfas"] == "Direct Growth · MF folio · CAMS"
    assert LINKED_BY_ID == {"home": ("mortgage",)}


def test_ma217_s9_a_kind_is_called_by_its_word_else_by_its_name() -> None:
    assert kind_word("ppf") == "PPF"
    assert kind_word("sipp") == "SIPP"
    assert kind_word("property_under_construction") == "Flat being built"
    assert kind_word("gold_bond") == "Gold bond"
    assert kind_word("x") == "X"
    assert len(KIND_WORDS) == 28  # the figure set's 27, and the investment account (MA-459)
