import { describe, expect, it } from 'vitest';
import type { IsleThing } from '#lib/wealth/isles.ts';
import type { ListRow } from '#lib/wealth/records.ts';
import type { RowPic } from '#lib/wealth/trail.ts';
import { ofRow, ofThing } from './rec-pic.ts';

const fig = { amount: '100', currency: 'GBP' as const };
const ROW: ListRow = { id: 'one', href: '', lead: 'ON', name: 'A name', note: '', fig, what: 'share', where: 'IN' };
const THING: IsleThing = {
	id: 'one', name: 'A name', short: '', href: '', fig, note: '', part: 1, who: [], where: 'GB'
}; // prettier-ignore
const look = (pic: RowPic, hidden = false) => ofRow({ ...ROW, pic }, hidden)?.look;

describe('what a record’s picture in a list says', () => {
	it('MA-503: nothing before the api has said what it is', () => {
		const { what: _what, ...plain } = ROW;
		expect(ofRow(plain, false)).toBeUndefined();
		expect(ofThing(THING, false)).toBeUndefined();
	});

	it('MA-503 R1-f405: nothing for a word this app has no picture of yet, so its list draws the small one it always had', () => {
		for (const word of ['moon_base', 'constructor', ''] as never[]) {
			expect(ofRow({ ...ROW, what: word }, false)).toBeUndefined();
			expect(ofThing({ ...THING, what: word }, false)).toBeUndefined();
			expect(ofThing({ ...THING, what: word, built: false }, false)?.what).not.toBe(word);
		}
	});

	it('MA-503: of a record on an island, its type, its country and how it stands; a home being built is a site', () => {
		const flat = ofThing({ ...THING, what: 'flat', up: 0.2 }, false);
		expect(flat).toMatchObject({ what: 'flat', look: { country: 'UK', up: 0.2 } });
		expect(ofThing({ ...THING, what: 'flat', built: false, drawn: 0.6 }, false)).toMatchObject({
			what: 'building',
			look: { full: 0.6 }
		});
		expect(ofThing({ ...THING, what: 'flat', up: 0.2 }, true)?.look).not.toHaveProperty('up');
	});

	it('MA-503: a row says the same of it, from its small picture’s own parts', () => {
		expect(ofRow(ROW, false)).toMatchObject({ what: 'share', look: { id: 'one', country: 'IN' } });
		for (const kind of ['steps', 'months', 'floors'] as const)
			expect(look({ kind, share: 0.4 })).toMatchObject({ full: 0.4 });
		expect(look({ kind: 'house', share: 0.4 })).not.toHaveProperty('full');
		expect(look({ kind: 'block', share: 0.75, up: true })?.up).toBeCloseTo(0.25, 9);
		expect(look({ kind: 'block', share: 0.8, up: false })?.down).toBeCloseTo(0.25, 9);
		expect(look({ kind: 'account', points: [0.5, 1], base: 0.6 })?.up).toBeCloseTo(0.4, 9);
		expect(look({ kind: 'account', points: [1, 0.5], base: 0.75 })?.down).toBeCloseTo(0.5, 9);
	});

	it('MA-503: one that fell to nothing fell by all of it, and by no more than that', () => {
		expect(look({ kind: 'block', up: false })?.down).toBe(1);
		expect(look({ kind: 'block', share: 0.2, up: false })?.down).toBe(1);
	});

	it('MA-503: with amounts hidden, or nothing to measure against, it says neither a rise nor a fall', () => {
		for (const said of [look({ kind: 'block', share: 0.75, up: true }, true), look({ kind: 'account', points: [1] })]) {
			expect(said).not.toHaveProperty('up');
			expect(said).not.toHaveProperty('down');
		}
	});
});
