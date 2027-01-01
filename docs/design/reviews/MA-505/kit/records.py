"""MA-505: the four made-up debts a debt's own page is drawn on. Two are MA-496's own (the mortgage, the card); two are new: a loan with only its balance on record, which
most real ones are like, and a loan that is paid off. Every name and figure is invented. Writes kit/records.json."""

import json
from pathlib import Path

KIT = Path(__file__).resolve().parent
was = json.loads((KIT.parents[1] / "MA-496/kit/records.json").read_text())
NOT_ON_RECORD = [{"label": x, "edit": True} for x in ("Payment", "Rate", "Ends", "Account number", "In the names of")] + [{"label": "Opened", "edit": False}, {"label": "Read from", "edit": False}]
out = {k: was[k] for k in ("note", "debts", "mortgage", "card")}
out["open"] = {
    "title": "Personal loan · Banyan Bank", "over": "Personal loan · India · Akash’s", "sub": "Balance from Sat 1 Aug 2026", "kind": "Personal loan", "what": "personal_loan", "tone": "c3",
    "line": "₹1,80,000 was left to pay on Sat 1 Aug 2026. The payment, the rate and the end are not on record, so nothing more can be said of it.", "valueNote": "left to pay on 1 Aug",
    "update": "Update Personal loan · Banyan Bank", "ask": "Ask about Personal loan · Banyan Bank", "value": {"say": "₹1,80,000", "n": 180000.0, "in": "INR"}, "alt": {"say": "£1,634", "n": 1634.0, "in": "GBP"},
    "chips": [{"text": "One balance on record", "tone": "neutral"}, {"text": "4 months old", "tone": "pause"}], "balance_on": "2026-08-01", "payment": None, "rate": None, "ends": None,
    "stats": {"title": "The loan", "note": None, "rows": [{"id": "balance", "label": "Balance", "say": "₹1,80,000", "note": "on Sat 1 Aug 2026", "edit": True}, {"id": "payment", "label": "Payment", "say": None, "note": "not on record", "edit": True}, {"id": "rate", "label": "Rate", "say": None, "note": "not on record", "edit": True}, {"id": "ends", "label": "Ends", "say": None, "note": "not on record", "edit": True}]},
    "events": {"aside": "1 event", "rows": [{"id": "balance", "title": "Balance · Sat 1 Aug 2026", "say": "₹1,80,000", "note": "typed in the chat", "next": False}]},
    "context": {"of_all_owed": "0.4%", "note": "of everything the household owes"}, "details_on_record": [{"label": "Held with", "say": "Banyan Bank", "edit": True}], "details_not_on_record": NOT_ON_RECORD, "details_note": "No document was read for these details.",
    "asks": "Add its payment, its rate or its end in the chat, and its way down is drawn here.", "files": {"rows": [], "empty": "No files yet. A loan statement sent in the chat is kept with this record, and opens from here."}}
months, left = [], 9600
for n in range(25):  # a loan of £9,600 over two years, £400 a month, no interest
    months.append({"month": f"{2024 + (5 + n) // 12}-{(5 + n) % 12 + 1:02d}", "left": left - 400 * n})
out["clear"] = {
    "title": "Car finance · Willow Finance", "over": "Car loan · UK · Mashu’s", "sub": "Paid off on Mon 1 Jun 2026", "kind": "Car loan", "what": "car_loan", "tone": "c4",
    "line": "£9,600 was borrowed in Jun 2024 and the last £400 was paid on Mon 1 Jun 2026. Nothing is owed, and the car is Mashu’s.", "valueNote": "left to pay",
    "update": "Update Car finance · Willow Finance", "ask": "Ask about Car finance · Willow Finance", "value": {"say": "£0", "n": 0.0, "in": "GBP"}, "alt": None,
    "chips": [{"text": "Paid off", "tone": "add"}], "ended": "2026-06-01", "borrowed": {"say": "£9,600", "n": 9600.0, "in": "GBP"}, "payment": {"say": "£400", "n": 400.0, "in": "GBP"}, "rate": {"say": "0%"}, "past": months,
    "stats": {"title": "The loan", "note": None, "rows": [{"id": "borrowed", "label": "Borrowed", "say": "£9,600", "note": "in Jun 2024", "edit": False}, {"id": "paid", "label": "Paid", "say": "£9,600", "note": "24 payments of £400", "edit": False}, {"id": "rate", "label": "Rate", "say": "0%", "note": "no interest", "edit": False}, {"id": "ended", "label": "Ended", "say": "1 Jun 2026", "note": "6 months ago", "edit": False}, {"id": "frees", "label": "Freed", "say": "£400", "note": "a month, since then", "edit": False}]},
    "events": {"aside": "25 events", "rows": [{"id": "end", "title": "Last payment · Mon 1 Jun 2026", "say": "£400", "note": "paid off", "next": False}, {"id": "p23", "title": "Payment · Fri 1 May 2026", "say": "£400", "note": "£400 left after it", "next": False}, {"id": "start", "title": "Borrowed · Sat 1 Jun 2024", "say": "£9,600", "note": "over 2 years", "next": False}]},
    "details_on_record": [{"label": "Held with", "say": "Willow Finance", "edit": True}], "details_not_on_record": NOT_ON_RECORD[3:], "details_note": "No document was read for these details.", "files": {"rows": [], "empty": "No files yet."}}
(KIT / "records.json").write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
print(list(out))
