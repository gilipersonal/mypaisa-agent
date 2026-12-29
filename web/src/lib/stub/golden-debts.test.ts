// MA-447: the stub writes the golden Debts documents the backend's parity gate compares the api with
// (`backend/tests/golden/debts/`), as MA-217 did for Assets. Asked as household-v5's admin (Akash, who has every tab):
// the page for the household and each member's tab in all four currencies, every debt's sheet in GBP and INR (and four
// in USD and EUR), the missing sheet and the empty household; and, as Mashu, a member who is not an admin, the
// household page and two of Akash's records (Settled: Debts are shown to everyone). `MP_WRITE_GOLDEN=1` writes them;
// without it each file is compared with what the stub makes now, so a stale golden fails here and in the web gate.
// Every person and figure in household-v5 is made up.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { hideDebt, hidePage } from '#lib/components/debts/hide.ts';
import type { DebtDrawn, DebtsDrawn } from '#lib/wealth/debt-drawn.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import { buildDebts, buildDebtSheet } from './debts.ts';
import { StubHousehold } from './household.ts';
import v5json from './household-v5.json';

const DIR = fileURLToPath(new URL('../../../../backend/tests/golden/debts/', import.meta.url));
const WRITE = process.env.MP_WRITE_GOLDEN === '1';

const ADMIN = 'akash';
const MEMBER = 'mashu';
const VIEWS = ['household', 'akash', 'mashu', 'mani'] as const;
const CURRENCIES: readonly DisplayCurrency[] = ['GBP', 'INR', 'USD', 'EUR'];
const SHEET_CURRENCIES: readonly DisplayCurrency[] = ['GBP', 'INR'];
/** The sheets asked in all four currencies: a joint GBP mortgage, an INR home loan, an INR loan on pre-EMI, a card. */
const EVERY_CURRENCY = ['mortgage', 'hdfc', 'home_loan_2', 'card'] as const;
/** Akash's records Mashu opens: a joint loan and a card that is Akash's alone. */
const MEMBER_SHEETS = ['mortgage', 'card'] as const;
const MISSING_ID = 'no_such_record';
/** Every debt id in household-v5, read from the figure set itself rather than from the stub. */
const V5_DEBTS = (
	v5json as unknown as { debts: { id: string; ccy: string; kind: string; owners: [string, number][] }[] }
).debts;
const DEBT_IDS: readonly string[] = V5_DEBTS.map((d) => d.id);
const OWN_CURRENCY = new Map(V5_DEBTS.map((d) => [d.id, d.ccy]));

interface Case {
	file: string;
	doc: 'debts' | 'debt';
	asker: string;
	view: string | null;
	id: string | null;
	currency: DisplayCurrency;
	empty: boolean;
	make: () => unknown;
}

/** A fresh household per document, so nothing one build leaves behind reaches the next. */
function household(me: string, empty = false): StubHousehold {
	return new StubHousehold(empty ? { empty: true, me } : { me });
}

function page(asker: string, view: string, currency: DisplayCurrency): Case {
	return {
		file: `debts.${asker}.${view}.${currency}.json`,
		doc: 'debts',
		asker,
		view,
		id: null,
		currency,
		empty: false,
		make: () => buildDebts(household(asker), view, currency)
	};
}

function sheet(
	asker: string,
	id: string,
	currency: DisplayCurrency,
	file = `debt.${asker}.${id}.${currency}.json`
): Case {
	return {
		file,
		doc: 'debt',
		asker,
		view: null,
		id,
		currency,
		empty: false,
		make: () => buildDebtSheet(household(asker), id, currency)
	};
}

const CASES: Case[] = [
	...VIEWS.flatMap((view) => CURRENCIES.map((currency) => page(ADMIN, view, currency))),
	page(MEMBER, 'household', 'GBP'),
	...MEMBER_SHEETS.map((id) => sheet(MEMBER, id, 'GBP')),
	{
		file: 'debts.empty.json',
		doc: 'debts',
		asker: ADMIN,
		view: 'household',
		id: null,
		currency: 'GBP',
		empty: true,
		make: () => buildDebts(household(ADMIN, true), 'household', 'GBP')
	},
	...DEBT_IDS.flatMap((id) => SHEET_CURRENCIES.map((currency) => sheet(ADMIN, id, currency))),
	...EVERY_CURRENCY.flatMap((id) => (['USD', 'EUR'] as const).map((currency) => sheet(ADMIN, id, currency))),
	sheet(ADMIN, MISSING_ID, 'GBP', 'debt.missing.json')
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
const index = CASES.map(({ file, doc, asker, view, id, currency, empty }) => ({
	file,
	doc,
	asker,
	view,
	id,
	currency,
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

const rowIds = (file: string): string[] =>
	(golden(file).groups as { rows: { id: string }[] }[]).flatMap((g) => g.rows.map((r) => r.id));

describe('MA-447: the golden Debts documents are the stub’s own', () => {
	it.each(CASES.map((c) => [c.file, c] as const))('MA-447: %s is what the stub makes now', (file, c) => {
		const text = read(file);
		expect(text, `${file} is missing; write the goldens with MP_WRITE_GOLDEN=1`).toBeDefined();
		expect(text, `${file} is stale; write the goldens with MP_WRITE_GOLDEN=1`).toBe(goldenText(c.make()));
	});

	it('MA-447: cases.json lists every case, and the folder holds no golden it does not list', () => {
		expect(read(INDEX), 'cases.json is stale; write the goldens with MP_WRITE_GOLDEN=1').toBe(goldenText(index));
		const listed = new Set([INDEX, ...CASES.map((c) => c.file)]);
		const strays = readdirSync(DIR).filter((f) => f.endsWith('.json') && !listed.has(f));
		expect(strays).toEqual([]);
		expect(new Set(CASES.map((c) => c.file)).size, 'two cases write the same file').toBe(CASES.length);
	});

	it('MA-447: the set covers every view, currency and debt in household-v5', () => {
		const has = (want: Partial<(typeof index)[number]>): void => {
			expect(index, JSON.stringify(want)).toContainEqual(expect.objectContaining(want));
		};
		for (const view of VIEWS)
			for (const currency of CURRENCIES) has({ doc: 'debts', asker: ADMIN, view, currency, empty: false });
		expect(DEBT_IDS).toHaveLength(10);
		for (const id of DEBT_IDS)
			for (const currency of SHEET_CURRENCIES) has({ doc: 'debt', asker: ADMIN, id, currency });
		for (const id of EVERY_CURRENCY) {
			expect(DEBT_IDS).toContain(id);
			for (const currency of CURRENCIES) has({ doc: 'debt', asker: ADMIN, id, currency });
		}
		has({ file: 'debt.missing.json', doc: 'debt', id: MISSING_ID });
		has({ file: 'debts.mashu.household.GBP.json', asker: MEMBER });
		for (const id of MEMBER_SHEETS) has({ file: `debt.mashu.${id}.GBP.json`, asker: MEMBER, id });
		expect(index.filter((c) => c.empty).map((c) => c.file)).toEqual(['debts.empty.json']);
		expect(index).toHaveLength(16 + 1 + 2 + 1 + 10 * 2 + 4 * 2 + 1);
	});

	it('MA-217 AC9 (Q3): no Debts document says "Illustrative figures"', () => {
		for (const c of CASES) expect(read(c.file) ?? '', c.file).not.toMatch(/illustrative/i);
	});

	it('MA-447: every total on a page is in the currency asked', () => {
		for (const c of CASES.filter((x) => x.doc === 'debts' && !x.empty)) {
			const doc = golden(c.file);
			expect(doc.currency, c.file).toBe(c.currency);
			const hero = (doc.summary as { hero: { total: { currency: string } } }).hero;
			expect(hero.total.currency, c.file).toBe(c.currency);
			for (const g of doc.groups as { total?: { currency: string } }[])
				if (g.total) expect(g.total.currency, c.file).toBe(c.currency);
		}
	});

	it('MA-447: a sheet is the debt asked for, in its own currency with the one asked beside it', () => {
		for (const c of CASES.filter((x) => x.doc === 'debt')) {
			const doc = golden(c.file);
			expect(doc.id, c.file).toBe(c.id);
			expect(doc.kind, c.file).toBe('debt');
			expect(doc.missing === true, c.file).toBe(c.id === MISSING_ID);
			if (c.id === MISSING_ID || c.id === null) continue;
			const own = OWN_CURRENCY.get(c.id);
			expect((doc.value as { currency: string }).currency, c.file).toBe(own);
			const alt = doc.alt as { currency: string } | undefined;
			if (own === c.currency) expect(alt, c.file).toBeUndefined();
			else expect(alt?.currency, c.file).toBe(c.currency);
			expect((doc.sections as unknown[]).length, c.file).toBeGreaterThan(0);
		}
		const missing = golden('debt.missing.json');
		expect(missing.sections).toEqual([]);
		expect(figures(missing).every((f) => f.amount === '0')).toBe(true);
	});

	it('MA-447: an admin’s documents carry no lock line; a member who is not an admin gets it on every sheet', () => {
		expect(golden('debts.akash.household.GBP.json').admin).toBe(true);
		expect(golden('debts.mashu.household.GBP.json').admin).toBe(false);
		for (const id of MEMBER_SHEETS) {
			const admins = golden(`debt.${ADMIN}.${id}.GBP.json`);
			expect(admins.admin, id).toBe(true);
			expect(admins.lock, id).toBeUndefined();
			const members = golden(`debt.${MEMBER}.${id}.GBP.json`);
			expect(members.missing, id).toBeUndefined();
			expect(members.admin, id).toBe(false);
			expect(members.lock, id).toBeTruthy();
			expect(members.value, id).toEqual(admins.value);
		}
	});

	it('MA-447 (Settled: Debts for a viewer): a member sees every debt on the household page, as the admin does', () => {
		expect(rowIds('debts.mashu.household.GBP.json')).toEqual(rowIds('debts.akash.household.GBP.json'));
		expect([...rowIds('debts.akash.household.GBP.json')].sort()).toEqual([...DEBT_IDS].sort());
	});

	it('MA-447: a member’s tab lists only the debts they owe a part of', () => {
		for (const view of ['akash', 'mashu', 'mani'] as const) {
			const owes = V5_DEBTS.filter((d) => d.owners.some(([who, share]) => who === view && share > 0)).map((d) => d.id);
			expect([...rowIds(`debts.${ADMIN}.${view}.GBP.json`)].sort(), view).toEqual(owes.sort());
		}
	});

	it('MA-447: the empty household is an empty page with nothing owed', () => {
		const empty = golden('debts.empty.json');
		expect(empty.empty).toBe(true);
		expect(empty.groups).toEqual([]);
		expect(figures(empty).every((f) => Number(f.amount) === 0)).toBe(true);
		expect(golden('debts.akash.household.GBP.json').empty).toBe(false);
	});

	it('MA-447: the text is sorted and ends in one newline, whatever order the keys were built in', () => {
		expect(goldenText({ b: 1, a: { d: [{ z: 1, y: undefined, x: 2 }], c: 'x' } })).toBe(
			'{\n  "a": {\n    "c": "x",\n    "d": [\n      {\n        "x": 2,\n        "z": 1\n      }\n    ]\n  },\n  "b": 1\n}\n'
		);
	});
});

// ---------- what Debts is drawn from (MA-496): the backend's own files, since the stub makes none ----------

/** `true` where the two are one type, field for field: an optional field on one side alone, or one that is optional on
 * one side alone, is not the same (each side's type parameter is what makes the compiler compare the two exactly). */
// eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the exact comparison needs both
type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** A flag is only ever sent as `true`, which the wire's type says and the door's writes `boolean`; nothing else differs. */
type Flags<T> = T extends boolean
	? boolean
	: T extends string | number
		? T
		: T extends (infer U)[]
			? Flags<U>[]
			: { [K in keyof T]: Flags<T[K]> };

/** The door's types (`debt-drawn.ts`) and the wire's (`backend/openapi.json`) are held as one: this fails the typecheck
 * the day either of them moves alone. */
const PAGE_IS_THE_WIRES: Same<Flags<DebtsDrawn>, Flags<components['schemas']['DebtsDrawn']>> = true;
const DEBT_IS_THE_WIRES: Same<Flags<DebtDrawn>, Flags<components['schemas']['DebtDrawn']>> = true;

const DRAWN_DIR = fileURLToPath(new URL('../../../../backend/tests/golden/debt-drawn/', import.meta.url));
const HIDDEN = 'hidden.json';
const drawnDoc = (file: string): Doc => JSON.parse(readFileSync(`${DRAWN_DIR}${file}`, 'utf8')) as Doc;
const drawnFiles = readdirSync(DRAWN_DIR).filter((f) => f.endsWith('.json') && f !== HIDDEN);

describe('MA-496: what Debts is drawn from', () => {
	it('MA-496: the door’s types are the wire’s', () => {
		expect([PAGE_IS_THE_WIRES, DEBT_IS_THE_WIRES]).toEqual([true, true]);
	});

	it('MA-496: every drawing the backend wrote has its hidden form, and no other has one', () => {
		expect(drawnFiles.length).toBeGreaterThan(30);
		expect(Object.keys(drawnDoc(HIDDEN)).sort()).toEqual(drawnFiles.map((f) => f.replace('.json', '')).sort());
	});

	it.each(drawnFiles)('MA-496: hiding %s here is what the api masks it to', (file) => {
		const drawn = drawnDoc(file).drawn as DebtsDrawn | DebtDrawn;
		const out = 'debts' in drawn ? hidePage(drawn) : hideDebt(drawn);
		expect(sorted(out)).toEqual(drawnDoc(HIDDEN)[file.replace('.json', '')]);
	});
});
