"""What the seed refuses, and why (MA-110). No message holds a figure, a name or anything else read from the file: a
fault names where it is (a record's id and a key, or a key path) and what is wrong."""

from collections.abc import Sequence


class SeedFileError(ValueError):
    """The figure file cannot be written in full, so nothing is written. `faults` holds every fault found, each
    `<where>: <what>`."""

    def __init__(self, faults: Sequence[str]) -> None:
        self.faults = tuple(faults)
        super().__init__(f"the figure file is refused: {len(self.faults)} fault(s)")


class SeedConflictError(RuntimeError):
    """What is stored differs from what the file says. The seed never rewrites a stored item; the message names the
    item (a kind and version, a member's id, a record's id and the first event that differs)."""


class SeedVerifyError(RuntimeError):
    """After writing, a record's view does not hold the file's figure on the file's date, or its status."""

    def __init__(self, record_ids: Sequence[str]) -> None:
        self.record_ids = tuple(record_ids)
        super().__init__(f"{len(self.record_ids)} record(s) do not hold the file's figure: {', '.join(record_ids)}")


class SeedRefusedError(RuntimeError):
    """A guard refused the run: the target, the environment, the endpoint, the table or the file, before anything was
    read or written (`guards.py`); or a dev client that would not reach AWS's own DynamoDB in us-east-1, before the
    table was read or anything written (`wiring.connect`)."""


class NoTableError(RuntimeError):
    """The target's table is not there."""


class UnreachableError(RuntimeError):
    """The target's DynamoDB did not answer (a closed or unreachable endpoint, a timeout), or the client had no
    credentials to ask it with (R1-a5): named, with what to do, never a botocore traceback."""
