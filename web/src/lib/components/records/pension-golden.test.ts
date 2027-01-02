// MA-471: every document in `backend/tests/golden/pensions/`, which the backend writes from made-up pensions and holds
// its api to (docs/backend/pension-design.md, section 6), drawn through the api's own typed source as the Assets page
// draws it. The web works out no figure of a pension's, so one the app cannot draw, or cannot hide, fails here. Since
// MA-501 a pension's page is its island, with its graph under How it grew, and its row has two tags (MA-491) and what it
// rose or fell by, lit (MA-492).
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { createApiClient } from '#lib/api/client.ts';
import { assetQuery, assetsQuery } from '#lib/api/queries.ts';
import { ApiWealthSource, sheetSeam } from '#lib/api/wealth-api.ts';
import type { components } from '#lib/api-types.d.ts';
import { CompositeWealthSource } from '#lib/api/wealth-composite.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';
import type { GrewRange, GrewSection } from '#lib/wealth/pension.ts';
import type { GraphCol, GraphDraw } from '#lib/wealth/picture.ts';
import { NO_FILTERS, type ListRow, type RecordSheet } from '#lib/wealth/records.ts';
import { TAG_WORDS } from '#lib/wealth/tags.ts';
import { figText } from './parts.ts';
import { datesOf, layersOf } from './grew.ts';
import GrewCases from './GrewCases.svelte';
import GraphCases from './picture/graph-cases.svelte';
import type { HeldSheet } from './picture/graph-samples.ts';
import { grownOf } from './through/press.ts';

type Wire = components['schemas'];
const GOLDEN = fileURLToPath(new URL('../../../../../backend/tests/golden/', import.meta.url));
const read = (file: string): unknown => JSON.parse(readFileSync(`${GOLDEN}${file}`, 'utf8'));
const NAMES = readdirSync(`${GOLDEN}pensions`)
	.filter((f) => f.endsWith('.json') && f !== 'rows.json' && f !== 'cases.json')
	.map((f) => f.slice(0, -5));
const sheet = (name: string): RecordSheet => sheetSeam(read(`pensions/${name}.json`) as Wire['RecordSheet']);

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
		.replace(/\s+/g, ' ')
		.trim();
/** Amounts in what is read or heard. */
const leaks = (h: string): string[] =>
	[...stripAll(h, /£1 = [₹$€][\d.,]+/g).matchAll(/.{0,40}[£₹$€]\s?\d.{0,10}/g)].map((m) => m[0]);

/** One sheet as the app draws it: the api's source answered from the golden files; its article. */
async function article(name: string, hidden = false, file = `pensions/${name}.json`): Promise<string> {
	const body = read(file) as { id: string };
	const list = read('assets/assets.akash.household.GBP.json');
	const answer = (input: Request) =>
		Promise.resolve(
			new Response(JSON.stringify(new URL(input.url).pathname === '/v1/assets' ? list : body), {
				headers: { 'content-type': 'application/json' }
			})
		);
	const api = new ApiWealthSource(createApiClient('http://api.test', answer as typeof fetch));
	const source: WealthSource = new CompositeWealthSource(api, new StubWealthSource(new StubHousehold()));
	const client = new QueryClient();
	await client.query(assetsQuery(source, 'household', 'GBP', NO_FILTERS));
	await client.query(assetQuery(source, body.id, 'GBP'));
	const props = { page: 'assets' as const, id: body.id, source, client, hidden };
	const h = clean(render(PageAskCase, { props }).body);
	return /<article class="rec"[\s\S]*<\/article>/.exec(h)?.[0] ?? '';
}

const grewOf = (s: RecordSheet): GrewSection | undefined =>
	s.sections.flatMap((x) => (x.kind === 'grew' ? [x] : []))[0];
const drawn = (g: GrewSection): GrewRange[] => g.ranges.filter((r) => r.off === undefined);
const graph = (props: Record<string, unknown>) => clean(render(GrewCases, { props }).body);
const graphs = NAMES.flatMap((name) => {
	const g = grewOf(sheet(name));
	return g ? [{ name, g }] : [];
});
const count = (h: string, part: string) => h.split(part).length - 1;
/** The titles a pension's page says. */
const titles = (s: RecordSheet) =>
	s.sections.flatMap((x) => (x.kind === 'grew' ? ['How it grew'] : 'title' in x && x.title ? [x.title] : []));

/** A pension that has a graph, as the graph's own case takes it. */
function held(name: string): HeldSheet & { picture: { draw: GraphDraw } } {
	const s = sheet(name);
	const draw = s.picture?.draw;
	if (!s.picture || draw?.kind !== 'graph') throw new Error(`${name} has no graph for its picture`);
	return { ...s, picture: { ...s.picture, draw } };
}
/** The graph alone, at rest or with one value read. */
const graphOf = (name: string, more: { near?: string; masked?: boolean } = {}) =>
	clean(render(GraphCases, { props: { sheet: held(name), ...more } }).body);
/** The columns beside the graph: a range's, or those of one value in it. */
function colsOf(name: string, range: string, day?: string): readonly GraphCol[] {
	const { reads } = held(name).picture.draw;
	const found = reads.find((x) => x.range === range && x.day === day);
	if (!found) throw new Error(`${name} has no columns for ${range} ${day ?? ''}`);
	return found.cols;
}
const colText = (c: GraphCol) => `${figText(c.fig, false)} ${c.label}`;
/** The part of the drawing under the line that tells what was paid in from what it grew by. */
const TOLD = 'class="paid"';
/** How much of the drawing, in the range it opens on, is shaded as a gain or as a loss. */
function shadeOf(h: string, what: 'gain' | 'loss'): number {
	const shown = h.slice(h.indexOf('class="told is"'));
	const d = new RegExp(`<path class="${what}" d="([^"]+)"`).exec(shown)?.[1];
	if (d === undefined) throw new Error(`no ${what} is drawn`);
	const at = [...d.matchAll(/([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);
	const next = [...at.slice(1), ...at.slice(0, 1)];
	return Math.abs(at.reduce((sum, [x, y], i) => sum + x * (next[i]?.[1] ?? 0) - (next[i]?.[0] ?? 0) * y, 0)) / 2;
}

describe('MA-471: every pension the backend writes, drawn', () => {
	it('MA-471 AC4: every shape in the contract is here, household-v5’s five among them', () => {
		expect(NAMES).toEqual(
			expect.arrayContaining([
				...['grew', 'line', 'five_only', 'fell', 'one', 'income', 'nps', 'forecast', 'reader'],
				...['workplace_pension_1', 'workplace_pension_2', 'nps_1', 'pension_arun', 'sipp_asha'].map((id) => `v5.${id}`)
			])
		);
	});

	it.each(NAMES)('MA-471 AC3: %s says its value, its own details and nothing a deposit has', async (name) => {
		const s = sheet(name);
		const h = await article(name);
		const said = words(h);
		expect(said).not.toMatch(/undefined|NaN|\[object|Infinity/);
		expect(said).not.toMatch(/Not applicable|Scheme|Nominee|Matures|Opened/);
		expect(h).toContain(TestIDs.picture);
		expect(said).toContain(s.title);
		expect(said).toContain(figText(s.value, false));
		expect(titles(s)).toContain('Pension details');
		for (const t of titles(s)) expect(said).toContain(t);
		const details = s.sections.find((x) => x.kind === 'details');
		if (details?.kind !== 'details') throw new Error('no details');
		for (const r of details.rows) {
			expect(r.blank, r.id).toBeUndefined();
			expect(said).toContain(`${r.label} ${r.fig ? figText(r.fig, false) : r.value}`);
		}
		expect(count(h, `data-testid="${TestIDs.keyDetails}"`)).toBe(1);
		expect(h).not.toContain('class="kd-r');
		// a detail an admin may correct is its own pencil
		expect(count(h, `data-testid="${TestIDs.keyDetailEdit}"`)).toBe(details.rows.filter((r) => r.edit).length);
	});

	it('MA-474 AC1: a start date, a last pay-in and a forecast are rows, the forecast with its own age', async () => {
		const said = words(await article('forecast'));
		// the 1 at the end of a detail is its picture's mark: one file gave it
		for (const row of [
			'Opens at 57',
			'Started 16 May 2016 1',
			'Last pay-in £1,035 No day given, so not counted in paid in',
			'Forecast pot £61,250 At 67, Northgate’s estimate 1',
			'Forecast income £3,940 a year From 67, Northgate’s estimate 1'
		]) {
			expect(said).toContain(row);
		}
	});

	it('MA-474 AC3: Hide amounts covers the last pay-in and the forecast, and leaves the day and the ages', async () => {
		const said = words(await article('forecast', true));
		for (const amount of ['1,035', '61,250', '3,940']) expect(said).not.toContain(amount);
		for (const kept of ['Started 16 May 2016', 'At 67, Northgate’s estimate']) expect(said).toContain(kept);
	});

	it.each(NAMES)('MA-471 AC1: %s leaves no amount anywhere with amounts hidden', async (name) => {
		const h = await article(name, true);
		expect(leaks(h)).toEqual([]);
		const number = sheet(name)
			.sections.flatMap((x) => (x.kind === 'details' ? x.rows : []))
			.find((r) => r.private);
		if (number) expect(h).not.toContain(number.value);
		expect(h).not.toContain(TestIDs.keyDetailCopy);
	});

	it.each(graphs)('MA-471 AC2: $name draws each of its ranges, and strikes the rest with why', ({ g }) => {
		const start = drawn(g).find((r) => r.id === g.start);
		expect(start).toBeDefined();
		for (const r of drawn(g)) {
			const h = graph({ section: g, range: r.id });
			expect(words(h)).toContain(r.over);
			for (const b of r.foot) if (b.text) expect(words(h)).toContain(b.text.trim());
			if (r.change) expect(words(h)).toContain(figText(r.change, false));
			expect(h).not.toMatch(/NaN|Infinity|undefined/);
			const told = r.points.some((p, i) => p.paidY !== undefined && r.points[i + 1]?.paidY !== undefined);
			expect(h.includes('class="a-paid'), r.id).toBe(told);
			expect(layersOf(r).told.length > 0, r.id).toBe(told);
			expect(h.includes('grw-made'), r.id).toBe((r.points.at(-1)?.parts ?? []).length > 0);
		}
		for (const r of g.ranges.filter((x) => x.off !== undefined))
			expect(graph({ section: g })).toContain(`aria-label="${r.label}: ${r.off ?? ''}"`);
	});

	it.each(graphs)(
		'MA-471 AC2: $name gives every date its own place, though a year starts and ends in one month',
		({ g }) => {
			// The page keys its dates by place: two alike would stop it in the browser, which no server render shows.
			for (const r of drawn(g))
				for (const width of [220, 300, 600, 900]) {
					const at = datesOf(r.xs, width).map((d) => d.x);
					expect(new Set(at).size, `${r.id} at ${String(width)}`).toBe(at.length);
				}
			const source = readFileSync(fileURLToPath(new URL('./GrewCurve.svelte', import.meta.url)), 'utf8');
			expect(source).toMatch(/\{#each datesOf\([^}]*\) as d \(d\.x\)\}/);
		}
	);

	it.each(graphs)('MA-471 AC2: $name reads any value on record, with its day, its note and its parts', ({ g }) => {
		for (const r of drawn(g))
			for (const i of [0, Math.floor(r.points.length / 2), r.points.length - 1]) {
				const p = r.points[i];
				if (!p) throw new Error('no point');
				const said = words(graph({ section: g, range: r.id, reading: i }));
				expect(said).toContain(`${p.label} ${figText(p.fig, false)} ${p.note}`);
				const parts = (p.parts ?? []).length > 0 ? p.parts : r.points.at(-1)?.parts;
				for (const part of parts ?? []) expect(said).toContain(`${part.label} ${figText(part.fig, false)}`);
				expect(leaks(graph({ section: g, range: r.id, reading: i, on: true }))).toEqual([]);
			}
	});

	it.each(graphs)(
		'MA-501 R1-b1, MA-471 AC2: $name’s page has its graph, each range with what it came to, and why one is struck',
		async ({ name, g }) => {
			const h = await article(name);
			expect(count(h, `data-testid="${TestIDs.curveRange}"`)).toBe(g.ranges.length);
			for (const r of g.ranges) {
				const button = new RegExp(`<button[^>]*data-range="${r.id}"[^>]*>.*?</button>`, 's').exec(h)?.[0] ?? '';
				expect(button.includes('aria-pressed="true"'), r.id).toBe(r.id === g.start);
				expect(button.includes('aria-disabled="true"'), r.id).toBe(r.off !== undefined);
				if (r.off !== undefined) expect(button).toContain(`aria-label="${r.label}: ${r.off}"`);
				if (r.change)
					expect(words(button)).toBe(`${r.label} ${r.word === 'less' ? '−' : '+'}${figText(r.change, false)}`);
			}
			// under How it grew, below the island, and never over it
			expect(h.indexOf('data-draw="graph"')).toBeGreaterThan(h.indexOf('>How it grew<'));
			expect(h.indexOf('>How it grew<')).toBeGreaterThan(h.indexOf('class="ap-strip"'));
			// every value opens over the page, and is read on the graph: none stands beside it a second time
			const all = grownOf(g);
			expect(h).toMatch(new RegExp(`data-testid="${TestIDs.longListOpen}"[^>]*>All ${String(all.length)}<`));
			const list = h.slice(h.indexOf('>How it grew<'), h.indexOf('data-draw="graph"'));
			expect(list).not.toContain('ap-rows');
			// what the range it opens on came to stands beside the line, on its own scale, and is a sum under it on a phone
			const sums = [...h.matchAll(/<button[^>]*class="gk-sm[^"]*"[^>]*>(.*?)<\/button>/gs)].map((m) =>
				words(m[1] ?? '')
			);
			const cols = colsOf(name, g.start);
			expect(sums.length).toBe(cols.length);
			cols.forEach((c, i) => {
				expect(words(h)).toContain(colText(c));
				expect(sums[i]).toContain(`${figText({ amount: c.fig.amount, currency: c.fig.currency }, false)} ${c.label}`);
			});
		}
	);

	it.each(graphs)(
		'MA-501 R1-b1, MA-471 AC2: $name’s graph reads any value on record, and says none with amounts hidden',
		({ name, g }) => {
			const points = drawn(g).find((r) => r.id === g.start)?.points ?? [];
			expect(points.length).toBeGreaterThan(1);
			for (const p of points) {
				const near = `at:${p.day}`;
				const h = graphOf(name, { near });
				expect(h).toContain(`aria-valuetext="${p.label}, ${figText(p.fig, false)} ${p.note}`);
				for (const c of colsOf(name, g.start, p.day)) expect(words(h)).toContain(colText(c));
				expect(leaks(graphOf(name, { near, masked: true }))).toEqual([]);
			}
		}
	);

	it.each(graphs)('MA-471 AC5: $name’s three parts add up to its value on every day they are known', ({ g }) => {
		for (const r of drawn(g))
			for (const p of r.points) {
				const [base, paid, grew] = p.parts ?? [];
				if (!base || !paid || !grew) {
					expect([p.paidY, p.parts?.length ?? 0]).toEqual([undefined, 0]);
					continue;
				}
				const sign = grew.up === false ? -1 : 1;
				const out = paid.fig.pre?.includes('−') || paid.label.startsWith('Taken out') ? -1 : 1;
				expect(Number(base.fig.amount) + out * Number(paid.fig.amount) + sign * Number(grew.fig.amount), p.day).toBe(
					Number(p.fig.amount)
				);
				expect((p.parts ?? []).reduce((n, x) => n + x.share, 0)).toBeCloseTo(1, 2);
			}
	});
});

describe('MA-471: each shape', () => {
	const need = (name: string): GrewSection => {
		const g = grewOf(sheet(name));
		if (!g) throw new Error(`${name} has no graph`);
		return g;
	};

	it('MA-471 AC2: the board’s pension: three parts, and a value read off the picture says so', async () => {
		const h = await article('grew');
		for (const w of ['£3,240 Then', '+£13,800 Paid in', '▲ £4,016 Growth', '£21,056 Now', 'Estimate'])
			expect(words(h)).toContain(w);
		expect(h).toContain(TOLD);
		expect(h).toContain(TestIDs.xirrChip);
		const five = drawn(need('grew')).find((r) => r.id === '5y');
		expect(five?.points.slice(0, -1).every((p) => p.note.includes('read off the picture'))).toBe(true);
		expect(five?.points.at(-1)?.note).toBe('that day');
	});

	it('MA-471 AC5: nothing paid in on record: the line alone, and why growth is not split out', async () => {
		const h = await article('line');
		expect(h).not.toContain(TOLD);
		expect(colsOf('line', '5y').map((c) => c.key)).toEqual(['then', 'gain', 'now']);
		expect(words(h)).toContain('+£17,816 More');
		expect(words(h)).not.toMatch(/£[\d,]+ (?:Paid in|Growth)/);
		expect(words(h)).toContain('growth is not split out');
		expect(words(h)).toContain('Yearly growth not worked out');
	});

	it('MA-471 AC5: paid in known only as a total over five years: the line alone, its three sums under it, no rate', async () => {
		const h = await article('five_only');
		expect(h).not.toContain(TOLD);
		for (const w of ['£3,240 Then', '+£13,800 Paid in', '▲ £4,016 Growth', '£21,056 Now'])
			expect(words(h)).toContain(w);
		expect(words(h)).toContain('so the day of each is not known');
		expect(words(h)).toContain('Yearly growth not worked out');
		const five = drawn(need('five_only')).find((r) => r.id === '5y');
		const known = (five?.points ?? []).map((p) => p.paidY !== undefined);
		expect(known).toEqual(known.map((_, i) => i === 0 || i === known.length - 1));
		// a value read between the two ends says how much more it was, and never how much of that was paid in
		for (const p of five?.points.slice(1, -1) ?? []) {
			const read = words(graphOf('five_only', { near: `at:${p.day}` }));
			expect(read).toMatch(/\+£[\d,]+ More/);
			expect(read).not.toMatch(/£[\d,]+ (?:Paid in|Growth)/);
		}
	});

	it('MA-471 AC5: a pension worth less than what went in says lost with its arrow, and is shaded as a loss', async () => {
		const h = await article('fell');
		expect(words(h)).toContain('▼ £1,650 Lost');
		expect(words(h)).toContain('▼ £1,650 lost.');
		expect(shadeOf(h, 'loss')).toBeGreaterThan(shadeOf(h, 'gain'));
		expect(words(h)).not.toMatch(/£[\d,]+ Growth/);
		const grew = await article('grew');
		expect(shadeOf(grew, 'gain')).toBeGreaterThan(shadeOf(grew, 'loss'));
	});

	it('MA-471 AC4: one value has no line, and an admin is asked for a picture', async () => {
		const h = await article('one');
		expect(h).not.toContain(TestIDs.curveScrub);
		expect(words(h)).toContain('One value so far');
		expect(words(h)).toContain('Send a picture');
	});

	it('MA-471 AC4: an income says what it pays and from when, with no graph and no yearly rate', async () => {
		const h = await article('income');
		expect(h).not.toContain(TestIDs.curveScrub);
		expect(h).not.toContain(TestIDs.xirrChip);
		for (const w of ['What it will pay', 'Now', 'a month', 'a year', 'Pays an income, not a pot'])
			expect(words(h)).toContain(w);
	});

	it('MA-471 AC3: an NPS is in rupees, with its PRAN', async () => {
		const said = words(await article('nps'));
		expect(said).toContain('PRAN');
		expect(said).toMatch(/₹\d/);
	});

	it('MA-471 AC6: the value and each detail read from a kept file show its picture', async () => {
		const s = sheet('grew');
		expect(s.valueSource?.kind).toBe('file');
		const h = await article('grew');
		const marks = s.sections.flatMap((x) => (x.kind === 'details' ? x.rows.filter((r) => r.source) : []));
		expect(h.split(`data-testid="${TestIDs.sourceOpen}"`).length - 1).toBeGreaterThanOrEqual(1 + marks.length);
		expect(words(h)).toContain('Where the figures came from');
	});

	it('MA-471 AC1: a member who does not write sees the figures, with no pencil, no Update and no offer', async () => {
		const h = await article('reader');
		expect(sheet('reader').admin).toBe(false);
		for (const w of ['+£13,800 Paid in', '▲ £4,016 Growth', '£21,056 Now']) expect(words(h)).toContain(w);
		expect(h).toContain(TestIDs.correctLock);
		expect(h).not.toContain(TestIDs.correctFigure);
		expect(h).not.toContain(TestIDs.keyDetailEdit);
		expect(h).not.toContain('Correct ');
		expect(words(h)).not.toMatch(/Update|Send a picture/);
	});
});

describe('MA-471: every other record', () => {
	it.each(['sbi_fd', 'cash_1', 'ppfas', 'ppf'])('MA-471 AC4: %s keeps its key details and its Files', async (id) => {
		const h = await article(id, false, `assets/asset.akash.${id}.GBP.json`);
		expect(h).toContain('class="kd-r');
		expect(h).not.toMatch(/class="facts|class="grw|filepic|filerow[^"]*shown/);
		expect(words(h)).toContain(' Files ');
		expect(words(h)).not.toContain('Where the figures came from');
	});

	it.each([
		['sbi_fd', 'steps'],
		['ppfas', 'plan'],
		['ppf', 'term.ppf']
	])('MA-471 AC4: %s as its own picture keeps them too, and has nothing a pension has', (id, drawing) => {
		const drawnAs = read(`pictures/${drawing}.json`) as Pick<Wire['RecordSheet'], 'tags' | 'picture'>;
		const s = sheetSeam({ ...(read(`assets/asset.akash.${id}.GBP.json`) as Wire['RecordSheet']), ...drawnAs });
		const source = new StubWealthSource(new StubHousehold());
		const client = new QueryClient();
		client.setQueryData(assetQuery(source, id, 'GBP').queryKey, s);
		const props = { page: 'assets' as const, id, source, client };
		const h = clean(render(PageAskCase, { props }).body);
		expect(h).toContain(TestIDs.picture);
		expect(count(h, `data-testid="${TestIDs.pictureFiles}"`)).toBe(1);
		expect(h).toMatch(new RegExp(`${TestIDs.keyDetails}|${TestIDs.pictureMissing}`));
		expect(words(h)).toContain('Key details');
		expect(h).not.toContain(TestIDs.curveRange);
		expect(words(h)).not.toMatch(/Where the figures came from|Pension details|Newest values|Yearly growth/);
	});
});

describe('MA-471: the pensions’ rows on the Assets page', () => {
	const doc = read('pensions/rows.json') as Wire['ListGroup'] | { groups: Wire['ListGroup'][] };
	const rows: ListRow[] = 'groups' in doc ? doc.groups.flatMap((g) => g.rows) : doc.rows;
	const row = (r: ListRow, on = false) => graph({ row: r, on });

	it('MA-471 AC2: two values or more are a small line, one is the arch, an income steps up from a dashed line', () => {
		expect(new Set(rows.map((r) => r.pic?.kind))).toEqual(new Set(['pension', 'income']));
		for (const { what: _, ...r } of rows) {
			const h = row(r);
			if (r.pic?.kind === 'income') expect(h).toContain('m-wait');
			else expect(h.includes('m-hole'), r.id).toBe((r.pic?.points ?? []).length < 2);
			expect(h).not.toMatch(/NaN|undefined/);
			expect(leaks(row(r, true))).toEqual([]);
		}
	});

	it('MA-503: one whose type the api sends has that type’s picture in place of the line', () => {
		const typed = rows.filter((r) => r.what);
		expect(typed.length).toBeGreaterThan(0);
		for (const r of typed) expect(row(r)).toContain(`data-what="${r.what ?? ''}"`);
	});

	it('MA-471 AC5: what it gained or lost is an amount, lit with its arrow, and an income’s is a year', () => {
		const gained = rows.filter((r) => r.gain?.fig);
		expect(gained.length).toBeGreaterThan(0);
		for (const r of gained) {
			if (!r.gain?.fig) continue;
			const h = row(r);
			const amount = figText(r.gain.fig, false);
			// heard, then seen: the arrow is a drawing, which turns over and changes colour for a loss
			expect(words(h)).toContain(`${r.gain.up ? 'up' : 'down'} ${amount} ${amount}`);
			const badge = /<span class="lit([^"]*)"/.exec(h)?.[1]?.split(' ') ?? [];
			expect([badge.includes('down'), badge.includes('bad')], r.id).toEqual([!r.gain.up, !r.gain.up]);
			expect(count(h, 'class="lit-ar"')).toBe(1);
		}
		expect(new Set(gained.map((r) => r.gain?.up))).toEqual(new Set([true, false]));
		const income = rows.find((r) => r.pic?.kind === 'income');
		if (!income) throw new Error('no pension that pays an income');
		expect(words(row(income))).toContain('£6,480 a year');
		expect(row(income)).not.toContain('class="lit');
	});

	it('MA-491 AC1: every row says its two tags, with the age it opens at, and with amounts hidden too', () => {
		for (const r of rows) {
			if (!r.tags) throw new Error(`${r.id} has no tags`);
			const { nature, liquidity, when } = r.tags;
			for (const h of [row(r), row(r, true)]) {
				expect(words(h)).toContain(`${TAG_WORDS[liquidity].word} ${when ?? ''}`);
				expect(words(h)).toContain(TAG_WORDS[nature].word);
			}
		}
	});

	it('MA-471 AC4: every other kind’s row keeps its per cent', () => {
		const other: ListRow = {
			id: 'x',
			href: '/assets/x',
			lead: 'XX',
			name: 'A flat',
			note: 'Joint',
			fig: { amount: '100', currency: 'GBP', post: ' a unit' },
			pic: { kind: 'house', share: 0.4 },
			gain: { up: true, pct: '12.4%' }
		};
		expect(words(row(other))).toBe('A flat Joint £100 a unit ▲ 12.4%');
	});
});
