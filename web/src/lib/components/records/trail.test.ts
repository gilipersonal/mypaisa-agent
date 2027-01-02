// MA-469 (option 1c; board Web v5 · Visual assets 1c): the money trail as the web draws it, from the documents in
// `backend/tests/golden/trails/`, which the backend writes from made-up figures and holds its api to. The web works out
// no amount, so a figure on the screen that is not in the document fails here.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { TestIDs } from '#lib/test-ids.ts';
import type { ListGroup, ListRow } from '#lib/wealth/records.ts';
import type { PicKind, SheetTrail, Trail, TrailStep, TrailWay } from '#lib/wealth/trail.ts';
import TrailCases from './TrailCases.svelte';
import type { TrailCase } from './trail-cases.ts';
import {
	ROW,
	WIDE_HEIGHT,
	firstStep,
	keyStep,
	layOut,
	nounOf,
	preOf,
	rowsBehind,
	rowsHead,
	signOf,
	supposed,
	toneOf
} from './trail.ts';

type Wire = components['schemas'];
const read = (name: string): unknown =>
	JSON.parse(readFileSync(new URL(`../../../../../backend/tests/golden/trails/${name}.json`, import.meta.url), 'utf8'));
const sheet = (id: string): SheetTrail => read(`sheet.${id}`) as Wire['SheetTrail'];
const PAGE = read('page') as {
	trail: Wire['Trail'];
	groups: (Pick<Wire['ListGroup'], 'id' | 'bar' | 'trail'> & {
		rows: Pick<Wire['ListRow'], 'id' | 'gain' | 'pic' | 'moved'>[];
	})[];
};
const money = (amount: string) => ({ amount, currency: 'GBP' as const });
const rowsOf = (g: (typeof PAGE)['groups'][number]): ListRow[] =>
	g.rows.map((r) => ({
		...r,
		href: `/assets/${r.id}`,
		lead: 'AA',
		name: `Record ${r.id}`,
		note: 'Akash',
		fig: money('10')
	}));
const ROWS = PAGE.groups.flatMap(rowsOf);
const TRAIL: Trail = PAGE.trail;
const groups = (): ListGroup[] =>
	PAGE.groups.map((g) => ({
		id: g.id,
		label: `${g.id} · ${String(g.rows.length)}`,
		tone: 'c1',
		total: money('654913'),
		rows: rowsOf(g).slice(0, 2),
		shareText: '55.6%',
		share: 0.5,
		line: 'the line',
		...(g.bar ? { bar: g.bar } : {})
	}));

const html = (c: TrailCase, on = false) => render(TrailCases, { props: { c, on } }).body;
/** The words of a rendering, tags and hydration marks gone, for reading. */
const words = (h: string) =>
	h
		.split(/<[^>]*>/)
		.join(' ')
		.replaceAll('&nbsp;', ' ')
		.replace(/\s+/g, ' ')
		.trim();
const step = (way: TrailWay, amount: string, label = way as string): TrailStep => ({
	way,
	label,
	name: label,
	note: [],
	fig: money(amount),
	rows: []
});

describe('where the bars stand', () => {
	const STEPS = [step('in', '100'), step('out', '20'), step('fee', '5'), step('up', '50'), step('now', '125')];

	it('MA-469 AC1: side by side, each starts where the last one ended, and the last stands from the ground', () => {
		const l = layOut(STEPS, 600);
		expect([l.wide, l.height, l.column]).toEqual([true, WIDE_HEIGHT, 120]);
		const [put, out, fee, up, now] = l.bars;
		if (!put || !out || !fee || !up || !now) throw new Error('five bars');
		expect(put.top + put.height).toBeCloseTo(216);
		expect(out.top).toBeCloseTo(put.top);
		expect(fee.top).toBeCloseTo(out.top + out.height);
		expect(up.top + up.height).toBeCloseTo(fee.top + fee.height);
		expect(now.top).toBeCloseTo(up.top);
		expect(now.top + now.height).toBeCloseTo(216);
		expect(up.join).toBeCloseTo(now.top);
		expect(now.join).toBeUndefined();
	});

	it('MA-469 AC1: with no room for that, each is a row, its bar a part of one track', () => {
		const l = layOut(STEPS, 340);
		expect([l.wide, l.height]).toEqual([false, 5 * ROW]);
		expect(l.bars.map((b) => [Math.round(b.left), Math.round(b.width)])).toEqual([
			[0, 80],
			[64, 16],
			[60, 4],
			[60, 40],
			[0, 100]
		]);
	});

	it('MA-469 AC1: a step too small to see is still drawn, and never past the track', () => {
		const tiny = [step('in', '100000'), step('down', '1'), step('now', '99999')];
		expect(layOut(tiny, 900).bars[1]?.height).toBe(4);
		const row = layOut(tiny, 240).bars[1];
		expect(row?.width).toBe(1.5);
		expect((row?.left ?? 0) + (row?.width ?? 0)).toBeLessThanOrEqual(100);
	});

	it('MA-469 AC6: a document with every amount hidden by the api still stands', () => {
		const zero = [step('in', '0'), step('up', '0'), step('now', '0')];
		for (const width of [300, 900])
			for (const b of layOut(zero, width).bars)
				expect([b.left, b.top, b.width, b.height].every(Number.isFinite)).toBe(true);
		expect(layOut([], 300).bars).toEqual([]);
	});

	it('MA-469 AC1: which way each goes, its sign, its colour and what its rows are called', () => {
		const ways: TrailWay[] = ['in', 'out', 'fee', 'up', 'down', 'rest', 'now'];
		expect(ways.map(signOf)).toEqual([1, -1, -1, 1, -1, 1, 0]);
		expect(ways.map(preOf)).toEqual(['', '−', '−', '▲ ', '▼ ', '', '']);
		expect(ways.map(toneOf)).toEqual(['way way-in', 'way way-out', 'way way-fee', 'mp-up', 'mp-dq', '', '']);
		expect([preOf(undefined), toneOf(undefined)]).toEqual(['', '']);
		expect(
			[step('in', '1'), step('out', '1'), step('out', '1', 'Paid out'), step('fee', '1'), step('up', '1')].map(nounOf)
		).toEqual(['payments', 'withdrawals', 'payouts', 'fees', 'rows']);
	});

	it('MA-469 AC7: it opens on what it rose by, or the last step before now, and the keys move between the steps', () => {
		expect(firstStep(STEPS)).toBe(3);
		expect(firstStep([step('in', '1'), step('down', '1'), step('now', '0')])).toBe(1);
		expect(firstStep([step('now', '1')])).toBe(0);
		expect(
			['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End', 'a'].map((k) => keyStep(k, 1, 3))
		).toEqual([2, 2, 0, 0, 0, 2, undefined]);
		expect([keyStep('ArrowRight', 2, 3), keyStep('ArrowLeft', 0, 3)]).toEqual([2, 0]);
	});
});

describe('the investments and the deposits', () => {
	it('MA-469 AC3: the page says how it got to its total, each step by name with its amount', () => {
		const text = words(html({ kind: 'page', trail: TRAIL, rows: ROWS }));
		expect(text).toContain('How investments and deposits got to £298,944');
		for (const said of ['Put in £160,899', 'Withdrawn −£2,118', 'Rose up £55,920', 'Fell down £4,593', 'Now £298,944'])
			expect(text.replace(/([−▲▼]) ?£/g, '$1 £').replaceAll('− £', '−£')).toContain(said);
		expect(text).toContain('Rose: the largest 3 of 25');
		expect(text).toContain('Show all 25 records');
	});

	it('MA-469 AC3: under a step, the records behind it, largest first, each its part of that step alone', () => {
		const rose = rowsBehind(ROWS, 'up');
		expect(rose.map((r) => r.row.id).slice(0, 2)).toEqual(['share_14', 'share_11']);
		expect(rose[0]?.fig.amount).toBe('7960');
		const counted = PAGE.groups.filter((g) => g.trail).flatMap((g) => g.rows).length;
		expect(rowsBehind(ROWS, 'now')).toHaveLength(counted);
		expect(rowsBehind([{ ...ROWS[0], alt: money('7'), moved: [] } as ListRow], 'now')[0]?.fig.amount).toBe('7');
		expect(rowsBehind(ROWS, 'fee')).toEqual([]);
		expect([rowsHead('Rose', 3, 27), rowsHead('Fell', 2, 2), rowsHead('Fees', 1, 1)]).toEqual([
			'Rose: the largest 3 of 27',
			'Fell: 2 records',
			'Fees: one record'
		]);
	});

	it('MA-469 AC3: a kind open in the list shows its own trail and the way back to every kind', () => {
		const deposits = PAGE.groups.find((g) => g.id === 'deposits');
		if (!deposits?.trail) throw new Error('deposits have a trail');
		const h = html({ kind: 'page', trail: deposits.trail, rows: rowsOf(deposits), onAll: () => undefined });
		expect(words(h)).toContain('How deposits got to £122,886');
		expect(h).toContain('All kinds');
		expect(html({ kind: 'page', trail: TRAIL, rows: ROWS })).not.toContain('All kinds');
	});

	it('MA-469 AC8: property, pensions and cash have no put in and no withdrawn, in the list or behind a step', () => {
		expect(PAGE.groups.filter((g) => g.trail).map((g) => g.id)).toEqual(['investments', 'deposits']);
		const apart = PAGE.groups.filter((g) => !g.trail);
		expect(apart.map((g) => g.bar?.kept)).toEqual([0, 0, 0]);
		for (const way of ['in', 'out', 'up', 'rest', 'now'] as const)
			expect(rowsBehind(apart.flatMap(rowsOf), way)).toEqual([]);
	});

	it('MA-469 AC4: a kind’s line has its bar and what it rose and fell by; one with no bar is as it was', () => {
		const h = html({ kind: 'kinds', groups: groups() });
		expect(h).toContain('class="b-in"');
		expect(words(h)).toContain('▲ £125.8k');
		expect(words(h)).toContain('▼ £4.6k');
		expect(words(h)).not.toContain('55.6%');
		const plain = groups().map(({ bar: _bar, ...g }) => g);
		const old = html({ kind: 'kinds', groups: plain });
		expect(words(old)).toContain('55.6% of all');
		expect(old).not.toContain('class="kb"');
	});
});

describe('one step at a time', () => {
	it('MA-469 AC7: the steps are tabs: one is picked and takes the focus, and it names what is under it', () => {
		const h = html({ kind: 'chart', trail: TRAIL, width: 900, chosen: 1 });
		expect(h.match(/role="tab"/g)).toHaveLength(TRAIL.steps.length);
		expect(h.match(/aria-selected="true"/g)).toHaveLength(1);
		expect(h.match(/tabindex="0"/g)).toHaveLength(1);
		expect(h).toContain('role="tabpanel"');
		expect(words(h)).toContain('to you, payouts included');
		expect(h).toContain(`data-testid="${TestIDs.trailReading}"`);
	});

	it('MA-469 AC1: wide it writes amounts in short, and in full in the reading; narrow it has room for them', () => {
		const wide = words(html({ kind: 'chart', trail: TRAIL, width: 900 }));
		expect(wide).toContain('£160.9k');
		expect(wide).toContain('£55,920');
		expect(words(html({ kind: 'chart', trail: TRAIL, width: 340 }))).toContain('£160,899');
	});
});

describe('one asset', () => {
	it('MA-469 AC1: an account’s payments, withdrawals and fees each have a bar in their own colour', () => {
		const h = html({ kind: 'sheet', trail: sheet('fees') });
		for (const way of ['in', 'out', 'fee', 'down', 'now']) expect(h).toContain(`b-${way}`);
		const text = words(h);
		expect(text).toContain('Fees');
		expect(text).toContain('£12.35');
	});

	it.each(['mis_1', 'sbi_fd', 'share_2', 'ppfas'])('MA-469 AC1: %s says how it got here', (id) => {
		const trail = sheet(id);
		const text = words(html({ kind: 'sheet', trail }));
		expect(text).toContain('How it got here');
		for (const s of trail.steps ?? []) expect(text).toContain(s.label);
	});

	it.each(['nasdaq'])('MA-469 AC2: %s shows the one figure it has, and each thing missing opens the chat', (id) => {
		const trail = sheet(id);
		const h = html({ kind: 'sheet', trail });
		expect(h).not.toContain('role="tablist"');
		expect(words(h)).toContain('What would fill this in');
		expect(h.match(/title="Opens the chat"/g)).toHaveLength(trail.gap?.asks.length ?? 0);
		expect(words(h)).toContain('Nothing is added on this page.');
	});

	it('MA-469 AC2: a member who is not an admin reads who can, with no button', () => {
		const pot = sheet('nasdaq');
		if (!pot.gap) throw new Error('a gap');
		const h = html({ kind: 'sheet', trail: { ...pot, gap: { ...pot.gap, asks: [], lock: 'An admin can.' } } });
		expect(words(h)).toContain('An admin can.');
		expect(h).not.toContain('Opens the chat');
	});
});

describe('what if', () => {
	const share = sheet('share_2');

	it('MA-469 AC5: at another value the picture is that value’s, says so, and offers the way back', () => {
		const record = html({ kind: 'sheet', trail: share });
		expect(record).not.toContain('Back to the record');
		expect(record).not.toContain('trl-if');
		const low = html({ kind: 'sheet', trail: share, place: 0 });
		expect(low).toContain('trl-if');
		const text = words(low);
		expect(text).toContain('Back to the record');
		expect(text).toContain('what if, not on the record');
		expect(text).toContain('₹2,48,822');
		expect(text).toContain('Only to look at. It is not a forecast and nothing is saved.');
		expect(low).toContain('aria-valuetext="₹1,430.01"');
	});

	it('MA-469 AC5: only what it rose or fell by and its end change, and those have no rows from the records', () => {
		const stop = share.whatIf?.stops[0];
		if (!share.steps || !stop) throw new Error('a what-if');
		const steps = supposed(share.steps, stop, 'what if');
		expect(steps.map((s) => [s.way, s.label, s.fig.amount])).toEqual([
			['in', 'Put in', '187601.58'],
			['up', 'Rose', '61220.42'],
			['now', 'Now', '248822']
		]);
		expect(steps.map((s) => s.rows.length)).toEqual([1, 0, 0]);
		const up = supposed(share.steps.slice(0, 1), { say: {}, outs: [], up: money('5') }, 'what if');
		expect(up.map((s) => s.label)).toEqual(['Put in', 'Rose']);
		const same = supposed(share.steps, { say: {}, outs: [] }, 'what if');
		expect(same.at(-1)?.fig.amount).toBe('497641.74');
	});

	it('MA-469 AC8: a home has only its what-if: no picture, no put in, nothing to fill in', () => {
		const h = html({ kind: 'sheet', trail: sheet('home'), place: 0 });
		expect(h).not.toContain('role="tablist"');
		expect(words(h)).toContain('Try another figure');
		expect(words(h)).toContain('Equity £87,920');
		for (const gone of ['Put in', 'Withdrawn', 'Bought for', 'What would fill this in'])
			expect(words(h)).not.toContain(gone);
	});

	it('MA-469 AC5: a figure to start from that is no record’s says Start again', () => {
		const h = html({ kind: 'sheet', trail: sheet('workplace_pension_1'), place: 0 });
		expect(words(h)).toContain('Start again');
		expect(h).toContain('aria-valuetext="0%"');
	});
});

describe('amounts hidden', () => {
	const AMOUNT = /[£₹]\s?\d/;

	it('MA-469 AC6: no amount is in anything drawn, said or labelled; the shape and the words stay', () => {
		const cases: TrailCase[] = [
			{ kind: 'page', trail: TRAIL, rows: ROWS },
			{ kind: 'chart', trail: TRAIL, width: 900 },
			{ kind: 'kinds', groups: groups(), open: 'property' },
			...['fees', 'home', 'mis_1', 'sbi_fd', 'share_2', 'ppfas', 'nasdaq', 'workplace_pension_1'].map(
				(id): TrailCase => ({ kind: 'sheet', trail: sheet(id), place: 0 })
			)
		];
		for (const c of cases) {
			expect(html(c)).toMatch(AMOUNT);
			expect(html(c, true)).not.toMatch(AMOUNT);
		}
		expect(html({ kind: 'sheet', trail: sheet('home'), place: 0 }, true)).toContain('aria-valuetext="amount hidden"');
		expect(words(html({ kind: 'page', trail: TRAIL, rows: ROWS }, true))).toContain('Rose: the largest 3 of 25');
	});
});

describe('a record in the list', () => {
	const row = (id: string): ListRow => {
		const found = ROWS.find((r) => r.id === id);
		if (!found) throw new Error(id);
		return found;
	};

	it('MA-469 AC4: its small picture in its letters’ place, and what it rose by under its figure', () => {
		const h = html({ kind: 'row', row: row('home') });
		expect(h).toContain('data-pic="house"');
		expect(h).not.toContain('mp-row-lead');
		expect(words(h)).toContain('up 25.8%');
		const { change: _change, ...before } = row('home');
		expect(words(html({ kind: 'row', row: before }))).toContain('▲ 25.8%');
		const { pic: _pic, gain: _gain, ...plain } = before;
		expect(html({ kind: 'row', row: plain })).toContain('mp-row-lead');
		expect(words(html({ kind: 'row', row: { ...before, gain: { up: false, pct: '3%' } } }))).toContain('▼ 3%');
	});

	it('MA-503: once its type is sent, the picture of that type stands there, on its kind’s ground', () => {
		const h = html({ kind: 'row', row: { ...row('home'), what: 'villa', where: 'IN' } });
		expect(h).toMatch(/class="rec-pic isl-c1" data-what="villa" aria-hidden="true"/);
		expect(h).not.toContain('data-pic=');
		expect(h).not.toContain('mp-row-lead');
	});

	it('MA-469 AC3: under a step it shows its part of the step, not its value', () => {
		const text = words(html({ kind: 'row', row: row('home'), part: { way: 'up', fig: money('85000') } }));
		expect(text).toContain('£85,000');
		expect(text).not.toContain('£10');
		expect(text).not.toContain('25.8%');
	});

	it('MA-469 AC4: every kind of small picture is its own, and a screen reader skips it', () => {
		const kinds: PicKind[] = [
			'house',
			'floors',
			'steps',
			'months',
			'block',
			'account',
			'pension',
			'policy',
			'cash',
			'one'
		];
		const drawn = kinds.map((kind) =>
			html({ kind: 'pic', pic: { kind, share: 0.5, up: true, points: [0.5, 1], base: 0.8 } })
		);
		expect(new Set(drawn).size).toBe(kinds.length);
		for (const h of drawn) {
			expect(h).toContain('aria-hidden="true"');
			expect(h).not.toContain('NaN');
		}
		for (const kind of kinds) expect(html({ kind: 'pic', pic: { kind } })).not.toContain('NaN');
		const fell = html({ kind: 'pic', pic: { kind: 'account', up: false, points: [1, 0.5], base: 0.9 } });
		expect(fell).toContain('m-down');
		expect(html({ kind: 'pic', pic: { kind: 'block', up: false, share: 0.8 } })).toContain('m-down');
	});
});

describe('its colours', () => {
	const CSS = readFileSync(new URL('../../styles/trail.css', import.meta.url), 'utf8');

	it('MA-469 AC1: every colour is a token, a rise green and a fall red', () => {
		expect(CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
		expect(CSS).toMatch(/\.b-up \{\s*background: var\(--mp-up\)/);
		expect(CSS).toMatch(/--trl-fall: repeating-linear-gradient\([^;]*var\(--mp-down\)/);
	});

	it('MA-469 AC7: nothing moves under Reduce Motion', () => {
		const at = CSS.indexOf('@media (prefers-reduced-motion: no-preference)');
		expect(at).toBeGreaterThan(-1);
		const end = CSS.indexOf('\n}\n', at);
		expect(CSS.slice(0, at) + CSS.slice(end)).not.toContain('animation');
	});
});
