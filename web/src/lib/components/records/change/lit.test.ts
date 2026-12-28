// MA-492 (3a, Lit figures): a rise or a fall as a badge: its arrow, its colour, its size and its words, what a screen
// reader hears, and what is left of it with amounts hidden. The figures are made up.
import { readFileSync } from 'node:fs';
import type { ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Change } from '#lib/wealth/change.ts';
import type { Trail } from '#lib/wealth/trail.ts';
import TrailCases from '../TrailCases.svelte';
import { litSaid } from './lit.ts';
import LitCase from './LitCase.svelte';

const gbp = (amount: string) => ({ amount, currency: 'GBP' as const });
/** A debt that came down: down, and good. */
const DEBT: Change = {
	way: 'down',
	good: true,
	fig: gbp('1240'),
	pct: '12%',
	size: 'medium',
	words: 'less owed than today',
	note: [{ text: '12% less than the ' }, { fig: gbp('10333') }, { text: ' owed today' }]
};
const FELL: Change = { way: 'down', good: false, fig: gbp('4593'), pct: '3%', size: 'small', note: [{ text: 'Lost' }] };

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
const draw = (props: ComponentProps<typeof LitCase>) => clean(render(LitCase, { props }).body);
/** What is seen: all but what is there for a screen reader. */
const seen = (h: string) =>
	stripAll(h, /<span class="sr-only">[^<]*<\/span>/g)
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
const heard = (h: string) => [...h.matchAll(/<span class="sr-only">([^<]*)<\/span>/g)].map((m) => m[1]);

describe('MA-492: what a lit figure says', () => {
	it('MA-492 AC1: a debt that came down points down and is good, with its amount and its words', () => {
		const h = draw({ change: DEBT });
		expect(h).toMatch(/class="lit down"[^>]*data-size="medium"/);
		expect(seen(h)).toBe('£1,240 less owed than today');
		expect(heard(h)).toEqual(['down £1,240, less owed than today']);
		expect(h.match(/<svg/g)).toHaveLength(1);
	});

	it('MA-492 AC1: an asset that fell points down and is bad; one that rose is neither', () => {
		expect(draw({ change: FELL })).toMatch(/class="lit down bad"/);
		expect(draw({ change: { ...FELL, way: 'up', good: true } })).toMatch(/class="lit"/);
		expect(heard(draw({ change: { ...FELL, way: 'up', good: true } }))).toEqual(['up £4,593']);
	});

	it('MA-492 AC1: it is the api’s size, and the smallest where the api sent none', () => {
		const { size: _size, ...unsized } = DEBT;
		expect(draw({ change: { ...DEBT, size: 'large' } })).toContain('data-size="large"');
		expect(draw({ change: unsized })).toContain('data-size="small"');
	});

	it('MA-492 AC1: it leads with the per cent, or the amount in short, when asked; the amount in full is heard', () => {
		expect(seen(draw({ change: DEBT, lead: 'pct' }))).toBe('12% less owed than today');
		expect(heard(draw({ change: DEBT, lead: 'pct' }))).toEqual(['down 12%, less owed than today']);
		expect(seen(draw({ change: FELL, lead: 'short' }))).toBe('£4.6k');
		expect(heard(draw({ change: FELL, lead: 'short' }))).toEqual(['down £4,593']);
		const { pct: _pct, ...unmeasured } = FELL;
		expect(seen(draw({ change: unmeasured, lead: 'pct' }))).toBe('£4,593');
	});

	it('MA-492 AC1: a long amount says so, for its words then stand under it on a phone', () => {
		const long = { ...DEBT, fig: { amount: '19520654', currency: 'INR' as const } };
		expect(draw({ change: long })).toMatch(/class="lit[^"]* long"/);
		expect(draw({ change: DEBT })).not.toMatch(/class="lit[^"]* long"/);
		expect(draw({ change: long, hidden: true })).not.toMatch(/class="lit[^"]* long"/);
	});

	it('MA-492 AC1: an amount with pence keeps them', () => {
		expect(litSaid({ ...FELL, fig: gbp('12.35') }, 'fig', false).figure).toBe('£12.35');
	});
});

describe('MA-492: pressed', () => {
	it('MA-492 AC2: it is a button that says it opens something, or a plain badge where the row is one link', () => {
		expect(draw({ change: DEBT })).toMatch(/<button[^>]*aria-expanded="false"/);
		expect(draw({ change: DEBT, plain: true })).not.toContain('<button');
		expect(draw({ change: { ...DEBT, note: [] } })).not.toContain('<button');
		expect(heard(draw({ change: DEBT, plain: true }))).toEqual(['down £1,240, less owed than today']);
	});
});

describe('MA-492: with amounts hidden', () => {
	const { pct: _pct, size: _size, ...masked } = { ...DEBT, fig: gbp('0') };

	it.each(['fig', 'short', 'pct'] as const)('MA-492 AC3: led by %s it is the per cent the api sent', (lead) => {
		const h = draw({ change: DEBT, lead, hidden: true });
		expect(seen(h)).toBe('12% less owed than today');
		expect(heard(h)).toEqual(['down 12%, less owed than today']);
		expect(h).not.toMatch(/[£₹$€]/);
	});

	it('MA-492 AC3: a viewer’s has no per cent and no size, so it is the words alone, or the way it went', () => {
		const h = draw({ change: masked, hidden: true });
		expect(seen(h)).toBe('less owed than today');
		expect(h).toContain('bare');
		expect(heard(h)).toEqual(['down, less owed than today']);
		const { words: _words, ...silent } = masked;
		expect(seen(draw({ change: silent, hidden: true }))).toBe('down');
		expect(heard(draw({ change: silent, hidden: true }))).toEqual(['down']);
	});
});

describe('MA-492: the money trail’s Rose and Fell', () => {
	const change = (way: 'up' | 'down', amount: string, pct: string): Change => ({
		...{ way, good: way === 'up', fig: gbp(amount), pct, size: 'medium' as const },
		note: [{ text: `${pct} of the ` }, { fig: gbp('160899') }, { text: ' put in' }]
	});
	const step = (way: 'in' | 'up' | 'down' | 'now', name: string, amount: string) => ({
		...{ way, label: name, name, note: [{ text: 'on record' }], fig: gbp(amount), rows: [] }
	});
	const TRAIL: Trail = {
		title: [{ text: 'How it got here' }],
		steps: [
			step('in', 'Put in', '160899'),
			{ ...step('up', 'Rose', '55920'), change: change('up', '55920', '35%') },
			{ ...step('down', 'Fell', '4593'), change: change('down', '4593', '3%') },
			step('now', 'Now', '212226')
		]
	};
	const chart = (width: number, { chosen = 1, on = false, trail = TRAIL } = {}) =>
		clean(render(TrailCases, { props: { c: { kind: 'chart', trail, width, chosen }, on } }).body);
	const badges = (h: string) => [...h.matchAll(/class="lit[ "]/g)].length;

	it('MA-492 AC1: each is lit over its bar, in short when wide, and in full in the reading, which alone is pressed', () => {
		const h = chart(900);
		expect(badges(h)).toBe(3);
		expect(seen(h)).toContain('£55.9k');
		expect(seen(h)).toContain('£55,920');
		expect(h).not.toMatch(/[▲▼]/);
		const reading = h.slice(h.indexOf('class="trl-read"'), h.indexOf('role="tablist"'));
		expect(reading.match(/<button/g)).toHaveLength(1);
		expect(h.slice(h.indexOf('role="tablist"')).match(/<button/g)).toHaveLength(TRAIL.steps.length);
		expect(seen(chart(340))).not.toContain('£55.9k');
	});

	it('MA-492 AC2: nothing a finger reaches is hidden from a screen reader', () => {
		const h = chart(900);
		const reading = h.slice(h.indexOf('class="trl-read"'), h.indexOf('role="tablist"'));
		expect(reading.slice(0, reading.indexOf('>'))).not.toContain('aria-hidden');
	});

	it('MA-492 AC1: put in is what it was, and so is every step the api sends no change on', () => {
		expect(badges(chart(900, { chosen: 0 }))).toBe(2);
		const steps = TRAIL.steps.map(({ change: _change, ...s }) => s);
		const h = chart(900, { trail: { ...TRAIL, steps } });
		expect(badges(h)).toBe(0);
		expect(h).toContain('▲ ');
		expect(h).toContain('▼ ');
	});

	it('MA-492 AC3: with amounts hidden each is its per cent', () => {
		const h = chart(900, { on: true });
		expect(h).not.toMatch(/[£₹$€]\s?\d/);
		expect(heard(h).filter((x) => x?.startsWith('up'))).toEqual(['up 35%', 'up 35%']);
	});
});

describe('MA-492: how it looks', () => {
	const CSS = readFileSync(new URL('../../../styles/lit.css', import.meta.url), 'utf8');

	it('MA-492 AC1: every colour is a token, a rise’s and a fall’s, on a card and on the navy', () => {
		expect(CSS).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
		for (const token of ['--mp-up', '--mp-down', '--mp-hero-up', '--mp-hero-down'])
			expect(CSS).toContain(`var(${token})`);
	});

	it('MA-492 AC2: a note opens over a list that is itself open over the page, for the list’s rows are lit too', () => {
		const layer = (file: string, at: string) => {
			const css = readFileSync(new URL(`../../../styles/${file}`, import.meta.url), 'utf8');
			const rule = css.slice(css.indexOf(at));
			return Number(/z-index: (\d+);/.exec(rule.slice(0, rule.indexOf('}')))?.[1]);
		};
		expect(layer('lit.css', '\n.lit-n {\n\tz-index')).toBeGreaterThan(layer('history.css', '.hm {'));
	});

	it('MA-492 AC4: nothing moves under Reduce Motion, and what moves is a transform or an opacity', () => {
		const at = CSS.indexOf('@media (prefers-reduced-motion: no-preference)');
		const end = CSS.indexOf('\n}\n', at);
		expect(at).toBeGreaterThan(-1);
		expect(CSS.slice(0, at) + CSS.slice(end)).not.toMatch(/animation|transition/);
		const frames = CSS.slice(CSS.indexOf('@keyframes'));
		expect(new Set([...frames.matchAll(/^\t\t([a-z-]+):/gm)].map((m) => m[1]))).toEqual(
			new Set(['transform', 'opacity'])
		);
	});
});
