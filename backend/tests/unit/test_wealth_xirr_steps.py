"""MA-462: an XIRR in steps, then every payment (`wealth/xirr_steps.py`; Arun's pick 1a, 22 Dec 2026). The board's own
made-up accounts give its words and figures exactly: the ISA at 9.4% over 43 payments, and a young account at a loss
with one estimated payment. The sums are checked against ones worked out apart from the engine, in floats."""

from datetime import date, timedelta
from decimal import Decimal

import pytest

from mypaisa_agent.domain.assets import Bit, WorkingPayments, WorkingStep, WorkingTry, XirrWorking
from mypaisa_agent.domain.money import Currency
from mypaisa_agent.domain.overview import Fig
from mypaisa_agent.wealth.returns import Flow, xirr
from mypaisa_agent.wealth.xirr_steps import Paid, Solved, rates_tried, span_words, steps_working
from tests.accounts import BOARD

TODAY = date(2026, 12, 21)
MINUS = "\u2212"
YOUNG = (
    "2026-01-08:1200 2026-02-10:800 2026-03-09:650 2026-04-14:900 2026-05-20:400 2026-06-04:500 2026-07-15:750 "
    "2026-08-18:-250 2026-09-08:600 2026-10-12:450.50 2026-11-10:300"
)


def paid(flows: str, estimates: tuple[str, ...] = ()) -> list[Paid]:
    out: list[Paid] = []
    for item in flows.split():
        day, amount = item.split(":")
        n = Decimal(amount)
        out.append(Paid(date.fromisoformat(day), n, "withdrawn" if n < 0 else None, day in estimates))
    return out


def solved(  # noqa: PLR0913 - what a solve is made of
    payments: list[Paid],
    balance: str,
    *,
    closing: date = TODAY,
    today: date = TODAY,
    ccy: Currency = "GBP",
    writes: bool = True,
) -> Solved:
    flows = [Flow(p.day, -p.amount, "in" if p.amount > 0 else "out") for p in payments]
    rate = xirr([*flows, Flow(closing, Decimal(balance), "value")]).rate
    assert rate is not None
    return Solved(payments, closing, Decimal(balance), rate, ccy, today, writes)


ISA = solved(paid(BOARD["isa"].flows), "27060")
LOSS = solved(paid(YOUNG, ("2026-06-04",)), "6100")


def said(fig: Fig) -> str:
    return f"{fig.pre or ''}{fig.amount}{fig.post or ''}"


def plain(bits: tuple[Bit, ...] | None) -> str:
    assert bits is not None
    return "".join(said(b.fig) if b.fig is not None else (b.text or "") for b in bits)


def steps(w: XirrWorking) -> tuple[WorkingStep, ...]:
    assert w.steps is not None
    return w.steps


def tries(w: XirrWorking) -> tuple[WorkingTry, ...]:
    found = steps(w)[2].tries
    assert found is not None
    return found


def listed(w: XirrWorking) -> WorkingPayments:
    assert w.payments is not None
    return w.payments


# ---------- the board's words ----------


def test_ma462_ac1_the_isa_reads_as_the_board_draws_it() -> None:
    w = steps_working(ISA)
    assert w.title == "XIRR: how 9.4% a year is worked out"
    assert plain(w.lead) == (
        "Put the same payments, on the same days, into an account paying 9.4% a year and you would have 27060 today. "
        "That is what this one holds."
    )
    assert [x.title for x in steps(w)] == [
        "What went in and came out",
        "How long each pound was in",
        "The one rate that fits",
    ]
    assert plain(steps(w)[0].text) == "24000 in, over 42 payments. 1500 withdrawn, once."
    assert plain(steps(w)[1].text) == (
        "19.0% is the whole gain so far. The average pound has been in for 1 yr 11 mo, so one year\u2019s share of it "
        "is smaller."
    )
    assert [(t.rate, said(t.fig), plain((t.note,)), t.hidden, t.fits) for t in tries(w)] == [
        ("5%", "24851", "2209 short", "too low", False),
        ("9.4%", "27060", "matches", "matches", True),
        ("15%", "30150", "3090 over", "too high", False),
    ]
    assert [t.bar for t in tries(w)] == ["82.4%", "89.8%", "100.0%"]
    assert w.note == "Worked out by MyPaisa\u2019s engine, not by the AI. A year is 365.25 days."


def test_ma462_ac3_at_a_loss_the_yearly_rate_is_the_bigger_one_and_says_why() -> None:
    w = steps_working(LOSS)
    assert w.title == f"XIRR: how {MINUS}5.0% a year is worked out"
    assert "an account losing 5.0% a year" in plain(w.lead)
    assert plain(steps(w)[1].text) == (
        "3.1% is the whole loss so far. The average pound has been in for only 7 mo, so the loss for a full "
        "year is bigger."
    )
    assert [(t.rate, t.hidden) for t in tries(w)] == [
        (f"{MINUS}10%", "too low"),
        (f"{MINUS}5.0%", "matches"),
        ("0%", "too high"),
    ]


def test_ma462_ac4_an_estimate_is_named_and_marked_on_its_line() -> None:
    w = steps_working(LOSS)
    assert plain(steps(w)[0].estimate) == (
        "500 on Thu 4 Jun 2026 is an estimate. Correct it on the page and the rate follows."
    )
    assert [r.day for r in listed(w).rows if r.estimate] == ["Thu 4 Jun 2026"]
    reads = steps_working(LOSS._replace(writes=False))
    assert plain(steps(reads)[0].estimate).endswith("An admin can correct it on the page and the rate follows.")
    two = steps_working(LOSS._replace(payments=paid(YOUNG, ("2026-06-04", "2026-07-15"))))
    assert plain(steps(two)[0].estimate) == ("2 payments are estimates. Correct them on the page and the rate follows.")
    assert steps(steps_working(ISA))[0].estimate is None


# ---------- the sums ----------


@pytest.mark.parametrize("s", [ISA, LOSS], ids=["isa", "loss"])
def test_ma462_ac2_every_payment_is_listed_and_they_add_up_to_the_balance(s: Solved) -> None:
    w = steps_working(s)
    rows = listed(w).rows
    assert len(rows) == len(s.payments)
    rate = float(s.rate)
    for row, p in zip(rows, s.payments, strict=True):
        grown = float(p.amount) * (1 + rate) ** ((s.closing - p.day).days / 365.25)
        worth = float(row.worth.amount) * (-1 if row.worth.pre else 1)
        assert worth == pytest.approx(grown, abs=0.006)
    added = sum((r.worth.amount * (-1 if r.worth.pre else 1) for r in rows), Decimal(0))
    assert abs(added - s.balance) <= Decimal("0.01") * len(rows) / 2
    assert listed(w).total.worth.amount == s.balance
    assert listed(w).total.paid.amount == s.put_in - s.taken_out


def test_ma462_ac2_the_foot_owns_up_to_the_rounding_only_when_there_is_some() -> None:
    more = " Each line is rounded to the penny, so adding them by hand can differ by a few pence."
    assert (steps_working(LOSS).note or "").endswith(more)
    assert more not in (steps_working(ISA).note or "")


def test_ma462_ac2_pence_are_kept_and_a_withdrawal_is_signed_on_both_sides() -> None:
    rows = {r.day: r for r in listed(steps_working(LOSS)).rows}
    assert said(rows["Mon 12 Oct 2026"].paid) == "450.50"
    out = rows["Tue 18 Aug 2026"]
    assert (out.what, said(out.paid), out.worth.pre) == ("withdrawn", f"{MINUS}250", MINUS)


# ---------- its edges ----------


def test_ma462_one_payment_and_nothing_out_reads_plainly() -> None:
    w = steps_working(solved(paid("2025-12-21:1000"), "1100"))
    assert plain(steps(w)[0].text) == "1000 in, in one payment. Nothing came out."
    assert listed(w).label == "Check it: the one payment"


@pytest.mark.parametrize(("outs", "words"), [(1, "once"), (2, "twice"), (3, "3 times")])
def test_ma462_how_often_money_came_out(outs: int, words: str) -> None:
    flows = " ".join(["2025-01-06:1000", *[f"2025-0{m}-03:-10" for m in range(2, 2 + outs)]])
    assert plain(steps(steps_working(solved(paid(flows), "1100")))[0].text).endswith(f"{outs * 10} withdrawn, {words}.")


def test_ma462_a_balance_read_before_today_never_says_today() -> None:
    then = date(2026, 6, 30)
    w = steps_working(solved(paid("2025-06-30:1000"), "1100", closing=then))
    assert "you would have 1100 on Tue 30 Jun 2026." in plain(w.lead)
    assert listed(w).heads[3] == "Worth then"
    assert "had been in for" in plain(steps(w)[1].text)
    assert "today" not in w.model_dump_json().lower()


def test_ma462_a_gain_too_small_for_whole_pounds_is_shown_to_the_penny() -> None:
    w = steps_working(solved(paid("2025-12-21:5"), "5.40"))
    assert [plain((t.note,)) for t in tries(w)] == ["0.15 short", "matches", "0.35 over"]


def test_ma462_ac3_a_yearly_rate_that_reads_as_the_plain_gain_makes_no_claim_about_the_year() -> None:
    s = solved(paid("2025-12-21:1000"), "1100")  # a year less six hours: 10.007% against 10%
    assert plain(steps(steps_working(s))[1].text).endswith("The yearly rate counts each pound for the time it was in.")


@pytest.mark.parametrize(("ccy", "one", "few"), [("INR", "rupee", "paise"), ("USD", "dollar", "cents")])
def test_ma462_each_currency_has_its_own_words(ccy: Currency, one: str, few: str) -> None:
    w = steps_working(LOSS._replace(ccy=ccy))
    assert steps(w)[1].title == f"How long each {one} was in"
    assert few in (w.note or "")
    assert {r.paid.currency for r in listed(w).rows} == {ccy}


@pytest.mark.parametrize(
    ("rate", "low", "high"),
    [
        ("0.0936", "0.05", "0.15"),
        ("-0.042", "-0.1", "0"),
        ("0", "-0.05", "0.05"),
        ("0.05", "0", "0.1"),
        ("0.40", "0.25", "0.75"),
        ("4.2", "3", "5"),
        ("-0.98", "-0.99", "-0.75"),
        ("-0.99", None, "-0.75"),
    ],
)
def test_ma462_the_rates_tried_are_round_and_on_either_side(rate: str, low: str | None, high: str) -> None:
    assert rates_tried(Decimal(rate)) == (None if low is None else Decimal(low), Decimal(high))


def test_ma462_a_rate_at_the_floor_has_none_below_it() -> None:
    s = Solved(paid("2025-12-21:1000"), TODAY, Decimal(10), Decimal("-0.99"), "GBP", TODAY, writes=True)
    assert [t.hidden for t in tries(steps_working(s))] == ["matches", "too high"]


@pytest.mark.parametrize(
    ("days", "words"),
    [
        (0, "0 days"),
        (1, "1 day"),
        (15, "15 days"),
        (16, "1 mo"),
        (365, "1 yr"),
        (396, "1 yr 1 mo"),
        (1267, "3 yr 6 mo"),
    ],
)
def test_ma462_how_long_reads_in_years_and_months(days: int, words: str) -> None:
    assert span_words(Decimal(timedelta(days=days).days) / Decimal("365.25")) == words


def test_ma468_ac2_the_steps_say_how_much_of_what_was_withdrawn_was_fees() -> None:
    day = date(2025, 1, 6)
    fee = Paid(date(2025, 6, 2), Decimal("-12.5"), "fee, withdrawn", kind="fee")
    held = ISA._replace(payments=(Paid(day, Decimal(1000)), fee, Paid(date(2025, 7, 1), Decimal(-100), "withdrawn")))
    w = steps_working(held)
    assert plain(steps(w)[0].text) == "1000 in, in one payment. 112.50 withdrawn, twice, 12.50 of it fees."
    assert [r.way for r in listed(w).rows] == ["in", "fee", "out"]
    alone = steps_working(ISA._replace(payments=(Paid(day, Decimal(1000)), fee)))
    assert plain(steps(alone)[0].text) == "1000 in, in one payment. 12.50 withdrawn, once, all of it fees."
