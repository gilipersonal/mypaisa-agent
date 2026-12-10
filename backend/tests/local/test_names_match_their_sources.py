"""The local stack's buckets and queues are the ones their sources declare (MA-387): the buckets Terraform makes
(infra/modules/mypaisa/s3.tf) and the queues ElasticMQ declares (scripts/local/docker/elasticmq.conf). Each comparison
has a twin that plants a difference in a copy of the source's text and expects the comparison to refuse it."""

import re
from pathlib import Path

import pytest

from local import config

REPO = Path(__file__).resolve().parents[3]
S3_TF = REPO / "infra/modules/mypaisa/s3.tf"
ELASTICMQ_CONF = REPO / "scripts/local/docker/elasticmq.conf"


def without_comments(text: str) -> str:
    return re.sub(r"(?m)(#|//).*$", "", text)


def block_after(text: str, opening: str) -> str:
    """The body of the first block whose opening matches the pattern, up to its own closing brace."""
    found = re.search(opening, text)
    if found is None:
        message = f"no block matching {opening!r}"
        raise AssertionError(message)
    depth, start = 0, found.end() - 1
    for j in range(start, len(text)):
        depth += {"{": 1, "}": -1, "[": 1, "]": -1}.get(text[j], 0)
        if depth == 0:
            return text[start + 1 : j]
    message = f"the block matching {opening!r} never closes"
    raise AssertionError(message)


def bucket_parts(s3_tf: str) -> set[str]:
    """The bucket names' parts in s3.tf's `buckets = toset([...])`."""
    parts = set(re.findall(r'"([^"]+)"', block_after(without_comments(s3_tf), r"buckets\s*=\s*toset\(\s*\[")))
    if not parts:
        message = "s3.tf names no buckets"
        raise AssertionError(message)
    return parts


def assert_buckets_match(s3_tf: str) -> None:
    parts = bucket_parts(s3_tf)
    local = {bucket.removeprefix("mypaisa-local-") for bucket in config.BUCKETS}
    if parts != local:
        message = f"s3.tf's buckets {sorted(parts)}, the local stack's {sorted(local)}"
        raise AssertionError(message)


def queues(conf: str) -> dict[str, str | None]:
    """Each queue elasticmq.conf declares, with the dead-letter queue it names (None for one that names none)."""
    body = block_after(without_comments(conf), r"(?m)^queues\s*\{")
    declared: dict[str, str | None] = {}
    j = 0
    while j < len(body):
        head = re.compile(r'\s*"([^"]+)"\s*\{').match(body, j)
        if head is None:
            if body[j:].strip():
                message = (
                    f"elasticmq.conf's queues block holds something that is not a queue: {body[j:].strip()[:40]!r}"
                )
                raise AssertionError(message)
            break
        own = block_after(body[head.start() :], r'"[^"]+"\s*\{')
        dead = re.search(r'deadLettersQueue\s*\{[^}]*name\s*=\s*"([^"]+)"', own)
        declared[head[1]] = dead[1] if dead else None
        j = head.end() + len(own) + 1  # past the queue's own closing brace
    if not declared:
        message = "elasticmq.conf declares no queues"
        raise AssertionError(message)
    return declared


def assert_queues_match(conf: str) -> None:
    declared = queues(conf)
    if set(declared) != set(config.QUEUES):
        message = f"elasticmq.conf's queues {sorted(declared)}, the local stack's {sorted(config.QUEUES)}"
        raise AssertionError(message)
    named = {queue: dead for queue, dead in declared.items() if dead is not None}
    if named != config.DEAD_LETTER_QUEUES:
        message = f"elasticmq.conf's dead-letter queues {named}, the local stack's {config.DEAD_LETTER_QUEUES}"
        raise AssertionError(message)


def test_the_local_buckets_are_terraforms() -> None:
    assert_buckets_match(S3_TF.read_text(encoding="utf-8"))
    assert config.BUCKET in config.BUCKETS


@pytest.mark.parametrize(
    ("pattern", "replacement", "refusal"),
    [
        (r'"exports",', '"export",', "s3.tf's buckets"),
        (r'"site",', '"site",\n    "backups",', "s3.tf's buckets"),
        (r'\s*"imports",[^\n]*', "", "s3.tf's buckets"),
        (r"buckets\s*=\s*toset", "bucket_names = toset", "no block matching"),
    ],
    ids=["renamed", "added", "removed", "list-gone"],
)
def test_a_changed_bucket_list_is_refused(pattern: str, replacement: str, refusal: str) -> None:
    text = S3_TF.read_text(encoding="utf-8")
    changed = re.sub(pattern, replacement, text, count=1)
    assert changed != text, "the mutation must land, or this test proves nothing"
    with pytest.raises(AssertionError, match=refusal):
        assert_buckets_match(changed)


def test_the_local_queues_are_elasticmqs() -> None:
    assert_queues_match(ELASTICMQ_CONF.read_text(encoding="utf-8"))


@pytest.mark.parametrize(
    ("pattern", "replacement", "refusal"),
    [
        (r'"mypaisa-local-work"\s*\{', '"mypaisa-local-jobs" {', "elasticmq.conf's queues"),
        (r'"mypaisa-local-work-dlq"\s*\{\s*\}', "", "elasticmq.conf's queues"),
        (
            r'(deadLettersQueue\s*\{\s*name\s*=\s*)"mypaisa-local-outbox-dlq\.fifo"',
            r'\1"mypaisa-local-updates-dlq.fifo"',
            "dead-letter queues",
        ),
        (r'(?s)("mypaisa-local-work"\s*\{).*?\n  \}', r"\1 }", "dead-letter queues"),
        (r"(?m)^queues\s*\{", "queue_list {", "no block matching"),
    ],
    ids=["renamed", "dlq-removed", "dlq-swapped", "dlq-dropped", "block-gone"],
)
def test_a_changed_queue_list_is_refused(pattern: str, replacement: str, refusal: str) -> None:
    text = ELASTICMQ_CONF.read_text(encoding="utf-8")
    changed = re.sub(pattern, replacement, text, count=1)
    assert changed != text, "the mutation must land, or this test proves nothing"
    with pytest.raises(AssertionError, match=refusal):
        assert_queues_match(changed)
