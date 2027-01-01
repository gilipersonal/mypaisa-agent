/** What of a held island can be pressed, gone near to or named by a label (MA-505). Types and their words only. */

/** `owed` and `own`, the two stones; `undrawn`, the glass of what is not paid out; `pay`, the payment in front, and
 * `ring`, its place on the wheel; `thing`, what was bought; `key`, with the lender's tag; `chain`, and `coil` once it
 * lies on the grass; `date`, cut into the rock; the three that are missing; `turn`, where a card is taken hold of. */
export const HOLD_PARTS = [
	'owed',
	'own',
	'undrawn',
	'pay',
	'ring',
	'thing',
	'key',
	'chain',
	'coil',
	'date',
	'payment',
	'rate',
	'ends',
	'turn'
] as const;
export type HoldPart = (typeof HOLD_PARTS)[number];
