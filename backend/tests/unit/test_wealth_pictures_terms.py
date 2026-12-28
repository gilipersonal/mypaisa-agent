"""MA-489: a policy, a PPF, a certificate and a deposit with only its last day (`wealth/pictures/terms.py`), over
household-v5 and made-up terms: three amounts on one scale, only the days the record gives, and, once its day has
passed, where the money went."""

from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import AssetFigures
from mypaisa_agent.domain.pictures import Picture, TermDraw
from mypaisa_agent.domain.records import RecordStatus
from mypaisa_agent.wealth.asset_page import compose_asset_page
from mypaisa_agent.wealth.pictures.deposits import payouts, steps
from mypaisa_agent.wealth.pictures.terms import term
from tests.unit.test_wealth_asset_sheet import asset_ids, changed, holding, read
from tests.unit.test_wealth_pictures_deposits import (
    HALVES,
    fact,
    made_by,
    money,
    on_day,
    say,
    terms,
    view_of,
    words_of,
)

PREMIUMS: dict[str, object] = {
    "premium_year": money(24000),
    "premium_due": "2027-04-29",
    "premiums_until": "2033-04-29",
    "premium_frequency": "yearly",
}


def drawn(a: AssetFigures, record_id: str) -> tuple[Picture, TermDraw]:
    made, p = made_by(term, view_of(a, record_id))
    d = p.draw
    assert isinstance(d, TermDraw)
    assert made.what_if is None
    heights = [y for y in (d.now_y, d.cover_y, d.end_y) if y is not None]
    assert all(0 <= y <= 1 for y in heights)
    assert not heights or max(heights) == 1
    assert d.days[-1].what == "end"
    assert [x.day for x in d.days] == sorted({x.day for x in d.days})
    if d.since is None:
        assert [x.key for x in p.says if x.key.startswith("day:")] == [f"day:{i}" for i in range(len(d.days))]
    return p, d


def policy(**more: object) -> AssetFigures:
    """household-v5's first policy with a yearly premium whose every day is on record."""
    return changed(read()[1], "endowment_1", attrs={**PREMIUMS, **more})


# ---------- a policy ----------


def test_ma489_a_policys_premiums_stand_between_today_and_its_last_day() -> None:
    p, d = drawn(policy(), "endowment_1")
    assert d.scheme == "endowment"
    assert [x.what for x in d.days] == [*["premium"] * 7, "end"]
    assert (d.days[0].day, d.days[6].day, d.days[7].day) == ("2027-04-29", "2033-04-29", "2034-04-29")
    assert words_of(p.rest) == "7 premiums stand between 601000 INR today and 1165000 INR at maturity."
    assert say(p, "premiums") == ("7 premiums of 24000 INR are still to pay: 168000 INR in all, before it matures.")
    assert say(p, "day:0") == "Thu 29 Apr 2027: 24000 INR, the first of 7. 144000 INR is then left to pay."
    assert say(p, "day:6") == "Fri 29 Apr 2033: 24000 INR, the seventh of 7. Nothing is then left to pay."
    assert say(p, "day:7") == say(p, "end")
    assert [f.id for f in p.facts] == ["premium", "unpaid", "assured", "at", "whose"]
    assert words_of(fact(p, "premium").sub) == "Thu 29 Apr 2027, then each year"
    assert fact(p, "unpaid").lights == ("premiums", *(f"day:{i}" for i in range(1, 7)))


def test_ma489_the_three_amounts_stand_on_one_scale() -> None:
    _, d = drawn(policy(), "endowment_1")
    assert (d.now_y, d.cover_y, d.end_y) == (
        pytest.approx(Decimal(601) / Decimal(1165)),
        pytest.approx(Decimal(650) / Decimal(1165)),
        1,
    )
    _, d = drawn(read()[1], "lic")  # what it pays at maturity is not on record
    assert (d.now_y, d.cover_y, d.end_y) == (Decimal("0.34"), 1, None)


@pytest.mark.parametrize(
    ("often", "count", "each", "every"),
    [("monthly", 25, "2000", "month"), ("Quarterly", 9, "6000", "quarter"), ("half-yearly", 5, "12000", "six months")],
)
def test_ma489_a_premium_paid_more_than_once_a_year(often: str, count: int, each: str, every: str) -> None:
    p, d = drawn(policy(premium_frequency=often, premiums_until="2029-04-29"), "endowment_1")
    assert sum(x.what == "premium" for x in d.days) == count
    premium = fact(p, "premium")
    assert premium.fig is not None
    assert premium.fig.amount == Decimal(each)
    assert words_of(premium.sub).endswith(f"then each {every}")


def test_ma489_the_last_premium_and_after_it() -> None:
    p, d = drawn(on_day(policy(), "2033-04-29"), "endowment_1")
    assert [x.what for x in d.days] == ["end"]  # the day on record, in 2027, is long gone: none is counted from it
    assert words_of(fact(p, "premium").sub).startswith("paid yearly, was due Thu 29 Apr 2027")
    last = on_day(policy(premium_due="2033-04-29"), "2033-04-29")
    p, d = drawn(last, "endowment_1")
    assert [x.what for x in d.days] == ["premium", "end"]
    assert words_of(p.rest).startswith("1 premium stands between")
    assert say(p, "day:0") == "Fri 29 Apr 2033: 24000 INR, the last. Nothing is then left to pay."
    assert say(p, "premiums") == "One premium of 24000 INR is still to pay, before it matures."
    p, d = drawn(on_day(policy(premium_due="2033-04-29"), "2033-04-30"), "endowment_1")
    assert [x.what for x in d.days] == ["end"]
    assert fact(p, "premium").text == "None left to pay"
    assert say(p, "premiums") == "Nothing is left to pay: the premiums ran until Fri 29 Apr 2033."


@pytest.mark.parametrize("gone", ["premium_due", "premiums_until", "premium_frequency"])
def test_ma489_no_premium_is_counted_when_its_days_are_not_all_on_record(gone: str) -> None:
    p, d = drawn(policy(**{gone: None}), "endowment_1")
    assert {x.what for x in d.days} == {"year", "end"}
    assert not any(f.id == "unpaid" for f in p.facts)
    premium = fact(p, "premium")
    assert premium.fig is not None
    assert premium.fig.post == " a year"


def test_ma489_what_a_policy_is_worth_and_what_is_not_on_record() -> None:
    _, a = read()
    p, d = drawn(a, "lic")
    assert say(p, "now") == "340000 INR is what it is worth if it is given up today, 3086 GBP."
    assert d.given_up
    assert say(p, "end") == "It matures on Fri 28 Mar 2031. What it pays then is not on record."
    assert say(p, "premiums") == "42000 INR goes in each year, next Sun 28 Mar 2027."
    assert words_of(p.rest) == "340000 INR today, and 1000000 INR of cover until Fri 28 Mar 2031."
    assert say(p, "whose") == "All of it is Mashu\u2019s. No nominee is on record."
    assert [x.title for x in p.asks] == ["Say what was put in, and when"]
    assert not any(x.done for x in d.days)
    named = changed(a, "lic", attrs={"nominee": "Mani", "sum_assured": None, "premium_year": None})
    p, _ = drawn(named, "lic")
    assert say(p, "whose") == "All of it is Mashu\u2019s."
    assert words_of(p.rest) == "340000 INR today. It matures on Fri 28 Mar 2031."


def test_ma489_a_value_is_what_giving_it_up_pays_only_when_the_record_says_so() -> None:
    """The drawing's caption and its sentence are told by one test."""
    _, a = read()
    p, d = drawn(a, "ulip_1")  # the fund value on the last statement
    assert not d.given_up
    assert say(p, "now").startswith("374000 INR is its value today")
    for record_id, note in (("ulip_1", "the Surrender value, from the app"), ("endowment_1", "surrender value")):
        p, d = drawn(changed(a, record_id, attrs={"value_note": note}), record_id)
        assert d.given_up
        assert "is what it is worth if it is given up today" in say(p, "now")
    for record_id in ("endowment_1", "ulip_1"):
        assert not drawn(changed(a, record_id, attrs={"value_note": None}), record_id)[1].given_up
    _, d = drawn(changed(a, "ppf", attrs={"value_note": "no surrender value"}), "ppf")
    assert not d.given_up


# ---------- a PPF ----------


def test_ma489_a_ppf_is_fed_each_31_march_and_says_no_amount() -> None:
    _, a = read()
    p, d = drawn(a, "ppf")
    assert [(x.day, x.what) for x in d.days] == [
        ("2027-03-31", "credit"),
        ("2028-03-31", "credit"),
        ("2029-03-31", "credit"),
        ("2030-03-31", "credit"),
        ("2031-03-31", "end"),
    ]
    assert words_of(p.rest) == "Locked until Mon 31 Mar 2031. Interest goes in 5 more times, the last on that day."
    assert say(p, "day:0") == ("Wed 31 Mar 2027: the first interest of 5 goes in. The amount is not known yet.")
    assert say(p, "open") == "Mon 31 Mar 2031: the last interest goes in, and it opens."
    assert [f.id for f in p.facts] == ["rate", "next", "matures", "whose"]
    assert fact(p, "rate").rate
    assert all(b.fig is None for x in p.says if x.key.startswith("day:") for b in x.text)


def test_ma489_a_ppf_on_the_day_it_is_fed_near_its_end_and_with_no_credit_on_record() -> None:
    _, a = read()
    _, d = drawn(on_day(a, "2027-03-31"), "ppf")
    assert (d.days[0].day, d.days[0].done) == ("2027-03-31", False)
    p, d = drawn(on_day(a, "2030-06-01"), "ppf")
    assert [x.what for x in d.days] == ["end"]
    assert words_of(p.rest) == "Locked until Mon 31 Mar 2031. Interest goes in once more, on that day."
    p, d = drawn(changed(a, "ppf", attrs={"credited": None}), "ppf")
    assert {x.what for x in d.days} == {"year", "end"}
    assert words_of(p.rest) == "Locked until Mon 31 Mar 2031."
    assert say(p, "open") == "Mon 31 Mar 2031: it opens."
    p, d = drawn(changed(a, "ppf", attrs={"maturity_date": "2031-04-15"}), "ppf")
    assert [x.what for x in d.days] == [*["credit"] * 5, "end"]
    assert words_of(p.rest) == "Locked until Tue 15 Apr 2031. Interest goes in 5 more times before then."
    assert say(p, "open") == "Tue 15 Apr 2031: it opens."


# ---------- a certificate, or a deposit ----------


def test_ma489_a_deposit_counts_the_years_it_has_run() -> None:
    _, a = read()
    p, d = drawn(a, "fixed_deposit_2")
    assert (d.scheme, [(x.what, x.done) for x in d.days]) == ("other", [*[("year", True)] * 4, ("end", False)])
    assert say(p, "day:3") == "Mon 25 May 2026: 4 years in."
    assert words_of(p.rest) == "355000 INR today, and 510955 INR on Tue 25 May 2027."
    assert words_of(fact(p, "at").sub) == "Tue 25 May 2027, in 5 months"
    _, d = drawn(changed(a, "fixed_deposit_2", attrs=terms("2024-02-29", "2028-02-29")), "fixed_deposit_2")
    assert [x.day for x in d.days] == ["2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]


def test_ma489_what_it_pays_is_said_to_be_fixed_only_when_it_is_on_record() -> None:
    _, a = read()
    p, _ = drawn(a, "fixed_deposit_17")
    assert say(p, "rate") == "7.3% a year is its rate. What it pays at maturity is fixed."
    p, _ = drawn(changed(a, "fixed_deposit_17", attrs={"at_maturity": None}), "fixed_deposit_17")
    assert say(p, "rate") == "7.3% a year is the rate now."
    assert say(p, "end").endswith("What it pays then is not on record.")


def test_ma489_what_is_still_to_be_asked_is_a_note_until_the_day_has_gone() -> None:
    _, a = read()
    p, _ = drawn(a, "saver")
    (note,) = p.notes
    assert words_of(note.text) == "Renew it, or pay it out. MyPaisa asks Mashu on the day, Mon 14 Dec 2026."
    p, d = drawn(on_day(a, "2026-12-14"), "saver")
    assert (len(p.notes), d.since) == (1, None)
    p, d = drawn(on_day(a, "2026-12-15"), "saver")
    assert (p.notes, d.since, d.counted) == ((), 0, True)


@pytest.mark.parametrize(
    ("record_id", "attrs"),
    [
        ("sbi_fd", {"rate": None}),
        ("sbi_fd", {"opened": None}),
        ("sbi_fd", {"principal": None}),
        ("sbi_fd", {"opened": "2027-01-10"}),
        ("mis_1", {"opened": None}),
        ("mis_1", {"rate": None, "monthly_payout": None}),
    ],
)
def test_ma489_a_deposit_with_a_term_missing_keeps_its_pencils_and_says_so(
    record_id: str, attrs: dict[str, object]
) -> None:
    p, d = drawn(changed(read()[1], record_id, attrs=attrs), record_id)
    assert d.since is None
    for name, value in attrs.items():
        if value is None and name != "monthly_payout" and any(f.id == name for f in p.facts):
            assert fact(p, name).text == "Not on record"
            assert fact(p, name).edit is not None


# ---------- a record whose day has passed ----------


def test_ma489_a_matured_certificate_asks_where_the_money_went() -> None:
    _, a = read()
    p, d = drawn(a, "kvp_1")
    assert (d.scheme, d.since, d.counted) == ("certificate", 18, False)
    assert (d.now_y, d.cover_y, d.end_y) == (None, None, None)
    assert [(x.day, x.done) for x in d.days] == [("2025-05-19", True)]
    assert words_of(p.rest) == "It matured 18 months ago. Nobody has said where the money went."
    assert say(p, "end") == "Mon 19 May 2025 was its day. 18 months have passed since."
    assert say(p, "out") == ("822000 INR is not counted. It matured before today, so it is kept out of the totals.")
    assert [x.ask for x in p.asks] == ["Say where the money from Kisan Vikas \u00b7 Post Office went"]
    assert [f.id for f in p.facts] == ["matures", "out", "where", "principal", "whose"]
    assert p.event == "end"


def test_ma489_only_who_writes_is_asked_and_a_closed_record_asks_nothing() -> None:
    reader, a = read()
    quiet = reader.model_copy(update={"member": reader.member.model_copy(update={"role": "member"})})
    page = compose_asset_page(a, quiet, "kvp_1", "GBP")
    assert page.picture is not None
    assert page.picture.asks == ()
    assert words_of(page.picture.rest) == "It matured 18 months ago."
    p, _ = drawn(changed(a, "kvp_1", status=RecordStatus.CLOSED), "kvp_1")
    assert p.asks == ()
    assert say(p, "out").endswith("The record is closed, so it is kept out of the totals.")


@pytest.mark.parametrize(
    ("today", "since", "ago"),
    [
        ("2025-05-20", 0, "less than a month ago"),
        ("2025-06-18", 0, "less than a month ago"),
        ("2025-06-19", 1, "1 month ago"),
        ("2030-05-19", 60, "60 months ago"),
        ("2025-05-19", 0, "today"),
    ],
)
def test_ma489_how_long_ago_it_matured(today: str, since: int, ago: str) -> None:
    p, d = drawn(on_day(read()[1], today), "kvp_1")
    assert d.since == since
    assert words_of(p.rest).startswith(f"It matured {ago}.")


def test_ma489_a_matured_deposit_and_mis_keep_their_pencils() -> None:
    _, a = read()
    for record_id in ("sbi_fd", "mis_1"):
        past = on_day(a, "2031-01-01")
        assert steps(view_of(past, record_id)) is None
        assert payouts(view_of(past, record_id)) is None
        p, d = drawn(past, record_id)
        assert d.counted  # nobody has closed it, so its value still counts
        assert "is still in the totals" in say(p, "out")
        assert fact(p, "rate").edit is not None


def test_ma489_a_record_with_no_last_day_or_closed_before_it_is_no_term() -> None:
    _, a = read()
    assert term(view_of(a, "rent_deposit_1")) is None
    assert term(view_of(a, "fixed_deposit_21")) is None
    assert term(view_of(changed(a, "ppf", status=RecordStatus.CLOSED), "ppf")) is None


def test_ma489_a_shared_policy_says_each_ones_half() -> None:
    p, _ = drawn(changed(read()[1], "endowment_1", owners=HALVES), "endowment_1")
    assert say(p, "whose") == ("Mani and Akash each hold half: 300500 INR of its value today. No nominee is on record.")


def test_ma489_every_deposit_of_the_household_with_a_last_day_composes() -> None:
    reader, a = read()
    seen = 0
    for record_id in asset_ids():
        x = holding(record_id)
        if x.spec.grouping.class_name != "deposits" or "maturity_date" not in x.state.attrs:
            continue
        drawn(a, record_id)
        assert compose_asset_page(a, reader, record_id, "INR").picture is not None
        seen += 1
    assert seen == 34
