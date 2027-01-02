import { describe, expect, it } from 'vitest';
import { heir, isLost, madeAgain, openerOf, tellerOf } from './hand.ts';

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
	it('MA-505 QA2-d4: the focus on the page’s whole main part is nowhere, and what was tapped is where it was', () => {
		interface Node {
			name: string;
			contains: (one: Node | null) => boolean;
		}
		const holds = (name: string, ...held: Node[]): Node => {
			const one: Node = { name, contains: (other) => other === one || held.some((h) => h.contains(other)) };
			return one;
		};
		const label = holds('label');
		const stage = holds('stage', label);
		const row = holds('row');
		const main = holds('main', stage, row);
		const body = holds('body', main);
		expect([null, body, main].map((on) => isLost(on, stage))).toEqual([true, true, true]);
		expect([label, row].map((on) => isLost(on, stage))).toEqual([false, false]);
		expect(openerOf(label, main, stage), 'Safari gives a tapped button no focus').toBe(label);
		expect(openerOf(undefined, label, stage), 'by the keyboard').toBe(label);
		expect(openerOf(undefined, main, stage), 'the picture itself was pressed').toBeUndefined();
	});
});
