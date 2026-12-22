"""A record's whole history, opened in place (MA-464, Arun's pick 1a of 22 Dec 2026; board Web v4 · History and
files): one list, newest first, under its calendar years, each row with its mark (`wealth/sources.py`). The pop-up
scrolls; nothing is cut into pages, and nothing here leads to Activity, which is the log alone. No amount is in a
string. Pure."""

from collections.abc import Callable, Sequence

from mypaisa_agent.domain.asset_sheet import History, HistoryFrom, HistoryRow, HistoryYear
from mypaisa_agent.domain.assets import Bit


def history_years(
    rows: Sequence[HistoryRow], said: Callable[[Sequence[HistoryRow]], tuple[Bit, ...]]
) -> tuple[HistoryYear, ...]:
    """The rows, newest first, under the years their days fall in. `said` is what a year came to."""
    held: dict[str, list[HistoryRow]] = {}
    for row in rows:
        held.setdefault(row.on[-4:], []).append(row)
    return tuple(HistoryYear(label=y, said=said(of), rows=tuple(of)) for y, of in held.items())


def history_of_rows(  # noqa: PLR0913 - the pop-up's own parts, keyword-only
    rows: Sequence[HistoryRow],
    *,
    open_label: str,
    title: str,
    sub: tuple[Bit, ...],
    said: Callable[[Sequence[HistoryRow]], tuple[Bit, ...]],
    worked: HistoryFrom | None = None,
    foot: tuple[Bit, ...] = (),
) -> History | None:
    """The pop-up, and the button that opens it; None with no row to show."""
    if not rows:
        return None
    return History(
        open=open_label,
        title=title,
        sub=sub,
        years=history_years(rows, said),
        worked=worked,
        foot=foot,
    )
