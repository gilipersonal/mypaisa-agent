"""A policy, a PPF or a certificate, from today to its last day (MA-489; domain/pictures.py)."""

from mypaisa_agent.wealth.pictures.common import Made, View


def term(v: View) -> Made | None:
    del v
    return None
