"""The local app's guards inside and outside compose.yaml's api container (MA-387)."""

from pathlib import Path

import pytest

from local import config


@pytest.fixture
def docker(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Inside the container: the flag set and Docker's marker file present."""
    marker = tmp_path / ".dockerenv"
    marker.touch()
    monkeypatch.setattr(config, "DOCKERENV", marker)
    monkeypatch.setenv("MYPAISA_LOCAL_DOCKER", "1")


@pytest.fixture
def outside(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """On the laptop: no flag, and Docker's marker pinned to a path that is not there, whatever this machine holds."""
    monkeypatch.setattr(config, "DOCKERENV", tmp_path / "absent")
    monkeypatch.delenv("MYPAISA_LOCAL_DOCKER", raising=False)


def test_the_flag_alone_is_not_docker(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    from local import run  # noqa: PLC0415 - run.py parses no arguments on import

    monkeypatch.setattr(config, "DOCKERENV", tmp_path / "absent")
    monkeypatch.setenv("MYPAISA_LOCAL_DOCKER", "1")
    assert not config.in_docker()
    assert not config.peer_allowed("192.168.65.1")
    with pytest.raises(ValueError, match="only to this machine"):
        config.require_loopback("http://ddb:8000")
    with pytest.raises(SystemExit, match=r"only inside compose\.yaml"):
        run.run_in_docker("scripted", 8787)


def test_the_marker_alone_is_not_docker(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    from local import run  # noqa: PLC0415 - run.py parses no arguments on import

    marker = tmp_path / ".dockerenv"
    marker.touch()
    monkeypatch.setattr(config, "DOCKERENV", marker)
    monkeypatch.delenv("MYPAISA_LOCAL_DOCKER", raising=False)
    assert not config.in_docker()
    assert not config.peer_allowed("192.168.65.1")
    with pytest.raises(ValueError, match="only to this machine"):
        config.require_loopback("http://ddb:8000")
    with pytest.raises(SystemExit, match=r"only inside compose\.yaml"):
        run.run_in_docker("scripted", 8787)


@pytest.mark.usefixtures("outside")
def test_outside_docker_the_stand_ins_names_are_refused() -> None:
    assert not config.in_docker()
    with pytest.raises(ValueError, match="only to this machine"):
        config.require_loopback("http://ddb:8000")


@pytest.mark.usefixtures("docker")
def test_inside_docker_only_the_stand_ins_names_are_allowed() -> None:
    for host in sorted(config.DOCKER_HOSTS):
        assert config.require_loopback(f"http://{host}:1") == f"http://{host}:1"
    for endpoint in ("http://dynamodb.us-east-1.amazonaws.com", "http://ddb.example.com:8000", "http://10.0.0.5:8000"):
        with pytest.raises(ValueError, match="only to this machine"):
            config.require_loopback(endpoint)


@pytest.mark.usefixtures("outside")
def test_the_bridge_may_call_the_app_only_inside_docker(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    assert not config.peer_allowed("192.168.65.1")
    marker = tmp_path / ".dockerenv"
    marker.touch()
    monkeypatch.setattr(config, "DOCKERENV", marker)
    monkeypatch.setenv("MYPAISA_LOCAL_DOCKER", "1")
    assert config.peer_allowed("192.168.65.1")
    assert config.peer_allowed("127.0.0.1")
    assert not config.peer_allowed("8.8.8.8")
    assert not config.peer_allowed(None)


@pytest.mark.usefixtures("outside")
def test_docker_mode_refuses_to_start_outside_the_container() -> None:
    from local import run  # noqa: PLC0415 - run.py parses no arguments on import

    with pytest.raises(SystemExit, match=r"only inside compose\.yaml"):
        run.run_in_docker("scripted", 8787)
