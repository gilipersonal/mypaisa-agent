// MA-477: what is picked on Home, one object for the whole page: the month kept, the one under the pointer or the finger,
// and the part of what is owned. It holds to the months and the parts the page has now, so a read again that brings
// fewer never leaves it past the end.
import { describe, expect, it } from 'vitest';
import type { HomeMonths, HomePick } from '#lib/wealth/home.ts';
import { ALL, HomeChoice } from './choice.svelte.ts';

const pick = (id: string): HomePick => ({
	id,
	own: { title: id, fig: { amount: '1', currency: 'GBP' }, note: '', link: 'Assets', href: '/assets', kinds: [] },
	whose: { sub: '', members: [], countries: [] },
	largest: { title: 'Largest', rows: [] }
});

function page(
	months = 25,
	picks = [ALL, 'kind:property', 'member:akash'],
	currency: 'GBP' | 'INR' = 'GBP'
): HomeMonths {
	const fig = { amount: '0', currency };
	return {
		total: { label: 'Total wealth', kept: 'kept at today’s value', figs: [{ currency, fig }], stats: [] },
		owedLabel: 'Owed',
		netLabel: 'Net worth',
		months: Array.from({ length: months }, (_, i) => ({
			label: i === 0 ? 'Today' : `Month ${String(i)}`,
			owed: fig,
			net: fig,
			up: 0,
			owedShare: 0,
			owedPct: '0%',
			oursPct: '100%'
		})),
		debt: 'falls',
		loans: [],
		picks: picks.map(pick)
	};
}

/** A choice over a page a test can read again. */
function over(first = page()) {
	let now = $state.raw(first);
	return {
		choice: new HomeChoice(() => now),
		reads: (next: HomeMonths) => {
			now = next;
		}
	};
}

describe('MA-477 AC3: the month', () => {
	it('MA-477 AC3: opens at today, with nothing ahead and nothing kept', () => {
		const { choice } = over();
		expect([choice.at, choice.last, choice.ahead, choice.kept]).toEqual([0, 24, false, false]);
		expect(choice.month.label).toBe('Today');
	});

	it('MA-477 AC3: a month picked is the page’s, until Back to today', () => {
		const { choice } = over();
		choice.pick(12);
		expect([choice.at, choice.picked, choice.ahead, choice.kept]).toEqual([12, 12, true, true]);
		expect(choice.month.label).toBe('Month 12');
		choice.today();
		expect([choice.at, choice.ahead, choice.kept]).toEqual([0, false, false]);
	});

	it('MA-477 AC3: a month being read shows and is not kept; leaving goes back to the one kept', () => {
		const { choice } = over();
		choice.read(6);
		expect([choice.at, choice.ahead, choice.kept, choice.picked]).toEqual([6, true, false, 0]);
		choice.read(undefined);
		expect(choice.at).toBe(0);
		choice.pick(3);
		choice.read(0);
		expect([choice.at, choice.ahead, choice.kept]).toEqual([0, false, true]);
		choice.read(undefined);
		expect(choice.at).toBe(3);
	});

	it('MA-477 AC3: picking ends the read, and a step counts from the month kept', () => {
		const { choice } = over();
		choice.pick(5);
		choice.read(20);
		choice.step(12);
		expect([choice.reading, choice.at]).toEqual([undefined, 17]);
		choice.step(-12);
		expect(choice.at).toBe(5);
	});

	it('MA-477 AC3: it never leaves the line, and a place between two months is the nearer', () => {
		const { choice } = over();
		choice.step(-12);
		expect(choice.at).toBe(0);
		choice.pick(999);
		expect(choice.at).toBe(24);
		choice.step(1);
		expect(choice.at).toBe(24);
		choice.read(-4);
		expect(choice.at).toBe(0);
		choice.read(7.6);
		expect(choice.at).toBe(8);
	});

	it('MA-477 AC3: a read again keeps the month, in another currency too', () => {
		const { choice, reads } = over();
		choice.pick(10);
		reads(page(25, undefined, 'INR'));
		expect(choice.at).toBe(10);
		expect(choice.month.owed.currency).toBe('INR');
	});

	it('MA-477 AC3: a read again with fewer months holds it at the last one', () => {
		const { choice, reads } = over();
		choice.pick(20);
		reads(page(8));
		expect([choice.at, choice.month.label]).toEqual([7, 'Month 7']);
		choice.step(-1);
		expect(choice.at).toBe(6);
		reads(page(1));
		expect([choice.at, choice.last, choice.kept]).toEqual([0, 0, false]);
	});

	it('MA-477 AC3: a page with no month at all is a fault, never a blank one', () => {
		expect(() => over(page(0)).choice.month).toThrow('at least one month');
	});
});

describe('MA-477 AC4: the part of what is owned', () => {
	it('MA-477 AC4: opens on the whole; a part picked is shown, picked again it is let go', () => {
		const { choice } = over();
		expect(choice.part?.id).toBe(ALL);
		choice.choose('kind:property');
		expect(choice.part?.id).toBe('kind:property');
		choice.choose('member:akash');
		expect(choice.part?.id).toBe('member:akash');
		choice.choose('member:akash');
		expect(choice.part?.id).toBe(ALL);
	});

	it('MA-477 AC4: Show all lets it go', () => {
		const { choice } = over();
		choice.choose('kind:property');
		choice.whole();
		expect(choice.part?.id).toBe(ALL);
	});

	it('MA-477 AC4: a part the page no longer has is the whole, and the next tap still picks', () => {
		const { choice, reads } = over();
		choice.choose('kind:property');
		reads(page(25, [ALL, 'member:akash']));
		expect(choice.part?.id).toBe(ALL);
		choice.choose('member:akash');
		expect(choice.part?.id).toBe('member:akash');
	});

	it('MA-477 AC6: nothing owned has no part', () => {
		const { choice } = over(page(1, []));
		expect(choice.part).toBeUndefined();
		choice.choose('kind:property');
		expect(choice.part).toBeUndefined();
	});

	it('MA-477 AC4: the month and the part are two choices: one never moves the other', () => {
		const { choice } = over();
		choice.pick(4);
		choice.choose('kind:property');
		choice.today();
		expect([choice.at, choice.part?.id]).toEqual([0, 'kind:property']);
	});
});
