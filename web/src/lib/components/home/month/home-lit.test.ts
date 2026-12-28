// MA-492 (3a, Lit figures): how far what is owed and the net worth have come at each month, how much of each loan is gone,
// and what is still to come, lit where the api sends the change, and as they were where it sends none. The document is
// the backend's board with made-up changes laid on it.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { homeSeam } from '#lib/api/wealth-api.ts';
import type { Change } from '#lib/wealth/change.ts';
import type { HomeMonths } from '#lib/wealth/home.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import HomeCase from './HomeCase.svelte';

const GOLDEN = fileURLToPath(new URL('../../../../../../backend/tests/golden/home-page/', import.meta.url));
const doc: unknown = JSON.parse(readFileSync(`${GOLDEN}board.json`, 'utf8'));
const { page: sent } = homeSeam(doc as components['schemas']['Home']);
if (!sent) throw new Error('the board has a page');

/** The board with no change on it, whatever the backend sends. */
const BARE: HomeMonths = {
	...sent,
	total: { ...sent.total, stats: sent.total.stats.map(({ change: _change, ...s }) => s) },
	months: sent.months.map(({ owedChange: _owed, netChange: _net, ...m }) => m),
	loans: sent.loans.map(({ cleared: _cleared, ...l }) => ({ ...l, left: l.left.map(({ change: _c, ...x }) => x) }))
};
const made = (way: 'up' | 'down', fig: Fig, pct: string, words: string): Change => ({
	...{ way, good: true, fig, pct, words, size: 'medium' as const },
	note: [{ text: `${pct} against ` }, { fig }]
});
const last = BARE.months.length - 1;
/** Each month's own: at today, what is on its way. */
const LIT: HomeMonths = {
	...BARE,
	total: {
		...BARE.total,
		stats: BARE.total.stats.map((s) =>
			s.id === 'to_come' ? { ...s, change: made('up', s.fig, '6%', 'by Sep 2035') } : s
		)
	},
	months: BARE.months.map((m, i) => {
		const by = BARE.months[i === 0 ? last : i]?.label ?? '';
		const fig: Fig = { amount: String(1000 + i), currency: 'GBP' };
		return {
			...m,
			owedChange: made('down', fig, `${String(i)}%`, `less owed by ${by}`),
			netChange: made('up', fig, `${String(i)}%`, `more by ${by}`)
		};
	}),
	loans: BARE.loans.map((l) => ({
		...l,
		left: l.left.map((x, i) => (i === 0 ? x : { ...x, change: made('down', x.fig, `${String(i)}%`, 'less owed') })),
		...(l.atMonth === undefined || !l.left[0]
			? {}
			: { cleared: made('down', l.left[0].fig, '100%', `paid off by ${l.ends}`) })
	}))
};

/** Removes every match until none is left, so nothing a removal joins back together survives (CodeQL). */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const clean = (h: string) => stripAll(h, /<!--[^>]*-->/g);
const draw = (page: HomeMonths, props: { month?: number; hidden?: boolean } = {}) =>
	clean(render(HomeCase, { props: { page, ...props } }).body);
const between = (h: string, from: string, to: string) => h.slice(h.indexOf(from), h.indexOf(to, h.indexOf(from)));
const figs = (h: string) => between(h, '<dl class="hm-figs', '</dl>');
const loans = (h: string) => between(h, '<section class="mp-card hm-c hm-loans', '</section>');
/** What a screen reader hears of each lit figure. */
const heard = (h: string) =>
	[...h.matchAll(/class="lit[^>]*><span class="sr-only">([^<]*)<\/span>/g)].map((m) => m[1] ?? '');

describe('MA-492: Home’s two figures', () => {
	it('MA-492 AC1: today says what is on its way, by when; a month ahead, how far each has come', () => {
		const by = BARE.months[last]?.label ?? '';
		expect(heard(figs(draw(LIT)))).toEqual([`down £1,000, less owed by ${by}`, `up £1,000, more by ${by}`]);
		const then = BARE.months[12]?.label ?? '';
		expect(heard(figs(draw(LIT, { month: 12 })))).toEqual([
			`down £1,012, less owed by ${then}`,
			`up £1,012, more by ${then}`
		]);
	});

	it('MA-492 AC1: a month with no change keeps the row’s height, and the line keeps its own words', () => {
		const months = LIT.months.map((m, i) => (i === 3 ? (BARE.months[3] ?? m) : m));
		const h = figs(draw({ ...LIT, months }, { month: 3 }));
		expect(h).toContain('lit-on');
		expect(h.match(/<dd class="hm-lit">/g)).toHaveLength(2);
		expect(heard(h)).toEqual([]);
	});

	it('MA-492 AC4: seven digits take two storeys on a laptop, since their words do not fit beside them', () => {
		const five = (fig: Fig): Fig => ({ ...fig, amount: String(Number(fig.amount) * 5) });
		const months = LIT.months.map((m) => ({ ...m, owed: five(m.owed), net: five(m.net) }));
		expect(draw({ ...LIT, months })).toMatch(/class="hm-figs[^"]* lit-tall/);
		expect(draw(LIT)).not.toMatch(/class="hm-figs[^"]* lit-tall/);
	});

	it('MA-492 AC1: what is still to come is lit in its amount’s place', () => {
		const stat = between(draw(LIT), 'data-stat="to_come"', '</div>');
		const fig = BARE.total.stats.find((s) => s.id === 'to_come')?.fig;
		expect(heard(stat)).toHaveLength(1);
		expect(heard(stat)[0]).toMatch(/^up £[\d,]+, by Sep 2035$/);
		expect(heard(stat)[0]?.replace(/\D/g, '')).toBe(`${fig?.amount ?? ''}2035`);
	});
});

describe('MA-492: Home’s loans', () => {
	const ends = BARE.loans.find((l) => l.atMonth !== undefined && l.atMonth > 1);
	const at = ends?.atMonth ?? expect.fail();

	it('MA-492 AC1: nothing is gone today; a month on, each says how much is', () => {
		expect(heard(loans(draw(LIT)))).toEqual([]);
		const on = heard(loans(draw(LIT, { month: 1 })));
		expect(on).toHaveLength(BARE.loans.length);
		expect(on).toContain('down 1%, less owed');
	});

	it('MA-492 AC1: from the month it ends it says all of it is paid off, and not the month before', () => {
		const paid = (month: number) => heard(loans(draw(LIT, { month }))).filter((x) => x.includes('paid off')).length;
		const by = (month: number) => BARE.loans.filter((l) => l.atMonth !== undefined && l.atMonth <= month).length;
		expect([paid(at - 1), paid(at)]).toEqual([by(at - 1), by(at)]);
		expect(paid(at)).toBeGreaterThan(paid(at - 1));
	});
});

describe('MA-492: Home where the api says less', () => {
	it('MA-492 AC5: with no change sent the page is as it was, with no badge and no room kept for one', () => {
		for (const month of [0, 1, last]) expect(draw(BARE, { month })).not.toMatch(/class="lit|hm-lit|lit-on/);
	});

	it('MA-492 AC3: with amounts hidden each is its per cent, seen and heard, and no amount is left', () => {
		for (const month of [0, 12, last]) {
			const h = draw(LIT, { month, hidden: true });
			expect([...h.matchAll(/.{0,40}[£₹$€]\s?\d.{0,10}/g)].filter((m) => !m[0].includes('£1 = '))).toEqual([]);
			for (const said of heard(h)) expect(said).toMatch(/^(up|down) \d+%, /);
		}
	});

	it('MA-492 AC3: a viewer’s has no per cent, so the words stand alone', () => {
		const strip = (c: Change | undefined): Change | undefined => {
			if (!c) return undefined;
			const { pct: _pct, size: _size, ...rest } = c;
			return rest;
		};
		const months = LIT.months.map((m) => {
			const [owedChange, netChange] = [strip(m.owedChange), strip(m.netChange)];
			return { ...m, ...(owedChange ? { owedChange } : {}), ...(netChange ? { netChange } : {}) };
		});
		const said = heard(figs(draw({ ...LIT, months }, { month: 12, hidden: true })));
		const then = BARE.months[12]?.label ?? '';
		expect(said).toEqual([`down, less owed by ${then}`, `up, more by ${then}`]);
	});
});
