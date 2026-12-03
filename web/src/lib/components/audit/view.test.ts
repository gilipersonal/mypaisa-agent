import { describe, expect, it } from 'vitest';
import {
	HOW,
	figure,
	isoDay,
	maskOf,
	nextIndex,
	pageWidthOf,
	placeQuery,
	rangeText,
	readPlace,
	sameRange,
	setCount
} from './view.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';

const q = (s: string) => new URLSearchParams(s);
/** Member ids, as the address holds them: the household's admin and its first member who is not one. */
const ADMIN = adminOf().id;
const MEMBER = nonAdmins()[0]?.id ?? '';

describe('MA-184 AC1: the address holds the view, the filters and the chosen row at every width', () => {
	it('opens Changes on the last 7 days and Files on all time', () => {
		expect(readPlace(q(''))).toEqual({
			tab: 'changes',
			filters: { who: null, record: null, range: { kind: 'week' } },
			row: null,
			file: null,
			open: null
		});
		expect(readPlace(q('view=files')).filters.range).toEqual({ kind: 'all' });
	});

	it('reads every filter, two dates, a row, a file and the open viewer, and refuses what is not one', () => {
		const p = readPlace(q(`who=${ADMIN}&record=file:cas&range=dates&from=2026-10-20&to=2026-10-22&row=1842&open=cas`));
		expect(p.filters).toEqual({
			who: ADMIN,
			record: 'file:cas',
			range: { kind: 'dates', from: '2026-10-20', to: '2026-10-22' }
		});
		expect(p.row).toBe(1842);
		expect(p.open).toBe('cas');
		expect(readPlace(q('range=dates&from=bad&to=2026-10-22')).filters.range).toEqual({ kind: 'week' });
		expect(readPlace(q('range=today')).filters.range).toEqual({ kind: 'today' });
		expect(readPlace(q('row=-3')).row).toBeNull();
		expect(readPlace(q('row=x')).row).toBeNull();
	});

	it('writes only what differs from how the page opens, and reads back what it wrote', () => {
		const base = readPlace(q(''));
		expect(placeQuery(base)).toBe('');
		const place = {
			...base,
			filters: { who: MEMBER, record: null, range: { kind: 'dates' as const, from: '2026-11-30', to: '2026-12-01' } },
			row: 1840
		};
		expect(readPlace(q(placeQuery(place)))).toEqual(place);
		const files = readPlace(q('view=files&file=cas&range=week'));
		expect(placeQuery(files)).toBe('view=files&range=week&file=cas');
		expect(placeQuery({ ...files, row: 5 })).not.toContain('row');
	});

	it('counts the filters set, for the Filters pill under 600 px', () => {
		expect(setCount({ who: null, record: null, range: { kind: 'week' } }, 'changes')).toBe(0);
		expect(setCount({ who: MEMBER, record: null, range: { kind: 'today' } }, 'changes')).toBe(2);
		expect(setCount({ who: null, record: 'pune', range: { kind: 'all' } }, 'files')).toBe(1);
	});

	it('names the range the Date pill is set to', () => {
		expect(rangeText({ kind: 'today' })).toBe('Today');
		expect(rangeText({ kind: 'week' })).toBe('Last 7 days');
		expect(rangeText({ kind: 'month' })).toBe('This month');
		expect(rangeText({ kind: 'all' })).toBe('All time');
		expect(rangeText({ kind: 'dates', from: '2026-10-22', to: '2026-10-20' })).toBe('Tue 20 Oct to Thu 22 Oct');
		expect(rangeText({ kind: 'dates', from: '2026-10-20', to: '2026-10-20' })).toBe('Tue 20 Oct');
		expect(sameRange({ kind: 'dates', from: 'a', to: 'b' }, { kind: 'dates', from: 'a', to: 'b' })).toBe(true);
		expect(sameRange({ kind: 'dates', from: 'a', to: 'b' }, { kind: 'dates', from: 'a', to: 'c' })).toBe(false);
		expect(sameRange({ kind: 'week' }, { kind: 'all' })).toBe(false);
		expect(isoDay('2026-10-20')).toBe('2026-10-20');
		expect(isoDay('20/10/2026')).toBeNull();
	});
});

describe('MA-184 AC6: figures stay in the currency they were recorded in, and Hide amounts masks each', () => {
	it('writes a record’s figure whole, a run’s cost to the penny and one call’s to a tenth of a cent', () => {
		expect(figure({ amount: '460000', currency: 'INR' })).toBe('₹4,60,000');
		expect(figure({ amount: '415000', currency: 'GBP' })).toBe('£415,000');
		expect(figure({ amount: '0.03', currency: 'USD', places: 2 })).toBe('$0.03');
		expect(figure({ amount: '0.012', currency: 'USD', places: 3 })).toBe('$0.012');
		expect(figure({ amount: '0.1', currency: 'USD', places: 3 })).toBe('$0.100');
		expect(figure({ amount: '18', currency: 'USD', places: 0 })).toBe('$18');
	});

	it('masks with the currency and the dots, never the figure or its length', () => {
		expect(maskOf({ amount: '460000', currency: 'INR' })).toBe('₹••••');
		expect(maskOf({ amount: '5', currency: 'GBP' })).toBe('£••••');
	});
});

describe('MA-184 AC1: the list’s keys and the split', () => {
	it('moves the choice with the arrows, Home and End, and nothing else', () => {
		expect(nextIndex('ArrowDown', 0, 3)).toBe(1);
		expect(nextIndex('ArrowDown', 2, 3)).toBe(2);
		expect(nextIndex('ArrowUp', 0, 3)).toBe(0);
		expect(nextIndex('ArrowUp', 2, 3)).toBe(1);
		expect(nextIndex('Home', 2, 3)).toBe(0);
		expect(nextIndex('End', 0, 3)).toBe(2);
		expect(nextIndex('a', 0, 3)).toBeNull();
		expect(nextIndex('ArrowDown', 0, 0)).toBeNull();
	});

	it('takes the sidebar off the window from 1024 px: 1148 is the narrowest split, a page of 900', () => {
		expect(pageWidthOf(1148)).toBe(900);
		expect(pageWidthOf(1147)).toBe(899);
		expect(pageWidthOf(1023)).toBe(1023);
		expect(pageWidthOf(390)).toBe(390);
	});

	it('names every way a row comes to be, in a chip and in words', () => {
		expect(Object.keys(HOW)).toEqual(['opened', 'in_place', 'chat', 'file', 'check_in', 'schedule']);
		expect(HOW.file).toEqual({ chip: 'From a file', words: 'from a file' });
	});
});
