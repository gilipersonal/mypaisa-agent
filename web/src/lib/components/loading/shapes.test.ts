import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import BudgetLoading from '#lib/components/budget/Loading.svelte';
import ForecastLoading from '#lib/components/forecast/Loading.svelte';
import PlansLoading from '#lib/components/plans/Loading.svelte';
import ProjectionLoading from '#lib/components/projection/Loading.svelte';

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
