"""An amount in a string of Assets is masked before it is sent to a viewer (MA-396), by the web's own rules: the cases
under "the web's" are its own (`web/src/lib/privacy/mask.test.ts`), so the two doors hide the same words. Every name and
figure here is made up."""

import pytest

from mypaisa_agent.services.masking import hide_words, mask_name, mask_words

M = "\u2022\u2022\u2022\u2022"

THE_WEBS = [
    ("Put £5,000 in Monzo savings", f"Put £{M} in Monzo savings"),
    ("₹39,390 a month, then \u2212£1,456.46 and + $20", f"₹{M} a month, then £{M} and + ${M}"),
    ("€ 12 and 57 years", f"€{M} and 57 years"),
    ("Flat, Pune, revalued · about ₹4.87 crore in all", f"Flat, Pune, revalued · about ₹{M} in all"),
    ("worth £1.3m today", f"worth £{M} today"),
    ("₹3.4 Cr, $1.2bn and £400k", f"₹{M}, ${M} and £{M}"),
    ("£5 more than planned", f"£{M} more than planned"),
    ("£12 Left over", f"£{M} Left over"),
    ("I put 200 into Balanced", f"I put {M} into Balanced"),
    ("200 into Monzo", f"{M} into Monzo"),
    ("paid 1,450 on the mortgage", f"paid {M} on the mortgage"),
    ("Spent 89.99 at Tesco, saved 2,000.50", f"Spent {M} at Tesco, saved {M}"),
    ("a balance of 5,000", f"a balance of {M}"),
    (
        "Valued at 1.1 crore, bought for 65 lakh, rented at 18k a month",
        f"Valued at {M}, bought for {M}, rented at {M} a month",
    ),
    ("5 lakh at 7.1% for 3 years", f"{M} at 7.1% for 3 years"),
    ("200 pounds, 500 rupees and 5000.00 GBP", f"{M} pounds, {M} rupees and {M} GBP"),
    ("Rs. 500 and INR 1,200 and Rs 90", f"Rs. {M} and INR {M} and Rs {M}"),
    ("₹ 5 lakh and £200", f"₹{M} and £{M}"),
    ("6,437.512 units in their CAMS folio", f"{M} units in their CAMS folio"),
    ("My 120 Infosys shares in Zerodha", f"My {M} Infosys shares in Zerodha"),
    ("I bought 20000 rs of Balanced today", f"I bought {M} rs of Balanced today"),
    ("I paid in 20000 rs into Balanced", f"I paid in {M} rs into Balanced"),
    ("buy 1,450 of Infosys", f"buy {M} of Infosys"),
    ("Rs. 20000 and 500 Rs", f"Rs. {M} and {M} Rs"),
    ("5000 in Monzo savings", f"{M} in Monzo savings"),
]
THE_WEB_LEAVES = [
    "I have 2 holdings at Monzo",
    "on the 20th",
    "in 2026",
    "my ISA at Vanguard",
    "Vanguard FTSE Global All Cap 100",
    "Nifty 50 index fund",
    "remind me at 09:30",
    "added 2 holdings",
    "put 3 years on it",
    "paid on 10/12",
    "paid 1/3 of the loan",
    "5% a year for 3 years",
    "Fixed Deposit 4yrs @7.75% · SBI",
    "Term Deposit 5 yr (7.35%) · Post Office",
    "paid 3 Dec",
    "saved 22 Oct",
    "paid 3rd of the month",
    "send 2 reminders",
    "MA-372 into review",
    "added 2 holdings in Monzo",
]
STRICTER = [
    ("5 shares \u00d7 ₹297.21", f"{M} shares \u00d7 ₹{M}"),
    ("0.4983 shares \u00d7 £1,027.40, the price at the close.", f"{M} shares \u00d7 £{M}, the price at the close."),
    ("sold for 415000 or so", f"sold for {M} or so"),
    ("about 4,15,000 when it closed", f"about {M} when it closed"),
    ("500/- a month", f"{M}/- a month"),
    ("rent of 45 thousand, or 4.5L a year", f"rent of {M}, or {M} a year"),
    ("5\u00a0lakh, £\u00a0200", f"{M}, £{M}"),  # a space that does not break is a space
    ("1234 5678 0001", f"{M} {M} {M}"),
]
OURS_STAY = [
    "£1 = ₹110.18 (ECB, Thu 24 Dec)",
    "1 record overdue · 29 in India · 3 in the UK",
    "42.0% · 12 records",
    "3318.6% of what went in",
    "1,234 days, and 2,500 records",
    "1,076 of its 1,827 days are gone. 751 to go.",
    "267 of its 1,826 days are gone. 1,559 to go.",
    "Worked out by MyPaisa\u2019s engine, not by the AI. A year is 365.25 days.",
    "2 mature this month · 9 in 2027",
    "Locked until Sat 10 Mar 2029 · India",
    "Opens at 57",
    "Total put in",
    "",
]


@pytest.mark.parametrize(("words", "seen"), [*THE_WEBS, *STRICTER])
def test_ma396_an_amount_in_words_is_masked_and_a_screen_reader_hears_hidden(words: str, seen: str) -> None:
    assert mask_words(words) == seen
    heard = seen
    for sign in "£₹$€":
        heard = heard.replace(f"{sign}{M}", "hidden")
    assert hide_words(words) == heard.replace(M, "hidden")


@pytest.mark.parametrize("words", [*THE_WEB_LEAVES, *OURS_STAY])
def test_ma396_words_that_hold_no_amount_stay(words: str) -> None:
    assert mask_words(words) == words
    assert hide_words(words) == words


def test_ma396_a_days_rate_stays_and_an_amount_beside_it_does_not() -> None:
    said = "£46 a month at today\u2019s rate, £1 = ₹110.18, on ₹5,00,000"
    assert mask_words(said) == f"£{M} a month at today\u2019s rate, £1 = ₹110.18, on ₹{M}"


def test_ma489_days_to_go_stay_only_after_the_days_that_are_gone() -> None:
    """An amount somebody typed may have so much to go too."""
    assert mask_words("1,50,000 to go") == f"{M} to go"
    assert mask_words("£1,559 of its 1,826 days are gone. £1,559 to go.") == (
        f"£{M} of its 1,826 days are gone. £{M} to go."
    )


@pytest.mark.parametrize(("words", "seen"), [*THE_WEBS, *STRICTER])
def test_ma396_masking_twice_changes_nothing_more(words: str, seen: str) -> None:
    assert mask_words(mask_words(words)) == seen


def test_ma396_a_name_keeps_its_numbers_and_never_an_amount_with_its_sign() -> None:
    for name in ("Nifty 500 index fund", "Bond 2040 5000 series", "Fixed Deposit 444 days @6.7% · BOI", "120 shares"):
        assert mask_name(name) == name
    assert mask_name("Deposit of ₹5,00,000 · SBI") == f"Deposit of ₹{M} · SBI"
