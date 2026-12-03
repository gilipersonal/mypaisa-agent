/** What the Budget page shows of this month (MA-263; board Web v4 · Plans in the chat 2a states, the pot in the open
 * month's budget): the planned surplus and how it splits, each member's income, and the month's plan line by line, with a line a
 * rearrangement put in and that change's audit row with its Undo. The rest of the Budget page (the month closed, plan
 * against actual, the chat's budget flows) is MA-96's. Every amount is a decimal string with its currency, formatted and
 * masked at the door; a line's words may carry amounts, masked at the door too. Types only: no framework, no Intl. */
import type { Said } from './forecast.ts';
import type { DisplayCurrency, Fig } from './overview.ts';
import type { EditSpec, Saved } from './projection.ts';

export interface BudgetLine {
	id: string;
	/** A Lucide icon's name. */
	icon: string;
	name: string;
	/** The line under the name: where the figure comes from, or how it grows. */
	sub: string;
	fig: Fig;
	/** "added 20:46": a line a rearrangement put in. */
	added?: string;
}

/** A change to this month's budget, as its audit row says it; `undo` is the way an admin's Undo takes back. */
export interface BudgetChange {
	text: string;
	undo?: string;
}

export interface BudgetMonth {
	/** "December 2026 · open · the plan, take-home". */
	head: string;
	/** The months the page can show; only the open one is built here. */
	months: { id: string; label: string; open: boolean }[];
	/** The household has no budget yet. */
	empty: boolean;
	hero: {
		over: string;
		fig: Fig;
		/** "Was £2,636 before the School fees pot · 25.7% of take-home". */
		note: Said[];
		split: { label: string; fig: Fig }[];
	};
	income: { title: string; total: Fig; lines: BudgetLine[] };
	plan: {
		title: string;
		note: string;
		/** The lines a rearrangement put in, first, then their changes' audit rows. */
		added: BudgetLine[];
		changes: BudgetChange[];
		lines: BudgetLine[];
		total: BudgetLine;
	};
}

/* ---------- MA-96: the Budget page, 1a one ledger that adds up (board Web v4 · Budget 1a) ---------- */

/** The lines of a month's ledger, each opening what makes it. */
export type LedgerLineId = 'income' | 'spending' | 'emis' | 'sip' | 'pot';

/** What the page asks for: a month ("2026-11"; the open month when absent), whose view, and the currency. */
export interface BudgetAsk {
	month?: string | undefined;
	view: string;
	currency: DisplayCurrency;
}

/** A small chip: "Open", "▲ £436 above plan", "added Thu 5 Nov", "not final". */
export interface BudgetChip {
	text: Said[];
	tone: 'add' | 'hold' | 'neutral' | 'watch' | 'plain';
}

/** An audit row on the page; an admin's Undo takes back a way (MA-263) or a change made in the chat (MA-96). */
export interface BudgetAudit {
	text: string;
	undo?: { kind: 'way' | 'budget'; id: string };
}

export interface LedgerLine {
	id: LedgerLineId;
	title: string;
	chip?: BudgetChip;
	/** What makes it, in words and amounts; privacy mode keeps the words. */
	sub: Said[];
	fig: Fig;
	/** The change that put this line in, under it (the pot's). */
	audit?: BudgetAudit;
}

export interface BudgetLedger {
	/** "December 2026". */
	title: string;
	chip: BudgetChip;
	/** "Open, as planned on Wed 2 Dec · take-home, in pounds · tap a line to see what makes it". */
	meta: string;
	lines: LedgerLine[];
	total: { title: string; sub: Said[]; fig: Fig };
	/** Whose lines these are, in a member's view. */
	note?: string;
	facts: { label: string; value: string }[];
	/** "Ask about December". */
	ask: string;
}

/** A month in the months so far and in the month's menu. */
export interface BudgetMonthRow {
	id: string;
	label: string;
	open: boolean;
	/** Under its name in the months so far: "planned surplus, with the School fees pot". */
	sub: Said[];
	fig: Fig;
	/** Under its name in the menu: "planned surplus £1,946". */
	menu: Said[];
}

/** One category of the spending: its figure against its plan, opened to its plan, its key and its lines. */
export interface BudgetCategory {
	/** The category's name, which is also its id. */
	id: string;
	chip?: BudgetChip;
	/** The line under the name: "UK 2.5% a year". */
	key: string;
	fig: Fig;
	/** Beside the figure: "plan", "▲ £11 over", "on plan", "no lines yet". */
	right: Said[];
	/** A closed or partly-in month: what was spent against the plan, on one scale; the tick is the plan. */
	meter?: { fill: number; tick: number; aria: string };
	/** The plan a month, in the category's own currency; an admin corrects it in place. */
	plan: { fig: Fig; edit?: EditSpec };
	/** What it rises with; `from` is when a change to it starts ("From December", or the open month's words for a
	 * closed month's); `by` is what the plan becomes by Jan 2029, where the figure set holds it. */
	rises: { key: string; label: string; from: string; by?: Said[] };
	/** The statement lines behind a month's figure. */
	lines?: { title: string; note: string; rows: { name: string; sub: string; fig: Fig }[]; empty?: string };
	/** The chat's change to it, with its Undo for an admin, or its Undo's row. */
	audit?: BudgetAudit;
	/** A correction made in place: saved, and its audit row. */
	saved?: Saved;
}

export interface KeyOption {
	id: string;
	title: string;
	sub: string;
}

export interface SpendingDetail {
	kind: 'spending';
	title: Said[];
	note: string;
	rows: BudgetCategory[];
	/** Under the list: where the figures came from. */
	source?: string;
	/** The household's inflation keys, for an admin's menu; none for a member. */
	keys?: KeyOption[];
}

export interface IncomeRow {
	id: string;
	title: string;
	sub: string;
	fig: Fig;
	/** In rupees, under its own currency. */
	inr?: Fig;
	/** A plan item: shown, and changed on Plans or in the chat. */
	plan?: boolean;
	edit?: EditSpec;
	saved?: Saved;
}

export interface IncomeDetail {
	kind: 'income';
	title: Said[];
	note: string;
	groups: { name: string; growth?: string; rows: IncomeRow[] }[];
	foot: string;
}

/** The EMIs or the SIP: read-only here, each a way to its record. */
export interface RecordsDetail {
	kind: 'records';
	title: Said[];
	note: string;
	/** Each a way to its record: the loan on Debts, the holding on Assets. */
	rows: { id: string; title: string; sub: string; fig: Fig; second?: Fig; href: '/debts' | '/assets' }[];
	lock: string;
}

/** The pot (MA-263): read-only here; what goes in, what comes out and the way to the forecast and Plans. */
export interface PotDetail {
	kind: 'pot';
	title: Said[];
	note: string;
	rows: { title: string; sub: Said[]; fig: Fig; plan?: boolean }[];
	lock: string;
}

export type BudgetDetail = (SpendingDetail | IncomeDetail | RecordsDetail | PotDetail) & { line: LedgerLineId };

/** No budget yet: what to say, and what is already known from the records. */
export interface BudgetEmpty {
	admin: boolean;
	known: { title: string; sub: string; fig: Fig }[];
}

export interface BudgetView {
	/** Under the title: "December 2026 · open · Wed 2 Dec · Illustrative". */
	head: string;
	/** When these figures were read: "Wed 2 Dec at 08:10", for a banner while they are read again. */
	read: string;
	admin: boolean;
	/** The admin a member is pointed to, by name. */
	adminName: string;
	empty?: BudgetEmpty;
	month: {
		id: string;
		label: string;
		open: boolean;
		prev?: { id: string; label: string };
		next?: { id: string; label: string };
		/** Why there is no next month yet: "January opens on Fri 1 Jan". */
		nextNote?: string;
		/** Why there is no month before: "The budget starts in November 2026". */
		prevNote?: string;
	};
	months: BudgetMonthRow[];
	/** Under the month's menu. */
	menuNote: string;
	/** Under the months so far. */
	historyNote: string;
	/** Statements waiting for the admin's Confirm. */
	banner?: { title: string; text: string };
	ledger: BudgetLedger;
	details: BudgetDetail[];
}

/** A correction made in place on the Budget page, as the door sends it (ARCHITECTURE §4.10): a category's plan
 * (`plan:<category>`) or its key (`key:<category>`), or a member's pay now or in a year (`income:<member>:now`,
 * `income:<member>:<year>`). */
export interface BudgetCorrection {
	target: 'budget';
	id: string;
	value: string;
	/** The figure the screen showed: refused if it has moved since (MA-201, a correction that waited offline). */
	seen?: string;
}
