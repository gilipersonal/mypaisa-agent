// MA-459: every document in `backend/tests/golden/investments/`, which the backend writes from the picked board's
// made-up accounts and its parity test holds the api to, drawn through the api's own typed source: each account's
// sheet, and the list that opens it. There is no second implementation of the
// figures here: a document the app cannot draw, or a figure it cannot hide, fails. Since MA-501 an account's page
// is its island with everything under it; every payment and every balance opens over the page.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { createApiClient } from '#lib/api/client.ts';
import { assetQuery, assetsQuery } from '#lib/api/queries.ts';
import { ApiWealthSource, assetsSeam, sheetSeam } from '#lib/api/wealth-api.ts';
import { CompositeWealthSource } from '#lib/api/wealth-composite.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import type { components } from '#lib/api-types.d.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import type { CurveSection } from '#lib/wealth/curve.ts';
import type { DisplayCurrency, Fig } from '#lib/wealth/overview.ts';
import {
	NO_FILTERS,
	type AssetsPage,
	type LedgerRow,
	type LedgerSection,
	type RecordEdit,
	type RecordSheet,
	type XirrWorking
} from '#lib/wealth/records.ts';
import { fromRecord, typedStart } from '#lib/wealth/edit.ts';
import AccountCases from './AccountCases.svelte';
import { WHOLE_ROWS } from '#lib/components/lists/paging.ts';
import { firstOf } from './accounts.ts';
import { shapeOf } from './curve.ts';

// a page with room for the words beside the island; page-shape.test.ts and asset-page.test.ts have a phone's
vi.mock('#lib/components/shell/page-width.svelte.ts', async (actual) => ({
	...(await actual<object>()),
	PageWidth: class {
		width = 1180;
		wide = true;
		follow = () => undefined;
	}
}));

const DIR = fileURLToPath(new URL('../../../../../backend/tests/golden/investments/', import.meta.url));
interface Case {
	file: string;
	path: string;
	asker: string;
	view: string | null;
	currency: DisplayCurrency;
	shows: string;
}
const read = (file: string): unknown => JSON.parse(readFileSync(`${DIR}${file}`, 'utf8'));
const CASES = read('cases.json') as Case[];
/* Each file through the api's own schema type into the door's, with no cast between the two. */
const sheetOf = (file: string): RecordSheet => sheetSeam(read(file) as components['schemas']['RecordSheet']);
const LIST: AssetsPage = assetsSeam(read('assets.household.GBP.json') as components['schemas']['AssetsPage']);

const SHEETS = CASES.filter((c) => c.file.startsWith('sheet.'));

/** Removes every match until none is left, so nothing a removal joins back together survives (CodeQL). */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const clean = (html: string) => stripAll(html, /<!--[^>]*-->/g);
const words = (html: string) =>
	stripAll(clean(html), /<[^>]+>/g)
		.replace(/\s+/g, ' ')
		.trim();
const count = (s: string, part: string) => s.split(part).length - 1;
/** Amounts in what is read or heard; a day's exchange rate is nobody's money and stays (mask.ts). */
const leaks = (h: string): string[] =>
	[...stripAll(h, /£1 = [₹$€][\d.,]+/g).matchAll(/.{0,40}[£₹$€]\s?\d.{0,10}/g)].map((m) => m[0]);

/** The Assets screen over the api's source, every answer a golden file, as the app's shell puts the two together. */
async function screen(c: Case, hidden = false): Promise<string> {
	const asked: string[] = [];
	const fetchImpl = (input: Request) => {
		const { pathname } = new URL(input.url);
		asked.push(pathname);
		const body = pathname === '/v1/assets' ? LIST : read(c.file);
		return Promise.resolve(new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } }));
	};
	const api = new ApiWealthSource(createApiClient('http://api.test', fetchImpl as typeof fetch));
	const source: WealthSource = new CompositeWealthSource(api, new StubWealthSource(new StubHousehold()));
	const client = new QueryClient();
	await client.query(assetsQuery(source, 'household', 'GBP', NO_FILTERS));
	const id = /^\/v1\/assets\/(.+)$/.exec(c.path)?.[1] ?? '';
	// The head's pills are the household in pounds; each document stands in their place, whatever it was asked in.
	client.setQueryData(assetQuery(source, id, 'GBP').queryKey, await source.asset(id, c.currency));
	expect(asked).toEqual(['/v1/assets', c.path]);
	const props = { page: 'assets' as const, source, client, hidden, id };
	return clean(render(PageAskCase, { props }).body);
}

const curves = (): { name: string; curve: CurveSection }[] =>
	SHEETS.flatMap((c) =>
		sheetOf(c.file).sections.flatMap((x) => (x.kind === 'curve' ? [{ name: c.file, curve: x }] : []))
	);
const ledgers = (): { name: string; ledger: LedgerSection }[] =>
	SHEETS.flatMap((c) =>
		sheetOf(c.file).sections.flatMap((x) => (x.kind === 'ledger' ? [{ name: c.file, ledger: x }] : []))
	);
const allRows = (l: LedgerSection): LedgerRow[] => [...(l.payments?.runs ?? []), ...l.balances.rows];
const caseOf = (file: string): Case => {
	const found = CASES.find((c) => c.file === file);
	if (!found) throw new Error(`no golden ${file}`);
	return found;
};

/** The large figure as its reels stand: each digit's turned to its place, and a sign as it is. */
function reeled(h: string): string {
	const reel = /class="thr-reel[\s\S]*?class="sr-only"/.exec(h)?.[0] ?? '';
	return [...reel.matchAll(/translate3d\(0, -?(\d+)%, 0\)|<i class="[^"]*\bc\b[^"]*">\s*([^<\s])/g)]
		.map(([, turned, sign]) => (turned === undefined ? sign : String(Number(turned) / 10)))
		.join('');
}

/** The XIRR's working in each document that shows one: closed on the page, so drawn here on its own. */
const workings = () =>
	SHEETS.flatMap(({ file }) =>
		sheetOf(file).sections.flatMap((x) =>
			x.kind === 'returns' ? x.cells.flatMap((c) => (c.chip ? [{ file, working: c.chip.working }] : [])) : []
		)
	);
const drawWorking = (working: XirrWorking, on: boolean) =>
	clean(render(AccountCases, { props: { c: { kind: 'working', working }, on } }).body);
/** The record's own card, without the page's head. */
const card = (h: string) => /<article class="rec"[\s\S]*<\/article>/.exec(h)?.[0] ?? '';
/** An amount as the page prints it: with its pence where the api sent some (MA-450). */
const seen = (f: Fig) =>
	`${f.pre ?? ''}${formatMoney(f.amount, f.currency, { whole: !/\.\d*[1-9]/.test(f.amount) })}${f.post ?? ''}`;
const pennies = (f: Fig) => Math.round(Number(f.amount) * 100) * (f.pre === '−' ? -1 : 1);

describe('MA-462: how each XIRR in the backend’s documents was worked out', () => {
	it.each(workings())('MA-462 AC2: $file lists every payment, and they add up to the balance', ({ working }) => {
		const h = drawWorking(working, false);
		expect(words(h)).toContain(working.title);
		expect(words(h)).not.toMatch(/undefined|NaN|\[object|Infinity/);
		const list = working.payments;
		if (!list) return;
		expect(count(h, '<tr>')).toBe(list.rows.length + 2);
		const off = list.rows.reduce((n, r) => n + pennies(r.worth), 0) - pennies(list.total.worth);
		// each line is rounded on its own; the foot says so when that shows
		expect(Math.abs(off)).toBeLessThanOrEqual(list.rows.length / 2);
		expect(working.note?.includes('Each line is rounded') ?? false).toBe(off !== 0);
		expect(list.rows.reduce((n, r) => n + pennies(r.paid), 0)).toBe(pennies(list.total.paid));
	});

	it('MA-462 AC7: with amounts hidden no working leaves a digit after a currency sign', () => {
		const all = workings();
		expect(all.filter((w) => w.working.payments).length).toBeGreaterThan(4);
		for (const { working } of all) expect(leaks(drawWorking(working, true))).toEqual([]);
	});
});

describe('MA-459: the backend’s investment documents', () => {
	it('MA-459 AC16: every file is a case and every case a file, so none goes undrawn', () => {
		const files = readdirSync(DIR).filter((f) => f !== 'cases.json');
		expect(CASES.map((c) => c.file).sort()).toEqual(files.sort());
		expect(SHEETS.length + 1).toBe(files.length);
		expect([curves().length > 4, ledgers().length > 4]).toEqual([true, true]);
	});

	it.each(SHEETS)('MA-459 AC16: $file is drawn: $shows', async (c) => {
		const h = await screen(c);
		const t = words(h);
		const doc = sheetOf(c.file);
		expect(t).toContain(doc.title);
		expect(t).not.toMatch(/undefined|NaN|\[object|Infinity/);
		expect(leaks(h).length).toBeGreaterThan(0);
		// the way back is the page's own list, as every other record's is (MA-476)
		expect(card(h)).toMatch(/<a [^>]*href="\/assets"[^>]*>(?:(?!<\/a>).)*All assets<\/a>/s);
		// the one picture (MA-489), with the record's value, and its return, which opens how it was worked out
		expect(h).toContain(TestIDs.picture);
		expect(reeled(h)).toBe(seen(doc.value));
		expect(h).toContain(TestIDs.xirrChip);
		// a reader who is not an admin has no pencil, no Update and no way to send
		if (!doc.admin) {
			expect(h).not.toContain(TestIDs.correctFigure);
			expect(h).not.toContain(TestIDs.keyDetailEdit);
			expect(t).not.toContain('Send them in the chat');
		}
		// the button's words and the record's name after them, which only a screen reader hears
		expect(t.replaceAll('Update ', 'Update').includes(`Update${doc.title}`)).toBe(doc.admin);
	});

	it.each(curves())(
		'MA-501 R1-b1, MA-459 AC4: $name has its graph, each range, why one is struck, and what the one it opens on came to',
		async ({ name, curve }) => {
			const h = card(await screen(caseOf(name)));
			expect(count(h, `data-testid="${TestIDs.curveRange}"`)).toBe(curve.ranges.length);
			for (const r of curve.ranges) if (r.off !== undefined) expect(h).toContain(`aria-label="${r.label}: ${r.off}"`);
			const draw = sheetOf(name).picture?.draw;
			if (draw?.kind !== 'graph') throw new Error('its picture is no graph');
			const cols = draw.reads.find((r) => r.range === curve.start && r.day === undefined)?.cols ?? [];
			expect(cols.map((c) => c.key)).toEqual(expect.arrayContaining(['in', 'out', 'gain', 'now']));
			for (const c of cols) expect(words(h)).toContain(`${seen(c.fig)} ${c.label}`);
			// under How it grew, below the island, with every balance to be read on it
			expect(h.indexOf('data-draw="graph"')).toBeGreaterThan(h.indexOf('>How it grew<'));
			expect(h.indexOf('>How it grew<')).toBeGreaterThan(h.indexOf('class="ap-strip"'));
			expect(h).toContain(`data-testid="${TestIDs.curveScrub}"`);
		}
	);

	it.each(SHEETS)('MA-459 AC16: $file with amounts hidden leaves no digit after a currency sign', async (c) => {
		expect(leaks(await screen(c, true))).toEqual([]);
	});

	it.each(ledgers())('MA-459 AC16: $name opened in full, with amounts hidden, leaves none either', ({ ledger }) => {
		for (const tab of ['payments', 'balances'] as const) {
			const every = { ...ledger, balances: { ...ledger.balances, first: ledger.balances.rows.length } };
			const c = { kind: 'ledger', section: every, tab } as const;
			expect(leaks(clean(render(AccountCases, { props: { c, on: true } }).body))).toEqual([]);
		}
	});

	it.each(ledgers())(
		'MA-459 AC12, MA-465 AC1: $name shows five rows at most on the page, and says how to see the rest',
		({ ledger }) => {
			for (const tab of ['payments', 'balances'] as const) {
				expect(firstOf(ledger, tab).length).toBeLessThanOrEqual(WHOLE_ROWS);
				const c = { kind: 'ledger', section: ledger, tab } as const;
				const first = clean(render(AccountCases, { props: { c } }).body);
				const shown = count(first, 'class="iv-pr');
				expect(shown).toBeLessThanOrEqual(WHOLE_ROWS);
				const more = tab === 'payments' ? ledger.payments?.history?.open : ledger.balances.more;
				const every =
					tab === 'payments'
						? (ledger.payments?.history?.years ?? []).flatMap((y) => y.rows).length
						: ledger.balances.rows.length;
				if (shown < every) {
					expect(more).toBeTruthy();
					expect(first).toContain(more);
				}
			}
		}
	);

	it.each(ledgers())(
		'MA-459 AC12, MA-465 AC1: $name opens every payment and every balance from its page, each with how many',
		async ({ name, ledger }) => {
			const h = card(await screen(caseOf(name)));
			const paid = (ledger.payments?.history?.years ?? []).flatMap((y) => y.rows).length;
			const every = paid || (ledger.payments?.runs.length ?? 0);
			const openers = [...h.matchAll(/<button([^>]*)>((?:(?!<\/button>).)*)<\/button>/gs)].map(
				([, attrs = '', text = '']) => [attrs.includes('aria-haspopup="dialog"'), words(text)]
			);
			// the payments are in front; the balances' own button is under the other tab
			expect(openers.some(([pops, text]) => pops && text === ledger.payments?.history?.open)).toBe(
				ledger.payments?.history !== undefined
			);
			for (const n of [every, ledger.balances.rows.length]) expect(words(h)).toContain(`· ${String(n)}`);
		}
	);

	it('MA-489 AC1: an account with nothing on record inside it says so, and what would fill it in', async () => {
		const sheet = sheetOf('sheet.folio.GBP.json');
		const inside = sheet.sections.find((s) => s.kind === 'inside');
		expect(inside).toMatchObject({ rows: [], title: 'Inside this account' });
		const said = words(card(await screen(caseOf('sheet.folio.GBP.json'))));
		expect(said).toContain('Inside this account');
		expect(said).toContain('A statement that lists the funds or shares fills this in');
		// and one that lists its funds shows them once
		const full = words(card(await screen(caseOf('sheet.dealing.GBP.json'))));
		expect(count(full, 'World Index Fund')).toBe(1);
	});

	it('MA-459 AC7: a loss carries ▼ and the word wherever it shows, and a gain ▲: never colour alone', () => {
		const gains = [
			...curves().flatMap(({ curve }) => curve.points.map((p) => p.gain)),
			...ledgers().flatMap(({ ledger }) => ledger.balances.rows.map((r) => r.gain))
		].filter((g) => g !== undefined);
		expect(gains.filter((g) => g.word === 'Loss').length).toBeGreaterThan(5);
		for (const g of gains) {
			if (g.up === undefined) continue;
			expect([g.word, g.fig.pre]).toEqual(g.up ? ['Gain', '▲ '] : ['Loss', '▼ ']);
		}
	});

	it('MA-459 AC7: the account at a loss says so in its figures and its balances', async () => {
		const gia = caseOf('sheet.gia.GBP.json');
		const h = card(await screen(gia));
		expect(words(h)).toContain('Loss ▼ £880 −11.0% of what went in');
		const section = ledgers().find((l) => l.name === gia.file)?.ledger;
		if (!section) throw new Error('it has no ledger');
		const c = { kind: 'ledger', section, tab: 'balances' } as const;
		expect(words(render(AccountCases, { props: { c } }).body)).toContain('Loss ▼ £880');
	});

	it.each(curves())(
		'MA-459 AC4: $name draws only the balances and the steps the api sent, in every range',
		({ curve }) => {
			for (const range of curve.ranges.filter((r) => r.off === undefined)) {
				const shape = shapeOf(curve, range);
				const inside = curve.points.filter((p) => p.day >= range.from && p.day <= range.to);
				expect(shape.points.map((p) => p.point)).toEqual(inside);
				expect(shape.points.length).toBeGreaterThanOrEqual(2);
				// every height the money-in line reaches is one the api sent
				const sent = curve.steps.map((s) => (1 - (s.y - range.low) / (range.high - range.low)) * 100);
				const heights = [...shape.steps.matchAll(/([-\d.]+)[ ,]([-\d.]+)/g)].map((m) => Number(m[2]));
				expect(heights.length).toBeGreaterThan(0);
				for (const y of heights) expect(Math.min(...sent.map((s) => Math.abs(s - y)))).toBeLessThan(0.02);
				expect(shape.marks.length).toBeLessThanOrEqual(curve.marks.length);
			}
			for (const range of curve.ranges.filter((r) => r.off !== undefined)) expect(range.off).toMatch(/balance/);
		}
	);

	it('MA-459 AC21: each pencil opens on the figure as the api holds it, its pence with it', () => {
		const edits: RecordEdit[] = ledgers()
			.flatMap(({ ledger }) => allRows(ledger))
			.flatMap((r) => (r.edits ? [r.edits.amount, r.edits.day] : []));
		expect(edits.length).toBeGreaterThan(50);
		for (const e of edits) expect(typedStart(fromRecord(e, 'x'), false)).not.toBe('');
		const pence = edits.find((e) => e.current === '512.37');
		expect(pence && typedStart(fromRecord(pence, 'Share dealing account'), false)).toBe('512.37');
	});

	it('MA-459 AC9: only a total given with no dated payments has a pencil on Put in', () => {
		const put = SHEETS.filter((c) =>
			sheetOf(c.file).sections.some((x) => x.kind === 'returns' && x.cells.some((cell) => cell.edit !== undefined))
		);
		expect(put.map((c) => c.file)).toEqual(['sheet.isa_m.GBP.json']);
	});
});
