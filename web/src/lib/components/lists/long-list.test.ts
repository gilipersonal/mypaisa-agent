/** MA-465 (board Web v4 · Long lists, 1a): what a member reads of a long list, on the page and over it. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { TestIDs } from '#lib/test-ids.ts';
import type { DatedRow } from '#lib/wealth/records.ts';
import ListCases from './ListCases.svelte';

const due = (n: number, under?: string): DatedRow => ({
	id: `d${String(n)}`,
	icon: 'calendar',
	title: `Payment ${String(n)}`,
	note: 'autopay',
	...(under ? { under } : {})
});
const many = Array.from({ length: 30 }, (_, i) => due(i + 1, i < 9 ? 'January 2027' : 'February 2027'));
const html = (rows: readonly DatedRow[], page = false) => render(ListCases, { props: { rows, page } }).body;
const count = (h: string, s: string) => h.split(s).length - 1;

describe('MA-465: a long list', () => {
	it('MA-465 AC1: five rows stay whole with no button; six show three and say how many there are', () => {
		const five = html(many.slice(0, 5), true);
		expect([count(five, '<li'), five.includes(TestIDs.longListOpen)]).toEqual([5, false]);
		const six = html(many.slice(0, 6), true);
		expect(count(six, '<li')).toBe(3);
		const button = six.split('<button').find((b) => b.includes(TestIDs.longListOpen));
		expect(button).toContain('Show all 6 payments');
		expect(button).toContain('aria-haspopup="dialog"');
	});

	it('MA-465 AC3: over the page it opens on a dozen rows, counted at its foot, under headings that say how many', () => {
		const h = html(many);
		expect(count(h, '<li')).toBe(12);
		expect(h).toContain('12 of 30, more as you scroll');
		const heads = [...h.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].map((m) =>
			(m[1] ?? '')
				.replace(/<[^>]*>/g, ' ')
				.replace(/\s+/g, ' ')
				.trim()
		);
		expect(heads).toEqual(['January 2027 9', 'February 2027 21']);
		expect(count(h, TestIDs.longListJump)).toBe(2);
		expect(count(h, 'aria-pressed="true"')).toBe(1);
	});

	it('MA-465 AC3: it can be reached and scrolled from the keyboard, and closed by a named button', () => {
		const h = html(many);
		expect(h).toMatch(/class="hs[^>]*tabindex="0"[^>]*role="region"[^>]*aria-label="Coming up"/);
		expect(h).toMatch(/aria-label="Close"/);
	});

	it('MA-465 AC4: rows with no month have no headings and no jump; an empty list says so and counts nothing', () => {
		const h = html(many.map(({ under: _under, ...r }) => r));
		expect([count(h, '<h3'), count(h, TestIDs.longListJump)]).toEqual([0, 0]);
		const none = html([]);
		expect(none).toContain('Nothing is coming up');
		expect(none).not.toContain(TestIDs.longListFoot);
	});
});

describe('MA-497: a long list in a sheet', () => {
	const inSheet = (whole: boolean) => render(ListCases, { props: { rows: many, sheet: true, whole } }).body;

	it('MA-497: its button opens nothing over the page; pressed, the rest stand in its place', () => {
		const shut = inSheet(false);
		expect(shut).toContain('Show all 30 payments');
		expect(shut).not.toContain('aria-haspopup');
		const open = inSheet(true);
		expect([count(open, '<li'), open.includes('Show all')]).toEqual([27, false]);
		expect(open).toMatch(/aria-label="The rest of Coming up"[^>]*tabindex="-1"/);
		expect(open).not.toContain('Payment 3<');
	});
});
