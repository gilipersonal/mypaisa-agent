import { describe, expect, it } from 'vitest';
import { tinted } from './tint.ts';

const ups = (text: string, rate = false) => tinted(text, rate).map((p) => [p.text, p.up]);

describe('which way a percentage went', () => {
	it('MA-468 AC4: a rise and a fall in a line of words are told by their arrow, and nothing else is coloured', () => {
		expect(ups('6 accounts · ▲ 11.5%')).toEqual([
			['6 accounts · ', undefined],
			['▲ 11.5%', true]
		]);
		expect(ups('2 accounts · ▼ 4.0%')).toEqual([
			['2 accounts · ', undefined],
			['▼ 4.0%', false]
		]);
		expect(ups('29 at the default 6%')).toEqual([['29 at the default 6%', undefined]]);
		expect(ups('')).toEqual([]);
	});

	it('MA-468 AC4: a measured return is told by its sign, and none at nothing', () => {
		expect(ups('XIRR 9.4%', true)).toEqual([
			['XIRR ', undefined],
			['9.4%', true]
		]);
		expect(ups('XIRR −4.0% · From pay-ins', true)).toEqual([
			['XIRR ', undefined],
			['−4.0%', false],
			[' · From pay-ins', undefined]
		]);
		expect(ups('XIRR 0.0%', true)).toEqual([
			['XIRR ', undefined],
			['0.0%', undefined]
		]);
		expect(ups('XIRR · Not worked out', true)).toEqual([['XIRR · Not worked out', undefined]]);
	});
});
