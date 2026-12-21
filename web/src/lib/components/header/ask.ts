/** Each page's Ask (MA-80, picked a1 on Tue 1 Dec 2026; board Web v4 · Ask and card links, "Every page's Ask in a1"):
 * the pill names the page, or the record open on it, and the question it puts in the composer for the member to edit or
 * send. A question names, never quotes: it carries no amount, so it reads the same with Hide amounts on and never puts a
 * figure in the member's mouth. While a page is still read, its Ask names the page only. The Admin center has none. */

export interface PageAsk {
	/** What the pill names: "Home", "Parag Parikh Flexi Cap", "October". The sent message says it came from its page. */
	about: string;
	/** What waits in the composer, never sent unasked. */
	question: string;
	/** The page it was asked on, when the pill names something else on it: Budget's month. The sent message says "from
	 * Budget's page", and the Chat tab's pill goes back to Budget. */
	page?: string;
}

export type AskPage = 'home' | 'assets' | 'debts' | 'budget' | 'projection' | 'plans' | 'audit' | 'activity' | 'files';

/** The board's table; Activity's and Files' questions are the build's until their board draws them (the trace row's
 * `undrawn` item), and Budget's while the month is read names the page. */
export const PAGE_ASKS: Readonly<Record<AskPage, PageAsk>> = {
	home: { about: 'Home', question: 'What moved our net worth today?' },
	assets: { about: 'Assets', question: 'Which of our assets grew most this year?' },
	debts: { about: 'Debts', question: 'When is each of our debts paid off?' },
	budget: { about: 'Budget', question: 'How is the budget going against the plan?' },
	projection: { about: 'Projection', question: 'What does the middle path assume?' },
	plans: { about: 'Plans', question: 'Which plan moves the projection most?' },
	audit: { about: 'Audit', question: 'What changed today, and who changed it?' },
	activity: { about: 'Activity', question: 'What happened in my activity this week?' },
	files: { about: 'Files', question: 'Which files have I sent?' }
};

/** One asset open on Assets: "How is Parag Parikh Flexi Cap doing?" */
export function assetAsk(name: string): PageAsk {
	return { about: name, question: `How is ${name} doing?` };
}

/** Every investment together, on Assets (MA-459). */
export const INVESTMENTS_ASK: PageAsk = {
	about: 'Investments',
	question: 'How are our investments doing?'
};

/** One loan or card open on Debts: "How much is left on Home loan · HDFC, and when does it end?" */
export function debtAsk(name: string): PageAsk {
	return { about: name, question: `How much is left on ${name}, and when does it end?` };
}

/** The month Budget shows, from its label ("October 2026"): a closed month asks how it went, the open one how it goes. */
export function monthAsk(label: string, open: boolean): PageAsk {
	const month = /\S+/.exec(label)?.[0];
	if (month === undefined) return PAGE_ASKS.budget;
	return {
		about: month,
		page: 'Budget',
		question: open ? `How is ${month} going against the plan?` : `How did ${month} go against the plan?`
	};
}
