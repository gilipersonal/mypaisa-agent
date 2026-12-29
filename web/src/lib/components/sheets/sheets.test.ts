/** MA-497 (3a): what a reader and a screen reader find of the sheet that stands, on a phone and on a wide page. The sheet
 * over it is drawn into the document by bits-ui, so nothing of it is in what is drawn here. */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestIDs } from '#lib/test-ids.ts';
import SheetCases from './SheetCases.svelte';

const html = (props: object = {}) => render(SheetCases, { props }).body;

describe('MA-497: the sheet that stands', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('MA-497: on a phone it has a grabber and a named button for each height, one of them picked', () => {
		const h = html();
		expect(h).toContain(TestIDs.sheetGrip);
		expect(
			[...h.matchAll(/role="radio" aria-checked="(\w+)" aria-label="([^"]+)" tabindex="(-?\d)"/g)].map((m) =>
				m.slice(1)
			)
		).toEqual([
			['false', 'Low, the first line', '-1'],
			['true', 'Half height', '0'],
			['false', 'Full height', '-1']
		]);
		expect(h).toMatch(/<section[^>]*aria-label="What is in front"[^>]*data-at="half"/);
		expect(h).toMatch(/class="sht-body" role="group" tabindex="0"/);
	});

	it('MA-497: it has only the heights it is given', () => {
		expect(html({ heights: ['low', 'half'] }).split('role="radio"')).toHaveLength(3);
	});

	it('MA-497: on a wide page it is a card where it is written, with no grabber and no heights', () => {
		vi.stubGlobal('window', { innerWidth: 1440 });
		const h = html({ tone: 'c5' });
		expect(h).toMatch(/class="sht sht-card[^"]*"[^>]*data-tone="c5"/);
		expect([h.includes(TestIDs.sheetGrip), h.includes('role="radio"'), h.includes('data-at')]).toEqual([
			false,
			false,
			false
		]);
		expect(h).toContain('The last row');
	});

	it('MA-497: a window of 1000 px has a page of 1000 px, so a card; one of 700 px a sheet', () => {
		vi.stubGlobal('window', { innerWidth: 1000 });
		expect(html()).toContain('sht-card');
		vi.stubGlobal('window', { innerWidth: 700 });
		expect(html()).not.toContain('sht-card');
	});
});
