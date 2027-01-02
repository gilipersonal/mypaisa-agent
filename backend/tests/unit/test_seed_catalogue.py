"""MA-110: the kinds are data (`seed/kinds.json`), never code. Checked against household-v5's own files: the schema's
kind lists, the file's growth classes and every record in it, and the web stub's rules (its `kindOf` and the fields its
`record-correct.ts` corrects in place)."""

import json
from collections import Counter, defaultdict
from typing import cast

import pytest

from mypaisa_agent.domain.kinds import (
    EventType,
    FieldSpec,
    FieldType,
    GrowthMethod,
    KindSpec,
    Liquidity,
    Side,
    ValuationMethod,
)
from mypaisa_agent.seed.catalogue import CatalogueError, load_catalogue, newest, parse_catalogue
from mypaisa_agent.seed.plan import ASSET_KEYS, DEBT_KEYS
from mypaisa_agent.wealth.valuation import check_kind, check_upgrade
from tests.seedkit import Json, plan_of, schema_lists, v5

# The web stub's `kindOf` (web/src/lib/stub/home-charts.ts, MA-383), ported: the class a record's asset sits in.
PROPERTY = frozenset({"property", "property_under_construction"})
DEPOSITS = frozenset({"fixed_deposit", "rent_deposit", "fixed_saver", "recurring_deposit", "kvp", "mis", "ppf"})
CASH = frozenset({"cash", "savings_account", "current_account"})
# The fields the stub corrects in place (record-correct.ts FIELDS, less the figure), as the kinds name them; and since
# MA-452 a record's key details, Read from (`details_from`) included: the system sets it when a document is
# read, and the sheet draws no pencil on it; with the end and purchase days they show.
CORRECTED_IN_PLACE = frozenset(
    {
        "principal",
        "rate",
        "opened",
        "units_held",
        "bought_for",
        "account_number",
        "held_with",
        "scheme",
        "holders",
        "nominee",
        "details_from",
        "maturity_date",
        "bought_on",
        "ends",
    }
)
# MA-459: what an investment account corrects in place beside those: the total put in, and its parts, which only the
# chat replaces (the correction route never takes `inside`).
ACCOUNT_CORRECTED = frozenset({"invested", "inside"})
ACCOUNT = "investment_account"
# MA-452: the key details' fields every kind's newest version adds, a debt's without the Nominee.
KEY_DETAILS = ("account_number", "held_with", "scheme", "holders", "nominee", "details_from")
# MA-452: the days the key details show that an admin corrects in place from that version on.
KEY_DAYS = frozenset({"maturity_date", "bought_on", "ends"})
# MA-503: what a home is, which a property's newest version alone adds.
FORM = "form"
# The kinds that grow by their valuations, which keep one undated earlier value at version 3 (MA-217, Arun's Q1 b).
VALUED = frozenset({"workplace_pension", "nps", "property", "property_under_construction"})
# MA-471: the pensions, whose newest version is backdated and holds what a provider's app or statement says.
PENSIONS = frozenset({"workplace_pension", "nps", "sipp"})
PENSION_FIELDS = (
    FieldSpec(name="employer", type=FieldType.TEXT, editable=True),
    FieldSpec(name="fund", type=FieldType.TEXT, editable=True),
    FieldSpec(name="charge_pct", type=FieldType.RATE),
    FieldSpec(name="projected_income", type=FieldType.MONEY),
    FieldSpec(name="income_year", type=FieldType.MONEY),
    FieldSpec(name="lump_sum", type=FieldType.MONEY),
)
# MA-474: what a provider also gives, each corrected in place, so a pension already on record can be told them.
FORECAST_FIELDS = (
    FieldSpec(name="started", type=FieldType.DATE, editable=True),
    FieldSpec(name="last_paid", type=FieldType.MONEY, editable=True),
    FieldSpec(name="forecast_age", type=FieldType.INT, editable=True),
    FieldSpec(name="forecast_pot", type=FieldType.MONEY, editable=True),
    FieldSpec(name="forecast_income", type=FieldType.MONEY, editable=True),
)


def kind_of(asset: Json) -> str:
    if asset["kind"] in PROPERTY:
        return "property"
    if "unlocks_at" in asset:
        return "pensions"
    if asset["kind"] in DEPOSITS or asset.get("matures"):
        return "deposits"
    if asset["kind"] in CASH:
        return "cash"
    return "investments"


@pytest.fixture(scope="module")
def everything() -> tuple[KindSpec, ...]:
    return load_catalogue()


@pytest.fixture(scope="module")
def catalogue(everything: tuple[KindSpec, ...]) -> tuple[KindSpec, ...]:
    """household-v5's kinds: every one but the investment account, which no record of the figure set is (MA-459)."""
    return tuple(s for s in everything if s.kind != ACCOUNT)


@pytest.fixture(scope="module")
def before(catalogue: tuple[KindSpec, ...]) -> tuple[KindSpec, ...]:
    """The kinds as MA-459 left them: every version but the pensions' two newest (MA-471, MA-474) and a property's
    newest (MA-503)."""
    return tuple(s for s in catalogue if not s.backdated and s.field(FORM) is None)


def test_the_catalogue_is_exactly_household_v5s_26_kinds(
    catalogue: tuple[KindSpec, ...], before: tuple[KindSpec, ...]
) -> None:
    """MA-110 AC3: the kinds are data, exactly household-v5's: 26 kinds, each at version 1, each asset kind at
    version 2 as well (MA-388), the four valuation kinds at version 3 (MA-217), every kind one version more with
    its key details (MA-452): an asset kind at 3, a valuation kind at 4, a debt kind at 2; the three pensions two
    more (MA-471, MA-474); and a property one more (MA-503)."""
    assert {(s.kind, s.version) for s in catalogue} - {(s.kind, s.version) for s in before} == {
        ("workplace_pension", 5),
        ("nps", 5),
        ("sipp", 4),
        ("workplace_pension", 6),
        ("nps", 6),
        ("sipp", 5),
        ("property", 5),
    }
    asset_kinds, debt_kinds, _, _ = schema_lists()
    catalogue = before
    assert len({s.kind for s in catalogue}) == 26
    assert {s.kind for s in catalogue if s.side is Side.ASSET} == set(asset_kinds)
    assert {s.kind for s in catalogue if s.side is Side.DEBT} == set(debt_kinds)
    assert len(asset_kinds) + len(debt_kinds) == 26
    assert Counter(s.version for s in catalogue) == {1: 26, 2: 26, 3: len(asset_kinds), 4: len(VALUED)}
    assert {s.kind for s in catalogue if s.version == 2} == set(asset_kinds) | set(debt_kinds)
    assert {s.kind for s in catalogue if s.version == 3} == set(asset_kinds)
    assert {s.kind for s in catalogue if s.version == 4} == VALUED
    newest_of = newest(catalogue)
    assert {k: s.version for k, s in newest_of.items()} == {
        k: 4 if k in VALUED else 3 if k in asset_kinds else 2 for k in (*asset_kinds, *debt_kinds)
    }


def test_ma388_each_asset_kinds_version_2_is_version_1_with_an_optional_valued_day(
    catalogue: tuple[KindSpec, ...],
) -> None:
    """MA-388 (S4): version 2 of every asset kind adds `valued`, the day its figure was valued, a date that is neither
    required nor corrected in place; everything else is version 1's, which stays as it was written."""
    first = {s.kind: s for s in catalogue if s.version == 1}
    for spec in (s for s in catalogue if s.version == 2 and s.side is Side.ASSET):
        was = first[spec.kind]
        assert spec.model_copy(update={"version": 1, "fields": spec.fields[:-1]}) == was, spec.kind
        assert spec.fields[-1] == FieldSpec(name="valued", type=FieldType.DATE), spec.kind
        assert was.field("valued") is None, spec.kind


def test_ma217_each_valuation_kinds_version_3_is_version_2_with_its_one_undated_value_and_its_words(
    catalogue: tuple[KindSpec, ...],
) -> None:
    """MA-217 (Arun's Q1 b): version 3 of each kind that grows by its valuations adds `undated_value` (money) and
    `undated_note` (text), neither required nor corrected in place; version 2 stays as it was written."""
    second = {s.kind: s for s in catalogue if s.version == 2}
    for spec in (s for s in catalogue if s.version == 3 and s.kind in VALUED):
        was = second[spec.kind]
        assert spec.model_copy(update={"version": 2, "fields": spec.fields[:-2]}) == was, spec.kind
        assert spec.fields[-2:] == (
            FieldSpec(name="undated_value", type=FieldType.MONEY),
            FieldSpec(name="undated_note", type=FieldType.TEXT),
        ), spec.kind
        assert was.field("undated_value") is None, spec.kind
    valued = {GrowthMethod.VALUATION_XIRR, GrowthMethod.VALUATION_CAGR}
    assert {s.kind for s in catalogue if s.growth in valued} == VALUED


def test_ma471_ac1_a_pensions_next_version_is_the_one_before_with_what_its_provider_says(
    catalogue: tuple[KindSpec, ...], before: tuple[KindSpec, ...]
) -> None:
    """MA-471 AC1: a new version, never an edit to one already there: every field of the one before, then the six a
    provider's app or statement gives; its values and payments may be dated before the record was opened, and one
    entered wrong is put right by an amendment."""
    last = newest(before)
    now = {s.kind: s for s in catalogue if s.backdated and s.version == last[s.kind].version + 1}
    assert set(now) == PENSIONS
    for kind in PENSIONS:
        was, spec = last[kind], now[kind]
        assert spec.fields == (*was.fields, *PENSION_FIELDS), kind
        assert spec.backdated, kind
        assert set(spec.events) == {*was.events, EventType.AMENDMENT}, kind
        same = {"version": was.version, "fields": was.fields, "backdated": False, "events": was.events}
        assert spec.model_copy(update=same) == was, kind
        check_upgrade(was, spec)


def test_ma474_ac1_a_pensions_newest_version_adds_its_start_its_last_pay_in_and_its_forecast(
    catalogue: tuple[KindSpec, ...],
) -> None:
    """MA-474: a new version again, with every field, event and rule of the one before; the system moves a pension
    already on record to it, and it keeps all it holds."""
    by_version = {(s.kind, s.version): s for s in catalogue}
    now = newest(catalogue)
    assert {k for k, s in now.items() if s.field("started") is not None} == PENSIONS
    for kind in PENSIONS:
        spec = now[kind]
        was = by_version[kind, spec.version - 1]
        assert spec.fields == (*was.fields, *FORECAST_FIELDS), kind
        assert spec.model_copy(update={"version": was.version, "fields": was.fields}) == was, kind
        check_upgrade(was, spec)


def test_ma503_a_propertys_newest_version_is_the_one_before_with_what_a_home_is(
    catalogue: tuple[KindSpec, ...], before: tuple[KindSpec, ...]
) -> None:
    """MA-503: a new version, never an edit to the one there, so a property already on record can be moved to it and
    keeps all it holds; `form` is corrected in place, and no other kind has one."""
    was, spec = newest(before)["property"], newest(catalogue)["property"]
    assert (was.version, spec.version) == (4, 5)
    assert spec.fields == (*was.fields, FieldSpec(name=FORM, type=FieldType.TEXT, editable=True))
    assert spec.model_copy(update={"version": was.version, "fields": was.fields}) == was
    check_upgrade(was, spec)
    assert {(s.kind, s.version) for s in catalogue if s.field(FORM) is not None} == {("property", 5)}


def test_ma452_each_kinds_key_details_version_adds_them_and_corrects_the_days_they_show(
    before: tuple[KindSpec, ...],
) -> None:
    """MA-452: every kind's newest version but a pension's (MA-471) is the one before it with the key details' text
    fields after its own, each corrected in place, `details_from` included (the system sets it; Read from has no
    pencil), a debt's without `nominee` (Arun: "Leave Nominee off debts"); and the days the section shows (a maturity,
    a purchase, a loan's end day) corrected in place too. A BNPL's end is a month, which no correction in place takes
    yet, so it stays as it was."""
    by_version = {(s.kind, s.version): s for s in before}
    for spec in newest(before).values():
        was = by_version[(spec.kind, spec.version - 1)]
        names = KEY_DETAILS if spec.side is Side.ASSET else tuple(n for n in KEY_DETAILS if n != "nominee")
        added = spec.fields[len(was.fields) :]
        assert added == tuple(FieldSpec(name=n, type=FieldType.TEXT, editable=True) for n in names), spec.kind
        for first, after in zip(was.fields, spec.fields, strict=False):
            days = after.name in KEY_DAYS and after.type is FieldType.DATE
            assert after == first.model_copy(update={"editable": True} if days else {}), (spec.kind, after.name)
        assert all(was.field(n) is None for n in KEY_DETAILS), spec.kind
        assert spec.model_copy(update={"version": was.version, "fields": was.fields}) == was, spec.kind
    bnpl = newest(before)["bnpl"].field("ends")
    assert bnpl is not None
    assert not bnpl.editable


def test_ma459_the_investment_account_is_one_new_kind_and_every_other_is_as_it_was(
    everything: tuple[KindSpec, ...], catalogue: tuple[KindSpec, ...], before: tuple[KindSpec, ...]
) -> None:
    """MA-459 (investments-design §1.1, §10): one kind more, at version 1, an asset in Investments that takes its past
    payments and balances and their amendments. It and a pension's newest version (MA-471) alone are backdated and take
    an amendment: no other spec says a word of either."""
    (account,) = [s for s in everything if s.kind == ACCOUNT]
    assert (account.version, account.side, account.valuation, account.growth, account.backdated) == (
        1,
        Side.ASSET,
        ValuationMethod.LAST_FIGURE,
        GrowthMethod.XIRR_OR_DEFAULT,
        True,
    )
    assert (account.grouping.class_name, account.grouping.liquidity, account.grouping.country) == (
        "investments",
        Liquidity.LIQUID,
        None,
    )
    assert account.events == (
        EventType.OPENING,
        EventType.VALUATION,
        EventType.BALANCE_CHECKPOINT,
        EventType.CORRECTION,
        EventType.AMENDMENT,
        EventType.CONTRIBUTION,
        EventType.WITHDRAWAL,
        EventType.CLOSURE,
    )
    assert [(f.name, f.type, f.editable) for f in account.fields] == [
        ("name", FieldType.TEXT, False),
        ("account", FieldType.TEXT, False),
        ("value_note", FieldType.TEXT, False),
        ("joint_holders", FieldType.TEXT, False),
        ("estimate", FieldType.BOOL, False),
        ("estimate_basis", FieldType.TEXT, False),
        ("invested", FieldType.MONEY, True),
        ("inside", FieldType.INSIDE, True),
        ("opened", FieldType.DATE, True),
        ("valued", FieldType.DATE, False),
        *((name, FieldType.TEXT, True) for name in KEY_DETAILS),
    ]
    assert {s.kind for s in catalogue if s.accepts(EventType.AMENDMENT)} == PENSIONS
    for spec in before:
        assert "backdated" not in spec.model_dump(mode="json"), spec.kind  # so its write request's hash is unchanged
    assert account.model_dump(mode="json")["backdated"] is True


def test_every_kind_passes_check_kind_and_is_last_figure(everything: tuple[KindSpec, ...]) -> None:
    for spec in everything:
        check_kind(spec)
        assert spec.valuation is ValuationMethod.LAST_FIGURE, spec.kind
        assert [f.name for f in spec.fields if f.required] == ["name"], spec.kind


def test_each_kinds_growth_is_household_v5s_growth_policy(catalogue: tuple[KindSpec, ...]) -> None:
    classes = cast("dict[str, list[str]]", cast("Json", v5()["growth_policy"])["classes"])
    named = {kind: GrowthMethod(method) for method, kinds in classes.items() for kind in kinds}
    assert {s.kind: s.growth for s in catalogue if s.side is Side.ASSET} == named
    assert all(s.growth is GrowthMethod.NONE for s in catalogue if s.side is Side.DEBT)


def test_each_kinds_class_is_the_stubs_kind_of_for_every_v5_record(catalogue: tuple[KindSpec, ...]) -> None:
    by_kind = {s.kind: s for s in catalogue}
    seen: dict[str, set[str]] = defaultdict(set)
    for asset in cast("list[Json]", v5()["assets"]):
        kind = cast("str", asset["kind"])
        seen[kind].add(kind_of(asset))
        assert by_kind[kind].grouping.class_name == kind_of(asset), asset["id"]
    assert all(len(classes) == 1 for classes in seen.values()), "every record of a kind sits in one class"
    for debt in cast("list[Json]", v5()["debts"]):
        expected = "cards" if debt["kind"] == "credit_card" else "loans"
        assert by_kind[cast("str", debt["kind"])].grouping.class_name == expected


def test_the_editable_fields_are_exactly_what_the_stub_corrects_in_place(
    before: tuple[KindSpec, ...], everything: tuple[KindSpec, ...]
) -> None:
    editable = {f.name for s in before for f in s.fields if f.editable}
    assert editable == CORRECTED_IN_PLACE
    account = {f.name for s in everything if s.kind == ACCOUNT for f in s.fields if f.editable}
    assert account - CORRECTED_IN_PLACE == ACCOUNT_CORRECTED


def test_every_kind_with_a_maturity_date_holds_it_as_a_date(catalogue: tuple[KindSpec, ...]) -> None:
    for spec in catalogue:
        field = spec.field("maturity_date")
        if field is not None:
            assert field.type is FieldType.DATE, spec.kind
    bnpl = {s.kind: s for s in catalogue}["bnpl"].field("ends")
    assert bnpl is not None
    assert bnpl.type is FieldType.MONTH


def test_every_v5_attribute_maps_to_a_field_of_its_kind() -> None:
    """Every key household-v5 holds is either read, or counted as left out, or a field of its kind: the plan
    refuses any key it cannot place, so a plan built from the file proves it."""
    plan = plan_of()
    assert len(plan.records) == 103


def test_the_seeds_key_lists_are_the_schemas() -> None:
    _, _, asset_keys, debt_keys = schema_lists()
    assert asset_keys == ASSET_KEYS
    assert debt_keys == DEBT_KEYS


def test_the_newest_version_of_each_kind_is_the_highest(catalogue: tuple[KindSpec, ...]) -> None:
    cash = next(s for s in catalogue if s.kind == "cash")
    later = cash.model_copy(update={"version": 2})
    assert newest([later, cash])["cash"] is later
    assert newest([cash, later])["cash"] is later


def raw() -> list[dict[str, object]]:
    return cast(
        "list[dict[str, object]]", json.loads(json.dumps([s.model_dump(mode="json") for s in load_catalogue()]))
    )


def test_a_catalogue_that_is_a_list_of_good_kinds_parses_as_shipped() -> None:
    assert parse_catalogue(json.dumps(raw())) == load_catalogue()


@pytest.mark.parametrize(
    ("broken", "says"),
    [
        ("{}", "a list of kinds"),
        ('[{"kind": "cash", "version": 1.5}]', "no fraction"),
    ],
)
def test_a_catalogue_that_is_not_a_list_of_whole_numbers_is_refused(broken: str, says: str) -> None:
    with pytest.raises(CatalogueError, match=says):
        parse_catalogue(broken)


def test_a_kind_the_library_cannot_value_is_refused() -> None:
    kinds = raw()
    kinds[0]["events"] = [*cast("list[str]", kinds[0]["events"]), "maturity"]  # cash has no maturity date
    with pytest.raises(CatalogueError, match="cash 1: last_figure does not handle maturity"):
        parse_catalogue(json.dumps(kinds))


@pytest.mark.parametrize(
    ("version", "says"), [(2, "version 2 where 1 comes next"), (3, "version 3 where 2 comes next")]
)
def test_a_kinds_versions_count_from_1_with_none_missed(version: int, says: str) -> None:
    kinds = raw()
    copy = dict(kinds[0])
    copy["version"] = version
    listed = [copy] if version == 2 else [kinds[0], copy]
    with pytest.raises(CatalogueError, match=says):
        parse_catalogue(json.dumps(listed))


def test_a_debt_kind_defaults_to_a_liquidity_nobody_reads_and_a_card_is_liquid() -> None:
    by_kind = {s.kind: s for s in load_catalogue()}
    assert by_kind["credit_card"].grouping.liquidity is Liquidity.LIQUID
    assert by_kind["mortgage"].grouping.liquidity is Liquidity.FIXED_TERM
