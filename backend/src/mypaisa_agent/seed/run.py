"""Writing a plan into the household (MA-110): read first, write only what is missing, never rewrite, and check every
record after writing.

Everything goes through the one write service, as the system (`SystemActor`, `system:migration`), so every write leaves
its audit row. In order: the household's settings; the day's rates (MA-388); every kind version of the catalogue; the
members, in the file's order, each stamped by the write service with when it joined; then each record: missing, it is
registered (its opening) and its events appended from seq 2; present, its kind, owners, country, currency and liquidity,
and each stored event, must be the plan's, and only the events after the last stored one are appended. Anything stored
that differs from the plan is refused (`SeedConflictError`), naming the item, never rewritten. A stored member is
compared on what the file gives (`SEEDED_MEMBER`: id, role, sharing and name) and nothing else: its `joined_at`, which
the write service stamps, and what signing in adds later (a claim's link, a passkey's handle, a session epoch, a pause)
are not the seed's, so a member who has claimed their link is found, not a conflict (MA-401, MA-431); the stored rates
are the household's newest day, compared whole. So a seed stopped part way finishes on the next run, and a second run
writes nothing.

Each write carries an idempotency key the seed makes from what it writes (`seed:kind:<kind>:<version>`,
`seed:member:<id>`, `seed:household`, `seed:rates:<day>`, `seed:record:<id>`, `seed:event:<id>:<seq>`), so a second seed
racing this one cannot write anything twice: its write is a `DuplicateIdempotencyKeyError`, read again and counted as
found.

After writing, every record's view must hold the file's figure, dated F, at the planned status; any other is a
`SeedVerifyError` naming the records.

**The seed marker** (MA-417, docs/backend/auth-design.md §5.2, §6.4). The household's settings say what they were
seeded from, `seeded_from`: `household-v5` for the made-up household, `owner` for the owner's own figures. The command
(`cli.py`) always says which; the laptop's stub sign-in starts only on a table marked household-v5. A stored household
with another marker, or none (seeded before MA-417), is refused like any other difference, naming the reseed, so
household-v5 never lands in a database the owner's figures were written to, nor the reverse."""

from collections import Counter
from collections.abc import Mapping
from dataclasses import dataclass, field

from mypaisa_agent.core.errors import DuplicateIdempotencyKeyError
from mypaisa_agent.domain.household import HouseholdSettings, SeededFrom
from mypaisa_agent.domain.kinds import EventType, KindSpec
from mypaisa_agent.domain.members import Member
from mypaisa_agent.domain.records import Event, EventSource, Record
from mypaisa_agent.domain.system import SystemActor
from mypaisa_agent.repositories.records import (
    HouseholdRepository,
    KindRepository,
    MemberRepository,
    RatesRepository,
    RecordRepository,
)
from mypaisa_agent.seed.errors import SeedConflictError, SeedVerifyError
from mypaisa_agent.seed.plan import PlannedRecord, SeedPlan
from mypaisa_agent.services.records import RecordWriteService
from mypaisa_agent.wealth.valuation import opening_payload

KEY = "seed"
SEEDED_MEMBER = ("member_id", "role", "share_detail", "display_name")  # what the file gives a member
ATTEMPTS = 5  # reads of one record before a racing seed is taken to be stuck


def _seeded(member: Member) -> tuple[object, ...]:
    """A member as the file gives it: the fields in `SEEDED_MEMBER`, in order."""
    return tuple(getattr(member, name) for name in SEEDED_MEMBER)


class PlannedIds:
    """The write service's id source for the seed: a record's id is the file's (the parity checks and the stub's maps
    key by it), loaded with `expect` just before its `register`, and given out once."""

    def __init__(self) -> None:
        self._next: str | None = None

    def expect(self, record_id: str) -> None:
        self._next = record_id

    def new_id(self) -> str:
        if self._next is None:
            msg = "no record id was planned for this register"
            raise RuntimeError(msg)
        record_id, self._next = self._next, None
        return record_id


@dataclass
class SeedReport:
    """What one run wrote and found, by item kind (household, rates, kinds, members, records, events: every event, its
    opening included), what the file held that the seed left out, and how many records were checked after."""

    written: Counter[str] = field(default_factory=Counter[str])
    found: Counter[str] = field(default_factory=Counter[str])
    left_out: Mapping[str, int] = field(default_factory=dict[str, int])
    verified: int = 0


@dataclass(frozen=True, slots=True)
class SeedPorts:
    """The write service and the ports the seed reads, built by `wiring.connect` (or a test's fakes)."""

    service: RecordWriteService
    kinds: KindRepository
    members: MemberRepository
    records: RecordRepository
    household: HouseholdRepository
    rates: RatesRepository
    ids: PlannedIds


async def seed(plan: SeedPlan, ports: SeedPorts, *, seeded_from: SeededFrom | None = None) -> SeedReport:
    """Write what of `plan` is missing, then check every record; the report says what was written and found. With
    `seeded_from`, the household's settings carry that marker (MA-417): the command always gives it."""
    run = _Run(plan, ports, seeded_from)
    await run.household()
    await run.rates()
    await run.kinds()
    await run.members()
    for planned in plan.records:
        await run.record(planned)
    await run.verify()
    return run.report


class _Run:
    def __init__(self, plan: SeedPlan, ports: SeedPorts, seeded_from: SeededFrom | None) -> None:
        self.plan = plan
        self.ports = ports
        self.settings = (
            plan.household if seeded_from is None else plan.household.model_copy(update={"seeded_from": seeded_from})
        )
        self.pid = plan.portfolio_id
        self.actor = SystemActor(portfolio_id=plan.portfolio_id)
        self.report = SeedReport(left_out=plan.left_out)
        self.specs = {(k.kind, k.version): k for k in plan.kinds}

    def _count(self, item: str, *, written: bool, n: int = 1) -> None:
        (self.report.written if written else self.report.found)[item] += n

    async def household(self) -> None:
        stored = await self.ports.household.get(self.pid)
        if stored is None:
            try:
                await self.ports.service.set_household(self.actor, self.settings, f"{KEY}:household")
            except DuplicateIdempotencyKeyError:
                stored = await self.ports.household.get(self.pid)
            else:
                self._count("household", written=True)
                return
        if stored != self.settings:
            raise SeedConflictError(self._differs(stored))
        self._count("household", written=False)

    def _differs(self, stored: HouseholdSettings | None) -> str:
        """What differs in a stored household: its marker first (MA-417), then its settings."""
        want = self.settings.seeded_from
        have = None if stored is None else stored.seeded_from
        if want is not None and have != want:
            if have is None:
                return (
                    f"the household carries no seed marker (seeded before MA-417), and this run marks it {want}: "
                    "reseed it (stack.sh reset, stack.sh up, then stack.sh seed)"
                )
            return f"the household was seeded from {have}, not {want}: its database is not this file's"
        return "the household's settings differ from the file's"

    async def rates(self) -> None:
        """The day's rates, written once; the household's newest stored day must be the plan's, whole (MA-388)."""
        stored = await self.ports.rates.latest(self.pid)
        if stored is None:
            key = f"{KEY}:rates:{self.plan.rates.day.isoformat()}"
            try:
                await self.ports.service.set_rates(self.actor, self.plan.rates, key)
            except DuplicateIdempotencyKeyError:
                stored = await self.ports.rates.latest(self.pid)
            else:
                self._count("rates", written=True)
                return
        if stored != self.plan.rates:
            msg = "the household's rates differ from the file's fx"
            raise SeedConflictError(msg)
        self._count("rates", written=False)

    async def kinds(self) -> None:
        for spec in self.plan.kinds:
            stored = await self.ports.kinds.get(self.pid, spec.kind, spec.version)
            if stored is None:
                try:
                    await self.ports.service.define_kind(self.actor, spec, f"{KEY}:kind:{spec.kind}:{spec.version}")
                except DuplicateIdempotencyKeyError:
                    stored = await self.ports.kinds.get(self.pid, spec.kind, spec.version)
                else:
                    self._count("kinds", written=True)
                    continue
            if stored != spec:
                msg = f"kind {spec.kind} version {spec.version} is stored differently from the catalogue's"
                raise SeedConflictError(msg)
            self._count("kinds", written=False)

    async def members(self) -> None:
        for member in self.plan.members:
            stored = await self.ports.members.get(self.pid, member.member_id)
            if stored is None:
                try:
                    await self.ports.service.add_member(self.actor, member, f"{KEY}:member:{member.member_id}")
                except DuplicateIdempotencyKeyError:
                    stored = await self.ports.members.get(self.pid, member.member_id)
                else:
                    self._count("members", written=True)
                    continue
            if stored is None or _seeded(stored) != _seeded(member):
                msg = f"member {member.member_id} is stored differently from the file's"
                raise SeedConflictError(msg)
            self._count("members", written=False)

    async def record(self, planned: PlannedRecord) -> None:
        """Register the record if it is missing, then append its events from the first one not stored. Each pass reads
        the record afresh, so a write a racing seed made first is read, checked and counted as found."""
        rid, n = planned.record_id, planned.event_count
        registered, appended = False, 0
        for _ in range(ATTEMPTS):
            stored = await self.ports.records.get(self.pid, rid)
            if stored is None:
                self.ports.ids.expect(rid)
                try:
                    await self.ports.service.register(self.actor, planned.draft, f"{KEY}:record:{rid}")
                except DuplicateIdempotencyKeyError:
                    continue
                registered, have = True, 1
            else:
                have = await self._stored(planned, stored)
            written, done = await self._append(planned, have)
            appended += written
            if done:
                break
        else:
            msg = f"record {rid}: another seed kept writing it; run the seed again"
            raise SeedConflictError(msg)
        self._count("records", written=registered)
        self._count("events", written=True, n=appended + (1 if registered else 0))
        self._count("events", written=False, n=n - appended - (1 if registered else 0))

    async def _append(self, planned: PlannedRecord, have: int) -> tuple[int, bool]:
        """Append events `have + 1` to the last: how many this call wrote, and whether it reached the last. A
        duplicate stops it, so the record is read again."""
        written = 0
        for seq in range(have + 1, planned.event_count + 1):
            draft = planned.events[seq - 2]
            key = f"{KEY}:event:{planned.record_id}:{seq}"
            try:
                await self.ports.service.append_event(self.actor, planned.record_id, draft, seq - 1, key)
            except DuplicateIdempotencyKeyError:
                return written, False
            written += 1
        return written, True

    async def _stored(self, planned: PlannedRecord, stored: Record) -> int:
        """How many of the plan's events are stored: the record and each stored event must be the plan's."""
        rid, draft = planned.record_id, planned.draft
        spec = self._spec(draft.kind, draft.kind_version)
        wanted = {
            "kind": (stored.kind, draft.kind),
            "kind_version": (stored.kind_version, spec.version),
            "owners": (stored.owners, draft.resolved_owners()),
            "country": (stored.country, draft.country),
            "ccy": (stored.ccy, draft.ccy),
            "liquidity": (stored.liquidity, draft.liquidity or spec.grouping.liquidity),
        }
        for name, (have, want) in wanted.items():
            if have != want:
                msg = f"record {rid}: its {name} is stored differently from the file's"
                raise SeedConflictError(msg)
        events = await self.ports.records.events(self.pid, rid)
        if len(events) > planned.event_count:
            msg = f"record {rid}: it holds more events than the file gives it"
            raise SeedConflictError(msg)
        for event in events:
            if not self._as_planned(planned, spec, event):
                msg = f"record {rid}: event {event.seq} differs from the file's"
                raise SeedConflictError(msg)
        return len(events)

    def _spec(self, kind: str, version: int | None) -> KindSpec:
        spec = self.specs.get((kind, version or 0))
        if spec is None:  # the plan names only the catalogue's kinds at their newest versions
            msg = f"the plan names a kind the catalogue does not hold: {kind}"
            raise RuntimeError(msg)
        return spec

    @staticmethod
    def _as_planned(planned: PlannedRecord, spec: KindSpec, event: Event) -> bool:
        """The stored event is the plan's at its seq: its type, its day, its payload, and written as migration."""
        if event.source is not EventSource.MIGRATION:
            return False
        if event.seq == 1:
            opening = planned.draft.opening
            payload = opening_payload(spec, planned.draft.attrs, opening.value, planned.draft.ccy)
            return (event.type, event.effective_date, event.payload) == (
                EventType.OPENING,
                opening.effective_date,
                payload,
            )
        want = planned.events[event.seq - 2]
        return (event.type, event.effective_date, event.payload) == (want.type, want.effective_date, want.payload)

    async def verify(self) -> None:
        """Every record's view holds the file's figure, dated F, at its planned status."""
        wrong: list[str] = []
        for planned in self.plan.records:
            state = await self.ports.records.state(self.pid, planned.record_id)
            if state is None or (state.value, state.as_of, state.status) != (
                planned.figure,
                planned.figure_on,
                planned.status,
            ):
                wrong.append(planned.record_id)
        if wrong:
            raise SeedVerifyError(wrong)
        self.report.verified = len(self.plan.records)
