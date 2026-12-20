import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import type { LineChart } from '#lib/wealth/records.ts';
import ChartCases from './ChartCases.svelte';
import {
	axisBox,
	chartLabels,
	dotBox,
	dotText,
	labelSide,
	overlaps,
	scaleBox,
	type Anchor,
	type Box
} from './chart.ts';

/* ---------- MA-445 item 3 (and item 1 at the chart): no label prints over another ---------- */

const gbp = (amount: string, pre?: string): Fig => ({ amount, currency: 'GBP', ...(pre ? { pre } : {}) });
const inr = (amount: string): Fig => ({ amount, currency: 'INR' });

/** A pension's two dated valuations as the api composes them (`valuations_chart`): the axis from 0.6 of the lowest to
 * 1.18 of the highest, a scale step of 1, 2 or 5 of a power of ten, a year's tick at each 1 January between. */
function pension(from: string, first: number, to: string, newest: number): LineChart {
	const low = first * 0.6;
	const high = newest * 1.18;
	const up = (n: number) => (n - low) / (high - low);
	const span = Date.parse(to) - Date.parse(from);
	const at = (day: string) => (Date.parse(day) - Date.parse(from)) / span;
	const half = (high - low) / 2;
	let mag = 1;
	while (mag * 10 <= half) mag *= 10;
	const step = ([5, 2, 1].find((k) => k * mag <= half) ?? 1) * mag;
	const ys = [];
	for (let v = Math.ceil(low / step) * step; v <= high; v += step)
		ys.push({ label: `£${String(v / 1000)}k`, at: up(v), amount: true });
	const years = [];
	for (let y = Number(from.slice(0, 4)) + 1; y <= Number(to.slice(0, 4)); y++)
		if (`${String(y)}-01-01` > from) years.push({ label: String(y), at: at(`${String(y)}-01-01`) });
	return {
		kind: 'line',
		value: [
			[0, up(first)],
			[1, up(newest)]
		],
		ys,
		xs: [{ label: 'Dec 2024', at: 0 }, ...years, { label: 'Dec 2026', at: 1 }],
		dots: [
			{ x: 0, y: up(first), amount: gbp(String(first)) },
			{ x: 1, y: up(newest), amount: gbp(String(newest)) }
		],
		legend: [{ key: 'line', text: 'The two dated valuations' }],
		aria: 'The two dated valuations'
	};
}

/** A pension shaped like the bug's (made-up figures): a value just under a gridline in Dec 2024, a higher one in Dec 2026. */
const owners = pension('2024-12-15', 19940, '2026-12-01', 26450);

/** A flat bought and valued on one day (item 1): every point at one date, two dots on one spot. */
const oneDay: LineChart = {
	kind: 'line',
	value: [
		[0, 0.5],
		[0, 0.5]
	],
	ys: [
		{ label: '₹2 crore', at: 0.3, amount: true },
		{ label: '₹2 crore', at: 0.3, amount: true },
		{ label: '₹3 crore', at: 0.8, amount: true }
	],
	xs: [
		{ label: 'Dec 2026', at: 0 },
		{ label: 'Dec 2026', at: 0 }
	],
	dots: [
		{ x: 0, y: 0.5, amount: inr('18500000'), pre: 'Bought ' },
		{ x: 0, y: 0.5, amount: inr('18500000') }
	],
	legend: [{ key: 'line', text: 'Value as recorded' }],
	aria: 'The value'
};

/** A deposit's steps with a dot labelled below it near the floor, and a tick a year. */
const deposit: LineChart = {
	kind: 'line',
	steps: true,
	value: [
		[0, 0.1],
		[1, 0.9]
	],
	ys: [
		{ label: '₹5.5 lakh', at: 0.25, amount: true },
		{ label: '₹6 lakh', at: 0.75, amount: true }
	],
	xs: [
		{ label: 'Jan 2024', at: 0 },
		{ label: 'Jan 2025', at: 1 / 5 },
		{ label: 'Jan 2026', at: 2 / 5 },
		{ label: 'Jan 2027', at: 3 / 5 },
		{ label: 'Jan 2028', at: 4 / 5 },
		{ label: 'Jan 2029', at: 1 }
	],
	dots: [
		{ x: 0.42, y: 0.12, amount: inr('517908'), pre: 'Now ', below: true },
		{ x: 1, y: 0.9, amount: inr('640120') }
	],
	legend: [{ key: 'line', text: 'Value, a step each quarter' }],
	aria: 'The value'
};

/** The rendered HTML without Svelte's hydration comments, cut out by position (no regex, so nothing is left half-removed). */
function strip(s: string): string {
	let out = '';
	let at = 0;
	for (;;) {
		const open = s.indexOf('<!--', at);
		if (open < 0) return out + s.slice(at);
		const close = s.indexOf('-->', open + 4);
		if (close < 0) return out + s.slice(at, open);
		out += s.slice(at, open);
		at = close + 3;
	}
}

/** A label's text: every character outside a tag, read one by one. */
function text(s: string): string {
	let out = '';
	let inTag = false;
	for (const c of s) {
		if (c === '<') inTag = true;
		else if (c === '>') inTag = false;
		else if (!inTag) out += c;
	}
	return out.trim();
}
const pct = (style: string, prop: string) =>
	Number(new RegExp(`${prop}:\\s*([-\\d.e]+)%`).exec(style)?.[1] ?? 'NaN') / 100;

interface Printed {
	kind: 'axis' | 'scale' | 'dot';
	text: string;
	box: Box;
}

/** Every label the chart prints, each boxed by the chart's own layout code from the class and place it was printed
 * with, at the width it was laid out at and the box's height (220 px large, else 160). */
function printed(chart: LineChart, width: number, large = false, on = false): { html: string; labels: Printed[] } {
	const html = strip(render(ChartCases, { props: { chart, width, large, on } }).body);
	const height = large ? 220 : 160;
	const labels: Printed[] = [];
	for (const m of html.matchAll(/<span class="gy4([^"]*)"[^>]*style="([^"]*)"[^>]*>([^<]*)<\/span>/g)) {
		const [, cls = '', style = '', t = ''] = m;
		labels.push({
			kind: 'scale',
			text: t.trim(),
			box: scaleBox(1 - pct(style, 'top'), / gr\b/.test(cls), t.trim(), width, height)
		});
	}
	for (const m of html.matchAll(/<span class="cl4([^"]*)"[^>]*style="([^"]*)"[^>]*>(.*?)<\/span>/g)) {
		const [, cls = '', style = '', inner = ''] = m;
		const side = / al\b/.test(cls) ? 'al' : / ar\b/.test(cls) ? 'ar' : '';
		const t = text(inner);
		labels.push({
			kind: 'dot',
			text: t,
			box: dotBox(pct(style, 'left'), 1 - pct(style, 'top'), side, / lo\b/.test(cls), t, width, height)
		});
	}
	const axis = /<div class="mp-chartaxis"[^>]*>(.*?)<\/div>/s.exec(html)?.[1] ?? '';
	for (const m of axis.matchAll(/<span([^>]*)>([^<]*)<\/span>/g)) {
		const [, attrs = '', t = ''] = m;
		const anchor: Anchor = attrs.includes('ax-start') ? 'start' : attrs.includes('ax-end') ? 'end' : 'mid';
		labels.push({ kind: 'axis', text: t.trim(), box: axisBox(pct(attrs, 'left'), anchor, t.trim(), width, height) });
	}
	return { html, labels };
}

/** Each pair of printed labels that overlap, by their words. */
function clashes(labels: Printed[]): string[] {
	const out: string[] = [];
	labels.forEach((a, i) => {
		for (const b of labels.slice(i + 1)) if (overlaps(a.box, b.box, 0)) out.push(`${a.text} × ${b.text}`);
	});
	return out;
}

const WIDTHS = [390, 1440] as const;

describe('the record chart labels never print over each other', () => {
	for (const width of WIDTHS)
		for (const large of [false, true])
			it(`MA-445 AC3: the owner's pension at ${String(width)} px${large ? ', large' : ''}: no tick on a date, no value on a gridline label`, () => {
				const { html, labels } = printed(owners, width, large);
				expect(clashes(labels)).toEqual([]);
				const shown = labels.map((l) => l.text);
				// Both ends of the axis and both valuations stay; the gridlines all draw, a label or not.
				expect(shown).toEqual(expect.arrayContaining(['Dec 2024', 'Dec 2026', '£19,940', '£26,450']));
				expect(html.match(/<line class="gl"/g)?.length).toBe(owners.ys.length);
			});

	it('MA-445 AC3: at 390 px the 2025 tick beside Dec 2024 and the £20k label under £19,940 are the ones dropped', () => {
		const shown = printed(owners, 390, true).labels.map((l) => l.text);
		expect(shown).not.toContain('2025');
		expect(shown).not.toContain('£20k');
		expect(shown).toContain('2026');
	});

	for (const width of WIDTHS)
		it(`MA-445 AC3: points that span zero days draw one date and one value at ${String(width)} px, not a pile`, () => {
			const { labels } = printed(oneDay, width, true);
			expect(clashes(labels)).toEqual([]);
			expect(labels.filter((l) => l.kind === 'axis').map((l) => l.text)).toEqual(['Dec 2026']);
			expect(labels.filter((l) => l.kind === 'dot')).toHaveLength(1);
			// A scale label the api sends twice prints once.
			expect(labels.filter((l) => l.text === '₹2 crore')).toHaveLength(1);
		});

	for (const width of [320, ...WIDTHS])
		for (const on of [false, true])
			it(`MA-445 AC3: a deposit's yearly ticks at ${String(width)} px${on ? ' with amounts hidden' : ''} keep their ends and never touch`, () => {
				const { labels } = printed(deposit, width, false, on);
				expect(clashes(labels)).toEqual([]);
				const axis = labels.filter((l) => l.kind === 'axis').map((l) => l.text);
				expect(axis[0]).toBe('Jan 2024');
				expect(axis.at(-1)).toBe('Jan 2029');
				expect(labels.filter((l) => l.kind === 'dot')).toHaveLength(2);
			});

	it('MA-445 AC3: the boxes follow the stylesheet: a start date from its place, an end date to it, a value 10 px over its dot', () => {
		expect(axisBox(0, 'start', 'Dec 2024', 400, 160)).toMatchObject({ x0: 0, y0: 166, y1: 182 });
		expect(axisBox(1, 'end', 'Dec 2024', 400, 160).x1).toBe(400);
		expect(dotBox(0.5, 0.5, '', false, '£1', 400, 160)).toMatchObject({ y0: 54, y1: 70 });
		expect(dotBox(0.95, 0.5, 'al', true, '£1', 400, 160)).toMatchObject({ x1: 374, y0: 90 });
		expect(scaleBox(0.5, true, '£1k', 400, 160)).toMatchObject({ x1: 400, y1: 77 });
		expect(overlaps({ x0: 0, x1: 10, y0: 0, y1: 10 }, { x0: 12, x1: 20, y0: 0, y1: 10 })).toBe(true);
		expect(overlaps({ x0: 0, x1: 10, y0: 0, y1: 10 }, { x0: 12, x1: 20, y0: 0, y1: 10 }, 0)).toBe(false);
	});

	it('MA-445 AC3: a falling balance with its scale at the right and a dot with no amount keeps every label clear', () => {
		const loan: LineChart = {
			kind: 'line',
			scaleRight: true,
			value: [
				[0, 0.9],
				[1, 0]
			],
			ys: [
				{ label: '£300k', at: 0.85, amount: true },
				{ label: '£100k', at: 0.3, amount: true }
			],
			xs: [
				{ label: 'Jan 2020', at: 0 },
				{ label: '2021', at: 0.01 },
				{ label: '2035', at: 0.5 },
				{ label: '2049', at: 0.995 },
				{ label: 'Dec 2049', at: 1 }
			],
			dots: [
				{ x: 0, y: 0.9 },
				{ x: 0.98, y: 0.88, amount: { amount: '300000', currency: 'GBP', post: ' owed' }, pre: 'Now ' }
			],
			legend: [{ key: 'line', text: 'Balance' }],
			aria: 'The balance'
		};
		for (const width of WIDTHS) {
			const shown = chartLabels(loan, width, 160);
			expect(shown.xs.map((x) => loan.xs[x.i]?.label)).toEqual(['Jan 2020', '2035', 'Dec 2049']);
			expect(shown.dots).toEqual([1]);
			const boxes = [
				...shown.xs.map((x) => axisBox(loan.xs[x.i]?.at ?? 0, x.anchor, loan.xs[x.i]?.label ?? '', width, 160)),
				...shown.dots.map((i) => {
					const d = loan.dots[i] ?? { x: 0, y: 0 };
					return dotBox(d.x, d.y, labelSide(d.x), false, dotText(d, false), width, 160);
				}),
				...shown.ys.map((i) => scaleBox(loan.ys[i]?.at ?? 0, true, loan.ys[i]?.label ?? '', width, 160))
			];
			boxes.forEach((a, i) => {
				for (const b of boxes.slice(i + 1)) expect(overlaps(a, b, 0)).toBe(false);
			});
		}
		expect(dotText(loan.dots[1] ?? { x: 0, y: 0 }, false)).toBe('Now £300,000 owed');
		expect(dotText(loan.dots[0] ?? { x: 0, y: 0 }, true)).toBe('');
	});
});
