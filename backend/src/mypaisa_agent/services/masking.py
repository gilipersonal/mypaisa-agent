"""A viewer's documents, masked by the api as privacy mode masks them on the screens (ARCHITECTURE §11, MA-388 AC4).

The services mask from the role the household's members give the reader, never from anything the caller sends. A
masked document says so (`masked`), every amount in it is 0 whatever its currency, and no figure in it can be corrected
(every pencil is gone). Everything else stays as composed: the words (which hold no household amount on Home, and a
test proves it), the shares and percentages, which privacy mode keeps too.

The walk is generic: every `Fig` at any depth is zeroed and every pencil dropped (`edit`, a sheet's `value_edit`, a
payment's `edits`), so a part added to a document later is masked without a change here. What gives an amount away and
is no `Fig` is blanked to the system's dots (MA-459): a `Secret` (how many units), and a label on a chart's amount
scale (`ChartTick.amount`). A private key detail (MA-452: the account number) has its value blanked to the
system's dots, so a masked document never carries an account number. Home's two documents today; MA-396 extends it to
every other read."""

from decimal import Decimal
from typing import cast

from mypaisa_agent.domain.asset_sheet import ChartTick, KeyDetail, Secret
from mypaisa_agent.domain.base import DomainModel
from mypaisa_agent.domain.overview import Fig, Overview, OwnOwe

ZERO = Decimal(0)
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


def _masked_value(value: object) -> object:
    match value:
        case Fig():
            return value.model_copy(update={"amount": ZERO})
        case DomainModel():
            return _masked(value)
        case tuple():
            return tuple(_masked_value(v) for v in cast("tuple[object, ...]", value))
        case _:
            return value


def _masked[M: DomainModel](model: M) -> M:
    updates = {name: _masked_value(getattr(model, name)) for name in type(model).model_fields}
    updates.update(dict.fromkeys(EDITS & updates.keys()))
    if (words := _hidden_text(model)) is not None:
        updates[words] = HIDDEN
    return model.model_copy(update=updates)


def mask_document[M: DomainModel](doc: M) -> M:
    """Any document as a viewer reads it: every amount 0, no `edit`, every private key detail's value hidden. The walk
    the two below add `masked` to; MA-396 masks Assets' and Debts' sheets with it."""
    return _masked(doc)


def mask_overview(doc: Overview) -> Overview:
    """The Overview as a viewer reads it: `masked`, every amount 0, no `edit`."""
    return _masked(doc).model_copy(update={"masked": True})


def mask_own_owe(doc: OwnOwe) -> OwnOwe:
    """What we own and owe as a viewer reads it: `masked`, every amount 0."""
    return _masked(doc).model_copy(update={"masked": True})
