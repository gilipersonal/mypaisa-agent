/** MA-390 1c (t9): while its first rows are read, a list draws its own shapes, never a blank and never a spinner. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import ListSkeleton from './ListSkeleton.svelte';

const count = (html: string, needle: string) => html.split(needle).length - 1;

describe('MA-390 AC3: Audit, Files and Activity show their own rows’ shapes while they load', () => {
	it('MA-390 AC3: Audit waits for the newest day: its card open with its rows, the days before it folded', () => {
		const html = render(ListSkeleton, { props: { rows: 3 } }).body;
		expect(html).toContain('aria-hidden="true"');
		expect(count(html, 'class="mp-card au-lcard au-day')).toBe(3);
		expect(count(html, 'class="au-arow')).toBe(3);
		expect(html).toContain('au-sktm');
		expect(html).not.toContain('au-fth');
	});

	it('MA-390 AC3: Files’ rows are a tile and two lines', () => {
		const html = render(ListSkeleton, { props: { kind: 'files', rows: 4 } }).body;
		expect(count(html, 'au-skfile')).toBe(4);
		expect(count(html, 'au-arow au-frow')).toBe(4);
	});

	it('MA-390 AC3: Activity’s runs are one card whose title stays as words, its runs as shapes', () => {
		const html = render(ListSkeleton, { props: { kind: 'runs', rows: 8 } }).body;
		expect(html).toContain('Today’s runs');
		expect(count(html, 'class="au-rrun"')).toBe(8);
		expect(count(html, 'class="mp-card')).toBe(1);
	});
});
