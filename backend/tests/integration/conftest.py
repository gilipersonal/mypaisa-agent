"""The integration tests refuse the owner's own database (MA-387): they make scratch tables on 127.0.0.1:8000, and
nothing of an agent's run touches his figures. The same test as stack.sh's `owner_up` and the backend gate's."""

import shutil
import subprocess

import pytest

OWNER_VOLUME = "mypaisa-local-ddb-owner"


def owner_containers(listed: str) -> int:
    """How many containers `docker ps --format 'container {{.ID}}'` listed: counted, line by line."""
    return sum(1 for line in listed.splitlines() if line.startswith("container "))


def owner_database_up(docker: str) -> bool:
    """Whether a running container, of any compose project, mounts the owner's volume. A `docker ps` that fails is a
    failure here, never read as "not up"."""
    try:
        listed = subprocess.run(  # noqa: S603 - fixed arguments, no shell
            [docker, "ps", "--filter", f"volume={OWNER_VOLUME}", "--format", "container {{.ID}}"],
            capture_output=True,
            text=True,
            check=True,
            timeout=30,
        )
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as e:
        pytest.fail(f"docker ps failed, so the owner's database cannot be ruled out: {type(e).__name__}")
    return owner_containers(listed.stdout) > 0


@pytest.fixture(scope="session", autouse=True)
def not_the_owners_database() -> None:
    """Runs before any test here reaches :8000. With no docker installed at all (a runner whose DynamoDB Local is a
    service it cannot see), nothing here can be the owner's: the endpoint must still answer, or the table fixture
    fails."""
    docker = shutil.which("docker")
    if docker is None:
        return
    if owner_database_up(docker):
        pytest.fail(
            "the owner's own database is up: stop it (scripts/local/stack.sh down) and run these on household-v5's"
        )
