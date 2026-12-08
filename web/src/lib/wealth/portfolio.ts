/** What the chat's Portfolio card shows (MA-36; board Web v4 · Portfolio and Confirm cards, e1): the household's or one
 * member's holdings (the Investments kind: funds, shares, ETFs and the silver ETC; never a pension or the SIPP), each
 * with its value, the day's move and its XIRR where it is known, and the total with the day's move. Every amount is a
 * decimal string with its currency, formatted and hidden at the door; the door works out no figure. Types only: no
 * framework, no Intl. */
import type { DisplayCurrency, Fig } from './overview.ts';
import type { RecChip } from './records.ts';

/** One tab of the card, which is one choice of the head's whose-view pill. */
export interface PortfolioTab {
	id: string;
	label: string;
}

/** The day's move: its direction and the figure or per cent it moved by, "▼ £7", "▲ 0.91%". */
export interface PortfolioMove {
	tone: 'up' | 'down' | 'flat';
	/** The arrow, then the amount (`fig`) or the per cent (`pct`). */
	fig?: Fig;
	pct?: string;
}

export interface PortfolioRow {
	id: string;
	/** As the list writes it: "Balanced", "Parag Parikh Flexi Cap". */
	name: string;
	/** Whose, where and the XIRR where it is known: "Akash · ISA · Monzo", "Mashu · India · XIRR 10.7%". */
	note: string;
	/** "No buy history", amber. */
	chip?: RecChip;
	/** Its value in the head's currency. */
	fig: Fig;
	/** Its value in its own currency, when that differs. */
	own?: Fig;
	/** The day's move in per cent; none when the figures hold no move for it ("—"). */
	move?: PortfolioMove;
	/** Priced at an older close while the day's has not arrived: "Mon 30 Nov close", in place of the move. */
	behind?: string;
}

export interface Portfolio {
	/** The view answered: the pill's, or the household's when the pill names a view this member has no tab for. */
	view: string;
	tabs: PortfolioTab[];
	currency: DisplayCurrency;
	/** No holdings in the records at all: the card says so and offers to add one. */
	empty: boolean;
	/** "Portfolio · Tue 1 Dec close". */
	over: string;
	total: Fig;
	/** The day's move of the total: "▼ £7" with "on Tuesday" after it. */
	day: PortfolioMove;
	dayWord: string;
	/** "32 holdings · funds, shares and ETFs" for the household, "9 holdings" for a member. */
	count: string;
	/** Why some holdings are priced a close behind, when they are. */
	behindNote?: string;
	/** Largest first, in the head's currency. */
	rows: PortfolioRow[];
	/** How many rows show before More. */
	fold: number;
	/** The Technical fold: where the figures come from. Amounts in it are hidden at the door. */
	tech: { label: string; value: string }[];
	/** The card's plain line (MA-174), for a screen reader and a push, and the same with every amount hidden. */
	plain: string;
	plainHidden: string;
}
