"""Walking a question's pages as a member, for the paging tests on the fakes and on DynamoDB Local (MA-27): every page
of every question the query service answers, and what each page token tells when its first half is decoded."""

import base64
import json
from collections.abc import Awaitable, Callable
from datetime import date
from typing import cast

from mypaisa_agent.domain.kinds import EventType
from mypaisa_agent.domain.members import Principal
from mypaisa_agent.domain.records import Event
from mypaisa_agent.repositories.records import EventPage
from mypaisa_agent.services.record_queries import RecordQueryService

type Question = Callable[[int, str | None], Awaitable[EventPage]]

EVER = (date(2020, 1, 1), date(2026, 12, 2))
WALK_LIMIT = 100  # pages; a walk that has not ended by then is a token that goes round in circles


def questions(reads: RecordQueryService, who: Principal, members: tuple[str, ...]) -> dict[str, Question]:
    """Every question on the household's history that is filtered by who may see what, each asked for `who`."""

    def member_txns(member_id: str) -> Question:
        return lambda n, at: reads.member_transactions(who, member_id, *EVER, limit=n, cursor=at)

    def changes(member_id: str) -> Question:
        return lambda n, at: reads.changes_by(who, member_id, limit=n, cursor=at)

    asked: dict[str, Question] = {
        "household_transactions": lambda n, at: reads.household_transactions(who, *EVER, limit=n, cursor=at),
        "dividends": lambda n, at: reads.transactions_of_type(who, EventType.DIVIDEND, *EVER, limit=n, cursor=at),
        "fees": lambda n, at: reads.transactions_of_type(who, EventType.FEE, *EVER, limit=n, cursor=at),
    }
    for member_id in members:
        asked[f"member_transactions:{member_id}"] = member_txns(member_id)
        asked[f"changes_by:{member_id}"] = changes(member_id)
    return asked


async def walk(question: Question, limit: int = 1) -> list[EventPage]:
    """Every page of `question`, from the first, following each page's token until it has none."""
    pages: list[EventPage] = []
    cursor: str | None = None
    for _ in range(WALK_LIMIT):
        page = await question(limit, cursor)
        pages.append(page)
        if page.cursor is None:
            return pages
        cursor = page.cursor
    msg = f"the walk did not end within {WALK_LIMIT} pages"
    raise AssertionError(msg)


def events_of(pages: list[EventPage]) -> list[Event]:
    return [e for page in pages for e in page.events]


def token_words(token: str) -> set[str]:
    """Every word in the key a token's first half holds: its JSON decoded, each string split on the key separator."""
    body = token.split(".", 1)[0]
    loaded = cast("dict[str, dict[str, str]]", json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4))))
    return {word for attr in loaded.values() for text in attr.values() for word in text.split("#")}
