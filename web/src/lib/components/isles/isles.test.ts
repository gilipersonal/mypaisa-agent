// MA-497: the row of five and the plates as they are drawn: what a screen reader and a keyboard meet, and what a hidden
// amount leaves.
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import type { Isle } from '#lib/wealth/isles.ts';
import type { KindId } from '#lib/wealth/records.ts';
import IslesCase from './IslesCase.svelte';
import { GROUND, SIGN } from './mini.ts';
import MiniIsle from './MiniIsle.svelte';
import { sizesOf } from './picker.ts';

const isle = (id: KindId, tone: Isle['tone'], label: string, amount: string, brief: string, part: number): Isle => ({
	id,
	tone,
	label,
	count: '',
	fig: { amount, currency: 'GBP' },
	brief,
	pct: '',
	part,
	changes: [],
	who: [],
	where: [],
	soon: [],
	href: `/assets/kind/${id}`,
	things: []
});
const KINDS = [
	isle('property', 'c1', 'Property', '640000', '£640k', 1),
	isle('pensions', 'c2', 'Pensions', '160000', '£160k', 0.25),
	isle('cash', 'c3', 'Cash', '100', '£100', 0.0002)
];
/** A small island's picture, without its ground. */
const signIn = (h: string) => h.slice(h.indexOf('data-sign'));
const tabs = (h: string) => [...h.matchAll(/<button[^>]*role="tab"[^>]*>/g)].map((m) => m[0]);
const picker = (more: object = {}, hidden = false) =>
	render(IslesCase, {
		props: { hidden, picker: { kinds: KINDS, front: 'pensions', onpick: () => undefined, ...more } }
	}).body;

describe('MA-497: the five side by side', () => {
	it('MA-497: each is as large as its amount, by area, and the least can still be seen', () => {
		expect(sizesOf(KINDS, 60, false)).toEqual([60, 30, 7]);
		expect(new Set(sizesOf(KINDS, 60, true)).size).toBe(1);
		expect(sizesOf([], 60, false)).toEqual([]);
	});

	it('MA-497: they are tabs, one of them picked and reached by Tab, each saying its amount', () => {
		const h = picker({ panel: 'in-front' });
		const all = tabs(h);
		expect(all).toHaveLength(3);
		expect(all.filter((t) => t.includes('aria-selected="true"'))).toHaveLength(1);
		expect(all.filter((t) => t.includes('tabindex="0"'))).toHaveLength(1);
		expect(all[1]).toContain('aria-label="Pensions, £160,000"');
		expect(all[1]).toContain('aria-controls="in-front"');
		expect(h).toContain('£640k');
	});

	it('MA-497: with nothing in front yet the first is reached', () => {
		expect(tabs(picker({ front: null }))[0]).toContain('tabindex="0"');
	});

	it('MA-497: hidden, no size and no word gives an amount away', () => {
		const h = picker({}, true);
		expect(h).not.toMatch(/£\d/);
		expect(tabs(h)[0]).toContain('aria-label="Property, hidden"');
		expect(new Set([...h.matchAll(/<svg[^>]*width="([\d.]+)"/g)].map((m) => m[1])).size).toBe(1);
	});

	it('MA-497: a viewer’s copy is one size, and its masked amount is not written in short', () => {
		const h = picker({ even: true, kinds: KINDS.map((k) => ({ ...k, brief: '', part: 1 })) }, true);
		expect(h).toContain('••••');
		expect(new Set([...h.matchAll(/<svg[^>]*width="([\d.]+)"/g)].map((m) => m[1])).size).toBe(1);
	});

	it('MA-497: for a member each is drawn as that part of itself, and one they have nothing in is pale', () => {
		const h = picker({
			parts: { property: { fig: { amount: '160000', currency: 'GBP' }, brief: '£160k', share: 0.25 } }
		});
		expect(h).toContain('scale(0.500)');
		expect(tabs(h)[0]).toContain('aria-label="Property, £160,000"');
		expect(tabs(h)[1]).toContain('none');
		expect(tabs(h)[1]).toContain('aria-label="Pensions, £0"');
	});
});

describe('MA-497: a small island', () => {
	const small = (kind: KindId, tone: 'c1' | 'stone' = 'c1') =>
		render(MiniIsle, { props: { kind, tone, size: 40 } }).body;
	const KINDS_OF = Object.keys(SIGN) as KindId[];

	it('MA-503: every kind has the picture that says it soonest, on the same ground, and is for looking at', () => {
		for (const kind of KINDS_OF) {
			const h = small(kind);
			for (const [, d] of GROUND) expect(h).toContain(`d="${d}"`);
			expect(h).toContain(`data-sign="${SIGN[kind].what}"`);
			expect(h).toContain('aria-hidden="true"');
		}
		expect(new Set(KINDS_OF.map((kind) => signIn(small(kind)))).size).toBe(KINDS_OF.length);
	});
	it('MA-503: as a stone it is a stone’s colour, its picture too', () => {
		expect(signIn(small('cash', 'stone'))).not.toBe(signIn(small('cash')));
	});
});

describe('MA-497: the plates', () => {
	const go = vi.fn();
	const plates = (hidden = false) =>
		render(IslesCase, {
			props: {
				hidden,
				plates: {
					items: [
						{ id: 'property', name: 'Property', tone: 'c1', leads: true, say: 'Open Property in Assets', go },
						{
							id: 'mortgage',
							name: 'Mortgage',
							tone: 'stone',
							small: true,
							note: 'Ends Oct 2045',
							fig: { amount: '223080', currency: 'GBP' },
							say: 'Mortgage, £223,080 owed',
							go
						},
						...['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, tone: 'stone' as const, go }))
					],
					at: () => null,
					room: () => ({ l: 0, t: 0, r: 1, b: 1 })
				}
			}
		}).body;

	it('MA-497: are buttons, five at most, that say what a press does', () => {
		const h = plates();
		expect([...h.matchAll(/<button/g)]).toHaveLength(5);
		expect(h).toContain('aria-label="Open Property in Assets"');
		expect(h).toContain('£223,080');
		expect(h).toContain('Ends Oct 2045');
	});

	it('MA-497: hidden, neither what is seen nor what is heard has an amount', () => {
		const h = plates(true);
		expect(h).not.toMatch(/£\d/);
		expect(h).toContain('aria-label="Mortgage, hidden owed"');
	});
});
