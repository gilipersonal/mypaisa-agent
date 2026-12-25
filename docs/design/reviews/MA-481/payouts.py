"""MA-481: the made-up payouts every option draws, so the three can be compared. No name or figure is anyone's.

`CLOSE` is the hard case for a list: one bank, days shared, and amounts from tiny to large.
`SPREAD` is a household whose payouts come from different places over a year and a half, one of them a policy.
Today is Thu 24 Dec 2026. `so_far` is a payout and every one above it; `month` counts the months ahead on Home's line."""

from typing import NamedTuple


class Payout(NamedTuple):
    id: str
    name: str
    whose: str
    day: str
    gets: int
    so_far: int
    month: int
    days: int
    note: str = ""


CLOSE = (
    Payout("d1", "1 yr deposit · Lotus Bank, Park Road (…2041)", "Akash and Mani", "12 Mar 2027", 18, 18, 3, 78),
    Payout("d2", "1 yr deposit · Lotus Bank, Park Road (…2042)", "Akash and Mani", "12 Mar 2027", 25, 43, 3, 78),
    Payout("d3", "1 yr deposit · Lotus Bank, Lake View (…7310)", "Akash and Mani", "18 Mar 2027", 1360, 1403, 3, 84),
    Payout("d4", "1 yr deposit · Lotus Bank, Lake View (…7311)", "Akash and Mani", "19 Mar 2027", 6240, 7643, 3, 85),
    Payout("d5", "1 yr deposit · Lotus Bank, Lake View (…7312)", "Akash and Mani", "19 Mar 2027", 2450, 10093, 3, 85),
)
CLOSE_TOTAL, CLOSE_MORE = 10093, 3

SPREAD = (
    Payout("s1", "Fixed-rate saver · Northgate", "Akash", "14 Feb 2027", 5230, 5230, 2, 52),
    Payout("s2", "Reinvestment deposit · Lotus Bank", "Mashu", "3 Jun 2027", 3410, 8640, 6, 161),
    Payout("s3", "Fixed deposit · Willow and Harbour", "Akash and Mashu", "21 Sep 2027", 7880, 16520, 9, 271),
    Payout("s4", "Money-back policy · Banyan Life", "Mani", "9 Jan 2028", 2150, 18670, 13, 381, "sum assured"),
    Payout("s5", "Two-year bond · Northgate", "Mashu", "30 May 2028", 10640, 29310, 17, 523),
)
SPREAD_TOTAL, SPREAD_MORE = 29310, 0
