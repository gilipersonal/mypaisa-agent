"""The integration tests' own guard (conftest.py) reads `docker ps` as stack.sh and the gate do (MA-387): a listed
container is the owner's database up, an empty list is not, and a `docker ps` that fails fails the run."""

from pathlib import Path

import pytest

from tests.integration.conftest import OWNER_VOLUME, owner_containers, owner_database_up


def fake_docker(tmp_path: Path, body: str) -> str:
    path = tmp_path / "docker"
    path.write_text(f'#!/bin/sh\nprintf "%s\\n" "$*" > "{tmp_path}/args"\n{body}\n', encoding="utf-8")
    path.chmod(0o755)
    return str(path)


def test_a_listed_container_is_the_owners_database_up(tmp_path: Path) -> None:
    assert owner_database_up(fake_docker(tmp_path, 'echo "container 0123456789ab"'))
    assert (tmp_path / "args").read_text(encoding="utf-8").strip() == (
        f"ps --filter volume={OWNER_VOLUME} --format container {{{{.ID}}}}"
    )


def test_an_empty_list_is_not(tmp_path: Path) -> None:
    assert not owner_database_up(fake_docker(tmp_path, "exit 0"))


def test_a_failed_docker_ps_fails_the_run(tmp_path: Path) -> None:
    with pytest.raises(pytest.fail.Exception, match="docker ps failed"):
        owner_database_up(fake_docker(tmp_path, "echo 'Cannot connect' >&2; exit 1"))


def test_only_container_lines_are_counted() -> None:
    assert owner_containers("container a\ncontainer b\n") == 2
    assert owner_containers("WARNING: something\n\n") == 0
