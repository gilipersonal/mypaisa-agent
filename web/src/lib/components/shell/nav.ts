/** The shell's places (Shell 1a): the sidebar's pages from 1024 px, and the five tabs under it: Chat, Home, Assets,
 * Projection and More, with the other pages a tap away under More (the owner, 5 Nov 2026, MA-334). From 600 px the Chat tab
 * opens the chat as a sheet over the page it is on; under 600 px it is the chat's own page (MA-357). A page not built
 * yet opens the shell's "not here yet" page, so the shell is drawn whole from its first story (MA-199). */
import type { PathnameWithSearchOrHash as Pathname } from '$app/types';
import { TestIDs, type TestID } from '#lib/test-ids.ts';

export interface Place {
	href: Pathname;
	label: string;
	icon: string;
	testId?: TestID;
	/** The sidebar's link to this place, from 1024 px (MA-304); `testId` is the tab bar's, under it. */
	sideId?: TestID;
}

export const PAGES: readonly Place[] = [
	{ href: '/', label: 'Home', icon: 'house', sideId: TestIDs.sideHome },
	{ href: '/assets', label: 'Assets', icon: 'wallet', sideId: TestIDs.sideAssets },
	{ href: '/debts', label: 'Debts', icon: 'landmark', sideId: TestIDs.sideDebts },
	{ href: '/budget', label: 'Budget', icon: 'chart-pie', sideId: TestIDs.sideBudget },
	{ href: '/projection', label: 'Projection', icon: 'trending-up', sideId: TestIDs.sideProjection },
	{ href: '/activity', label: 'Activity', icon: 'activity', sideId: TestIDs.sideActivity },
	{ href: '/audit', label: 'Audit', icon: 'clipboard-check', sideId: TestIDs.sideAudit },
	{ href: '/you', label: 'You', icon: 'circle-user', sideId: TestIDs.sideYou }
];

export const ADMIN: Place = { href: '/admin', label: 'Admin center', icon: 'shield', sideId: TestIDs.sideAdmin };

export const MORE: Place = { href: '/more', label: 'More', icon: 'menu', testId: TestIDs.tabMore };

/** The Chat tab: the chat's page under 600 px, the sheet's opener from 600 px. */
export const CHAT_TAB: Place = {
	href: '/chat',
	label: 'Chat',
	icon: 'message-circle',
	testId: TestIDs.tabChat,
	sideId: TestIDs.sideChat
};

export const TABS: readonly Place[] = [
	CHAT_TAB,
	{ href: '/', label: 'Home', icon: 'house', testId: TestIDs.tabHome },
	{ href: '/assets', label: 'Assets', icon: 'wallet', testId: TestIDs.tabAssets },
	{ href: '/projection', label: 'Projection', icon: 'trending-up', testId: TestIDs.tabProjection },
	MORE
];

/** What More lists: every page that has no tab of its own, the Admin center last. */
export const MORE_PAGES: readonly Place[] = [...PAGES.filter((p) => !TABS.some((t) => t.href === p.href)), ADMIN];

/** The page a path belongs to; `/chat` stands for Home's page, with the chat as the tab. */
export function placeOf(path: string): Place | undefined {
	const p = path === '/chat' ? '/' : path.replace(/\/+$/, '') || '/';
	return [...PAGES, ADMIN, MORE].find(
		(place) => place.href === p || (place.href !== '/' && p.startsWith(`${String(place.href)}/`))
	);
}

export function isCurrent(place: Place, path: string): boolean {
	if (place.href === '/chat') return path === '/chat';
	if (place.href === '/') return path === '/';
	// More is current on its own page and on every page it lists.
	if (place === MORE) return path === MORE.href || MORE_PAGES.some((p) => isCurrent(p, path));
	return path === place.href || path.startsWith(`${String(place.href)}/`);
}

/** The tab that is current when the Chat tab opens a sheet (from 600 px) rather than a page: Chat never is, and its
 * address, `/chat`, shows Home with the sheet over it, so Home is. Under 600 px it is `isCurrent`. */
export function isCurrentTab(tab: Place, path: string, chatIsSheet: boolean): boolean {
	if (!chatIsSheet) return isCurrent(tab, path);
	if (tab === CHAT_TAB) return false;
	return isCurrent(tab, path === '/chat' ? '/' : path);
}

/** Where a chat card's foot row goes (MA-80 a1, "Open it on Assets ›"): the page its `go.<page>` names, at the record
 * when it names one (`assets/ppfas`, `debts/hdfc`). Anything else stays where it is. */
export type CardTarget =
	| { page: 'home' | 'budget' | 'assets' | 'debts' | 'projection' | 'audit' | 'activity' }
	| { page: 'assets' | 'debts'; id: string }
	| { page: 'audit'; query: string };

/** MA-40: Audit at one row (`audit?row=12`) or on all time (`audit?range=all`); MA-37: Files at one file, opened in the
 * viewer or not (`audit?view=files&file=<id>&open=<id>`); nothing else rides on the address. */
const AUDIT_QUERY = /^audit\?(row=[1-9][0-9]{0,8}|range=all|view=files&file=([a-z0-9_-]{1,80})(?:&open=\2)?)$/;

export function cardTarget(to: string): CardTarget | undefined {
	const record = /^(assets|debts)\/([a-z0-9_-]+)$/.exec(to);
	if (record?.[1] && record[2]) return { page: record[1] as 'assets' | 'debts', id: record[2] };
	const audit = AUDIT_QUERY.exec(to);
	if (audit?.[1]) return { page: 'audit', query: audit[1] };
	const pages = ['home', 'budget', 'assets', 'debts', 'projection', 'audit', 'activity'] as const;
	const page = pages.find((p) => p === to);
	return page ? { page } : undefined;
}
