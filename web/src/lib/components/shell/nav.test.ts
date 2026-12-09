import { describe, expect, it } from 'vitest';
import { TestIDs } from '#lib/test-ids.ts';
import { ADMIN, CHAT_TAB, MORE, MORE_PAGES, PAGES, TABS, cardTarget, isCurrent, isCurrentTab, placeOf } from './nav.ts';

describe('the shell places', () => {
	it('finds the page a path belongs to, the Chat tab standing for Home', () => {
		expect(placeOf('/')?.label).toBe('Home');
		expect(placeOf('/chat')?.label).toBe('Home');
		expect(placeOf('/assets/')?.label).toBe('Assets');
		expect(placeOf('/admin')).toBe(ADMIN);
		expect(placeOf('/more')).toBe(MORE);
		expect(placeOf('/nowhere')).toBeUndefined();
	});

	it('marks the current tab', () => {
		const [chat, home, assets] = TABS;
		expect(chat && isCurrent(chat, '/chat')).toBe(true);
		expect(chat && isCurrent(chat, '/')).toBe(false);
		expect(home && isCurrent(home, '/')).toBe(true);
		expect(home && isCurrent(home, '/chat')).toBe(false);
		expect(assets && isCurrent(assets, '/assets/home')).toBe(true);
		expect(PAGES.map((p) => p.label)).toEqual([
			'Home',
			'Assets',
			'Debts',
			'Budget',
			'Projection',
			'Activity',
			'Audit',
			'You'
		]);
	});

	it('holds Chat, Home, Assets, Projection and More under 1024 px, the other pages under More', () => {
		expect(TABS.map((t) => t.label)).toEqual(['Chat', 'Home', 'Assets', 'Projection', 'More']);
		expect(MORE_PAGES.map((p) => p.label)).toEqual(['Debts', 'Budget', 'Activity', 'Audit', 'You', 'Admin center']);
		expect(isCurrent(MORE, '/more')).toBe(true);
		expect(isCurrent(MORE, '/activity/run-1')).toBe(true);
		expect(isCurrent(MORE, '/admin')).toBe(true);
		expect(isCurrent(MORE, '/assets')).toBe(false);
		expect(isCurrent(MORE, '/')).toBe(false);
	});

	it('opens the chat from the Chat tab as a sheet from 600 px: Chat is never the current tab, and /chat is Home', () => {
		const [chat, home, assets] = TABS;
		expect(chat).toBe(CHAT_TAB);
		expect(CHAT_TAB.href).toBe('/chat');
		expect(home && isCurrentTab(home, '/chat', true)).toBe(true);
		expect(isCurrentTab(CHAT_TAB, '/chat', true)).toBe(false);
		expect(isCurrentTab(CHAT_TAB, '/', true)).toBe(false);
		expect(home && isCurrentTab(home, '/', true)).toBe(true);
		expect(assets && isCurrentTab(assets, '/assets', true)).toBe(true);
		expect(isCurrentTab(MORE, '/budget', true)).toBe(true);
	});

	it('keeps the Chat tab’s page under 600 px', () => {
		const [, home] = TABS;
		expect(isCurrentTab(CHAT_TAB, '/chat', false)).toBe(true);
		expect(home && isCurrentTab(home, '/chat', false)).toBe(false);
		expect(home && isCurrentTab(home, '/', false)).toBe(true);
	});

	it('names every sidebar link for tests, apart from the tab bar’s names (MA-304)', () => {
		const side = [CHAT_TAB, ...PAGES, ADMIN].map((p) => p.sideId);
		expect(side).toEqual([
			TestIDs.sideChat,
			TestIDs.sideHome,
			TestIDs.sideAssets,
			TestIDs.sideDebts,
			TestIDs.sideBudget,
			TestIDs.sideProjection,
			TestIDs.sideActivity,
			TestIDs.sideAudit,
			TestIDs.sideYou,
			TestIDs.sideAdmin
		]);
		expect(new Set(side).size).toBe(side.length);
		expect(side.some((id) => TABS.some((t) => t.testId === id))).toBe(false);
	});
});

describe('MA-80 AC2: a card’s foot row opens its page at the record', () => {
	it('reads the record from go.<page>/<id>, a page from go.<page>, and nothing else', () => {
		expect(cardTarget('assets/ppfas')).toEqual({ page: 'assets', id: 'ppfas' });
		expect(cardTarget('assets/monzo_savings')).toEqual({ page: 'assets', id: 'monzo_savings' });
		expect(cardTarget('debts/hdfc')).toEqual({ page: 'debts', id: 'hdfc' });
		expect(cardTarget('home')).toEqual({ page: 'home' });
		expect(cardTarget('budget')).toEqual({ page: 'budget' });
		expect(cardTarget('admin')).toBeUndefined();
		expect(cardTarget('assets/')).toBeUndefined();
	});

	it('MA-40 AC1: opens Audit at one row or on all time, and nothing else from the address', () => {
		expect(cardTarget('audit?row=12')).toEqual({ page: 'audit', query: 'row=12' });
		expect(cardTarget('audit?range=all')).toEqual({ page: 'audit', query: 'range=all' });
		expect(cardTarget('audit?row=0')).toBeUndefined();
		expect(cardTarget('audit?row=12&who=x')).toBeUndefined();
		expect(cardTarget('audit?range=week')).toBeUndefined();
		expect(cardTarget('audit?open=javascript:alert(1)')).toBeUndefined();
		expect(cardTarget('budget/2026-10')).toBeUndefined();
		expect(cardTarget('assets/../admin')).toBeUndefined();
	});

	it('refuses a link that would leave the app or reach past a record', () => {
		for (const to of [
			'javascript:alert(1)',
			'//evil.com',
			'https://evil.com',
			'http://evil.com/assets/ppfas',
			'assets/x?y',
			'assets/x#y',
			'assets/../admin',
			'assets/x/y',
			'assets/%2e%2e',
			'assets/PPFAS',
			'/assets/ppfas',
			'assets/ppfas/',
			'home/',
			'budget/',
			'/home',
			'Home',
			' home',
			'home\n',
			'assets/ppfas\n',
			'admin',
			'you',
			''
		])
			expect(cardTarget(to), JSON.stringify(to)).toBeUndefined();
	});
});

describe('MA-37 AC5: Open it in Files and Open the file open Files at the file', () => {
	it('MA-37 AC5: reads Files at one file, opened in the viewer or not, and nothing else', () => {
		expect(cardTarget('audit?view=files&file=aviva')).toEqual({ page: 'audit', query: 'view=files&file=aviva' });
		expect(cardTarget('audit?view=files&file=chat-1-x&open=chat-1-x')).toEqual({
			page: 'audit',
			query: 'view=files&file=chat-1-x&open=chat-1-x'
		});
		expect(cardTarget('audit?view=files&file=a&open=b')).toBeUndefined();
		expect(cardTarget('audit?view=files&file=A/../x')).toBeUndefined();
		expect(cardTarget('audit?view=files')).toBeUndefined();
	});
});
