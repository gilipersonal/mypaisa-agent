// MA-396: Assets and an asset's sheet as the api masks them for a viewer, drawn with the reader's own Hide amounts off.
// The backend's golden documents, made up, are masked here the way the contract says: every amount "0", no pencil, the
// amounts inside words and on a scale already dots, no part of a kind and no split both ways, and `masked`.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '#lib/api/client.ts';
import { assetQuery, assetsQuery } from '#lib/api/queries.ts';
import { ApiWealthSource } from '#lib/api/wealth-api.ts';
import { CompositeWealthSource } from '#lib/api/wealth-composite.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import type { PrivacyMode } from '#lib/components/shell/privacy.svelte.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { NO_FILTERS, type AssetsPage, type ListGroup, type ListRow } from '#lib/wealth/records.ts';
import type { Trail } from '#lib/wealth/trail.ts';
import { pieces, spoken } from './mask.ts';
import TrailCases from './TrailCases.svelte';
import type { TrailCase } from './trail-cases.ts';
import { ranked, rowsHead } from './trail.ts';

// An effect never runs where Svelte draws to a string, so what the page asks to hold is held at once. The effect itself
// is proved in masked.svelte.effect.test.ts.
vi.mock('./masked.svelte.ts', () => ({
	hideWhileMasked: (privacy: PrivacyMode, drawn: () => readonly ({ masked?: boolean } | undefined)[]) => {
		if (drawn().some((d) => d?.masked === true)) privacy.hold();
	}
}));

const GOLDEN = fileURLToPath(new URL('../../../../../backend/tests/golden/', import.meta.url));
const read = (file: string): unknown => JSON.parse(readFileSync(`${GOLDEN}${file}`, 'utf8'));
const DOTS = '••••';
const AMOUNT = /(£1 = [₹$€][\d.,]+)|([£₹$€])\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:k|m|lakh|crore)\b)?/g;
const LEFT_OUT = new Set(['edit', 'edits', 'valueEdit', 'part', 'cross']);

/** A document as the contract says a viewer is sent it. */
function mask(value: unknown): unknown {
	if (typeof value === 'string')
		return value.replace(AMOUNT, (_all, rate?: string, sign?: string) => rate ?? `${sign ?? ''}${DOTS}`);
	if (Array.isArray(value)) return value.map(mask);
	if (typeof value !== 'object' || value === null) return value;
	const was = value as Record<string, unknown>;
	const out = Object.fromEntries(
		Object.entries(was).flatMap(([k, v]) => (LEFT_OUT.has(k) ? [] : [[k, mask(v)] as const]))
	);
	if ('amount' in was && 'currency' in was) out.amount = '0';
	if (was.amount === true) out.label = DOTS; // a tick of an amount scale
	if (was.private === true) out.value = DOTS;
	if (typeof was.units === 'string') out.units = DOTS;
	if (typeof was.secret === 'string') out.secret = DOTS;
	if (typeof was.admin === 'boolean') out.admin = false;
	return out;
}
/** Without its islands (MA-497), which are fetched and drawn after the figures: `isles/isles-golden.test.ts` draws a
 * viewer's own, and holds that no amount and no length of one is left. */
const masked = (file: string) => {
	const { isles: _isles, ...doc } = mask(read(file)) as { id?: string; isles?: unknown };
	return { ...doc, masked: true };
};

/** The Assets screen over the api's source, the page or one record's sheet, with Hide amounts off unless `hidden`. */
async function screen(list: unknown, sheet?: { id?: string }, hidden = false): Promise<string> {
	const answer = (input: Request) =>
		Promise.resolve(
			new Response(JSON.stringify(new URL(input.url).pathname === '/v1/assets' ? list : sheet), {
				headers: { 'content-type': 'application/json' }
			})
		);
	const api = new ApiWealthSource(createApiClient('http://api.test', answer as typeof fetch));
	const source: WealthSource = new CompositeWealthSource(api, new StubWealthSource(new StubHousehold()));
	const client = new QueryClient();
	await client.query(assetsQuery(source, 'household', 'GBP', NO_FILTERS));
	const id = sheet?.id;
	if (id !== undefined) await client.query(assetQuery(source, id, 'GBP'));
	const props = { page: 'assets' as const, source, client, hidden, ...(id === undefined ? {} : { id }) };
	return render(PageAskCase, { props }).body;
}

/** What is seen, and what a screen reader hears: every label, and the words not kept from it. */
function readings(html: string): { seen: string; heard: string } {
	const [seen, heard] = [[] as string[], [] as string[]];
	const quiet: boolean[] = [];
	for (const [token] of html.matchAll(/<!--[^>]*-->|<[^>]+>|[^<]+/g)) {
		if (token.startsWith('<!--')) continue;
		if (!token.startsWith('<')) {
			seen.push(token);
			if (quiet.at(-1) !== true) heard.push(token);
			continue;
		}
		if (token.startsWith('</')) {
			quiet.pop();
			continue;
		}
		const said = [...token.matchAll(/ (?:aria-label|aria-valuetext|title)="([^"]*)"/g)].map((m) => m[1] ?? '');
		heard.push(...said);
		if (/^<(?:input|br|hr|img)\b/.test(token) || token.endsWith('/>')) continue;
		quiet.push(quiet.at(-1) === true || / aria-hidden(?:="true"|="")/.test(token) || token.includes(' role="img"'));
	}
	const line = (parts: string[]) => parts.join(' ').replaceAll('&nbsp;', ' ').replace(/\s+/g, ' ').trim();
	return { seen: line(seen), heard: line(heard) };
}
const amounts = (s: string) =>
	[...s.replace(/£1 = [₹$€][\d.,]+/g, '').matchAll(/.{0,40}[£₹$€]\s?\d.{0,10}/g)].join('|');

function expectHidden(html: string) {
	const { seen, heard } = readings(html);
	expect(amounts(html)).toBe('');
	expect(seen).toMatch(/[£₹]••••/);
	expect(seen).not.toMatch(/undefined|NaN|\[object|Infinity/);
	expect(heard).toContain('hidden');
	expect(heard, 'dots are never read out').not.toContain('•');
	expect(html).not.toMatch(/aria-label="Correct /);
}

const LIST = 'assets/assets.akash.household.GBP.json';
const LISTS = [LIST, 'assets/assets.akash.akash.INR.json', 'investments/assets.household.GBP.json'];
const names = (dir: string, wanted: RegExp) =>
	readdirSync(`${GOLDEN}${dir}`)
		.filter((f) => wanted.test(f))
		.map((f) => `${dir}/${f}`);
const SHEETS = [
	...names('assets', /^asset\..+\.(?:GBP|INR)\.json$/),
	...names('investments', /^sheet\./),
	...names('pensions', /^(?!rows|cases).+\.json$/)
];

describe('MA-396: a masked Assets page', () => {
	it.each(LISTS)('MA-396 AC1: %s shows every amount as the dots, and says it is hidden', async (file) => {
		const h = await screen(masked(file));
		expectHidden(h);
		const page = read(file) as AssetsPage;
		for (const g of page.groups) expect(readings(h).seen).toContain(g.label);
	});

	it('MA-396 AC1: it reads as the same page does with Hide amounts on, to someone who corrects nothing', async () => {
		const own = { ...(read(LIST) as AssetsPage), admin: false };
		expect(readings(await screen(masked(LIST)))).toEqual(readings(await screen(own, undefined, true)));
	});

	it('MA-396 AC1: the head’s control reads Show amounts and pressed, as on a masked Home', async () => {
		const h = await screen(masked(LIST));
		expect(h).toMatch(/aria-pressed="true"[^>]*>(?:(?!<\/button>)[\s\S])*Show amounts/);
	});

	it('MA-396 AC1: a page the api did not mask is shown as the reader chose', async () => {
		const h = await screen({ ...(read(LIST) as AssetsPage), masked: false });
		expect(amounts(h)).not.toBe('');
		expect(readings(h).seen).not.toContain(DOTS);
	});

	it('MA-396 AC2: no refusal stands in the page’s place', async () => {
		const { seen } = readings(await screen(masked(LIST)));
		expect(seen).toContain('87 assets in the UK and India');
		expect(seen).not.toMatch(/not shown to a viewer|could not be read/);
	});
});

describe('MA-396: a masked sheet', () => {
	it('MA-396 AC1: every shape of sheet is here', () => {
		expect(SHEETS.length).toBeGreaterThan(100);
	});

	it.each(SHEETS)('MA-396 AC1: %s shows no amount, in figures, words or labels, and no pencil', async (file) => {
		const h = await screen(masked(LIST), masked(file));
		expectHidden(h);
		expect(readings(h).seen).toContain((read(file) as { title: string }).title.replaceAll('&', '&amp;'));
	});

	it('MA-396 AC1: a record the viewer may not see is not found, with nothing of it named', async () => {
		const h = await screen(masked(LIST), {
			...(read('assets/asset.missing.json') as object),
			id: 'x',
			masked: true
		} as {
			id: string;
		});
		expect(readings(h).seen).toContain('No record at this address');
	});
});

describe('MA-396: how a masked amount is drawn and heard', () => {
	it('MA-396 AC1: dots in an amount’s place are an amount, with its sign, its scale or alone', () => {
		expect(spoken(`£${DOTS} comes back, ${DOTS} units at £1 = ₹110.18`, true)).toBe(
			'hidden comes back, hidden units at £1 = ₹110.18'
		);
		expect(spoken(`−₹${DOTS} lakh × £${DOTS}`, true)).toBe('hidden × hidden');
		expect(pieces(`£${DOTS} a year`, true)).toEqual([
			{ text: `£${DOTS}`, hide: true },
			{ text: ' a year', hide: false }
		]);
	});

	const PAGE = mask(read('trails/page.json')) as {
		trail: Trail;
		groups: (Pick<ListGroup, 'id' | 'bar' | 'trail'> & { rows: ListRow[] })[];
	};
	const nought = { amount: '0', currency: 'GBP' as const };
	const rowsOf = (rows: readonly ListRow[]): ListRow[] =>
		rows.map((r) => ({ ...r, href: '', lead: 'AA', name: `Record ${r.id}`, note: 'Akash', fig: nought }));
	const draw = (c: TrailCase) => render(TrailCases, { props: { c, on: true } }).body;

	it('MA-396 AC1: the money trail has one length for every step, and ranks no record it cannot', () => {
		const h = draw({ kind: 'page', trail: PAGE.trail, rows: PAGE.groups.flatMap((g) => rowsOf(g.rows)) });
		expectHidden(h);
		const lengths = [...h.matchAll(/class="trl-b[^"]*"[^>]*style="[^"]*width: ([\d.]+)%/g)].map((m) => m[1]);
		expect(lengths.length).toBeGreaterThan(2);
		expect(new Set(lengths).size).toBe(1);
		expect(readings(h).seen).toContain('Rose: 3 of 25 records');
		expect(readings(h).seen).not.toContain('the largest');
		expect([ranked([{ fig: nought }]), ranked([{ fig: { ...nought, amount: '-4' } }])]).toEqual([false, true]);
		expect([rowsHead('Rose', 1, 1, false), rowsHead('Rose', 3, 9, false)]).toEqual([
			'Rose: one record',
			'Rose: 3 of 9 records'
		]);
	});

	it('MA-396 AC1: an opened kind sends off no pieces of its bar', () => {
		const groups = PAGE.groups.map((g): ListGroup => ({
			...g,
			label: g.id,
			tone: 'c1',
			total: nought,
			rows: rowsOf(g.rows).slice(0, 5)
		}));
		const h = draw({ kind: 'kinds', groups, open: groups[0]?.id ?? '' });
		expect(h).toContain(`data-testid="${TestIDs.listKind}"`);
		expect(h).not.toMatch(/class="kp[ "]|kp-out/);
	});
});
