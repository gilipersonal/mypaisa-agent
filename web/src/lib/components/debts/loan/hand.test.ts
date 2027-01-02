import { describe, expect, it } from 'vitest';
import { heir, madeAgain, tellerOf } from './hand.ts';

const node = (name: string, there = true, inert = false) => ({
	name,
	isConnected: there,
	closest: (selector: string) => (inert && selector === '[inert]' ? {} : null)
});

describe('the reader who sees nothing of it', () => {
	it('MA-505 QA-d6: the first thing pressed is told, and how the page opened is not', () => {
		const news = tellerOf('0 ');
		expect(news('0 '), 'it comes to rest as it opened').toBe(false);
		expect(news('0 owed'), 'the first press').toBe(true);
		expect(news('0 owed'), 'once').toBe(false);
		expect([news('1 owed'), news('0 ')]).toEqual([true, true]);
	});
	it('MA-505 QA-d3: the focus goes to the label that was pressed, or to the ruler once that has gone', () => {
		const [label, ruler] = [node('label'), node('ruler')];
		expect(heir([label, ruler])).toBe(label);
		expect(heir([node('label', false), ruler])).toBe(ruler);
		expect(heir([undefined, null, node('a ruler with one place', true, true), label])).toBe(label);
		expect(heir([null, node('gone', false)])).toBeUndefined();
	});
	it('MA-505 QA-d3: what led near to a part is found again once it is drawn again', () => {
		const pressed = (plate?: string, under = '') => ({
			dataset: { plate },
			closest: (selector: string) => (selector === under ? {} : null)
		});
		expect(madeAgain(pressed('ring'))).toBe('[data-plate="ring"]');
		expect(madeAgain(pressed(undefined, '.dh-rest .dh-acts'))).toBe('.dh-rest .dh-acts .dl-btn');
		expect(madeAgain(pressed()), 'the picture, or the page').toBe('');
		expect(madeAgain(undefined)).toBe('');
	});
});
