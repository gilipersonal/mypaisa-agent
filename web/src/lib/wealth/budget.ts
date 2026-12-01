/** What the Budget page shows of this month (MA-263; board Web v4 · Plans in the chat 2a states, the pot in the November
 * budget): the planned surplus and how it splits, each member's income, and the month's plan line by line, with a line a
 * rearrangement put in and that change's audit row with its Undo. The rest of the Budget page (October closed, plan
 * against actual, the chat's budget flows) is MA-96's. Every amount is a decimal string with its currency, formatted and
 * masked at the door; a line's words may carry amounts, masked at the door too. Types only: no framework, no Intl. */
import type { Said } from './forecast.ts';
import type { Fig } from './overview.ts';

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
	/** "November 2026 · open · the plan, take-home". */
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
