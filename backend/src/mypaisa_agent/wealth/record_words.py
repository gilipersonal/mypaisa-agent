"""household-v5's board words, keyed to its record ids (MA-388, Arun's answer D3 of 11 Dec 2026: "Port as-is,
follow-up"). The stub hard-codes them (`web/src/lib/stub/overview.ts` LEADS and SHORT_NAME, `home-charts.ts`
SHORT_LOAN); they are ported here exactly, so the backend's Home says what the stub's says. Any other record falls back
to the rule: its first two letters, its own name. They retire when short names become record data (the follow-up the
lead files under MA-187) and the leads give way to icons (MA-241).

`BEING_BUILT` lists the kinds whose figure is not corrected in place: a flat being built is worth what is paid towards
it, stage by stage (`web/src/lib/stub/asset-sheet.ts` `valueEditOf`). MA-28's kind spec retires it."""

from collections.abc import Mapping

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


def lead_of(record_id: str, name: str) -> str:
    """The board's letters for the record, else the first two ASCII letters of its name, in capitals."""
    known = LEADS.get(record_id)
    if known is not None:
        return known
    letters = "".join(c for c in name if "A" <= c <= "Z" or "a" <= c <= "z")
    return letters[:2].upper()
