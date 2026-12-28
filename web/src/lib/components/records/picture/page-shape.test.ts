import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import RecordShape from '../RecordShape.svelte';
import PageShape from './PageShape.svelte';

const back = { href: '/assets', label: 'All assets' } as const;

describe('MA-489: an asset while it is read', () => {
	it('stands in the frame it lands in, with its name and the way back at once, and never on two sides', () => {
		const h = render(PageShape, { props: { back, name: 'Home, Reading' } }).body;
		for (const part of ['pg-top', 'pg-head', 'pg-pic', 'pg-mos']) expect(h).toContain(`class="${part}"`);
		expect(h).toContain('Home, Reading');
		expect(h).toContain('href="/assets"');
		expect(h).not.toContain('class="sec"');
	});

	it('is one line to a screen reader, and names nothing it does not know', () => {
		const cold = render(PageShape, { props: { back } }).body;
		expect(cold).toContain('aria-busy="true"');
		expect(cold).toContain('aria-label="Reading the record"');
		expect(cold).toContain('All assets');
		// every shape stands in a part that is hidden from it
		for (const part of ['pg-pic', 'pg-mos', 'pg-val', 'pg-chips'])
			expect(cold).toContain(`class="${part}" aria-hidden="true"`);
	});

	it('leaves a loan on its two sides (MA-473)', () => {
		const loan = render(RecordShape, { props: { back: { href: '/debts', label: 'All debts' }, wide: true } }).body;
		expect(loan).not.toContain('pg-top');
	});
});
