"""A record with one figure: cash, a savings account, and anything with nothing more to draw (MA-489)."""

from mypaisa_agent.wealth.pictures.common import Made, View


def one_slice(v: View) -> Made | None:
    del v
    return None
