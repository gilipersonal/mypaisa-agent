/** The six sample documents Debts is built and tested on (MA-496), made from the made-up household by
 * docs/design/reviews/MA-496/kit/samples.py. For tests and the dev server's sample view; nothing that ships imports it. */
import type { DebtDrawn, DebtsDrawn } from '#lib/wealth/debt-drawn.ts';
import type { DebtsPage, RecordSheet } from '#lib/wealth/records.ts';
import balance from './balance.json' with { type: 'json' };
import card from './card.json' with { type: 'json' };
import cleared from './cleared.json' with { type: 'json' };
import debts from './debts.json' with { type: 'json' };
import homeloan from './homeloan.json' with { type: 'json' };
import mortgage from './mortgage.json' with { type: 'json' };

type DrawnPage = DebtsPage & { drawn: DebtsDrawn };
type DrawnSheet = RecordSheet & { drawn: DebtDrawn };

// a document read from a file is typed by its text; what it is was held when it was made
const page = (d: unknown) => d as DrawnPage;
const sheet = (d: unknown) => d as DrawnSheet;

export const SAMPLES = {
	debts: page(debts),
	mortgage: sheet(mortgage),
	homeloan: sheet(homeloan),
	balance: sheet(balance),
	card: sheet(card),
	cleared: sheet(cleared)
};
