import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { stepIndex } from '#lib/components/home/charts/line.ts';
import { MASK } from '#lib/privacy/mask.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { LineChart, RunoffChart } from '#lib/wealth/records.ts';
import {
	BAR_GAP,
	barBoxes,
	barLabels,
	lineY,
	monthAt,
	monthUnder,
	overlaps,
	readingBox,
	readingSide,
	READ_ABOVE_UNDER,
	shareBox,
	type Box
} from './chart.ts';
import PartsCases from './PartsCases.svelte';
import {
	clears,
	figSaid,
	figText,
	monthsOf,
	partSaid,
	partsOf,
	runoffSaid,
	stepPart,
	tap,
	type ChartPart,
	type PartsChart,
	type RunoffMonth
} from './parts.ts';

/* ---------- made-up figures: a household of two, Priya and Ravi, owning £1,000,000 ---------- */

const gbp = (amount: string, post?: string): Fig => ({ amount, currency: 'GBP', ...(post ? { post } : {}) });
const inr = (amount: string, post?: string): Fig => ({ amount, currency: 'INR', ...(post ? { post } : {}) });

function part(
	id: string,
	label: string,
	pounds: string,
	rupees: string,
	share: number,
	extra: Partial<ChartPart> = {}
) {
	return {
		id,
		label,
		sub: `${label.toLowerCase()} on record`,
		head: `${label.toLowerCase()} on record · of what we own`,
		tone: 'c1',
		fig: gbp(pounds),
		alt: inr(rupees),
		share,
		shareText: `${(share * 100).toFixed(1)}%`,
		lists: [],
		to: { kind: id },
		open: `Open ${label}`,
		...extra
	} satisfies ChartPart;
}

const property = part('property', 'Property', '500000', '55000000', 0.5, {
	tone: 'c1',
	sub: '3 homes',
	head: '3 homes · of what we own',
	lists: [
		{
			title: 'Whose',
			kind: 'fact',
			lines: [
				{ label: 'Priya', fig: gbp('300000') },
				{ label: 'Ravi', fig: gbp('200000') }
			]
		},
		{
			title: 'Where',
			kind: 'fact',
			lines: [
				{ label: 'UK', fig: gbp('350000') },
				{ label: 'India', fig: gbp('150000') }
			]
		},
		{
			title: 'Largest first',
			kind: 'rows',
			lines: [
				{ label: 'Home, Leeds', note: 'Joint · UK', fig: gbp('350000'), to: { record: 'home' } },
				{
					label: 'Flat, Kochi',
					note: 'Joint · India',
					fig: inr('16500000'),
					alt: gbp('150000'),
					to: { record: 'flat' }
				}
			]
		}
	]
});
const kinds: ChartPart[] = [
	property,
	part('pensions', 'Pensions', '200000', '22000000', 0.2, { tone: 'c2' }),
	part('investments', 'Investments', '150000', '16500000', 0.15, { tone: 'c4' }),
	part('deposits', 'Deposits', '130000', '14300000', 0.13, { tone: 'c5' }),
	part('cash', 'Cash', '20000', '2200000', 0.02, { tone: 'c3' })
];
/** Ravi's part has nowhere to go: no button, and a second tap keeps it chosen. */
const { to: _to, open: _open, ...ravi } = part('ravi', 'Ravi', '400000', '44000000', 0.4, { tone: 'c2' });
const owners: ChartPart[] = [
	part('priya', 'Priya', '600000', '66000000', 0.6, {
		to: { view: 'priya' },
		open: 'See Priya’s view',
		lists: [
			{
				title: 'By kind',
				kind: 'rows',
				lines: [
					{ label: 'Property', fig: gbp('300000') },
					{ label: 'Pensions', fig: gbp('300000') }
				]
			}
		]
	}),
	ravi
];
const chart: PartsChart = {
	title: 'What it is made of',
	of: 'of what we own',
	switches: [
		{ id: 'kind', label: 'Kind', line: '£1,000,000, by kind.', hidden: 'What we own, by kind.', parts: kinds },
		{ id: 'owner', label: 'Owner', line: '£1,000,000, by owner.', hidden: 'What we own, by owner.', parts: owners }
	]
};
/** Every amount above, written out as a member would read it. */
const AMOUNTS = [
	'1,000,000',
	'500,000',
	'5,50,00,000',
	'200,000',
	'150,000',
	'130,000',
	'20,000',
	'300,000',
	'350,000',
	'1,65,00,000',
	'150,000',
	'600,000',
	'400,000'
];

/** Removes every match, again and again until none is left. */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
type Props = ComponentProps<typeof PartsCases>;
const html = (props: Props) => stripAll(render(PartsCases, { props }).body, /<!--[^>]*-->/g);
/** The words on the screen, without the markup and without what only a screen reader hears. */
const seen = (props: Props) =>
	stripAll(html(props).replace(/<(p|span) class="sr-only"[^>]*>[^<]*<\/\1>/g, ''), /<[^>]+>/g)
		.replace(/\s+/g, ' ')
		.trim();
/** Each element carrying a test id, with its opening tag. */
const tags = (h: string, id: string) =>
	[...h.matchAll(new RegExp(`<[^>]*data-testid="${id}"[^>]*>`, 'g'))].map((m) => m[0]);

describe('MA-446 AC1: a card at the top holds one bar of the whole, split by a switch', () => {
	it('draws the title, the switch with the first pressed, and a part on the bar and a row in the list for each kind', () => {
		const h = html({ parts: chart });
		expect(h).toContain('What it is made of');
		const sw = tags(h, 'mp.parts.switch');
		expect(sw).toHaveLength(2);
		expect(sw[0]).toContain('aria-pressed="true"');
		expect(sw[1]).toContain('aria-pressed="false"');
		expect(h).toMatch(/role="group" aria-label="Split what we own by"/);
		expect((h.match(/class="pc-seg tone-/g) ?? []).length).toBe(5);
		expect(tags(h, 'mp.parts.row')).toHaveLength(5);
		expect(seen({ parts: chart })).toContain('£1,000,000, by kind.');
	});

	it('the Owner switch splits the same whole by owner', () => {
		const h = html({ parts: chart, split: 'owner' });
		expect(tags(h, 'mp.parts.switch')[1]).toContain('aria-pressed="true"');
		expect(tags(h, 'mp.parts.row').map((t) => /data-part="([^"]+)"/.exec(t)?.[1])).toEqual(['priya', 'ravi']);
		expect(seen({ parts: chart, split: 'owner' })).toContain('£1,000,000, by owner.');
	});

	it('each part’s length is its share, as given: the card does no sums of its own', () => {
		const h = html({ parts: chart });
		expect(h).toContain('flex-grow: 0.5');
		expect(h).toContain('flex-grow: 0.02');
	});

	it('a summary without the card shows none; one with an empty card shows none', () => {
		expect(partsOf({})).toBeUndefined();
		const kind = chart.switches[0];
		if (!kind) throw new Error('no switch');
		expect(partsOf({ chart: { ...chart, switches: [{ ...kind, parts: [] }] } })).toBeUndefined();
		expect(partsOf({ chart })).toBe(chart);
	});
});

describe('MA-446 AC2: a tap on a part, or its row, chooses it: it lifts and its panel opens', () => {
	it('a first tap chooses the part, whichever was chosen before', () => {
		expect(tap(undefined, property)).toEqual({ chosen: 'property' });
		expect(tap('cash', property)).toEqual({ chosen: 'property' });
	});

	it('the chosen part’s panel shows its figure in pounds and rupees, its share, its lists and one button to it', () => {
		const props = { parts: chart, chosen: 'property' } as const;
		const h = html(props);
		const panel = tags(h, 'mp.parts.panel');
		expect(panel).toHaveLength(1);
		expect(panel[0]).toContain('aria-label="Property"');
		const words = seen(props);
		expect(words).toContain('Property 3 homes · of what we own');
		expect(words).toContain('£500,000 ₹5,50,00,000 50.0% of what we own');
		expect(words).toContain('Whose Priya £300,000, Ravi £200,000');
		expect(words).toContain('Where UK £350,000, India £150,000');
		expect(words).toContain('Largest first Home, Leeds Joint · UK £350,000');
		expect(words).toContain('Flat, Kochi Joint · India ₹1,65,00,000 £150,000');
		expect(h).toMatch(/role="list" aria-label="Largest first"/);
		const open = tags(h, 'mp.parts.open');
		expect(open).toHaveLength(1);
		expect(open[0]).toContain('href="/assets/kind/property"');
		expect(words).toContain('Open Property');
		expect(tags(h, 'mp.parts.clear')[0]).toContain('aria-label="Clear the choice"');
	});

	it('MA-484 AC2: the chosen part and row are pressed; the rest keep their full colour, to read at 25% brightness', () => {
		const h = html({ parts: chart, chosen: 'property' });
		const rows = tags(h, 'mp.parts.row');
		expect(rows[0]).toContain('aria-pressed="true"');
		for (const r of rows.slice(1)) expect(r).toContain('aria-pressed="false"');
		expect((h.match(/class="pc-seg tone-[^"]*\bon\b/g) ?? []).length).toBe(1);
		expect(h).not.toContain('dim');
	});

	it('the choice is spoken once, politely; nothing chosen, no panel', () => {
		const h = html({ parts: chart, chosen: 'property' });
		expect(h).toMatch(/aria-live="polite">Property, £500,000, ₹5,50,00,000, 50.0% of what we own</);
		const none = html({ parts: chart });
		expect(tags(none, 'mp.parts.panel')).toHaveLength(0);
	});

	it('a fact is read as one line and a list of rows as rows, as each list says, whether its lines carry figures or not', () => {
		const h = html({ parts: chart, chosen: 'property' });
		expect(h).not.toMatch(/role="list" aria-label="Whose"/);
		expect(h).not.toMatch(/role="list" aria-label="Where"/);
		const words = seen({ parts: chart, split: 'owner', chosen: 'priya' });
		expect(words).toContain('By kind Property £300,000 Pensions £300,000');
		expect(html({ parts: chart, split: 'owner', chosen: 'priya' })).toMatch(/role="list" aria-label="By kind"/);
	});

	it('a line that names its record opens that record’s sheet, on the page the card is on; one that does not is no link', () => {
		const assets = html({ parts: chart, chosen: 'property' });
		expect(assets).toContain('href="/assets/home"');
		expect(assets).toContain('href="/assets/flat"');
		const debts = html({ parts: chart, chosen: 'property', page: 'debts' });
		expect(debts).toContain('href="/debts/home"');
		expect(debts).toContain('href="/debts/kind/property"');
		const byKind = html({ parts: chart, split: 'owner', chosen: 'priya' });
		expect(byKind.match(/class="pc-drow pc-dlink"/g) ?? []).toHaveLength(0);
	});

	it('a member’s part goes to their view with a button, not a link, and only where the page can show a view', () => {
		const h = html({ parts: chart, split: 'owner', chosen: 'priya' });
		const open = tags(h, 'mp.parts.open');
		expect(open).toHaveLength(1);
		expect(open[0]).toMatch(/^<button type="button"/);
		expect(seen({ parts: chart, split: 'owner', chosen: 'priya' })).toContain('See Priya’s view');
		expect(tags(html({ parts: chart, split: 'owner', chosen: 'priya', views: false }), 'mp.parts.open')).toHaveLength(
			0
		);
		expect(tap('priya', owners[0] ?? ravi)).toEqual({ chosen: 'priya', go: { view: 'priya' } });
	});

	it('a part with nowhere to go has no button; a chosen id from another switch chooses nothing', () => {
		const h = html({ parts: chart, split: 'owner', chosen: 'ravi' });
		expect(tags(h, 'mp.parts.panel')).toHaveLength(1);
		expect(tags(h, 'mp.parts.open')).toHaveLength(0);
		expect(tags(html({ parts: chart, split: 'owner', chosen: 'property' }), 'mp.parts.panel')).toHaveLength(0);
	});
});

describe('MA-446 AC3: a second tap opens the part; Esc or × clears it', () => {
	it('a second tap on the chosen part goes where it lives', () => {
		expect(tap('property', property)).toEqual({ chosen: 'property', go: { kind: 'property' } });
	});

	it('a second tap on a part with nowhere to go keeps it chosen and goes nowhere', () => {
		expect(tap('ravi', ravi)).toEqual({ chosen: 'ravi' });
	});

	it('Esc clears the choice while a part is chosen, and is left to the page while none is', () => {
		expect(clears('Escape', 'property')).toBe(true);
		expect(clears('Escape', undefined)).toBe(false);
		expect(clears('Enter', 'property')).toBe(false);
	});

	it('the panel carries × to clear it, a 44 px button named for what it does', () => {
		const x = tags(html({ parts: chart, chosen: 'property' }), 'mp.parts.clear');
		expect(x).toHaveLength(1);
		expect(x[0]).toMatch(/^<button type="button" class="pc-x[^"]*" aria-label="Clear the choice"/);
	});
});

describe('MA-446 AC6: the keyboard moves between parts, Enter opens', () => {
	const ids = kinds.map((k) => k.id);

	it('↓ and → move to the next part, ↑ and ← to the one before, and stop at the ends', () => {
		expect(stepPart(ids, 'property', 'ArrowDown')).toBe('pensions');
		expect(stepPart(ids, 'property', 'ArrowRight')).toBe('pensions');
		expect(stepPart(ids, 'pensions', 'ArrowUp')).toBe('property');
		expect(stepPart(ids, 'pensions', 'ArrowLeft')).toBe('property');
		expect(stepPart(ids, 'property', 'ArrowUp')).toBe('property');
		expect(stepPart(ids, 'cash', 'ArrowDown')).toBe('cash');
	});

	it('Home and End go to the first and the last; any other key is left to the browser', () => {
		expect(stepPart(ids, 'deposits', 'Home')).toBe('property');
		expect(stepPart(ids, 'pensions', 'End')).toBe('cash');
		expect(stepPart(ids, 'pensions', 'Enter')).toBeUndefined();
		expect(stepPart(ids, 'pensions', 'a')).toBeUndefined();
		expect(stepPart([], 'x', 'ArrowDown')).toBeUndefined();
	});

	it('one row is in the tab order: the chosen part’s, or the first while none is', () => {
		const tabbable = (h: string) => tags(h, 'mp.parts.row').filter((t) => t.includes('tabindex="0"'));
		const none = tabbable(html({ parts: chart }));
		expect(none).toHaveLength(1);
		expect(none[0]).toContain('data-part="property"');
		const chosen = tabbable(html({ parts: chart, chosen: 'deposits' }));
		expect(chosen).toHaveLength(1);
		expect(chosen[0]).toContain('data-part="deposits"');
	});

	it('each row is a real button, named with its figures and share, so Enter presses it', () => {
		const row = tags(html({ parts: chart }), 'mp.parts.row')[0] ?? '';
		expect(row).toMatch(/^<button type="button"/);
		expect(row).toContain('aria-label="Property, £500,000, ₹5,50,00,000, 50.0% of what we own"');
	});
});

describe('MA-446 AC5: with amounts hidden, every figure is the mask and nothing spoken carries one', () => {
	const props = { parts: chart, chosen: 'property', on: true } as const;

	it('no amount is in the page at all, on the bar, the list or the panel', () => {
		const h = html(props);
		for (const a of AMOUNTS) expect(h).not.toContain(a);
		expect(seen(props)).toContain(`£${MASK} ₹${MASK} 50.0% of what we own`);
	});

	it('the card’s line is its hidden form; shares, names and the button stay', () => {
		const words = seen(props);
		expect(words).toContain('What we own, by kind.');
		expect(words).not.toContain('by kind. £');
		expect(words).toContain('Open Property');
		expect(words).toContain('Pensions');
		expect(words).toContain('13.0%');
	});

	it('what a screen reader hears says the amount is hidden, never the figure', () => {
		const h = html(props);
		expect(h).toMatch(/aria-live="polite">Property, amount hidden, 50.0% of what we own</);
		expect(tags(h, 'mp.parts.row')[0]).toContain('aria-label="Property, amount hidden, 50.0% of what we own"');
		expect(partSaid(property, 'of what we own', true)).not.toMatch(/[£₹]|\d{3},/);
		expect(figSaid(gbp('5'), true)).toBe('amount hidden');
		expect(figText(gbp('202184', ' left'), true)).toBe(`£${MASK} left`);
		expect(figText(gbp('202184', ' left'), false)).toBe('£202,184 left');
	});

	it('MA-489 AC1: an amount sent with pence is heard with them, as it is printed', () => {
		expect(figText(gbp('6012.37'), false)).toBe('£6,012.37');
		expect(figSaid(gbp('6012.37'), false)).toBe('£6,012.37');
		expect(figText(gbp('6012.00'), false)).toBe('£6,012');
		expect(figText(gbp('6012.37'), true)).toBe(`£${MASK}`);
	});
});

/* ---------- the run-off, read month by month ---------- */

function month(i: number, left: string, note?: string): RunoffMonth {
	const label = ['Dec 2026', 'Jan 2027', 'Feb 2027', 'Mar 2027', 'Apr 2027'][i] ?? `m${String(i)}`;
	return {
		month: `2027-${String(i).padStart(2, '0')}`,
		label,
		left: gbp(left, ' left'),
		alt: inr(String(Number(left) * 110), ' at today’s rate'),
		kinds: [
			{ label: 'Mortgage', fig: gbp(String(Number(left) - 9000)) },
			{ label: 'Car loans', fig: gbp('9000') }
		],
		loans: [
			{ id: 'mortgage', fig: gbp(String(Number(left) - 9000)) },
			{ id: 'car', fig: gbp('9000') }
		],
		...(note ? { note } : {})
	};
}
const runoff: RunoffChart = {
	kind: 'runoff',
	value: [
		[0, 0.9],
		[0.5, 0.6],
		[1, 0]
	],
	ys: [{ label: '£100k', at: 0.5, amount: true }],
	xs: [
		{ label: '2027', at: 0 },
		{ label: '2028', at: 1 }
	],
	dots: [{ x: 1, y: 0, amount: gbp('0'), pre: 'Debt-free ' }],
	legend: [],
	aria: 'What we owe, month by month',
	months: [
		month(0, '190000'),
		month(1, '180000'),
		month(2, '170000', 'the car loan cleared at £9,000'),
		month(3, '160000'),
		month(4, '150000')
	]
};

describe('MA-446 AC4: the run-off reads any month under a finger, the pointer or ← →', () => {
	it('a run-off with its months is a slider; a value line, or a run-off with no months to read, is not', () => {
		expect(tags(html({ line: runoff }), 'mp.runoff.scrub')[0]).toMatch(/role="slider"[^>]*tabindex="0"/);
		const { months: _gone, ...shape } = runoff;
		const plain: LineChart = { ...shape, kind: 'line' };
		expect(html({ line: plain })).not.toContain('role="slider"');
		expect(monthsOf(plain)).toEqual([]);
		const bare: RunoffChart = { ...runoff, months: [] };
		expect(monthsOf(bare)).toEqual([]);
		expect(html({ line: bare })).not.toContain('role="slider"');
		expect(monthsOf(runoff)).toHaveLength(5);
	});

	it('held at a month, the reading shows that month: what is left, by kind, in rupees and its note', () => {
		const h = html({ line: runoff, reading: 2 });
		const box = tags(h, 'mp.runoff.reading');
		expect(box).toHaveLength(1);
		const words = seen({ line: runoff, reading: 2 });
		expect(words).toContain('Feb 2027 £170,000 left Mortgage £161,000 · Car loans £9,000 ₹1,87,00,000 at today’s rate');
		expect(words).toContain('the car loan cleared at £9,000');
		expect(h).toMatch(/aria-valuenow="2"/);
		expect(h).toContain('aria-valuetext="Feb 2027. £170,000 left. Mortgage £161,000, Car loans £9,000.');
	});

	it('the cursor stands at the month’s place across, and its dot on the line there', () => {
		const h = html({ line: runoff, reading: 2 });
		expect(h).toMatch(/class="rc-cur[^"]*"[^>]*style="left: 50%;"/);
		expect(h).toMatch(/class="rc-dot[^"]*"[^>]*style="left: 50%; top: 40%;"/);
		expect(monthAt(2, 5)).toBe(0.5);
		expect(lineY(runoff.value, 0.5)).toBeCloseTo(0.6);
		expect(lineY(runoff.value, 0.75)).toBeCloseTo(0.3);
	});

	it('the pointer reads the nearest month; the keys move a month, a year, or to either end', () => {
		expect(monthUnder(0.49, 5)).toBe(2);
		expect(monthUnder(-1, 5)).toBe(0);
		expect(monthUnder(2, 5)).toBe(4);
		expect(stepIndex(2, 'ArrowRight', false, 5)).toBe(3);
		expect(stepIndex(2, 'ArrowLeft', false, 5)).toBe(1);
		expect(stepIndex(0, 'ArrowRight', true, 30)).toBe(12);
		expect(stepIndex(2, 'End', false, 5)).toBe(4);
		expect(stepIndex(2, 'Home', false, 5)).toBe(0);
	});

	it('nothing held, no reading, and the slider says today’s month; the dots’ labels give way to a reading', () => {
		const idle = html({ line: runoff });
		expect(tags(idle, 'mp.runoff.reading')).toHaveLength(0);
		expect(idle).toContain('aria-valuetext="Dec 2026.');
		expect(idle).toContain('Debt-free');
		expect(html({ line: runoff, reading: 1 })).not.toContain('Debt-free');
	});

	it('with amounts hidden the reading is masks and the slider and the live line speak no amount', () => {
		const props = { line: runoff, reading: 2, on: true } as const;
		const h = html(props);
		for (const a of ['170,000', '161,000', '9,000', '1,87,00,000']) expect(h).not.toContain(a);
		expect(seen(props)).toContain(`Feb 2027 £${MASK} left Mortgage £${MASK} · Car loans £${MASK}`);
		expect(h).toContain('aria-valuetext="Feb 2027, amounts hidden, the car loan cleared at hidden"');
		expect(h).toMatch(/aria-live="polite">Feb 2027, amounts hidden, the car loan cleared at hidden</);
		expect(runoffSaid(month(1, '180000'), true)).toBe('Jan 2027, amounts hidden');
		const { alt: _alt, ...pounds } = month(3, '160000');
		expect(
			runoffSaid({ ...pounds, kinds: [{ label: 'Card', text: 'clear' }, { label: 'Monzo Flex' }], loans: [] }, false)
		).toBe('Mar 2027. £160,000 left. Card clear, Monzo Flex');
		const words: RunoffChart = {
			...runoff,
			months: [pounds, { ...pounds, kinds: [{ label: 'Card', text: 'clear' }] }]
		};
		expect(seen({ line: words, reading: 1 })).toContain('Mar 2027 £160,000 left Card clear');
		const owner = owners[0];
		if (!owner) throw new Error('no owner');
		const { alt: _a, ...onlyPounds } = owner;
		expect(partSaid(onlyPounds, 'of what we own', false)).toBe('Priya, £600,000, 60.0% of what we own');
	});
});

describe('MA-446 AC6: no label prints over another', () => {
	const widths = Array.from({ length: 33 }, (_, k) => 280 + k * 51);

	it('the shares under the bar each fit inside their own part, so none touches the next, at every width', () => {
		for (const set of [kinds, owners]) {
			for (const w of widths) {
				const boxes = barBoxes(
					set.map((p) => p.share),
					w
				);
				const printed: Box[] = barLabels(set, w).map((i) => {
					const seg = boxes[i];
					const p = set[i];
					if (!seg || !p) throw new Error('no part');
					const b = shareBox(seg.x0, p.shareText);
					expect(b.x1).toBeLessThanOrEqual(seg.x1);
					return b;
				});
				for (let a = 0; a < printed.length; a++)
					for (let b = a + 1; b < printed.length; b++) {
						const pa = printed[a];
						const pb = printed[b];
						if (pa && pb) expect(overlaps(pa, pb)).toBe(false);
					}
			}
		}
	});

	it('a sliver prints no share (the list names it); the largest part always does', () => {
		expect(barLabels(kinds, 390)).not.toContain(4);
		expect(barLabels(kinds, 320)).toContain(0);
		expect(barLabels(kinds, 1440)).toContain(3);
	});

	it('the bar fills its width with a gap between parts, and a sliver is never narrower than 4 px', () => {
		const b = barBoxes([0.5, 0.3, 0.2], 400);
		expect(b[0]?.x0).toBe(0);
		expect(b.at(-1)?.x1).toBeCloseTo(400);
		expect((b[1]?.x0 ?? 0) - (b[0]?.x1 ?? 0)).toBe(BAR_GAP);
		const tiny = barBoxes([0.999, 0.001], 400);
		expect((tiny[1]?.x1 ?? 0) - (tiny[1]?.x0 ?? 0)).toBe(4);
		expect(barBoxes([0, 0], 100).every((x) => x.x1 - x.x0 === 4)).toBe(true);
	});

	it('the floating reading stays inside the chart at every month and every width it floats at', () => {
		for (let w = READ_ABOVE_UNDER; w <= 1920; w += 37) {
			for (let k = 0; k <= 100; k++) {
				const r = readingBox(k / 100, w);
				expect(r.x0).toBeGreaterThanOrEqual(0);
				expect(r.x1).toBeLessThanOrEqual(w);
			}
		}
		expect(readingSide(0.2)).toBe('r');
		expect(readingSide(0.8)).toBe('l');
	});
});

describe('MA-446: the copy names no one by a gendered pronoun', () => {
	it('the chart, the reading and their words say “their”, never he or she', () => {
		for (const f of ['./PartsChart.svelte', './LineChart.svelte', './PartsShape.svelte', './parts.ts']) {
			const src = readFileSync(fileURLToPath(new URL(f, import.meta.url)), 'utf8');
			expect(src).not.toMatch(/\b(he|she|him|his|her|hers)\b/i);
		}
	});
});
