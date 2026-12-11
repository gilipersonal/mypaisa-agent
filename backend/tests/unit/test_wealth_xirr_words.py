"""MA-217 AC3 and AC4: each XIRR's words (picked option 2c; contract §6.4; Arun's answers of 11 Dec 2026): the method
chip a row wears, the record's chip with its working, the kind lines' counts and the summary card. The board's words on
household-v5 are asserted exactly: Parag Parikh's working from its 47 dated flows, Akash's pension from its two dated
valuations with its undated figure left out, Mutual funds · Akash and NPS · Mashu at the default, and the card's 36 and
51. The parity gate (`tests/golden/`) holds every chip equal to the stub's."""

from datetime import date
from decimal import Decimal

import pytest

from mypaisa_agent.domain.access import tabs
from mypaisa_agent.domain.assets import AssetFigures, MethodRow, WorkingRow, XirrChip, XirrMark, XirrOffer
from mypaisa_agent.domain.home import Holding, Reader
from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.money import Money
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.returns import Growth, Solve, growth_of
from mypaisa_agent.wealth.xirr_words import method_parts, methods_card, rate_shown, xirr_chip, xirr_mark
from tests.unit.test_wealth_returns import event, growth, holding_of, v5_assets

LOCK = "Only an admin adds pay-ins or valuations; ask one in the chat."


def reader_for(member_id: str) -> Reader:
    a = v5_assets()
    (member,) = [m for m in a.figures.members if m.member_id == member_id]
    return Reader(member=member, tabs=tabs(member, a.figures.members))


AKASH = reader_for("akash")  # the owner: writes
MASHU = reader_for("mashu")  # a member who does not


def chip_of(record_id: str, who: Reader = AKASH) -> XirrChip:
    a = v5_assets()
    chip = xirr_chip(a, who, holding_of(record_id), growth(record_id))
    assert chip is not None
    return chip


def inr(n: int, pre: str | None = None) -> Fig:
    return Fig(amount=Decimal(n), currency="INR", pre=pre)


def gbp(n: int, pre: str | None = None) -> Fig:
    return Fig(amount=Decimal(n), currency="GBP", pre=pre)


def fund(
    *flows: tuple[EventType, date, int],
    value: int,
    on: date,
    record: str = "share_1",
    sip: tuple[int, int] | None = None,
) -> tuple[AssetFigures, Holding, Growth]:
    """`record` with its value set to `value` on `on`, its history its opening and then `flows`, and its SIP."""
    a = v5_assets()
    base = holding_of(record)
    ccy = base.record.ccy
    attrs = dict(base.state.attrs)
    if sip is not None:
        attrs["sip_amount"] = Money(amount=Decimal(sip[0]), currency=ccy)
        attrs["sip_day"] = Decimal(sip[1])
    state = base.state.model_copy(
        update={"value": Money(amount=Decimal(value), currency=ccy), "as_of": on, "attrs": attrs}
    )
    h = base.model_copy(update={"state": state})
    history = [a.history[record][0]]
    for seq, (kind, day, amount) in enumerate(flows, start=2):
        payload: dict[str, object] = {"amount": Money(amount=Decimal(amount), currency=ccy)}
        if kind in {EventType.BUY, EventType.SELL}:
            payload["units"] = Decimal(10)
        history.append(event(h, seq, kind, day, payload))
    copied = a.model_copy(update={"history": {**a.history, record: tuple(history)}})
    return copied, h, growth_of(h, history, a.settings)


# ---------- the mark and the rate ----------


def test_ma217_ac4_each_method_wears_its_chip_in_the_list() -> None:
    assert xirr_mark(growth("ppfas")) == XirrMark(method="xirr", text="XIRR 10.7% · From pay-ins", tone="neutral")
    assert xirr_mark(growth("workplace_pension_1")) == XirrMark(
        method="valuation_xirr", text="XIRR 18.8% · From valuations", tone="neutral"
    )
    assert xirr_mark(growth("mutual_fund_1")) == XirrMark(method="default", text="XIRR 6% · Default", tone="pause")
    assert xirr_mark(growth("ppf")) == XirrMark(method="default", text="XIRR 6% · Default", tone="pause")
    for record_id in ("fixed_deposit_1", "sbi_fd", "home", "savings_account_1", "rent_deposit_1"):
        assert xirr_mark(growth(record_id)) is None


def test_ma217_ac3_the_households_default_rate_is_its_setting_as_written() -> None:
    g = growth("mutual_fund_1")
    assert rate_shown(g._replace(rate_pct=Decimal(7))) == "7%"
    assert rate_shown(g._replace(rate_pct=Decimal("6.5"))) == "6.5%"
    assert rate_shown(growth("ppfas")._replace(rate_pct=Decimal("10.0"))) == "10%"


def test_ma217_ac3_a_growth_with_no_rate_has_none_to_show() -> None:
    with pytest.raises(ValueError, match="no rate"):
        rate_shown(growth("home"))


def test_ma217_q4c_an_xirr_not_worked_out_keeps_its_method_in_the_pause_tone() -> None:
    _, _, g = fund((EventType.BUY, date(2026, 11, 16), 140000), value=196000, on=date(2026, 12, 1), record="share_2")
    assert (g.method, g.rate_pct) == ("xirr", None)
    assert xirr_mark(g) == XirrMark(method="xirr", text="XIRR · Not worked out", tone="pause")


def test_ma217_ac4_a_chip_needs_a_kind_that_takes_an_xirr() -> None:
    a = v5_assets()
    assert xirr_chip(a, AKASH, holding_of("home"), growth("home")) is None


# ---------- the working: from pay-ins ----------


def test_ma217_ac4_parag_parikhs_working_is_the_boards() -> None:
    chip = chip_of("ppfas")
    w = chip.working
    assert (chip.text, chip.tone) == ("XIRR 10.7% · From pay-ins", "neutral")
    assert w.title == "XIRR 10.7% a year, from pay-ins"
    assert w.intro == (
        "Every rupee in and out, dated, with today\u2019s value as the last flow. The engine finds the yearly rate at "
        "which "
        "they net to nothing."
    )
    assert w.heads == ("Date and flow", "Amount", "Years")
    assert w.rows == (
        WorkingRow(label="Tue 10 Jan 2023 · SIP", fig=inr(10000, "\u2212"), years="0.00"),
        WorkingRow(label="Fri 10 Feb 2023 · SIP", fig=inr(10000, "\u2212"), years="0.08"),
        WorkingRow(label="42 more SIPs, one on each 10th", fig=inr(420000, "\u2212"), years="…"),
        WorkingRow(label="Thu 10 Sep 2026 · SIP", fig=inr(10000, "\u2212"), years="3.67"),
        WorkingRow(label="Sat 10 Oct 2026 · SIP", fig=inr(10000, "\u2212"), years="3.75"),
        WorkingRow(label="Fri 23 Oct 2026 · value at the close", fig=inr(561995, "+"), years="3.78", strong=True),
    )
    assert w.solve == (
        "solve  Σ flow ÷ (1 + r)^years = 0",
        "newton 8% → 10.501% → 10.686% → 10.687%",
        "check  at r = 10.687% the 47 flows net to ₹0",
        "shown  10.7% a year",
    )
    assert w.note == (
        "Years count 365.25 days. Newton\u2019s method, with bisection if it ever strays. "
        "Claude only puts it into words."
    )
    assert (w.offer, w.lock) == (None, None)  # a measured XIRR asks for nothing


def test_ma217_s19_up_to_six_flows_are_each_listed_in_the_records_own_money() -> None:
    a, h, g = fund(
        (EventType.CONTRIBUTION, date(2024, 1, 5), 1000),
        (EventType.BUY, date(2024, 3, 1), 500),
        (EventType.SELL, date(2024, 9, 1), 300),
        (EventType.WITHDRAWAL, date(2025, 1, 2), 200),
        value=1400,
        on=date(2026, 1, 5),
    )
    chip = xirr_chip(a, AKASH, h, g)
    assert chip is not None
    assert chip.working.intro.startswith("Every pound in and out")
    assert [r.label for r in chip.working.rows] == [
        "Fri 5 Jan 2024 · pay-in",
        "Fri 1 Mar 2024 · buy",
        "Sun 1 Sep 2024 · sell",
        "Thu 2 Jan 2025 · pay-out",
        "Mon 5 Jan 2026 · value at the close",
    ]
    assert [r.fig for r in chip.working.rows] == [
        gbp(1000, "\u2212"),
        gbp(500, "\u2212"),
        gbp(300, "+"),
        gbp(200, "+"),
        gbp(1400, "+"),
    ]
    assert chip.working.solve[2].endswith("the 5 flows net to £0")


def test_ma217_ac4_past_six_the_middle_of_mixed_flows_is_one_unsigned_line() -> None:
    days = [date(2024, m, 1) for m in range(1, 9)]
    kinds = [EventType.CONTRIBUTION] * 3 + [EventType.WITHDRAWAL] + [EventType.CONTRIBUTION] * 4
    a, h, g = fund(*[(k, d, 100) for k, d in zip(kinds, days, strict=True)], value=800, on=date(2025, 1, 1))
    chip = xirr_chip(a, AKASH, h, g)
    assert chip is not None
    middle = chip.working.rows[2]
    assert middle == WorkingRow(label="4 more pay-ins and pay-outs", fig=gbp(400), years="…")


def test_ma217_ac4_past_six_a_middle_all_paid_out_is_plus_and_all_paid_in_not_sips_is_minus() -> None:
    days = [date(2024, m, 1) for m in range(1, 9)]
    outs = [EventType.CONTRIBUTION] * 2 + [EventType.WITHDRAWAL] * 4 + [EventType.CONTRIBUTION] * 2
    flows = [(k, d, 10 if k is EventType.WITHDRAWAL else 100) for k, d in zip(outs, days, strict=True)]
    a, h, g = fund(*flows, value=400, on=date(2025, 1, 1))
    chip = xirr_chip(a, AKASH, h, g)
    assert chip is not None
    assert chip.working.rows[2] == WorkingRow(label="4 more pay-ins and pay-outs", fig=gbp(40, "+"), years="…")
    a, h, g = fund(*[(EventType.CONTRIBUTION, d, 100) for d in days], value=900, on=date(2025, 1, 1), sip=(100, 2))
    chip = xirr_chip(a, AKASH, h, g)
    assert chip is not None
    assert chip.working.rows[0].label == "Mon 1 Jan 2024 · pay-in"  # the SIP is on the 2nd, these on the 1st
    assert chip.working.rows[2] == WorkingRow(label="4 more pay-ins and pay-outs", fig=gbp(400, "\u2212"), years="…")


def test_ma217_s19_a_sip_on_the_22nd_reads_as_a_true_ordinal() -> None:
    days = [date(2024, m, 22) for m in range(1, 9)]
    a, h, g = fund(*[(EventType.CONTRIBUTION, d, 250) for d in days], value=2500, on=date(2025, 1, 1), sip=(250, 22))
    chip = xirr_chip(a, AKASH, h, g)
    assert chip is not None
    assert chip.working.rows[2].label == "4 more SIPs, one on each 22nd"


def test_ma217_ac4_a_working_whose_flows_disagree_with_the_records_is_refused() -> None:
    a, h, g = fund((EventType.CONTRIBUTION, date(2024, 1, 5), 1000), value=1400, on=date(2026, 1, 5))
    wrong = a.model_copy(update={"history": {**a.history, "share_1": a.history["share_1"][:1]}})
    with pytest.raises(ValueError, match="pay-ins and pay-outs"):
        xirr_chip(wrong, AKASH, h, g)


# ---------- the working: from valuations ----------


def test_ma217_ac4_akashs_pension_working_is_the_boards() -> None:
    chip = chip_of("workplace_pension_1", MASHU)  # a measured XIRR shows the same to every member
    w = chip.working
    assert w.title == "XIRR 18.8% a year, from valuations"
    assert w.intro == (
        "Each dated valuation, the first as money in and the newest as money out. The engine finds the yearly rate "
        "that makes them meet."
    )
    assert w.heads == ("Date and valuation", "Amount", "Years")
    assert w.rows == (
        WorkingRow(label="Mon 6 Jan 2025 · an earlier statement", fig=gbp(48440, "\u2212"), years="0.00"),
        WorkingRow(label="Wed 2 Sep 2026 · the newest statement", fig=gbp(64396, "+"), years="1.65"),
        WorkingRow(label="No date · a figure from an old sheet", fig=gbp(38752), years="left out"),
    )
    assert w.solve == (
        "solve  Σ flow ÷ (1 + r)^years = 0",
        "newton 8% → 17.515% → 18.771% → 18.789%",
        "check  at r = 18.789% the 2 valuations net to £0",
        "shown  18.8% a year",
    )
    assert w.note == (
        "Whatever was paid in between the two valuations counts as growth here, so this is the pension\u2019s growth "
        "with "
        "its contributions in it. Years count 365.25 days; Claude only puts it into words."
    )
    assert (w.offer, w.lock) == (None, None)


# ---------- the working: the default ----------


def test_ma217_ac4_a_fund_at_the_default_offers_an_admin_the_chat() -> None:
    w = chip_of("mutual_fund_1").working
    assert w.title == "XIRR 6% a year, the default"
    assert w.intro == (
        "No dated pay-ins or pay-outs are on record, so this uses the household\u2019s default growth of 6% a year. "
        "Add a "
        "pay-in with its date and the real XIRR replaces it."
    )
    assert (w.heads, w.rows, w.note) == (None, (), None)
    assert w.solve == (
        "rule   dated flows → XIRR over them",
        "found  no dated flow on record",
        "shown  6% a year, the default",
    )
    assert w.offer == XirrOffer(
        label="Give MyPaisa the past pay-ins",
        note="Opens the chat: a statement, the pay-ins with their dates, or an estimate. Each comes back as a card to "
        "confirm.",
        ask="Give the past pay-ins for Mutual funds · Akash",
    )
    assert w.lock is None


def test_ma217_ac4_a_member_who_is_not_an_admin_gets_the_lock_line() -> None:
    w = chip_of("mutual_fund_1", MASHU).working
    assert (w.offer, w.lock) == (None, LOCK)


def test_ma217_s16_a_pension_with_one_valuation_has_its_own_words_and_offer() -> None:
    w = chip_of("nps_1").working
    assert w.title == "XIRR 6% a year, the default"
    assert w.intro == (
        "No second dated valuation is on record, so this uses the household\u2019s default growth of 6% a year. Send "
        "an "
        "earlier statement with its date and the real XIRR replaces it."
    )
    assert w.solve == (
        "rule   2 or more dated valuations → XIRR",
        "found  1, Thu 8 Oct 2026",
        "shown  6% a year, the default",
    )
    assert w.offer == XirrOffer(
        label="Send MyPaisa an earlier statement",
        note="Opens the chat: an earlier statement with its date. It comes back as a card to confirm.",
        ask="Send an earlier statement for NPS · Mashu",
    )
    assert chip_of("nps_1", MASHU).working.lock == LOCK


def test_ma217_s16_a_pension_with_no_dated_valuation_found_none() -> None:
    a = v5_assets()
    h = holding_of("nps_1")
    g = growth("nps_1")._replace(valuations=())
    chip = xirr_chip(a, AKASH, h, g)
    assert chip is not None
    assert chip.working.solve[1] == "found  none"


def test_ma217_ac3_the_default_follows_the_households_setting() -> None:
    a = v5_assets()
    g = growth("mutual_fund_1")._replace(rate_pct=Decimal(7))
    chip = xirr_chip(a, AKASH, holding_of("mutual_fund_1"), g)
    assert chip is not None
    assert chip.text == "XIRR 7% · Default"
    assert "default growth of 7% a year" in chip.working.intro
    assert chip.working.solve[-1] == "shown  7% a year, the default"


# ---------- the working: not worked out (Q4 c) ----------


def test_ma217_q4c_flows_that_meet_at_no_rate_say_so_and_make_the_defaults_offer() -> None:
    a, h, g = fund((EventType.BUY, date(2026, 11, 16), 140000), value=196000, on=date(2026, 12, 1), record="share_2")
    chip = xirr_chip(a, AKASH, h, g)
    assert chip is not None
    w = chip.working
    assert w.title == "XIRR not worked out"
    assert w.intro == (
        "The dated flows on record do not meet at one yearly rate between \u221299% and 1,000%, so no XIRR is shown."
    )
    assert (w.heads, w.rows, w.solve, w.note) == (None, (), (), None)
    assert w.offer is not None
    assert w.offer.label == "Give MyPaisa the past pay-ins"
    mashu = xirr_chip(a, MASHU, h, g)
    assert mashu is not None
    assert (mashu.working.offer, mashu.working.lock) == (None, LOCK)


def test_ma217_q4c_flows_that_all_go_one_way_say_so() -> None:
    a, h, g = fund((EventType.CONTRIBUTION, date(2026, 1, 5), 1000), value=0, on=date(2026, 6, 1))
    assert g.solve is not None
    assert g.solve.reason == "one_sided"
    chip = xirr_chip(a, AKASH, h, g)
    assert chip is not None
    assert chip.working.intro == "The flows on record all go one way, so no XIRR can be worked out."


def test_ma217_q4c_a_pension_not_worked_out_asks_for_an_earlier_statement() -> None:
    a = v5_assets()
    h = holding_of("workplace_pension_1")
    g = growth("workplace_pension_1")._replace(rate_pct=None, solve=Solve(None, (), "no_root"))
    chip = xirr_chip(a, AKASH, h, g)
    assert chip is not None
    assert chip.text == "XIRR · Not worked out"
    assert chip.working.offer is not None
    assert chip.working.offer.label == "Send MyPaisa an earlier statement"


# ---------- the counts ----------


def test_ma217_ac4_the_kind_lines_count_each_method() -> None:
    a = v5_assets()
    growths = {
        h.record.record_id: growth(h.record.record_id) for h in a.figures.holdings if h.spec.side.value == "asset"
    }
    pensions = [
        growths[r] for r in ("pension_arun", "workplace_pension_1", "sipp_asha", "workplace_pension_2", "nps_1")
    ]
    assert method_parts(pensions) == ["1 from valuations", "4 at the default"]
    assert method_parts([growths["ppfas"], growths["mutual_fund_1"], growths["share_1"]]) == [
        "1 from pay-ins",
        "2 at the default",
    ]
    assert method_parts([growths["home"], growths["sbi_fd"]]) == []
    unsolved = growths["ppfas"]._replace(rate_pct=None)
    assert method_parts([growths["ppfas"], growths["mutual_fund_1"], unsolved]) == [
        "1 from pay-ins",
        "1 at the default",
        "1 not worked out",
    ]


def shown_v5() -> list[tuple[Holding, Growth]]:
    a = v5_assets()
    return [(h, growth(h.record.record_id)) for h in a.figures.holdings if h.spec.side.value == "asset"]


def test_ma217_ac4_the_summary_card_counts_household_v5_as_the_board_does() -> None:
    card = methods_card(v5_assets(), "household", shown_v5())
    assert card is not None
    assert (card.title, card.aside) == ("How each XIRR is worked out", "36 records take one")
    assert card.rows == (
        MethodRow(
            method="xirr",
            label="From pay-ins",
            count="1 record",
            note="Parag Parikh Flexi Cap: XIRR over 47 dated flows",
        ),
        MethodRow(
            method="valuation_xirr",
            label="From valuations",
            count="1 record",
            note="Akash\u2019s Workplace pension · Aviva: XIRR over 2 dated valuations",
        ),
        MethodRow(
            method="default",
            label="Default",
            count="34 records",
            note="6% a year: 29 investments, the PPF and the SIPP with no dated pay-ins, and 3 pensions with one "
            "valuation",
        ),
    )
    assert card.foot == (
        "Property grows at its valuations or the household\u2019s 6% CAGR, a deposit by its terms, and cash not at "
        "all: "
        "51 records take no XIRR."
    )


def test_ma217_q4d_a_method_more_than_one_record_takes_reads_for_each() -> None:
    shown = shown_v5()
    by_id = {h.record.record_id: (h, g) for h, g in shown}
    twice = [by_id["ppfas"], (by_id["share_1"][0], by_id["ppfas"][1]), by_id["workplace_pension_1"]]
    twice.append((by_id["nps_1"][0], by_id["workplace_pension_1"][1]))
    card = methods_card(v5_assets(), "household", twice)
    assert card is not None
    assert [r.note for r in card.rows] == [
        "XIRR over each one\u2019s dated flows",
        "XIRR over each one\u2019s dated valuations",
    ]
    assert [r.count for r in card.rows] == ["2 records", "2 records"]
    assert (card.aside, card.foot) == ("4 records take one", None)


def test_ma217_ac4_a_name_shown_once_needs_no_owner() -> None:
    by_id = {h.record.record_id: (h, g) for h, g in shown_v5()}
    card = methods_card(v5_assets(), "household", [by_id["workplace_pension_1"], by_id["home"]])
    assert card is not None
    assert card.rows[0].note == "Workplace pension · Aviva: XIRR over 2 dated valuations"
    assert card.aside == "1 record takes one"
    assert card.foot is not None
    assert card.foot.endswith("cash not at all: 1 record takes no XIRR.")


def test_ma217_ac4_the_default_row_names_only_what_is_at_the_default() -> None:
    by_id = {h.record.record_id: (h, g) for h, g in shown_v5()}
    a = v5_assets()
    card = methods_card(a, "household", [by_id["nps_1"]])
    assert card is not None
    assert card.rows[0].note == "6% a year: a pension with one valuation"
    card = methods_card(a, "household", [by_id["mutual_fund_1"], by_id["share_1"], by_id["ppf"]])
    assert card is not None
    assert card.rows[0].note == "6% a year: 2 investments and the PPF with no dated pay-ins"
    card = methods_card(a, "household", [by_id["mutual_fund_1"], by_id["nps_1"]])
    assert card is not None
    assert card.rows[0].note == "6% a year: the Mutual fund with no dated pay-ins, and a pension with one valuation"


def test_ma217_ac4_no_card_when_no_record_shown_takes_an_xirr() -> None:
    by_id = {h.record.record_id: (h, g) for h, g in shown_v5()}
    assert methods_card(v5_assets(), "household", [by_id["home"], by_id["sbi_fd"]]) is None
    assert methods_card(v5_assets(), "household", []) is None
