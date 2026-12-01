/** What the Portfolio card (MA-36, e1) works out at the door, kept apart from its markup so a test reads it: which tab
 * is on, the rows shown before More, the arrows, and the plain line a screen reader hears. It works out no figure. */
import type { Portfolio, PortfolioMove, PortfolioRow, PortfolioTab } from '#lib/wealth/portfolio.ts';
import { HOUSEHOLD_VIEW } from '#lib/wealth/prefs.ts';

/** The tabs while the holdings are first read: the pill's views, a tab per other member for an admin only (e1). */
export function waitingTabs(views: readonly PortfolioTab[] | undefined, admin: boolean): PortfolioTab[] {
	const all = views?.length ? views : [{ id: HOUSEHOLD_VIEW, label: 'Household' }];
	return admin ? [...all] : all.filter((v) => v.id === HOUSEHOLD_VIEW || v.label === 'Me');
}

/** The tab that is on: the pill's choice, or the household's when the pill names a view this card has no tab for. */
export function tabOn(tabs: readonly PortfolioTab[], pill: string): string {
	return tabs.some((t) => t.id === pill) ? pill : HOUSEHOLD_VIEW;
}

/** The rows shown: the first few until More is opened, then all of them. */
export function rowsShown(p: Pick<Portfolio, 'rows' | 'fold'>, open: boolean): PortfolioRow[] {
	return open ? p.rows : p.rows.slice(0, p.fold);
}

/** More's label, "More (2)", or "Fewer" once it is open; none when every row fits. */
export function moreLabel(p: Pick<Portfolio, 'rows' | 'fold'>, open: boolean): string | undefined {
	const rest = p.rows.length - p.fold;
	if (rest <= 0) return undefined;
	return open ? 'Fewer' : `More (${String(rest)})`;
}

/** ▲ beside a rise, ▼ beside a fall: never colour alone. */
export function arrow(move: Pick<PortfolioMove, 'tone'>): string {
	return move.tone === 'up' ? '▲ ' : move.tone === 'down' ? '▼ ' : '';
}

/** The card's plain line: with Hide amounts on, the one that names no amount. */
export function plainOf(p: Pick<Portfolio, 'plain' | 'plainHidden'>, privacy: boolean): string {
	return privacy ? p.plainHidden : p.plain;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** "Friday", the close the holdings are valued at, from the rates' ISO day; "the day" before the rates are read. */
export function closeDay(iso: string | undefined): string {
	if (!iso) return 'the day';
	const [y = 0, m = 1, d = 1] = iso.slice(0, 10).split('-').map(Number);
	return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? 'the day';
}
