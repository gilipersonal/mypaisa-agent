// MA-487: the navy total's three figures on the narrowest phones. Three columns of a 320 px page are narrower than an
// eight digit figure, so under 375 px the parts are rows. No layout engine runs here, so the room is worked out from the
// stylesheet the page loads and from the figures' widths as Chromium drew them; the amounts are made up.
import { readFileSync } from 'node:fs';
import { parseCss, type AST } from 'svelte/compiler';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import SummaryShape from './SummaryShape.svelte';

interface Rule {
	selectors: string[];
	/** The widths of page it holds for; every one, outside a container query. */
	from: number;
	to: number;
	set: Map<string, string>;
}

const css = (file: string) => readFileSync(new URL(`../../styles/${file}`, import.meta.url), 'utf8');

/** Every rule of a stylesheet that holds by the width of the page, or always; one of another container is left out. */
function rulesOf(source: string): Rule[] {
	const out: Rule[] = [];
	const walk = (nodes: (AST.CSS.Rule | AST.CSS.Atrule | AST.CSS.Declaration)[], from: number, to: number) => {
		for (const node of nodes) {
			if (node.type === 'Rule') {
				const set = new Map<string, string>();
				for (const d of node.block.children) if (d.type === 'Declaration') set.set(d.property, d.value);
				const selectors = source.slice(node.prelude.start, node.prelude.end).split(/,\s*(?![^(]*\))/);
				out.push({ selectors, from, to, set });
			} else if (node.type === 'Atrule' && node.name === 'container' && node.prelude.startsWith('page ')) {
				const least = /\(min-width: ([\d.]+)px\)/.exec(node.prelude)?.[1];
				const most = /\(max-width: ([\d.]+)px\)/.exec(node.prelude)?.[1];
				if (!least && !most) throw new Error(`a page query this test cannot read: ${node.prelude}`);
				walk(node.block?.children ?? [], Math.max(from, Number(least ?? 0)), Math.min(to, Number(most ?? Infinity)));
			}
		}
	};
	walk(parseCss(source).children, 0, Infinity);
	return out;
}

const RULES = [...rulesOf(css('records.css')), ...rulesOf(css('tags.css'))];
/** What the last rule for exactly this selector says at a width of page. */
const at = (page: number, selector: string, property: string): string | undefined =>
	RULES.findLast(
		(r) => page >= r.from && page <= r.to && r.selectors.includes(selector) && r.set.has(property)
	)?.set.get(property);
const px = (value: string | undefined) => Number(/^(-?[\d.]+)(px)?$/.exec(value ?? '')?.[1] ?? NaN);

const HSP = '.adp .hsp';
const PART = '.adp .hsp > div';
/** A part as a row: Debts' and the skeleton's is the part itself, Assets' is the button in it. */
const ROW = '.adp .hsp > div:not(:has(> .lt-sum))';
const PRESS = '.adp .hsp .lt-sum';
const FIGURE = '.adp .hsp :is(.mp-hl, .skl-hl)';

/** The page's gutters and the card's padding (.mp-pagepad and .mp-hero, tokens.css). */
const AROUND = 2 * 16 + 2 * 20;
/** Nine digits in each currency, as Chromium drew them at 15 px, in the wider of SF Pro and Inter. */
const WIDTHS = { '£888,888,888': 103.8, '₹88,88,88,888': 108.4, '$888,888,888': 103.8, '€888,888,888': 104.1 };
/** The widest label with its drawings, Fixed term and Locked's two, and the gaps round them. */
const LABEL = 66 + 6 + 18 + 5 + 18 + 6;

/** The room each figure has on a page this wide. */
function room(page: number): number {
	const columns = at(page, HSP, 'grid-template-columns') ?? '';
	const all = page - AROUND;
	if (columns === 'minmax(0, 1fr)') return all - LABEL;
	const across = Number(/^repeat\((\d), minmax\(0, 1fr\)\)$/.exec(columns)?.[1]);
	return (all - (across - 1) * px(at(page, HSP, 'column-gap'))) / across;
}

describe('MA-487: the navy total’s three figures on a narrow phone', () => {
	it.each([320, 360, 374])('MA-487 AC1: at %i px every nine digit figure has the room it needs', (page) => {
		for (const [figure, width] of Object.entries(WIDTHS)) expect(width, figure).toBeLessThanOrEqual(room(page));
	});

	it.each([ROW, PRESS])('MA-487 AC1: %s is a row, its figure at the right over both its lines', (row) => {
		expect(at(320, row, 'display')).toBe('grid');
		expect(at(320, row, 'grid-template-columns')).toBe('auto minmax(min-content, 1fr) auto');
		expect(px(at(320, row, 'min-height')), 'a finger’s 44 px').toBeGreaterThanOrEqual(44);
		expect(at(320, FIGURE, 'grid-area')).toBe('1 / 3 / span 2');
		expect(at(320, FIGURE, 'justify-self')).toBe('end');
	});

	it('MA-487 AC1: the line between two rows is the colour of the line between two columns, and only between them', () => {
		const line = at(375, PART, 'border-left');
		expect(line).toBe('1px solid var(--mp-hero-2)');
		expect(at(320, PART, 'border-top')).toBe(line);
		expect(at(320, PART, 'border-left')).toBe('0');
		expect(at(320, `${PART}:first-child`, 'border-top')).toBe('0');
	});

	it('MA-487 AC1: at 320 px the total itself ends inside the card, in an iPhone’s rounded face', () => {
		const size = Number(/^([\d.]+)rem$/.exec(at(320, '.adp .hero:has(> .hsp) .mp-num-hero', 'font-size') ?? '')?.[1]);
		// ₹88,88,88,888 in SF Pro Rounded is 254.8 px at the 36 px it has up to 374
		expect((254.8 / 36) * size * 16).toBeLessThanOrEqual(320 - AROUND);
	});

	it('MA-487 AC2: from 375 px they are the three columns they were: every narrower rule stops short of it', () => {
		for (const page of [375, 390, 430, 699]) {
			expect(at(page, HSP, 'grid-template-columns')).toBe('repeat(3, minmax(0, 1fr))');
			expect(at(page, HSP, 'column-gap')).toBe('13px');
			expect(at(page, PART, 'margin-left')).toBe('-7px');
			expect(at(page, PART, 'border-top')).toBeUndefined();
			expect(at(page, ROW, 'display')).toBeUndefined();
			expect(at(page, PRESS, 'display')).toBeUndefined();
		}
		const ends = RULES.filter((r) => r.selectors.some((s) => /\.hsp\b/.test(s)) && r.to < 699).map((r) => r.to);
		expect(ends.length).toBeGreaterThan(0);
		expect(Math.max(...ends)).toBe(374.9);
	});

	it('MA-487 AC3: while it is read each part is the same row: its label, its figure and its note as shapes', () => {
		const parts = render(SummaryShape).body.split('class="hsp"')[1]?.split('<div').slice(1) ?? [];
		expect(parts).toHaveLength(3);
		for (const part of parts)
			expect([...part.matchAll(/skl-(foot|hl|cap)/g)].map((m) => m[1])).toEqual(['foot', 'hl', 'cap']);
		expect(at(320, '.adp .hsp :is(.mp-cap, .skl-cap)', 'grid-area')).toBe('2 / 1 / auto / span 2');
	});
});
