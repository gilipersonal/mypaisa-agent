import { render } from 'svelte/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RecordShape from '../RecordShape.svelte';
import AssetPageShape from '../through/AssetPageShape.svelte';

const page = vi.hoisted(() => ({ width: 0 }));
vi.mock('#lib/components/shell/page-width.svelte.ts', () => ({
	PageWidth: class {
		width = page.width;
		follow = () => undefined;
	}
}));
beforeEach(() => {
	page.width = 1100;
});
const back = { href: '/assets', label: 'All assets' } as const;

describe('MA-489, MA-501: an asset while it is read', () => {
	it('stands in the frame it lands in, with its name and the way back at once, and never on two sides', () => {
		const h = render(AssetPageShape, { props: { back, name: 'Home, Reading' } }).body;
		for (const part of ['ap-stage', 'ap-tell', 'ap-strip']) expect(h).toContain(`class="${part}"`);
		expect(h).toContain('Home, Reading');
		expect(h).toContain('href="/assets"');
		expect(h).not.toContain('class="sec"');
	});

	it('is one line to a screen reader, and names nothing it does not know', () => {
		const cold = render(AssetPageShape, { props: { back } }).body;
		expect(cold).toContain('aria-busy="true"');
		expect(cold).toContain('aria-label="Reading the record"');
		expect(cold).toContain('All assets');
		// every shape in it is hidden from it, by itself or with the band it stands in
		const band = cold.slice(0, cold.indexOf('class="ap-strip" aria-hidden="true"'));
		expect(band.match(/<i /g)?.length).toBe(band.match(/<i [^>]*aria-hidden="true"/g)?.length);
	});

	it('MA-501: on a phone the page’s own head has the name and the way back, and here is the picture’s place alone', () => {
		page.width = 390;
		const h = render(AssetPageShape, { props: { back, name: 'Home, Reading' } }).body;
		expect(h).toContain('class="ap shape phone"');
		expect(h).toContain('aria-label="Reading Home, Reading"');
		expect(h).not.toMatch(/ap-strip|href=/);
	});

	it('leaves a loan on its two sides (MA-473)', () => {
		const loan = render(RecordShape, { props: { back: { href: '/debts', label: 'All debts' }, wide: true } }).body;
		expect(loan).not.toContain('ap-stage');
	});
});
