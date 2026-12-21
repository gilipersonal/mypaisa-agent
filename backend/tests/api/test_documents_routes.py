"""MA-148 (docs/backend/files-design.md §4): `POST /v1/documents/{document_id}/open` and the sheet's file rows, over
household-v5 as the seed writes it into the fakes, with a file kept through the same service the seed's keep uses.

Open takes `{"from": "sheet"}` or `{"from": "download"}` and answers 200 `{url, expiresAt, name, mime, size, sentBy,
sentAt, caption}` after the opening's audit row (`via: sheet` or `via: download`); a download's link is always an
attachment. A viewer is 403 `not_for_viewers`; a file the member may not open is 404 `file_not_found`, the same answer
as one never kept; with no file store 503 `files_unavailable`; no session 401, whichever `from`. It is a write: a wrong
Origin is 403, a body not JSON 415, and a body with another `from` or another field 422. `GET /v1/assets/{record_id}`
carries each file row's id, and lists only the files the reader may open. Every person and file here is made up."""

import asyncio
from dataclasses import replace
from datetime import datetime
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from mypaisa_agent.api.app import create_app
from mypaisa_agent.api.container import Container
from mypaisa_agent.core.config import Settings
from mypaisa_agent.domain.audit import AuditAction, OpenVia
from mypaisa_agent.domain.documents import DocumentLink
from mypaisa_agent.domain.records import EventSource
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.services.documents import DocumentService
from mypaisa_agent.services.records import RecordWriteService
from tests.fakes import CountingIds, FakeDocuments, FakeFiles, FakeStore
from tests.golden.seeded import asking, container, seeded, with_viewer
from tests.seedkit import PORTFOLIO

ORIGIN = "http://localhost:5173"
DEPOSIT = "sbi_fd"
type Response = Any  # starlette's TestClient answers httpx2's Response, which this project does not import
PNG = b"\x89PNG\r\n\x1a\n" + b"made-up pixels"
PDF = b"%PDF-1.7\nmade-up pages"


class World:
    def __init__(self, *, files: bool = True) -> None:
        self.store, self.clock = seeded()
        with_viewer(self.store)
        self.files = FakeFiles()
        base = container(self.store, self.clock)
        self.container: Container = replace(
            base, documents=FakeDocuments(self.store), files=self.files if files else None
        )
        settings = Settings(environment="local", version="0.0.0-test", web_origin=ORIGIN, session_cookie_secure=False)
        self.app: FastAPI = create_app(settings, self.container)

    def keep(self, content: bytes, sent_by: str, record_id: str = DEPOSIT) -> DocumentLink:
        c = self.container
        assert c.documents is not None
        writes = RecordWriteService(
            kinds=c.kinds, records=c.records, members=c.members, uow=c.uow, clock=c.clock, ids=CountingIds("id")
        )
        service = DocumentService(
            documents=c.documents, files=self.files, members=c.members, records=c.records, writes=writes, clock=c.clock
        )
        return asyncio.run(
            service.keep(
                SystemActor(portfolio_id=PORTFOLIO),
                record_id=record_id,
                content=content,
                name="slip.png" if content == PNG else "statement.pdf",
                sent_by=sent_by,
                via=EventSource.MIGRATION,
            )
        )


@pytest.fixture
def world() -> World:
    return World()


def opened(client: TestClient, document_id: str, how: str = "sheet") -> Response:
    return client.post(f"/v1/documents/{document_id}/open", json={"from": how}, headers={"Origin": ORIGIN})


def rows_of(client: TestClient, record_id: str = DEPOSIT) -> list[dict[str, object]]:
    sheet = client.get(f"/v1/assets/{record_id}").json()
    (files,) = [s for s in sheet["sections"] if s["kind"] == "files"]
    return files["rows"]


def audit_actions(store: FakeStore) -> list[AuditAction]:
    return [row.action for row in store.of(PORTFOLIO).audit]


def test_ma148_ac_open_answers_a_five_minute_link_after_its_audit_row(world: World) -> None:
    kept = world.keep(PNG, "akash")
    before = len(world.store.of(PORTFOLIO).audit)
    seen: list[int] = []
    world.files.before_link = lambda: seen.append(len(world.store.of(PORTFOLIO).audit))
    with asking(world.app, "akash") as client:
        answer = opened(client, kept.document_id)
    assert answer.status_code == 200, answer.text
    body = answer.json()
    assert set(body) == {"url", "expiresAt", "name", "mime", "size", "sentBy", "sentAt", "caption"}
    assert (body["name"], body["mime"]) == ("slip.png", "image/png")
    assert "for=300" in body["url"]
    assert answer.headers["cache-control"] == "no-store"
    assert seen == [before + 1]
    row = world.store.of(PORTFOLIO).audit[-1]
    assert (row.action, row.via, row.actor) == (AuditAction.OPEN, OpenVia.SHEET, "akash")


def test_ma148_ac_open_answers_the_viewers_fields_with_the_senders_display_name(world: World) -> None:
    kept = world.keep(PNG, "akash")
    shown = world.store.of(PORTFOLIO).members["akash"].display_name
    assert shown  # household-v5 names its members
    with asking(world.app, "akash") as client:
        body = opened(client, kept.document_id).json()
    document = world.store.of(PORTFOLIO).documents[kept.document_id]
    assert body["size"] == len(PNG)
    assert isinstance(body["size"], int)
    assert body["sentBy"] == shown
    assert datetime.fromisoformat(body["sentAt"]) == document.sent_at
    assert body["caption"] is None
    assert body["url"].endswith("&as=inline")


def test_ma148_ac_a_sender_with_no_display_name_is_named_by_their_member_id(world: World) -> None:
    household = world.store.of(PORTFOLIO)
    household.members["mashu"] = household.members["mashu"].model_copy(update={"display_name": None})
    kept = world.keep(PDF, "mashu")
    with asking(world.app, "akash") as client:
        body = opened(client, kept.document_id).json()
    assert body["sentBy"] == "mashu"


def test_ma148_ac_a_download_is_a_second_logged_opening_saved_as_an_attachment(world: World) -> None:
    kept = world.keep(PNG, "akash")
    with asking(world.app, "akash") as client:
        shown = opened(client, kept.document_id)
        saved = opened(client, kept.document_id, "download")
    assert (shown.status_code, saved.status_code) == (200, 200), saved.text
    assert shown.json()["url"].endswith("&as=inline")
    assert saved.json()["url"].endswith("&as=attachment")
    assert {k: v for k, v in saved.json().items() if k not in {"url", "expiresAt"}} == {
        k: v for k, v in shown.json().items() if k not in {"url", "expiresAt"}
    }
    rows = [r for r in world.store.of(PORTFOLIO).audit if r.action is AuditAction.OPEN]
    assert [(r.via, r.actor) for r in rows] == [(OpenVia.SHEET, "akash"), (OpenVia.DOWNLOAD, "akash")]
    assert all(saved.json()["url"] not in str(r.after) for r in rows)


def test_ma148_ac_a_download_keeps_every_refusal(world: World) -> None:
    kept = world.keep(PNG, "akash")
    with asking(world.app, "guest") as client:
        viewer = opened(client, kept.document_id, "download")
    with asking(world.app, "mashu") as client:
        other = opened(client, kept.document_id, "download")
        missing = opened(client, "0" * 32, "download")
    with TestClient(world.app, base_url="http://test") as client:
        nobody = opened(client, kept.document_id, "download")
    assert viewer.status_code == 403
    assert viewer.json()["type"] == "about:blank#not_for_viewers"
    assert other.status_code == missing.status_code == 404
    assert other.json() == missing.json()
    assert nobody.status_code == 401
    assert audit_actions(world.store).count(AuditAction.OPEN) == 0
    unstored = World(files=False)
    kept_there = unstored.keep(PNG, "akash")
    with asking(unstored.app, "akash") as client:
        answer = opened(client, kept_there.document_id, "download")
    assert answer.status_code == 503
    assert answer.json()["type"] == "about:blank#files_unavailable"


def test_ma148_ac_a_viewer_is_403(world: World) -> None:
    kept = world.keep(PNG, "akash")
    with asking(world.app, "guest") as client:
        answer = opened(client, kept.document_id)
    assert answer.status_code == 403
    assert answer.json()["type"] == "about:blank#not_for_viewers"


def test_ma148_ac_another_members_file_is_404_as_a_file_never_kept(world: World) -> None:
    kept = world.keep(PNG, "akash")
    with asking(world.app, "mashu") as client:
        other = opened(client, kept.document_id)
        missing = opened(client, "0" * 32)
    assert other.status_code == missing.status_code == 404
    assert other.json() == missing.json()
    assert other.json()["type"] == "about:blank#file_not_found"
    assert audit_actions(world.store).count(AuditAction.OPEN) == 0


def test_ma148_ac_a_member_opens_their_own_file(world: World) -> None:
    kept = world.keep(PDF, "mashu")
    with asking(world.app, "mashu") as client:
        answer = opened(client, kept.document_id)
    assert answer.status_code == 200
    assert answer.json()["mime"] == "application/pdf"


def test_ma148_ac_no_file_store_is_503() -> None:
    world = World(files=False)
    kept = world.keep(PNG, "akash")
    with asking(world.app, "akash") as client:
        answer = opened(client, kept.document_id)
    assert answer.status_code == 503
    assert answer.json()["type"] == "about:blank#files_unavailable"


def test_ma148_ac_no_document_store_is_503_too() -> None:
    store, clock = seeded()
    settings = Settings(environment="local", version="0.0.0-test", web_origin=ORIGIN, session_cookie_secure=False)
    app = create_app(settings, container(store, clock))
    with asking(app, "akash") as client:
        answer = opened(client, "0" * 32)
    assert answer.status_code == 503


def test_ma148_ac_no_session_is_401(world: World) -> None:
    with TestClient(world.app, base_url="http://test") as client:
        answer = opened(client, "0" * 32)
    assert answer.status_code == 401


def test_ma148_ac_open_is_a_write_with_its_origin_and_json_checks(world: World) -> None:
    kept = world.keep(PNG, "akash")
    path = f"/v1/documents/{kept.document_id}/open"
    with asking(world.app, "akash") as client:
        wrong = client.post(path, json={"from": "sheet"}, headers={"Origin": "https://elsewhere.example"})
        none = client.post(path, json={"from": "sheet"})
        text = client.post(path, content=b'{"from": "sheet"}', headers={"Origin": ORIGIN, "Content-Type": "text/plain"})
        other = client.post(path, json={"from": "audit"}, headers={"Origin": ORIGIN})
        extra = client.post(path, json={"from": "sheet", "as": "akash"}, headers={"Origin": ORIGIN})
        got = client.get(path)
    assert (wrong.status_code, none.status_code) == (403, 403)
    assert text.status_code == 415
    assert (other.status_code, extra.status_code) == (422, 422)
    assert got.status_code == 405
    assert audit_actions(world.store).count(AuditAction.OPEN) == 0


def test_ma148_ac_the_sheets_file_rows_carry_their_ids_and_only_the_readers_files(world: World) -> None:
    owners = world.keep(PNG, "akash")
    mashus = world.keep(PDF, "mashu")
    with asking(world.app, "akash") as client:
        rows = rows_of(client)
    assert {r["id"] for r in rows} == {owners.document_id, mashus.document_id}
    with asking(world.app, "mashu") as client:
        rows = rows_of(client)
    assert [r["id"] for r in rows] == [mashus.document_id]


def test_ma148_ac_with_no_file_a_rows_id_is_left_out(world: World) -> None:
    with asking(world.app, "akash") as client:
        sheet = client.get(f"/v1/assets/{DEPOSIT}").json()
    (files,) = [s for s in sheet["sections"] if s["kind"] == "files"]
    assert files == {
        "kind": "files",
        "aside": "none yet",
        "rows": [],
        "empty": "No files yet. A deposit receipt sent in the chat is kept with this record, and opens from here.",
    }
