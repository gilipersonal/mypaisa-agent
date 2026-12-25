"""Home's two documents, built by hand with every part and every optional field (MA-388): for the mask's tests and the
wire's, which need each shape once and no household behind it. The parity gate (`tests/golden/`) checks the composed
documents against the stub's."""

from decimal import Decimal

from mypaisa_agent.domain.overview import (
    AxisTick,
    CardRow,
    Chip,
    DueItem,
    DuePart,
    Fig,
    Hero,
    LinkPart,
    ListPart,
    Meter,
    MetersPart,
    Overview,
    OwnOwe,
    OwnOwePart,
    PaidRow,
    RecordEdit,
    RecordRow,
    RingPart,
    RowsPart,
    RunoffItem,
    RunoffPart,
    StackItem,
    StackPart,
    StartItem,
    TextPart,
    ViewOption,
    WealthCard,
)


def gbp(amount: str, pre: str | None = None, post: str | None = None) -> Fig:
    return Fig(amount=Decimal(amount), currency="GBP", pre=pre, post=post)


EDIT = RecordEdit(
    record_id="property_1",
    field="value",
    kind="amount",
    label="Value of Home, Reading",
    current="415000",
    lead="£",
    currency="GBP",
    note="Save writes a correction with its audit row. Net worth follows.",
    sub="Valued Thu 30 Apr 2026",
)

PARTS = (
    MetersPart(
        kind="meters",
        items=(
            Meter(
                label="United Kingdom",
                fig=gbp("612345"),
                share=Decimal("0.71"),
                tone="meter",
                note="71% · 7 records",
                rest="7 records",
                note_fig=gbp("1234", pre="of which "),
                aria="United Kingdom, 71%",
            ),
        ),
    ),
    StackPart(
        kind="stack",
        aria="Liquid 20%",
        items=(
            StackItem(
                label="Liquid",
                fig=gbp("98765"),
                share=Decimal("0.2"),
                tone="chart-2",
                note="the saver",
                note_fig=gbp("4321"),
                note_after=" today",
            ),
        ),
    ),
    DuePart(
        kind="due",
        items=(
            DueItem(
                id="d1",
                today=False,
                weekday="Thu",
                day="3",
                month="Dec",
                year="2027",
                title="Mortgage",
                note="by direct debit",
                note_fig=gbp("777"),
                fig=gbp("1550"),
                chip=Chip(tone="neutral", text="DD"),
            ),
        ),
    ),
    RunoffPart(
        kind="runoff",
        items=(
            RunoffItem(
                id="loan_1",
                name="HDFC loan",
                fig=gbp("45678"),
                share=Decimal("0.5"),
                note="ends",
                note_fig=gbp("321", post=" a month"),
                ends="2031",
                aria="HDFC loan, half its time left",
            ),
        ),
        axis=(AxisTick(label="2026", at=Decimal(0)), AxisTick(label="2036", at=Decimal(1))),
    ),
    RowsPart(
        kind="rows",
        items=(
            RecordRow(
                id="property_1",
                lead="HM",
                name="Home, Reading",
                place="UK · £",
                joint="Akash 50% · Mashu 50%",
                note="valued 30 Apr",
                fig=gbp("415000"),
                alt=Fig(amount=Decimal(45724700), currency="INR", pre="≈ "),
                edit=EDIT,
            ),
        ),
    ),
    ListPart(
        kind="list", items=(StartItem(id="s1", icon="plus", title="Add a record", note="in the chat", action="add"),)
    ),
    TextPart(kind="text", text="All of it in", fig=gbp("859224"), after="."),
    LinkPart(kind="link", text="See every record", href="/assets"),
    OwnOwePart(kind="ownowe", view="household", currency="GBP"),
)


def full_overview() -> Overview:
    """An Overview holding every kind of part, every optional field set and an amount in each place one can be."""
    card = WealthCard(id="all", title="Everything", aside="as of", aside_fig=gbp("2024"), parts=PARTS)
    return Overview(
        empty=False,
        head="Household · Wed 2 Dec",
        view="household",
        views=(ViewOption(id="household", label="Household"), ViewOption(id="akash", label="Me")),
        currency="GBP",
        hero=Hero(over="Net worth", net=gbp("859224"), line="Across 12 records", rate="₹110.18 to £1"),
        rows=(
            CardRow(layout="one", columns=((card,),)),
            CardRow(
                layout="two", columns=((WealthCard(id="due", title="", aside="", parts=()),), (card,))
            ),  # a held card
        ),
        foot="Figures from the engine and the price registry; nothing here can trade.",
    )


def bare_overview() -> Overview:
    """An empty household's Overview: no `net`, no optional field set."""
    return Overview(
        empty=True,
        head="Household · Wed 2 Dec",
        view="household",
        views=(ViewOption(id="household", label="Household"),),
        currency="GBP",
        hero=Hero(over="Net worth", line="Nothing on record yet", rate="₹110.18 to £1"),
        rows=(),
        foot="Figures from the engine.",
    )


def full_own_owe() -> OwnOwe:
    ring = RingPart(
        id="property",
        label="Property",
        note="2 records",
        fig=gbp("600000"),
        alt=Fig(amount=Decimal(66108000), currency="INR", pre="≈ "),
        share=Decimal("0.741"),
        share_text="74.1%",
        start=Decimal(0),
        arc=Decimal("0.5"),
        tone="c1",
        href="/assets?kind=property",
    )
    loan = RingPart(
        id="loan_1",
        label="HDFC loan",
        note="ends 2031",
        fig=gbp("45678"),
        share=Decimal(1),
        share_text="100%",
        start=Decimal("0.5"),
        arc=Decimal("0.05"),
        tone="owed",
        href="/debts/loan_1",
    )
    return OwnOwe(
        state="ready",
        aside="We own",
        own_label="We own",
        owe_label="We owe",
        of_own="of what we own",
        own=gbp("904902"),
        owe=gbp("45678"),
        owe_share=Decimal("0.05"),
        owe_share_text="5%",
        kinds=(ring,),
        loans=(loan,),
        paid=(PaidRow(id="card_1", label="Amex", note="paid in full", fig=gbp("0")),),
        nothing_owed=False,
        key="Outer ring what we own, inner ring what we owe",
        aria="We own; we owe 5% of it",
    )
