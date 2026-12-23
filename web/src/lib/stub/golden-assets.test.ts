// MA-217 AC7: the stub writes the golden Assets documents the backend's parity gate compares the api with
// (`backend/tests/golden/assets/`). Asked as household-v5's admin (Akash, who has every tab): the page for the household
// and each member's tab in all four currencies, the filter set in GBP and INR, every asset's sheet in GBP and INR (and
// ten in USD and EUR), the missing sheet and the empty household; and, as Mashu, a member who opens Akash's records
// (Q2). A pension's sheet is the api's alone (MA-471), held by `backend/tests/golden/pensions/`. `MP_WRITE_GOLDEN=1` writes them; without it each file is compared with what the stub makes now, so a stale
// golden fails here and in the web gate. Every person and figure in household-v5 is made up.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type { AssetFilters } from '#lib/wealth/records.ts';
import { buildAssetSheet } from './asset-sheet.ts';
import { buildAssets } from './assets.ts';
import { StubHousehold } from './household.ts';
import v5json from './household-v5.json';

const DIR = fileURLToPath(new URL('../../../../backend/tests/golden/assets/', import.meta.url));
const WRITE = process.env.MP_WRITE_GOLDEN === '1';

const ADMIN = 'akash';
const MEMBER = 'mashu';
const VIEWS = ['household', 'akash', 'mashu', 'mani'] as const;
const CURRENCIES: readonly DisplayCurrency[] = ['GBP', 'INR', 'USD', 'EUR'];
const FILTER_CURRENCIES: readonly DisplayCurrency[] = ['GBP', 'INR'];
const KIND_IDS = ['property', 'pensions', 'investments', 'deposits', 'cash'] as const;
const ALL: AssetFilters = { kind: 'all', country: 'all', matures: 'any' };
/** §11.1's filter set: each kind, each country, each maturity, and two combinations (the second matches nothing). */
const FILTERS: readonly AssetFilters[] = [
	...KIND_IDS.map((kind): AssetFilters => ({ ...ALL, kind })),
	{ ...ALL, country: 'UK' },
	{ ...ALL, country: 'IN' },
	...(['year', 'five', 'later', 'none'] as const).map((matures): AssetFilters => ({ ...ALL, matures })),
	{ kind: 'deposits', country: 'IN', matures: 'year' },
	{ kind: 'pensions', country: 'IN', matures: 'year' }
];
/** The sheets asked in all four currencies, not only GBP and INR (§11.1). */
const EVERY_CURRENCY = [
	'ppfas',
	'sbi_fd',
	'home',
	'property_under_construction_1',
	'nasdaq',
	'savings_account_1',
	'mutual_fund_1',
	'lic'
] as const;
const MISSING_ID = 'no_such_record';
/** Every asset id in household-v5, open and matured, read from the figure set itself rather than from the stub. */
const V5_ASSETS = (v5json as { assets: { id: string; ccy: string; unlocks_at?: number }[] }).assets;
/** The pensions' pages are the api's own (MA-471; backend/tests/golden/pensions/): the stub draws none. */
const PENSION_IDS: readonly string[] = V5_ASSETS.filter((a) => a.unlocks_at !== undefined).map((a) => a.id);
const ASSET_IDS: readonly string[] = V5_ASSETS.map((a) => a.id).filter((id) => !PENSION_IDS.includes(id));
const OWN_CURRENCY = new Map(V5_ASSETS.map((a) => [a.id, a.ccy]));

interface Case {
	file: string;
	doc: 'assets' | 'asset';
	asker: string;
	view: string | null;
	id: string | null;
	currency: DisplayCurrency;
	filters: AssetFilters | null;
	empty: boolean;
	make: () => unknown;
}

/** A fresh household per document, so nothing one build leaves behind reaches the next. */
function household(me: string, empty = false): StubHousehold {
	return new StubHousehold(empty ? { empty: true, me } : { me });
}

function page(asker: string, view: string, currency: DisplayCurrency, filters: AssetFilters | null = null): Case {
	const name = filters ? `.${filters.kind}.${filters.country}.${filters.matures}` : '';
	return {
		file: `assets.${asker}.${view}.${currency}${name}.json`,
		doc: 'assets',
		asker,
		view,
		id: null,
		currency,
		filters,
		empty: false,
		make: () => buildAssets(household(asker), view, currency, filters ?? ALL, false)
	};
}

function sheet(
	asker: string,
	id: string,
	currency: DisplayCurrency,
	file = `asset.${asker}.${id}.${currency}.json`
): Case {
	return {
		file,
		doc: 'asset',
		asker,
		view: null,
		id,
		currency,
		filters: null,
		empty: false,
		make: () => buildAssetSheet(household(asker), id, currency, false)
	};
}

const CASES: Case[] = [
	...VIEWS.flatMap((view) => CURRENCIES.map((currency) => page(ADMIN, view, currency))),
	...FILTER_CURRENCIES.flatMap((currency) => FILTERS.map((f) => page(ADMIN, 'household', currency, f))),
	page(MEMBER, 'household', 'GBP'),
	sheet(MEMBER, 'mutual_fund_1', 'GBP'),
	{
		file: 'assets.empty.json',
		doc: 'assets',
		asker: ADMIN,
		view: 'household',
		id: null,
		currency: 'GBP',
		filters: null,
		empty: true,
		make: () => buildAssets(household(ADMIN, true), 'household', 'GBP', ALL, false)
	},
	...ASSET_IDS.flatMap((id) => FILTER_CURRENCIES.map((currency) => sheet(ADMIN, id, currency))),
	...EVERY_CURRENCY.flatMap((id) => (['USD', 'EUR'] as const).map((currency) => sheet(ADMIN, id, currency))),
	sheet(ADMIN, MISSING_ID, 'GBP', 'asset.missing.json')
];

/** The value with every object's keys sorted, so a file's text depends only on what it holds. `undefined` fields are
 * dropped by JSON as the api omits an absent optional field. */
function sorted(value: unknown): unknown {
	if (Array.isArray(value)) return value.map(sorted);
	if (value !== null && typeof value === 'object') {
		const entries = Object.entries(value as Record<string, unknown>)
			.filter(([, v]) => v !== undefined)
			.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
		return Object.fromEntries(entries.map(([k, v]) => [k, sorted(v)]));
	}
	return value;
}

/** The file's text: keys sorted, two-space indent, a newline at the end. */
function goldenText(value: unknown): string {
	return `${JSON.stringify(sorted(value), null, 2)}\n`;
}

const INDEX = 'cases.json';
const index = CASES.map(({ file, doc, asker, view, id, currency, filters, empty }) => ({
	file,
	doc,
	asker,
	view,
	id,
	currency,
	filters,
	empty
}));

if (WRITE) {
	// Every document is made before any file is written, so a stub that throws leaves the old set whole.
	const texts = CASES.map((c) => [c.file, goldenText(c.make())] as const);
	mkdirSync(DIR, { recursive: true });
	for (const [file, text] of texts) writeFileSync(`${DIR}${file}`, text);
	writeFileSync(`${DIR}${INDEX}`, goldenText(index));
}

function read(file: string): string | undefined {
	const path = `${DIR}${file}`;
	return existsSync(path) ? readFileSync(path, 'utf8') : undefined;
}

type Doc = Record<string, unknown>;

function golden(file: string): Doc {
	const text = read(file);
	expect(text, `${file} is missing; write the goldens with MP_WRITE_GOLDEN=1`).toBeDefined();
	return JSON.parse(text ?? '{}') as Doc;
}

/** Every key anywhere in a document. */
function keysOf(value: unknown, out = new Set<string>()): Set<string> {
	if (Array.isArray(value)) for (const v of value) keysOf(v, out);
	else if (value !== null && typeof value === 'object')
		for (const [k, v] of Object.entries(value)) {
			out.add(k);
			keysOf(v, out);
		}
	return out;
}

/** Every `{amount, currency}` figure anywhere in a document. */
function figures(value: unknown, out: { amount: string; currency: string }[] = []): typeof out {
	if (Array.isArray(value)) for (const v of value) figures(v, out);
	else if (value !== null && typeof value === 'object') {
		const o = value as Doc;
		if (typeof o.amount === 'string' && typeof o.currency === 'string')
			out.push({ amount: o.amount, currency: o.currency });
		for (const v of Object.values(o)) figures(v, out);
	}
	return out;
}

interface Xirr {
	method: string;
	text: string;
	tone: string;
	working: { intro: string; offer?: unknown; lock?: string };
}

describe('MA-217 AC7: the golden Assets documents are the stub’s own', () => {
	it.each(CASES.map((c) => [c.file, c] as const))('MA-217 AC7: %s is what the stub makes now', (file, c) => {
		const text = read(file);
		expect(text, `${file} is missing; write the goldens with MP_WRITE_GOLDEN=1`).toBeDefined();
		expect(text, `${file} is stale; write the goldens with MP_WRITE_GOLDEN=1`).toBe(goldenText(c.make()));
	});

	it('MA-217 AC7: cases.json lists every case, and the folder holds no golden it does not list', () => {
		expect(read(INDEX), 'cases.json is stale; write the goldens with MP_WRITE_GOLDEN=1').toBe(goldenText(index));
		const listed = new Set([INDEX, ...CASES.map((c) => c.file)]);
		const strays = readdirSync(DIR).filter((f) => f.endsWith('.json') && !listed.has(f));
		expect(strays).toEqual([]);
		expect(new Set(CASES.map((c) => c.file)).size, 'two cases write the same file').toBe(CASES.length);
	});

	it('MA-217 AC7: the set covers every view, currency, filter and sheet §11 names', () => {
		const has = (want: Partial<(typeof index)[number]>): void => {
			expect(index, JSON.stringify(want)).toContainEqual(expect.objectContaining(want));
		};
		for (const view of VIEWS)
			for (const currency of CURRENCIES)
				has({ doc: 'assets', asker: ADMIN, view, currency, filters: null, empty: false });
		for (const currency of FILTER_CURRENCIES)
			for (const filters of FILTERS) has({ doc: 'assets', asker: ADMIN, view: 'household', currency, filters });
		expect([...PENSION_IDS].sort()).toEqual([
			'nps_1',
			'pension_arun',
			'sipp_asha',
			'workplace_pension_1',
			'workplace_pension_2'
		]);
		expect(index.filter((c) => c.id !== null && PENSION_IDS.includes(c.id))).toEqual([]);
		expect(ASSET_IDS).toHaveLength(88);
		for (const id of ASSET_IDS)
			for (const currency of FILTER_CURRENCIES) has({ doc: 'asset', asker: ADMIN, id, currency });
		for (const id of EVERY_CURRENCY) {
			expect(ASSET_IDS).toContain(id);
			for (const currency of CURRENCIES) has({ doc: 'asset', asker: ADMIN, id, currency });
		}
		has({ file: 'asset.missing.json', doc: 'asset', id: MISSING_ID });
		has({ file: 'assets.mashu.household.GBP.json', asker: MEMBER });
		has({ file: 'asset.mashu.mutual_fund_1.GBP.json', asker: MEMBER, id: 'mutual_fund_1' });
		expect(index.filter((c) => c.empty).map((c) => c.file)).toEqual(['assets.empty.json']);
		expect(index).toHaveLength(16 + 26 + 2 + 1 + 88 * 2 + 8 * 2 + 1);
	});

	it('MA-217 AC7: the stub emits nothing the api does not (no stale, fold, more or repaid on household-v5)', () => {
		const stubOnly = ['stale', 'fold', 'more', 'repaid'];
		for (const c of CASES) {
			const found = stubOnly.filter((k) => keysOf(golden(c.file)).has(k));
			expect(found, c.file).toEqual([]);
		}
	});

	it('MA-217 AC9 (Q3): no Assets document says "Illustrative figures"', () => {
		for (const c of CASES) expect(read(c.file) ?? '', c.file).not.toMatch(/illustrative/i);
	});

	it('MA-217 AC6: every figure on a page is in the currency asked, or the record’s own beside it', () => {
		for (const c of CASES.filter((x) => x.doc === 'assets' && !x.empty)) {
			const doc = golden(c.file);
			expect(doc.currency, c.file).toBe(c.currency);
			const hero = (doc.summary as { hero: { total: { currency: string } } }).hero;
			expect(hero.total.currency, c.file).toBe(c.currency);
			for (const g of doc.groups as { total: { currency: string } }[])
				expect(g.total.currency, c.file).toBe(c.currency);
		}
	});

	it('MA-217 AC2: a sheet is the record asked for, in its own currency with the one asked beside it', () => {
		for (const c of CASES.filter((x) => x.doc === 'asset')) {
			const doc = golden(c.file);
			expect(doc.id, c.file).toBe(c.id);
			expect(doc.kind, c.file).toBe('asset');
			expect(doc.missing === true, c.file).toBe(c.id === MISSING_ID);
			if (c.id === MISSING_ID || c.id === null) continue;
			const own = OWN_CURRENCY.get(c.id);
			expect((doc.value as { currency: string }).currency, c.file).toBe(own);
			const alt = doc.alt as { currency: string } | undefined;
			if (own === c.currency) expect(alt, c.file).toBeUndefined();
			else expect(alt?.currency, c.file).toBe(c.currency);
		}
		const missing = golden('asset.missing.json');
		expect(missing.sections).toEqual([]);
		expect(figures(missing).every((f) => f.amount === '0')).toBe(true);
	});

	it('MA-217 AC3: XIRR is worked out from the records: pay-ins or the default, and a pension’s only on its row', () => {
		const xirr = (id: string) => golden(`asset.${ADMIN}.${id}.GBP.json`).xirr as Xirr | undefined;
		// Parag Parikh's dated SIPs solve; the figure set's own rate (0.1069) is a cross-check at one decimal (S11).
		expect(xirr('ppfas')?.method).toBe('xirr');
		expect(xirr('ppfas')?.text).toContain('10.7%');
		// two dated valuations of a pension, with nothing paid in on record, give no rate (MA-471); one takes the default
		const rows = (
			golden('assets.akash.household.GBP.json').groups as { rows: { id: string; xirr?: Xirr }[] }[]
		).flatMap((g) => g.rows);
		const mark = (id: string) => rows.find((r) => r.id === id)?.xirr;
		expect(mark('workplace_pension_1')).toEqual({
			method: 'valuation_xirr',
			text: 'XIRR · Not worked out',
			tone: 'pause'
		});
		for (const id of ['workplace_pension_2', 'nps_1', 'pension_arun', 'sipp_asha'])
			expect(mark(id)?.text, id).toBe('XIRR 6% · Default');
		// a fund with no dated flow, and the PPF (the owner: keep the 6% default), take the household's default
		for (const id of ['mutual_fund_1', 'ppf']) {
			expect(xirr(id)?.method, id).toBe('default');
			expect(xirr(id)?.text, id).toBe('XIRR 6% · Default');
		}
		// cash takes no XIRR
		expect(xirr('savings_account_1')).toBeUndefined();
	});

	it('MA-217 AC4: an admin is offered the chat on a default XIRR; a member who is not an admin gets the lock line', () => {
		const admins = golden(`asset.${ADMIN}.mutual_fund_1.GBP.json`).xirr as Xirr;
		expect(admins.working.offer).toBeDefined();
		expect(admins.working.lock).toBeUndefined();
		const members = golden(`asset.${MEMBER}.mutual_fund_1.GBP.json`).xirr as Xirr;
		expect(members.working.offer).toBeUndefined();
		expect(members.working.lock).toBeTruthy();
	});

	it('MA-217 AC6 (Q2): a member opens another member’s record, and the household list shows every open record', () => {
		const doc = golden(`asset.${MEMBER}.mutual_fund_1.GBP.json`);
		expect(doc.missing).toBeUndefined();
		expect(doc.admin).toBe(false);
		const rowIds = (file: string) =>
			(golden(file).groups as { rows: { id: string }[] }[]).flatMap((g) => g.rows.map((r) => r.id));
		const members = golden('assets.mashu.household.GBP.json');
		expect(members.admin).toBe(false);
		expect(golden('assets.akash.household.GBP.json').admin).toBe(true);
		expect(rowIds('assets.mashu.household.GBP.json')).toEqual(rowIds('assets.akash.household.GBP.json'));
	});

	it('MA-217 AC1: the empty household is an empty page, and a filter that matches nothing says so', () => {
		expect(golden('assets.empty.json').empty).toBe(true);
		const none = golden('assets.akash.household.GBP.pensions.IN.year.json');
		expect(none.noMatch).toBeDefined();
		expect(none.groups).toEqual([]);
		expect(golden('assets.akash.household.GBP.json').noMatch).toBeUndefined();
	});

	it('MA-217 AC7: the text is sorted and ends in one newline, whatever order the keys were built in', () => {
		expect(goldenText({ b: 1, a: { d: [{ z: 1, y: undefined, x: 2 }], c: 'x' } })).toBe(
			'{\n  "a": {\n    "c": "x",\n    "d": [\n      {\n        "x": 2,\n        "z": 1\n      }\n    ]\n  },\n  "b": 1\n}\n'
		);
	});
});
