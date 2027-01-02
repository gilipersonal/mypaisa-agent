// MA-477: every document in `backend/tests/golden/home-page/`, which the backend writes from made-up households and holds
// its api to (docs/backend/home-month-design.md §6), drawn through the api's own typed source as Home draws it. The web
// works out no figure of Home's, so one the page cannot draw, or cannot hide, or a link that goes nowhere, fails here.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { createApiClient } from '#lib/api/client.ts';
import { homeQuery, overviewQuery } from '#lib/api/queries.ts';
import { ApiWealthSource, homeSeam } from '#lib/api/wealth-api.ts';
import { CompositeWealthSource } from '#lib/api/wealth-composite.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { keptCount } from '#lib/components/lists/paging.ts';
import { isAssetKind } from '#lib/components/records/kinds.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { buildOverview } from '#lib/stub/overview.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import type { Home, HomeMonths } from '#lib/wealth/home.ts';
import type { Fig, Overview } from '#lib/wealth/overview.ts';
import HomeCase from './HomeCase.svelte';

const GOLDEN = fileURLToPath(new URL('../../../../../../backend/tests/golden/', import.meta.url));
const ROUTES = fileURLToPath(new URL('../../../../routes/', import.meta.url));
const read = (file: string): unknown => JSON.parse(readFileSync(`${GOLDEN}${file}`, 'utf8'));
const NAMES = readdirSync(`${GOLDEN}home-page`)
	.filter((f) => f.endsWith('.json'))
	.map((f) => f.slice(0, -5));
const home = (name: string): Home => homeSeam(read(`home-page/${name}.json`) as components['schemas']['Home']);
const pages = NAMES.flatMap((name) => {
	const { page } = home(name);
	return page ? [{ name, page }] : [];
});

function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const clean = (h: string) => stripAll(h, /<!--[^>]*-->/g);
const words = (h: string) =>
	clean(h)
		.replace(/<[^>]+>/g, ' ')
		.replace(/&amp;/g, '&')
		.replace(/\s+/g, ' ')
		.trim();
/** Amounts in what is read or heard; a rate is no one's money. */
const leaks = (h: string): string[] =>
	[...stripAll(h, /£1 = [₹$€][\d.,]+/g).matchAll(/.{0,40}[£₹$€]\s?\d.{0,10}/g)].map((m) => m[0]);
const written = (fig: Fig) => formatMoney(fig.amount, fig.currency, { whole: true });
const BROKEN = /undefined|NaN|\[object|Infinity/;

/** A golden without its house: how Home is drawn from a document that has none, or should the picture not arrive
 * (MA-504). With it the page is fetched and drawn after the figures, and `house.test.ts` draws every one of these
 * documents that way. */
function flat(name: string): unknown {
	const whole = read(`home-page/${name}.json`) as { page?: { house?: unknown } };
	delete whole.page?.house;
	return whole;
}

/** Home as the app draws it: the api's source answered from the golden files. */
async function drawn(name: string, hidden = false, overview = 'overview.empty'): Promise<string> {
	const answers: Record<string, unknown> = {
		'/v1/home': flat(name),
		'/v1/overview': read(`home/${overview}.json`)
	};
	const answer = (input: Request) =>
		Promise.resolve(
			new Response(JSON.stringify(answers[new URL(input.url).pathname]), {
				headers: { 'content-type': 'application/json' }
			})
		);
	const api = new ApiWealthSource(createApiClient('http://api.test', answer as typeof fetch));
	const source: WealthSource = new CompositeWealthSource(api, new StubWealthSource(new StubHousehold()));
	const client = new QueryClient();
	const { view } = await client.query(homeQuery(source, 'household', 'GBP'));
	await client.query(overviewQuery(source, view, 'GBP'));
	return clean(render(PageAskCase, { props: { page: 'home' as const, source, client, hidden } }).body);
}
const at = (page: HomeMonths, props: { month?: number; part?: string; hidden?: boolean } = {}) =>
	clean(render(HomeCase, { props: { page, ...props } }).body);

/** The months worth looking at: today, the next, each loan's last, each deposit's, and the last of all. */
const monthsOf = (page: HomeMonths): number[] => {
	const ends = [...page.loans, ...(page.payouts?.items ?? [])].flatMap((x) => x.atMonth ?? []);
	return [...new Set([0, 1, ...ends, page.months.length - 1])].filter((m) => m < page.months.length);
};
const hrefs = (h: string) => [...h.matchAll(/ href="([^"]*)"/g)].map((m) => m[1] ?? '');

describe('MA-477: every Home the backend writes, drawn', () => {
	it('MA-477 AC6: every state in the contract is here, and household-v5’s in each currency', () => {
		expect(NAMES).toEqual(
			expect.arrayContaining([
				...['board', 'viewer', 'member', 'nothing-owed', 'nothing-ends', 'owes-more', 'long-names', 'empty'],
				...['GBP', 'INR', 'USD', 'EUR'].map((c) => `v5.akash.household.${c}`)
			])
		);
	});

	it.each(pages)(
		'MA-477 AC1: $name leads with total wealth, then what is owed and net worth',
		async ({ name, page }) => {
			const h = await drawn(name);
			const said = words(h);
			expect(said).not.toMatch(BROKEN);
			const total = page.total.figs.find((f) => f.currency === home(name).currency) ?? page.total.figs[0];
			if (!total) throw new Error('no total');
			expect(said).toContain(page.total.label);
			expect(said).toContain(written(total.fig));
			for (const s of page.total.stats) expect(said).toContain(s.label);
			for (const label of [page.owedLabel, page.netLabel]) expect(said).toContain(label);
			expect(said.indexOf(page.total.label)).toBeLessThan(said.indexOf(page.owedLabel));
			expect(said).toContain(home(name).foot);
		}
	);

	it.each(pages)('MA-477 AC2: $name draws its line, or says in words why there is none', ({ page }) => {
		const said = words(at(page));
		if (page.debt === 'none') expect(said).toContain(page.noneText);
		if (page.debt === 'stays') expect(said).toContain(page.staysText);
		expect(at(page).includes('role="slider"')).toBe(page.debt === 'falls');
	});

	it.each(pages)('MA-477 AC3: $name draws every month a loan or a deposit ends in', ({ page }) => {
		for (const month of monthsOf(page)) {
			const read = page.months[month];
			if (!read) throw new Error('no month');
			const said = words(at(page, { month }));
			expect(said, read.label).not.toMatch(BROKEN);
			expect(said).toContain(written(read.owed));
			expect(said).toContain(written(read.net));
			if (page.debt === 'falls') expect(said).toContain(read.label);
		}
	});

	it.each(pages)(
		'MA-481 AC1: $name draws one leaf for each day money arrives, and a row for each payout',
		({ page }) => {
			const items = page.payouts?.items ?? [];
			const h = at(page);
			const drawn = [...h.matchAll(/<(?:button|span)[^>]* class="hm-leaf"/g)];
			expect(drawn).toHaveLength(new Set(items.map((p) => p.on)).size);
			expect(h.split('data-testid="mp.home.payout"')).toHaveLength(items.length + 1);
			for (const p of items) expect(words(h)).toContain(p.digits ? `${p.place} ${p.digits}` : p.place);
		}
	);

	it.each(pages)('MA-477 AC4: $name draws every part of what is owned', ({ page }) => {
		for (const p of page.picks) {
			const said = words(at(page, { part: p.id }));
			expect(said, p.id).not.toMatch(BROKEN);
			expect(said, p.id).toContain(p.own.title);
			expect(said, p.id).toContain(written(p.own.fig));
			for (const row of p.largest.rows.slice(0, 5)) expect(said, p.id).toContain(row.name);
		}
	});

	it.each(pages)('MA-477 AC5: $name leaves no amount anywhere with amounts hidden', async ({ name, page }) => {
		expect(leaks(await drawn(name, true))).toEqual([]);
		for (const month of monthsOf(page)) expect(leaks(at(page, { month, hidden: true })), String(month)).toEqual([]);
		for (const p of page.picks) expect(leaks(at(page, { part: p.id, hidden: true })), p.id).toEqual([]);
	});

	it('MA-477 AC5: a viewer’s copy holds no amount to leak: every figure is nought before the page hides it', () => {
		const viewer = home('viewer');
		expect(viewer.masked).toBe(true);
		const amounts = [...JSON.stringify(viewer).matchAll(/"amount":"([^"]*)"/g)].map((m) => Number(m[1]));
		expect(amounts.length).toBeGreaterThan(10);
		expect(amounts.every((a) => a === 0)).toBe(true);
	});

	it('MA-477 AC5: a viewer’s page says nothing of what is owed against what is owned, and draws the rest', () => {
		const page = (name: string) => pages.find((p) => p.name === name)?.page ?? expect.fail();
		const [seen, whole] = [at(page('viewer'), { hidden: true }), at(page('board'), { hidden: true })];
		for (const part of ['hm-split', 'of what we own is owed']) {
			expect(whole).toContain(part);
			expect(seen).not.toContain(part);
		}
		expect(words(seen)).not.toMatch(BROKEN);
		expect(seen).toContain('role="slider"');
	});

	it.each(['viewer', 'member'])('MA-477 AC5: on the %s’s copy a member they have no tab for is not pressed', (name) => {
		const { page } = pages.find((p) => p.name === name) ?? expect.fail();
		const bars = (h: string) => [...h.matchAll(/<(button|div)[^>]* class="hm-wr/g)].map((m) => m[1]);
		const [whole] = page.picks;
		if (!whole) throw new Error('nothing owned');
		const open = (id: string) => (page.picks.some((p) => p.id === id) ? 'button' : 'div');
		expect(bars(at(page))).toEqual([
			...whole.whose.members.map((b) => open(b.id)),
			...whole.whose.countries.map(() => 'button')
		]);
		expect(whole.whose.members.map((b) => open(b.id))).toContain('div');
		// Who has what of a kind is not theirs to see, so the card keeps to where it is.
		const kind = page.picks.find((p) => p.id.startsWith('kind:')) ?? expect.fail();
		const picked = at(page, { part: kind.id });
		expect(words(picked)).not.toContain('By member');
		expect(bars(picked)).toHaveLength(whole.whose.countries.length);
	});

	it.each(pages)('MA-477 AC8: every link on $name opens a record or a page there is', ({ name, page }) => {
		const debts = new Set(page.loans.map((l) => l.id));
		const assets = new Set([
			...(page.payouts?.items ?? []).map((p) => p.id),
			...page.picks.flatMap((p) => p.largest.rows.map((r) => r.id))
		]);
		const real = (href: string): boolean => {
			const [, area = '', first, last] = href.split('/');
			if (first === undefined) return ['assets', 'debts'].includes(area) && existsSync(`${ROUTES}${area}/+page.svelte`);
			const id = decodeURIComponent(first);
			if (last !== undefined) return area === 'assets' && first === 'kind' && isAssetKind(last);
			return area === 'debts' ? debts.has(id) : area === 'assets' && assets.has(id);
		};
		const links = new Set(page.picks.flatMap((p) => hrefs(at(page, { part: p.id }))).concat(hrefs(at(page))));
		expect([...links].filter((href) => !real(href))).toEqual([]);
		// past five loans the page keeps its first three, and the rest open over it (MA-465)
		const kept = page.loans.slice(0, keptCount(page.loans.length));
		for (const loan of kept) expect(links, loan.name).toContain(loan.href);
		// a payout's link is in what it opens (MA-483)
		for (const p of page.payouts?.items ?? []) expect(real(p.href), p.name).toBe(true);
		for (const row of page.picks.flatMap((p) => p.largest.rows.slice(0, 5)))
			expect(links, row.name).toContain(row.href);
		if (!name.startsWith('v5.')) return;
		const v5 = new StubHousehold();
		for (const id of debts)
			expect(
				v5.debts.some((d) => d.id === id),
				id
			).toBe(true);
		for (const id of assets)
			expect(
				v5.assets.some((a) => a.id === id),
				id
			).toBe(true);
	});

	it('MA-477 AC6: a household with no records keeps the empty Home, its words and its ways to begin', async () => {
		const h = await drawn('empty');
		const said = words(h);
		const overview = read('home/overview.empty.json') as components['schemas']['Overview'];
		expect(home('empty').page).toBeUndefined();
		expect(said).toContain('Nothing here yet');
		expect(said).not.toMatch(/Total wealth|£0/);
		expect(h).not.toContain('role="slider"');
		const start = overview.rows.flatMap((r) => r.columns.flat()).find((c) => c.id === 'start');
		const ways =
			start?.parts.flatMap((p) => ('items' in p ? (p.items as { title: string; note: string }[]) : [])) ?? [];
		expect(ways.length).toBeGreaterThan(2);
		const buttons = [...h.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map((b) => words(b[1] ?? ''));
		for (const way of ways)
			expect(
				buttons.filter((b) => b.includes(way.title)),
				way.title
			).toHaveLength(1);
	});

	it('MA-391: no overview for a household with no records sends a figure for the empty Home’s hero to draw', () => {
		const stub = buildOverview(new StubHousehold({ empty: true }), 'household', 'GBP');
		for (const o of [read('home/overview.empty.json') as Overview, stub]) {
			expect(o.empty).toBe(true);
			expect(Object.keys(o.hero).sort()).toEqual(['line', 'over', 'rate']);
		}
	});

	it('MA-391: the empty Home shows its shapes, never the old Home’s cards, while the first record lands', async () => {
		const h = await drawn('empty', false, 'overview.akash.household.GBP');
		expect(words(h)).toContain("Reading the household's figures…");
		expect(h).toContain('mp-skel');
		expect(words(h)).not.toMatch(/Largest assets|Nothing here yet|£\d{3}/);
	});
});
