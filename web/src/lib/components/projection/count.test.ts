import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import BudgetLoading from '#lib/components/budget/Loading.svelte';
import ForecastLoading from '#lib/components/forecast/Loading.svelte';
import PlansLoading from '#lib/components/plans/Loading.svelte';
import { MASK } from '#lib/privacy/mask.ts';
import CountCase from './CountCase.svelte';
import { COUNT_MS, between, browserCountEnv, counts, easeOut, runCount, type CountEnv } from './count.ts';
import ProjectionLoading from './Loading.svelte';

/** A clock and a frame queue a test drives by hand. */
function fakeEnv(curtained = () => false) {
	let now = 0;
	let next = 1;
	const queue = new Map<number, () => void>();
	const env: CountEnv = {
		now: () => now,
		frame: (fn) => {
			const id = next++;
			queue.set(id, fn);
			return id;
		},
		cancel: (id) => {
			queue.delete(id);
		},
		held: curtained
	};
	const step = (ms: number) => {
		now += ms;
		const due = [...queue.values()];
		queue.clear();
		for (const fn of due) fn();
	};
	return { env, step, pending: () => queue.size };
}

/** The opening tag of each element at the top of the markup. */
function topLevel(html: string): string[] {
	const tops: string[] = [];
	let depth = 0;
	for (const m of html.matchAll(/<(\/?)([a-z0-9]+)[^>]*>/g)) {
		if (m[1]) depth--;
		else {
			if (depth === 0) tops.push(m[0]);
			depth++;
		}
	}
	return tops;
}

/** Removes Svelte's hydration comments, again until none is left (one pass can leave a new `<!--`). */
function strip(html: string): string {
	let out = html;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(/<!--[^>]*-->/g, '');
	}
	return out;
}
const words = (html: string) =>
	strip(html)
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

describe('MA-390 AC: the headline figure counts up once, landing on the api’s own figure', () => {
	it('eases from nothing to the whole amount, and lands on the decimal string untouched', () => {
		expect(easeOut(0)).toBe(0);
		expect(easeOut(1)).toBe(1);
		expect(easeOut(2)).toBe(1);
		expect(easeOut(-1)).toBe(0);
		expect(easeOut(0.5)).toBeGreaterThan(0.5);
		expect(between('1946.37', 0)).toBe('0');
		expect(between('1946.37', 1)).toBe('1946.37');
		expect(between('-1200', 0)).toBe('0');
		expect(Number(between('-1200', 0.5))).toBeLessThan(0);
		const mid = Number(between('444951', 0.5));
		expect(mid).toBeGreaterThan(0);
		expect(mid).toBeLessThan(444951);
	});

	it('shows a frame each tick over about 750 ms, then lands and stops asking for frames', () => {
		const { env, step, pending } = fakeEnv();
		const frames: string[] = [];
		const done = vi.fn();
		runCount('1000', (f) => frames.push(f), done, env);
		expect(frames).toEqual(['0']);
		for (let t = 0; t < COUNT_MS; t += 100) step(100);
		step(100);
		expect(done).toHaveBeenCalledTimes(1);
		expect(pending()).toBe(0);
		const seen = frames.map(Number);
		expect(seen).toEqual([...seen].sort((a, b) => a - b));
		expect(seen.at(-1)).toBeLessThan(1000);
	});

	it('waits at its start while the curtain is down, then counts once it lifts', () => {
		let down = true;
		const { env, step } = fakeEnv(() => down);
		const frames: string[] = [];
		const done = vi.fn();
		runCount('500', (f) => frames.push(f), done, env);
		step(2000);
		step(2000);
		expect(done).not.toHaveBeenCalled();
		expect(new Set(frames)).toEqual(new Set(['0']));
		down = false;
		step(16);
		step(COUNT_MS + 1);
		expect(done).toHaveBeenCalledTimes(1);
	});

	it('stops when its figure goes before the count ends', () => {
		const { env, step, pending } = fakeEnv();
		const done = vi.fn();
		const stop = runCount('500', () => undefined, done, env);
		stop();
		expect(pending()).toBe(0);
		step(COUNT_MS * 2);
		expect(done).not.toHaveBeenCalled();
	});

	it('never counts under Reduce Motion, while amounts are hidden, or after the page has counted once', () => {
		expect(counts(true, false, false)).toBe(true);
		expect(counts(false, false, false)).toBe(false);
		expect(counts(true, true, false)).toBe(false);
		expect(counts(true, false, true)).toBe(false);
	});

	it('the browser’s clock, frames and curtain are the ones it reads', () => {
		const raf = vi.fn(() => 7);
		const caf = vi.fn();
		const has = vi.fn(() => true);
		vi.stubGlobal('requestAnimationFrame', raf);
		vi.stubGlobal('cancelAnimationFrame', caf);
		vi.stubGlobal('document', { documentElement: { classList: { contains: has } } });
		const env = browserCountEnv();
		expect(typeof env.now()).toBe('number');
		expect(env.frame(() => undefined)).toBe(7);
		env.cancel(7);
		expect(caf).toHaveBeenCalledWith(7);
		expect(env.held()).toBe(true);
		expect(has).toHaveBeenCalledWith('mp-curtained');
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('renders the landed figure first, so a screen reader and a page with no script read the real amount', () => {
		const out = strip(render(CountCase, { props: { on: false, fig: { amount: '1946.37', currency: 'GBP' } } }).body);
		expect(words(out)).toBe('£1,946');
		expect(out).toContain('mp-count-end');
		expect(out).not.toContain('mp-count-now');
	});

	it('under Hide amounts it is the mask, and no figure reaches the page', () => {
		const out = strip(render(CountCase, { props: { on: true, fig: { amount: '1946.37', currency: 'GBP' } } }).body);
		expect(words(out)).toBe(`£${MASK}`);
		expect(out).not.toMatch(/1,?946/);
	});
});

describe('MA-390 AC: a page reading its first figures shows its own cards’ shapes, never a blank', () => {
	const pages = [
		{
			name: 'Budget',
			page: BudgetLoading,
			says: 'Reading the budget…',
			titles: ['The months so far', 'What makes it']
		},
		{
			name: 'Projection',
			page: ProjectionLoading,
			says: 'Reading the Projection…',
			titles: ['Milestones', 'Assumptions']
		},
		{ name: 'Budget forecast', page: ForecastLoading, says: 'Reading the Budget forecast…', titles: ['Surplus'] },
		{ name: 'Plans', page: PlansLoading, says: 'Reading the plans…', titles: [] as string[] }
	];

	for (const { name, page, says, titles } of pages) {
		it(`${name}: shapes hidden from a screen reader, one polite line, its real titles, and no figure`, () => {
			const out = strip(render(page).body);
			expect(out).toContain('mp-skel');
			expect(out.match(/aria-live="polite"/g)?.length).toBe(1);
			expect(out).toContain(says);
			// every top-level block is hidden from a screen reader but the one line it hears
			const tops = topLevel(out);
			expect(tops.filter((t) => !t.includes('aria-hidden="true"'))).toEqual([
				expect.stringMatching(/^<p class="sr-only" aria-live="polite"/)
			]);
			for (const t of titles) expect(words(out)).toContain(t);
			expect(words(out)).not.toMatch(/[£₹$€]|\d[\d,.]{2,}/);
		});
	}

	it('the Budget page draws the month’s four rows, its surplus row and the eight tiles', () => {
		const out = strip(render(BudgetLoading).body);
		expect(out.match(/class="ct sk-ct"/g)?.length).toBe(8);
		expect(out.match(/class="skr sk-tot"/g)?.length).toBe(1);
		expect(out).toContain('bud-ledger');
		expect(out).toContain('bud-detail');
		expect(out).toContain('bud-months');
	});

	it('the Projection’s hero is the navy ground with the fan’s frame (gridlines and axis) and no line', () => {
		const out = strip(render(ProjectionLoading).body);
		expect(out).toContain('mp-hero heroP');
		expect(out.match(/class="pj-skg"/g)?.length).toBe(4);
		expect(out).toContain('pj-skaxis');
		expect(out).not.toContain('fline');
	});
});

describe('MA-390 AC: the fan’s line wipes in with the reveal, never behind the curtain', () => {
	const css = readFileSync(fileURLToPath(new URL('../../styles/projection.css', import.meta.url)), 'utf8');
	it('holds the fan’s wipe while the curtain is down', () => {
		expect(css).toMatch(/html\.mp-curtained \.fanplot,[\s\S]*?animation-play-state: paused/);
	});
	it('keeps the real figure in place, clear, while the frames count over it', () => {
		expect(css).toMatch(/\.mp-count\.on > \.mp-count-end \{\s*opacity: 0;/);
	});
});
