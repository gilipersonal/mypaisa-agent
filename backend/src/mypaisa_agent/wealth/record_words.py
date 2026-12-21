"""household-v5's board words, keyed to its record ids (MA-388, Arun's answer D3 of 11 Dec 2026: "Port as-is,
follow-up"). The stub hard-codes them (`web/src/lib/stub/overview.ts` LEADS and SHORT_NAME, `home-charts.ts`
SHORT_LOAN); they are ported here exactly, so the backend's Home says what the stub's says. Any other record falls back
to the rule: its first two letters, its own name. They retire when short names become record data (the follow-up the
lead files under MA-187) and the leads give way to icons (MA-241).

`BEING_BUILT` lists the kinds drawn as a flat being built: its figure is its valuation, with a Being built chip and its
handover (MA-444, option A), and it is not corrected in place (`web/src/lib/stub/asset-sheet.ts` `valueEditOf`;
whether an admin may correct the valuation in place is Arun's question on MA-444). MA-28's kind spec retires it.

MA-217 (S9, the same answer D3) adds Assets' words keyed to record ids and kinds, from `record-parts.ts` and
`asset-sheet.ts`: the list's leads (`LEADS` there, which differ from Home's), the names a page shows in place of the
figure set's (`SHOWN_NAME`), a sheet's longer line (`LONG`), what a kind is called at the head of a sheet (`KIND_WORD`),
what one and many of each of Home's kinds are called (`KIND_NOUN`), and the loans a home is linked to. They retire
with Home's, under the same follow-up."""

from collections.abc import Mapping

from mypaisa_agent.domain.assets import KindNoun
from mypaisa_agent.wealth.words import capital

# The two letters a record goes by until it has an icon (MA-241), as the board writes them (overview.ts LEADS).
LEADS: Mapping[str, str] = {
    "home": "HM",
    "pune": "FP",
    "pension_arun": "AV",
    "sipp_asha": "VG",
    "balanced": "BA",
    "monzo_savings": "MZ",
}
# What Liquid and locked calls the next deposit to pay out (overview.ts SHORT_NAME).
SHORT_NAMES: Mapping[str, str] = {"saver": "the saver", "sbi_fd": "the SBI deposit"}
# A loan's short name where the part before " · " would not tell two loans apart (home-charts.ts SHORT_LOAN).
SHORT_LOANS: Mapping[str, str] = {"hdfc": "HDFC loan"}
BEING_BUILT: frozenset[str] = frozenset({"property_under_construction"})
# An account that holds investments and is known by its balance (MA-459): its own sheet, and what turns "funds and
# shares" into "investments" once one is held.
ACCOUNT_KINDS: frozenset[str] = frozenset({"investment_account"})


def lead_of(record_id: str, name: str) -> str:
    """The board's letters for the record, else the first two ASCII letters of its name, in capitals."""
    known = LEADS.get(record_id)
    if known is not None:
        return known
    letters = "".join(c for c in name if "A" <= c <= "Z" or "a" <= c <= "z")
    return letters[:2].upper()


# ---------- Assets' words (MA-217, S9) ----------

# The two letters a record goes by on Assets and its sheets until it has an icon (MA-241): `record-parts.ts` LEADS.
RECORD_LEADS: Mapping[str, str] = {
    "home": "HM",
    "pune": "FP",
    "pension_arun": "AV",
    "sipp_asha": "VG",
    "balanced": "BA",
    "ppfas": "PP",
    "infosys": "IF",
    "nasdaq": "NQ",
    "robotics": "RB",
    "silver": "AG",
    "saver": "FS",
    "ppf": "PF",
    "sbi_fd": "FD",
    "lic": "LC",
    "monzo_savings": "MS",
    "nre": "NR",
    "pot": "MP",
    "mortgage": "MG",
    "hdfc": "HD",
    "car": "CL",
    "card": "BC",
}
# A record's name on Assets and Debts, where the figure set's carries more than the list shows (`SHOWN_NAME`).
SHOWN_NAMES: Mapping[str, str] = {"ppfas": "Parag Parikh Flexi Cap", "hdfc": "Home loan · HDFC"}
# The line under a sheet's title for a record whose own name is short (`asset-sheet.ts` LONG).
LONG_SUB: Mapping[str, str] = {"ppfas": "Direct Growth · MF folio · CAMS"}
# What a kind is called at the head of a record's sheet (`record-parts.ts` KIND_WORD).
KIND_WORDS: Mapping[str, str] = {
    "oeic": "Fund",
    "etf": "ETF",
    "commodity_etc": "ETC",
    "cash": "Cash pot",
    "property": "Property",
    "fixed_saver": "Fixed-rate saver",
    "workplace_pension": "Workplace pension",
    "sipp": "SIPP",
    "fixed_deposit": "Fixed deposit",
    "ppf": "PPF",
    "endowment": "Endowment policy",
    "mutual_fund": "Mutual fund",
    "share": "Share",
    "savings_account": "Savings account",
    "current_account": "Current account",
    "mortgage": "Mortgage",
    "home_loan": "Home loan",
    "car_loan": "Car loan",
    "credit_card": "Credit card",
    "mis": "Monthly income scheme",
    "kvp": "Kisan Vikas Patra",
    "nps": "National Pension System",
    "ulip": "ULIP",
    "property_under_construction": "Flat being built",
    "rent_deposit": "Tenancy deposit",
    "bnpl": "Buy now, pay later",
    "personal_loan": "Personal loan",
    "investment_account": "Investment account",
}
# What one and many of Home's kinds are called: "The other 26 deposits", "29 investments" (`assets.ts` KIND_NOUN).
KIND_NOUNS: Mapping[str, KindNoun] = {
    "property": KindNoun(one="property", many="properties"),
    "pensions": KindNoun(one="pension", many="pensions"),
    "investments": KindNoun(one="investment", many="investments"),
    "deposits": KindNoun(one="deposit", many="deposits"),
    "cash": KindNoun(one="cash account", many="cash accounts"),
}
# The loans a home is linked to by id (the stub's `a.id === 'home' && d.id === 'mortgage'`).
LINKED_BY_ID: Mapping[str, tuple[str, ...]] = {"home": ("mortgage",)}


def record_lead_of(record_id: str, name: str) -> str:
    """The letters a record goes by on Assets and its sheets (`record-parts.ts` `leadOf`): the board's, else the first
    two ASCII letters of its name, in capitals."""
    known = RECORD_LEADS.get(record_id)
    if known is not None:
        return known
    letters = "".join(c for c in name if "A" <= c <= "Z" or "a" <= c <= "z")
    return letters[:2].upper()


def shown_name(record_id: str, name: str) -> str:
    """The record's name on the page: the board's where it shows a longer one, else its own (`nameOf`)."""
    return SHOWN_NAMES.get(record_id, name)


def kind_word(kind: str) -> str:
    """What a kind is called at the head of a sheet: the board's word, else the kind with its underscores as spaces and
    its first letter capital (`kindWord`): "rent_deposit" is "Tenancy deposit", "gold_bond" "Gold bond"."""
    return KIND_WORDS.get(kind) or capital(kind.replace("_", " "))
