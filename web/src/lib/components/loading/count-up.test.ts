// MA-390, MA-391: the one component a headline figure counts with, drawn part-way through its count: what is seen, what a
// screen reader reads, and that every page's headline is drawn with it. When it counts is counting.svelte.effect.test.ts's:
// an effect never runs where Svelte draws to a string, so here the frame it is at is given.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiClient } from '#lib/api/client.ts';
import {
	assetQuery,
	assetsQuery,
	budgetQuery,
	debtQuery,
	debtsQuery,
	homeQuery,
	projectionQuery
} from '#lib/api/queries.ts';
import { ApiWealthSource } from '#lib/api/wealth-api.ts';
import { CompositeWealthSource } from '#lib/api/wealth-composite.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import HomeIslesCase from '#lib/components/home/isles/HomeIslesCase.svelte';
import AssetsIslesCase from '#lib/components/records/isles/AssetsIslesCase.svelte';
import { pageOf } from '#lib/components/records/isles/made-up.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { MASK } from '#lib/privacy/mask.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import type { Home } from '#lib/wealth/home.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { DEFAULT_HORIZON } from '#lib/wealth/projection.ts';
import { NO_FILTERS, type AssetsPage, type RecordSheet } from '#lib/wealth/records.ts';
import CountCase from './CountCase.svelte';
import { BRISK, PACE } from './count.ts';
import type { Counted } from './counting.svelte.ts';

/** The frame every count is at, and what each was asked. */
const at = vi.hoisted(() => ({ frame: undefined as string | undefined, asked: [] as unknown[] }));
vi.mock('./counting.svelte.ts', () => ({
	countOnce: (read: () => Counted) => {
		at.asked.push(read());
		return { frame: read().hidden || !read().count ? undefined : at.frame };
	}
}));
beforeEach(() => {
	at.frame = '1703';
	at.asked = [];
});

/** Removes Svelte's hydration comments, again until none is left (one pass can leave a new `<!--`). */
function strip(html: string): string {
	let out = html;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(/<!--[^>]*-->/g, '');
	}
	return out;
}
/** The one figure counting in the markup: its frames, whether they are kept from a screen reader, and what it reads. */
function read(html: string) {
	const found = [
		...html.matchAll(
			/<span class="mp-count ([^"]*)"><span class="([^"]*)">([^<]*|<span role="img"[^>]*>[^<]*<\/span>)<\/span>(?:<span class="mp-count-now"([^>]*)>([^<]*)<\/span>)?<\/span>/g
		)
	];
	expect(found).toHaveLength(1);
	const [, how = '', real = '', heard = '', kept, seen] = found[0] ?? [];
	return {
		how: how.trim(),
		apart: real.includes('sr-only'),
		heard: /^(?:<span role="img"[^>]*>)?([^<]*)/.exec(heard)?.[1]?.trim(),
		seen: seen?.trim(),
		unheard: kept?.includes('aria-hidden="true"')
	};
}

const fig = { amount: '1946.37', currency: 'GBP' } as const;
const drawn = (props: { on?: boolean; hold?: 'start' | 'end' } = {}) =>
	strip(render(CountCase, { props: { on: false, fig, ...props } }).body);

describe('MA-391: a figure counting is seen, and only the real one is read', () => {
	it('MA-391: the frames take its place, and it is there for a screen reader alone', () => {
		expect(read(drawn())).toEqual({ how: 'flows on', apart: true, heard: '£1,946', seen: '£1,703', unheard: true });
	});

	it('MA-391: held at an edge, it keeps its place, clear, under the frames', () => {
		for (const hold of ['start', 'end'] as const)
			expect(read(drawn({ hold }))).toEqual({
				how: `${hold} on`,
				apart: false,
				heard: '£1,946',
				seen: '£1,703',
				unheard: true
			});
		const css = readFileSync(fileURLToPath(new URL('../../styles/loading.css', import.meta.url)), 'utf8');
		expect(css).toMatch(/\.mp-count:is\(\.start, \.end\)\.on > \.mp-count-end \{\s*opacity: 0;/);
	});

	it('MA-391: landed, it is the api’s own figure alone', () => {
		at.frame = undefined;
		expect(read(drawn())).toEqual({
			how: 'flows',
			apart: false,
			heard: '£1,946',
			seen: undefined,
			unheard: undefined
		});
	});

	it('MA-391: with amounts hidden it is the mask, and no figure reaches the page', () => {
		const out = drawn({ on: true });
		expect(read(out)).toMatchObject({ how: 'flows', heard: `£${MASK}`, seen: undefined });
		expect(out).not.toMatch(/1,?(946|703)/);
	});
});

const GOLDEN = fileURLToPath(new URL('../../../../../backend/tests/golden/', import.meta.url));
const golden = (file: string): unknown => JSON.parse(readFileSync(`${GOLDEN}${file}`, 'utf8'));
const HOME = golden('home-page/v5.akash.household.GBP.json') as Home;
/** Home where there are no islands; with them its headline is `HomeIsles`' own, below (MA-497). */
const isles = HOME.page?.isles;
delete HOME.page?.isles;
const ASSETS = golden('assets/assets.akash.household.GBP.json') as AssetsPage;
const DEBTS = golden('debts/debts.akash.household.GBP.json') as AssetsPage;
const EDITED = golden('assets/asset.akash.home.GBP.json') as RecordSheet;
const DEBT = golden('debts/debt.akash.mortgage.GBP.json') as RecordSheet;
const { valueEdit, ...PLAIN } = EDITED;

type Page = 'home' | 'assets' | 'debts' | 'budget' | 'projection';
/** A page as the app draws it, its first figures just read. */
async function page(name: Page, sheet?: RecordSheet, hidden = false): Promise<string> {
	const docs: Record<string, unknown> = { '/v1/home': HOME, '/v1/assets': ASSETS, '/v1/debts': DEBTS };
	const answer = (input: Request) =>
		Promise.resolve(
			new Response(JSON.stringify(docs[new URL(input.url).pathname] ?? sheet), {
				headers: { 'content-type': 'application/json' }
			})
		);
	const api = new ApiWealthSource(createApiClient('http://api.test', answer as typeof fetch));
	const source = new CompositeWealthSource(api, new StubWealthSource(new StubHousehold()));
	const client = new QueryClient();
	const reads = {
		home: () => client.query(homeQuery(source, 'household', 'GBP')),
		assets: () => client.query(assetsQuery(source, 'household', 'GBP', NO_FILTERS)),
		debts: () => client.query(debtsQuery(source, 'household', 'GBP')),
		budget: () => client.query(budgetQuery(source, { view: 'household', currency: 'GBP' })),
		projection: () => client.query(projectionQuery(source, DEFAULT_HORIZON, 'nominal', 'GBP'))
	};
	await reads[name]();
	if (sheet && name === 'debts') await client.query(debtQuery(source, sheet.id, 'GBP'));
	else if (sheet) await client.query(assetQuery(source, sheet.id, 'GBP'));
	const props = { page: name, source, client, hidden, ...(sheet ? { id: sheet.id } : {}) };
	return strip(render(PageAskCase, { props }).body);
}
const words = (f: Fig) => formatMoney(f.amount, f.currency, { whole: !/\.\d*[1-9]/.test(f.amount) });
const total = HOME.page?.total.figs.find((f) => f.currency === 'GBP')?.fig;

describe('MA-391: every page’s headline counts with the one component', () => {
	it.each([
		['Home', 'home', undefined, total],
		['Assets', 'assets', undefined, ASSETS.summary.hero.total],
		['Debts', 'debts', undefined, DEBTS.summary.hero.total],
		['an asset with its pencil', 'assets', EDITED, EDITED.value],
		['an asset without one', 'assets', PLAIN, PLAIN.value],
		['a debt', 'debts', DEBT, DEBT.value]
	] as const)('MA-391: %s, its room growing with the digits as it always has', async (_name, name, sheet, real) => {
		if (!real) throw new Error('no figure');
		const h = await page(name, sheet);
		const now = read(h);
		expect(now).toMatchObject({ how: 'flows on', apart: true, heard: words(real), unheard: true });
		expect(now.seen).toMatch(/^[£₹]1,703$/);
		expect(at.asked).toMatchObject([{ fig: real, count: true, hidden: false, pace: PACE }]);
	});

	it.each([
		['Budget', 'budget', 'end on'],
		['the Projection', 'projection', 'start on']
	] as const)('MA-391: %s, at its brisk pace, its room held', async (_name, name, how) => {
		expect(read(await page(name))).toMatchObject({ how, apart: false, seen: '£1,703', unheard: true });
		expect(at.asked).toMatchObject([{ count: true, pace: BRISK }]);
	});

	it('MA-391: Home and Assets drawn as islands (MA-497) count the same way, and never when hidden', () => {
		const { page } = HOME;
		if (!page || !isles || !total) throw new Error('no islands');
		const assets = pageOf();
		const drawnWith = (hidden: boolean) => [
			{ real: total, h: render(HomeIslesCase, { props: { page, isles, hidden } }).body },
			{ real: assets.summary.hero.total, h: render(AssetsIslesCase, { props: { page: assets, hidden } }).body }
		];
		for (const { real, h } of drawnWith(false))
			expect(read(strip(h))).toMatchObject({ heard: words(real), seen: '£1,703', unheard: true });
		for (const { h } of drawnWith(true)) expect(read(strip(h))).toMatchObject({ seen: undefined });
	});

	it('MA-391: an asset’s value is inside its pencil only where it can be corrected', async () => {
		expect(valueEdit).toBeDefined();
		const pencil = /class="cx-fig[^>]*>\s*<span><span><span class="mp-count/;
		expect(await page('assets', EDITED)).toMatch(pencil);
		expect(await page('assets', PLAIN)).not.toMatch(pencil);
	});

	it.each([
		['home', undefined],
		['assets', undefined],
		['debts', undefined],
		['assets', EDITED]
	] as const)('MA-391: with amounts hidden %s never counts', async (name, sheet) => {
		expect(read(await page(name, sheet, true))).toMatchObject({ how: 'flows', seen: undefined });
		expect(at.asked).toMatchObject([{ hidden: true }]);
	});
});
