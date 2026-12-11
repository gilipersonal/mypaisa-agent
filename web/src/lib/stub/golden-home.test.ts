// MA-388 AC6: the stub writes the golden documents the backend's parity gate compares the api with
// (`backend/tests/golden/`). Asked as household-v5's admin (Akash, who has every tab), for the household and each
// member's tab in all four currencies; plus the empty household and the day's rates. `MP_WRITE_GOLDEN=1` writes them;
// without it each file is compared with what the stub makes now, so a stale golden fails here and in the web gate.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { heldOverview } from '#lib/api/wealth-composite.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import { buildOwnOwe } from './home-charts.ts';
import { StubHousehold } from './household.ts';
import { buildOverview } from './overview.ts';

const DIR = fileURLToPath(new URL('../../../../backend/tests/golden/home/', import.meta.url));
const WRITE = process.env.MP_WRITE_GOLDEN === '1';

const ASKER = 'akash';
const VIEWS = ['household', 'akash', 'mashu', 'mani'] as const;
const CURRENCIES: readonly DisplayCurrency[] = ['GBP', 'INR', 'USD', 'EUR'];

interface Case {
	file: string;
	doc: 'overview' | 'own-owe' | 'rates';
	asker: string;
	view: string;
	currency: DisplayCurrency;
	empty: boolean;
	make: () => unknown;
}

/** A fresh household per document, so nothing one build leaves behind reaches the next. */
function household(empty = false): StubHousehold {
	return new StubHousehold(empty ? { empty: true, me: ASKER } : { me: ASKER });
}

const CASES: Case[] = [
	...VIEWS.flatMap((view) =>
		CURRENCIES.flatMap((currency): Case[] => [
			{
				file: `overview.${ASKER}.${view}.${currency}.json`,
				doc: 'overview',
				asker: ASKER,
				view,
				currency,
				empty: false,
				make: () => heldOverview(buildOverview(household(), view, currency))
			},
			{
				file: `own-owe.${ASKER}.${view}.${currency}.json`,
				doc: 'own-owe',
				asker: ASKER,
				view,
				currency,
				empty: false,
				make: () => buildOwnOwe(household(), view, currency)
			}
		])
	),
	{
		file: 'overview.empty.json',
		doc: 'overview',
		asker: ASKER,
		view: 'household',
		currency: 'GBP',
		empty: true,
		make: () => heldOverview(buildOverview(household(true), 'household', 'GBP'))
	},
	{
		file: 'own-owe.empty.json',
		doc: 'own-owe',
		asker: ASKER,
		view: 'household',
		currency: 'GBP',
		empty: true,
		make: () => buildOwnOwe(household(true), 'household', 'GBP')
	},
	{
		file: 'rates.json',
		doc: 'rates',
		asker: ASKER,
		view: 'household',
		currency: 'GBP',
		empty: false,
		make: () => household().rates
	}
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
const index = CASES.map(({ file, doc, asker, view, currency, empty }) => ({ file, doc, asker, view, currency, empty }));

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

describe('MA-388 AC6: the golden Home documents are the stub’s own', () => {
	it.each(CASES.map((c) => [c.file, c] as const))('MA-388 AC6: %s is what the stub makes now', (file, c) => {
		const text = read(file);
		expect(text, `${file} is missing; write the goldens with MP_WRITE_GOLDEN=1`).toBeDefined();
		expect(text, `${file} is stale; write the goldens with MP_WRITE_GOLDEN=1`).toBe(goldenText(c.make()));
	});

	it('MA-388 AC6: cases.json lists every case, and the folder holds no golden it does not list', () => {
		expect(read(INDEX), 'cases.json is stale; write the goldens with MP_WRITE_GOLDEN=1').toBe(goldenText(index));
		const listed = new Set([INDEX, ...CASES.map((c) => c.file)]);
		const strays = readdirSync(DIR).filter((f) => f.endsWith('.json') && !listed.has(f));
		expect(strays).toEqual([]);
	});

	it('MA-388 AC6: the set covers every view and currency, the empty household and the rates', () => {
		for (const view of VIEWS)
			for (const currency of CURRENCIES)
				for (const doc of ['overview', 'own-owe'] as const)
					expect(index).toContainEqual({
						file: `${doc}.${ASKER}.${view}.${currency}.json`,
						doc,
						asker: ASKER,
						view,
						currency,
						empty: false
					});
		expect(index.filter((c) => c.empty).map((c) => c.doc)).toEqual(['overview', 'own-owe']);
		expect(index.filter((c) => c.doc === 'rates')).toHaveLength(1);
	});

	it('MA-388 AC6: the overview goldens hold the api’s cards, with the stubbed ones held in place', () => {
		const doc = JSON.parse(read(`overview.${ASKER}.household.GBP.json`) ?? '{}') as {
			rows?: { columns: { id: string; parts: unknown[] }[][] }[];
		};
		const cards = (doc.rows ?? []).flatMap((row) => row.columns.flat());
		const held = cards.filter((card) => card.parts.length === 0).map((card) => card.id);
		expect(held.sort()).toEqual(['cash-flow', 'due']);
		expect(cards.map((card) => card.id)).not.toContain('moved');
	});

	it('MA-388 AC6: the text is sorted and ends in one newline, whatever order the keys were built in', () => {
		expect(goldenText({ b: 1, a: { d: [{ z: 1, y: undefined, x: 2 }], c: 'x' } })).toBe(
			'{\n  "a": {\n    "c": "x",\n    "d": [\n      {\n        "x": 2,\n        "z": 1\n      }\n    ]\n  },\n  "b": 1\n}\n'
		);
	});
});
