"""A viewer's documents, masked by the api as privacy mode masks them on the screens (ARCHITECTURE §11, MA-388 AC4).

The services mask from the role the household's members give the reader, never from anything the caller sends. A
masked document says so (`masked`), every amount in it is 0 whatever its currency, and no figure in it can be corrected
(every pencil is gone). The words stay as composed (they hold no household amount on Home, and a test proves it), and so
do the shares that divide one hidden amount by another, which privacy mode keeps too.

A share can give a hidden amount away in two ways, and a viewer is sent neither (MA-479). A viewer reads what is owed on
Debts (the owner, 20 Dec 2026), so a share that sets what is owned against what is owed goes: what is owed of what is
owned, a loan's arc on the ring what is owned is drawn on (`apart`), a share of net worth, which is one less the other
(`Meter`), and a list that ranks assets and loans together (`TextPart.to_viewer`). And a share sent whole is one figure
over another, whose simplest fraction is those two figures, so every number that stays is sent to four places, as Home's
page sends its own: finer than a bar or a ring can show.

The walk is generic: every `Fig` at any depth is zeroed and every pencil dropped (`edit`, a sheet's `value_edit`, a
payment's `edits`), so a part added to a document later is masked without a change here. What gives an amount away and
is no `Fig` is blanked to the system's dots (MA-459): a `Secret` (how many units), and a label on a chart's amount
scale (`ChartTick.amount`). A private key detail (MA-452: the account number) has its value blanked to the
system's dots, so a masked document never carries an account number. Home's three documents today; MA-396 extends it
to every other read."""

from decimal import Decimal
from typing import cast

from mypaisa_agent.domain.asset_sheet import ChartTick, KeyDetail, Secret
from mypaisa_agent.domain.assets import GroupRest, ListRow, PartsChart
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.overview import Fig, Meter, Overview, OwnOwe, TextPart
from mypaisa_agent.wealth.own_owe import apart
from mypaisa_agent.wealth.rounding import WIDE, ZERO

SENT_TO = Decimal("0.0001")
EDITS = frozenset({"edit", "edits", "value_edit"})  # every field that holds a pencil, whose `current` is the figure
HIDDEN = "\u2022\u2022\u2022\u2022"  # the system's dots, as privacy mode draws every hidden figure


def _hidden_text(value: object) -> str | None:
    """The field of `value` that gives an amount or an account away in words, if it has one."""
    match value:
        case KeyDetail(private=True):
            return "value"
        case Secret():
            return "text"
        case ChartTick(amount=True):
            return "label"
        case _:
            return None


def _told_apart(value: DomainModel) -> dict[str, object]:
    """What a viewer reads of `value` in place of what sets the owned against the owed (MA-479): a bar without its share
    of net worth, and a list that does not rank the two together. Nor is a record's part of its kind or of a member's
    sent (MA-484): with no amounts there is no piece of a bar for it."""
    match value:
        case Meter():
            return {"share": None, "note": value.rest, "aria": value.label}
        case TextPart(to_viewer=str() as said):
            return {"text": said}
        case ListRow() | GroupRest():
            return {"part": None}
        case PartsChart():
            return {"cross": None}
        case _:
            return {}


def _masked_value(value: object) -> object:
    match value:
        case Fig():
            return value.model_copy(update={"amount": ZERO})
        case DomainModel():
            return _masked(value)
        case Decimal():
            return value.quantize(SENT_TO, context=WIDE)
        case tuple():
            return tuple(_masked_value(v) for v in cast("tuple[object, ...]", value))
        case _:
            return value


def _masked[M: DomainModel](model: M) -> M:
    updates = {name: _masked_value(getattr(model, name)) for name in type(model).model_fields}
    updates.update(dict.fromkeys(EDITS & updates.keys()))
    updates.update(_told_apart(model))
    if (words := _hidden_text(model)) is not None:
        updates[words] = HIDDEN
    return model.model_copy(update=updates)


def mask_document[M: DomainModel](doc: M) -> M:
    """Any document as a viewer reads it: every amount 0, no `edit`, every private key detail's value hidden, no share
    of net worth and no number past four places. The walk the two below add `masked` to; MA-396 masks Assets'
    and Debts' sheets with it."""
    return _masked(doc)


def mask_overview(doc: Overview) -> Overview:
    """The Overview as a viewer reads it: `masked`, every amount 0, no `edit`."""
    return _masked(doc).model_copy(update={"masked": True})


def mask_own_owe(doc: OwnOwe) -> OwnOwe:
    """What we own and owe as a viewer reads it: `masked`, every amount 0, and neither set against the other."""
    return _masked(apart(doc)).model_copy(update={"masked": True})
