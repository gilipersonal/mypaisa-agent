// MA-501 (1b): what an asset's page works out for itself. The records and every figure are made up.
import { describe, expect, it } from 'vitest';
import type { GrewSection } from '#lib/wealth/pension.ts';
import type { Drawing, PicFact, Picture, TimePair, Timeline, TimeStop } from '#lib/wealth/picture.ts';
import type { InsideSection, RecordSheet, SheetSection } from '#lib/wealth/records.ts';
import type { WhatIfStop } from '#lib/wealth/trail.ts';
import {
	balancesOf,
	bareOf,
	columnsOf,
	dateOf,
	factOf,
	grownOf,
	hourOf,
	isAhead,
	isLit,
	leafOf,
	litOf,
	marksOf,
	ofWhat,
	repeats,
	saidAt,
	saidNear,
	saidTry,
	seasonOf,
	seasonsAt,
	shortOf,
	span,
	spans,
	stepWords,
	stopAt,
	stopOf,
	thingOf,
	timelineOf,
	titleOf,
	yearOf,
	type ColumnPart
} from './press.ts';

const gbp = (amount: string) => ({ amount, currency: 'GBP' as const });
const stop = (id: string, more: Partial<TimeStop> = {}): TimeStop => ({
	id,
	mark: 'value',
	name: 'Valued',
	label: 'Thu 30 Apr 2026',
	short: 'Valued',
	text: [{ text: `At ${id}.` }],
	at: 0,
	...more
});
const timeOf = (stops: TimeStop[], here = 0): Timeline => ({ shows: 'plain', here, today: 1, stops });
const picture = (more: Partial<Picture> = {}): Picture => ({
	today: '2026-12-23',
	rest: [{ text: 'At rest.' }],
	...more
});
const fact = (id: string, more: Partial<PicFact> = {}): PicFact => ({ id, label: id, ...more });
const drawing = (draw: object): Drawing => draw as Drawing;
const sections = (...kinds: string[]) => kinds.map((kind) => ({ kind }) as unknown as SheetSection);

describe('MA-501: the dates a page has', () => {
	it('MA-501: takes the api’s, and adds to its latest what the picture says and nothing else does', () => {
		const time = timeOf(
			[stop('a'), stop('b', { fig: gbp('10'), pairs: [{ key: 'in', label: 'Put in', fig: gbp('4') }] })],
			1
		);
		const sums = [
			{ key: 'in', label: 'put in', fig: gbp('4') },
			{ key: 'rate', label: 'a rate', fig: gbp('7') },
			{ key: 'end', label: 'at the end', fig: gbp('12') }
		];
		const own = timelineOf({ value: gbp('10') }, picture({ time, sums, facts: [fact('r', { fig: gbp('7') })] }));
		expect(own.stops[0]?.pairs).toBeUndefined();
		expect(own.stops[1]?.pairs?.map((p) => p.label)).toEqual(['Put in', 'At the end']);
		expect(timelineOf({ value: gbp('10') }, picture({ time }))).toBe(time);
		// two of one name keep a key each, or the page could not draw them side by side
		const again = timelineOf(
			{ value: gbp('10') },
			picture({ time, sums: [{ key: 'in', label: 'in all', fig: gbp('40') }] })
		);
		expect(again.stops[1]?.pairs?.map((p) => p.key)).toEqual(['in', 'all:in']);
	});

	it('MA-501: has one, today’s, from an api that sends none', () => {
		const share = { kind: 'slice', share: 0.1, of: 'everything' };
		const quiet = [{ text: 'Hidden.' }];
		const own = timelineOf(
			{ value: gbp('10'), valueNote: 'valued Thu 30 Apr 2026' },
			picture({ draw: drawing(share), quiet, time: timeOf([]) })
		);
		expect(own).toMatchObject({ here: 0, stops: [{ name: 'Valued', label: 'Thu 30 Apr 2026', quiet }], share });
		expect(timelineOf({ value: gbp('10') }, picture()).stops).toMatchObject([{ name: 'On record', label: '' }]);
		expect(timelineOf({ value: gbp('10') }, picture())).not.toHaveProperty('share');
	});

	it('MA-501: knows what the thing is, and the plainest of what it may be where the api does not say', () => {
		const of = (draw?: object, ...kinds: string[]) =>
			thingOf({ sections: sections(...kinds), picture: picture(draw ? { draw: drawing(draw) } : {}) });
		expect(thingOf({ what: 'silver', sections: [] } as unknown as RecordSheet)).toBe('silver');
		expect([of(undefined, 'grew'), of(undefined, 'ledger'), of()]).toEqual([
			'workplace_pension',
			'investment_account',
			'savings_account'
		]);
		expect(
			['home', 'flat', 'slice', 'steps', 'payouts', 'holding', 'plan', 'graph'].map((kind) => of({ kind }))
		).toEqual([
			'house',
			'building',
			'savings_account',
			'fixed_deposit',
			'mis',
			'share',
			'mutual_fund',
			'savings_account'
		]);
		expect(['ppf', 'certificate', 'policy'].map((scheme) => of({ kind: 'term', scheme }))).toEqual([
			'ppf',
			'kvp',
			'life_policy'
		]);
	});

	it('MA-501: names a date once, and its month under the ruler where that says more', () => {
		expect(titleOf(stop('a'))).toBe('Valued · Thu 30 Apr 2026');
		expect(titleOf({ name: 'Today', label: '' })).toBe('Today');
		expect(titleOf({ name: 'The keys, June 2028', label: 'June 2028' })).toBe('The keys, June 2028');
		const time = timeOf(
			[
				stop('a', { short: 'Apr 2026' }),
				stop('b', { short: 'Apr 2026' }),
				stop('c', { name: 'It opens', label: 'At 57', short: 'At 57', done: false }),
				stop('d', { label: '' })
			],
			1
		);
		expect(marksOf(time)).toEqual([
			{ at: 0, short: 'Valued', sub: 'Apr 2026', done: true, weight: 3 },
			{ at: 1, short: 'Valued', sub: 'Apr 2026', done: true, weight: 4 },
			{ at: 2, short: 'It opens', sub: 'At 57', done: false, weight: 1 },
			{ at: 3, short: 'Valued', done: true, weight: 3 }
		]);
		// one line on a phone: what happened, while there are few of them
		expect(marksOf(time, true).map(({ short, sub }) => [short, sub])).toEqual([
			['Valued', undefined],
			['Valued', undefined],
			['It opens', undefined],
			['Valued', undefined]
		]);
		// the same thing again and again is told apart by its date
		const many = timeOf(['a', 'b', 'c', 'd', 'e'].map((id) => stop(id, { name: 'Paid out', short: 'May 2026' })));
		expect(marksOf(many, true).map(({ short }) => short)).toEqual(many.stops.map(() => 'May 2026'));
		// today has its flag over it, so it is the first to give way; a name too long for the ruler leaves its date
		const now = timeOf([
			stop('a', { name: 'Today', label: 'Wed 2 Dec 2026', short: 'Now' }),
			stop('b', { name: 'A name too long for a ruler', short: 'Dec 2028' })
		]);
		expect(marksOf(now)).toEqual([
			{ at: 0, short: 'Now', sub: 'Dec 2026', done: true, weight: 1 },
			{ at: 1, short: 'Dec 2028', done: true, weight: 3 }
		]);
		expect([
			repeats('valued Thu 30 Apr', stop('a')),
			repeats('valued Thu 30 Apr', stop('b', { label: 'Fri 1 May' }))
		]).toEqual([true, false]);
		expect([repeats(undefined, stop('a')), repeats('valued Thu 30 Apr', undefined)]).toEqual([false, false]);
	});

	it('MA-501: is at the nearest of them, never past an end', () => {
		const time = timeOf([stop('a'), stop('b')]);
		expect([-3, 0.4, 0.6, 9].map((p) => stopAt(time, p))).toEqual([0, 0, 1, 1]);
	});

	it('MA-501: says where a step goes, and that there is none past an end', () => {
		const time = timeOf([stop('a'), stop('b'), stop('c')], 1);
		expect(stepWords(time, 0)).toBe('Back to Valued · Thu 30 Apr 2026');
		expect(stepWords(time, 2)).toBe('On to Valued · Thu 30 Apr 2026');
		expect([stepWords(time, -1), stepWords(time, 3)]).toEqual(['This is the first date', 'This is the last date']);
	});
});

describe('MA-501: the hour and the season', () => {
	it('MA-501: the first date is a dawn, today noon and the last an evening', () => {
		const time = timeOf([stop('a'), stop('b'), stop('c'), stop('d')], 1);
		expect([0, 1, 2, 3].map((p) => Number(hourOf(time, p).toFixed(2)))).toEqual([0, 0.4, 0.7, 1]);
		expect(hourOf(timeOf([stop('a')]), 0)).toBe(0.4);
		expect(hourOf(timeOf([stop('a'), stop('b')]), 0)).toBe(0.4);
	});

	it('MA-501: a date has its month’s season, and turns into the next one’s between the two', () => {
		expect(['2026-01-05', '2026-04-05', '2026-07-05', '2026-10-05', '2026-12-05', undefined].map(seasonOf)).toEqual([
			'winter',
			'spring',
			'summer',
			'autumn',
			'winter',
			'summer'
		]);
		const time = timeOf([stop('a', { day: '2026-01-01' }), stop('b', { day: '2026-07-01' }), stop('c')]);
		expect(seasonsAt(time, 0, '2026-12-23')).toEqual({ season: 'winter', next: 'summer', turned: 0 });
		expect(seasonsAt(time, 0.9, '2026-12-23').turned).toBe(1);
		expect(seasonsAt(time, 2, '2026-10-23')).toEqual({ season: 'autumn', next: 'autumn', turned: 0 });
	});
});

describe('MA-501: what stands beside the picture', () => {
	const pairs: TimePair[] = [
		{ key: 'own', label: 'Yours', fig: gbp('6'), apart: true },
		{ key: 'in', label: 'Put in', fig: gbp('4') }
	];
	const time = timeOf(
		[
			stop('a', { fig: gbp('8'), about: true }),
			stop('b', { fig: gbp('9'), pairs, quiet: [{ text: 'Quiet.' }] }),
			stop('c', { name: 'The keys' })
		],
		1
	);

	it('MA-501: at rest it is the record’s own figure, and at another date that day’s', () => {
		const rest = saidAt({ time, i: 1, value: gbp('10'), hidden: false });
		expect(rest).toMatchObject({ fig: gbp('10'), about: false, text: [{ text: 'At b.' }], pairs });
		expect(saidAt({ time, i: 0, value: gbp('10'), hidden: false })).toMatchObject({
			fig: gbp('8'),
			about: true,
			pairs: []
		});
		// a date with no figure has its name for one
		expect(saidAt({ time, i: 2, value: gbp('10'), hidden: false })).toMatchObject({
			fig: undefined,
			words: 'The keys'
		});
		expect(saidAt({ time, i: 7, value: gbp('10'), hidden: false })).toMatchObject({ fig: gbp('10'), text: [] });
	});

	it('MA-501: with amounts hidden it says the quiet words, and nothing that tells the rest', () => {
		const hidden = saidAt({ time, i: 1, value: gbp('10'), hidden: true });
		expect(hidden.text).toEqual([{ text: 'Quiet.' }]);
		expect(hidden.pairs.map((p) => p.key)).toEqual(['in']);
		expect(saidAt({ time, i: 0, value: gbp('10'), hidden: true }).text).toEqual([{ text: 'At a.' }]);
	});

	const loan = fact('loan', {
		label: 'Owed on it',
		fig: gbp('4'),
		sub: [{ text: 'Northgate.' }],
		lights: ['all', 'owed']
	});
	const gain = fact('gain', {
		change: { way: 'up', good: true, fig: gbp('3') } as never,
		counts: true,
		lights: ['gain']
	});
	const facts = [loan, gain, fact('first', { lights: ['owed'], text: 'Words' })];

	it('MA-501: a part gone near to says its own figure, and that day’s at another date', () => {
		const whole = picture({ facts, says: [{ key: 'gain', text: [{ text: 'It rose.' }] }] });
		expect(factOf(whole, 'owed')?.id).toBe('first');
		expect(factOf(whole, 'all')?.id).toBe('loan');
		const near = (key: string, at?: TimeStop, hidden = false) => saidNear({ picture: whole, stop: at, key, hidden });
		expect(near('gain')).toMatchObject({ kind: 'part', name: 'gain', counts: true, text: [{ text: 'It rose.' }] });
		expect(near('all')).toMatchObject({ fig: gbp('4'), text: [{ text: 'Northgate.' }] });
		const gainThen: TimePair = { key: 'gain', label: 'Rose by then', fig: gbp('1') };
		expect(near('gain', stop('a', { pairs: [gainThen] }))).toMatchObject({
			name: 'Rose by then',
			fig: gbp('1'),
			change: undefined
		});
		expect(near('own', stop('b', { pairs }))).toMatchObject({ name: 'Yours', text: [] });
		expect(near('own', stop('b', { pairs }), true)).toBeUndefined();
		expect(near('nothing')).toBeUndefined();
		expect(saidNear({ picture: picture(), stop: undefined, key: 'x', hidden: false })).toBeUndefined();
	});

	it('MA-501: a figure tried says what it comes to, and that the record has not changed', () => {
		const tried = (say: object, outs: object[], now?: object) =>
			saidTry('If it grew by', { say, outs, ...(now ? { now } : {}) } as unknown as WhatIfStop);
		const outs = [
			{ label: 'Rose', fig: gbp('2'), up: true },
			{ label: 'In 10 years', fig: gbp('12') },
			{ label: 'Share', text: '20%', up: false }
		];
		const rate = tried({ text: '5%' }, outs);
		expect(rate).toMatchObject({ name: 'If it grew by 5%', fig: gbp('12'), words: undefined });
		expect(rate.pairs).toMatchObject([{ tone: 'up' }, { label: 'In 10 years' }, { text: '20%', tone: 'down' }]);
		expect(tried({ fig: gbp('11') }, outs)).toMatchObject({ name: 'If it grew by', fig: gbp('11') });
		expect(tried({ text: '5%' }, outs, gbp('13'))).toMatchObject({ fig: gbp('13') });
		expect(tried({ text: '5%' }, [])).toMatchObject({ fig: undefined, words: '5%' });
		expect(tried({}, [])).toMatchObject({ name: 'If it grew by', words: '' });
		expect(rate.text[0]?.text).toContain('has not changed');
	});

	it('MA-501: a phone’s label is the part’s name without its tail, and a share says what it is of', () => {
		expect(
			[
				'Owed on it',
				'Put in by then',
				'Interest that quarter',
				'Yours',
				'Rose since it was bought',
				'Paid in since'
			].map(shortOf)
		).toEqual(['Owed', 'Put in', 'Interest', 'Yours', 'Rose', 'Paid in']);
		expect([ofWhat('everything you own'), ofWhat('of the cash')]).toEqual(['Of everything you own', 'Of the cash']);
	});
});

describe('MA-501: what a press belongs to', () => {
	it('MA-501: a date lights its figures, a part its own, and a figure is about its date', () => {
		expect(litOf(stop('a', { lights: ['own', 'loan'] }), null)).toEqual(['own', 'loan']);
		expect([litOf(stop('a'), null), litOf(stop('a'), 'loan')]).toEqual([[], ['loan']]);
		expect(isLit({ id: 'x', lights: ['loan'] }, ['loan'])).toBe(true);
		expect([isLit({ id: 'x' }, ['x']), isLit({ id: 'x' }, ['y'])]).toEqual([true, false]);
		const time = timeOf([stop('a'), stop('b')]);
		expect([dateOf(fact('x', { lights: ['b'] }), time), dateOf(fact('x'), time)]).toEqual([1, undefined]);
	});

	it('MA-501: an event knows its date where the picture has it', () => {
		const time = timeOf([
			stop('a', { day: '2026-04-30' }),
			stop('b', { label: 'Fri 1 May 2026' }),
			stop('c', { day: '2026-04-30' })
		]);
		expect(stopOf({ title: 'Valued · Thu 30 Apr 2026', note: '' }, time)).toBe(2);
		expect(stopOf({ title: 'Paid · Fri 1 May 2026', note: '' }, time)).toBeUndefined();
	});

	it('MA-501: a calendar’s leaf has the day’s month and number, and says if it is still to come', () => {
		expect(leafOf('Payout · Mon 2 Nov 2026')).toEqual({ month: 'Nov', day: '2', year: '2026' });
		expect([leafOf('Next: Thu 10 Dec'), leafOf('Balance on record')]).toEqual([
			{ month: 'Dec', day: '10', year: '' },
			undefined
		]);
		const ahead = (day: string, month: string, year: string) => isAhead({ day, month, year }, '2026-12-09');
		expect([ahead('10', 'Dec', ''), ahead('9', 'Dec', '2026'), ahead('1', 'Jan', '2027')]).toEqual([true, false, true]);
	});
});

describe('MA-501: rows and columns that are full', () => {
	it('MA-501: every row of every count adds up to a whole one, at each width', () => {
		for (let n = 1; n <= 14; n += 1)
			for (const k of [2, 4, 6]) {
				const all = Array.from({ length: n }, (_, i) => span(i, n, k));
				expect(
					all.reduce((a, b) => a + b, 0),
					`${String(n)} by ${String(k)}`
				).toBeCloseTo(60 * Math.ceil(n / k), 9);
			}
		expect(spans(0, 3)).toBe('--w:20;--d:20;--s:60');
	});

	it('MA-501: a record has only the columns it has something for', () => {
		const has = (...parts: (ColumnPart | 'account')[]) =>
			columnsOf(
				Object.fromEntries(
					[
						'account',
						'events',
						'ledger',
						'grown',
						'lead',
						'whatIf',
						'notes',
						'details',
						'rows',
						'inside',
						'returns'
					].map((p) => [p, parts.includes(p as ColumnPart)])
				) as Record<ColumnPart | 'account', boolean>
			);
		expect(has('events', 'whatIf', 'details', 'rows')).toEqual([['events'], ['whatIf'], ['details', 'rows']]);
		expect(has('events', 'details', 'rows')).toEqual([['events', 'rows'], ['details']]);
		expect(has('events', 'rows')).toEqual([['events'], ['rows']]);
		expect(has('account', 'inside', 'events', 'grown', 'rows')).toEqual([['inside'], ['grown', 'events'], ['rows']]);
	});
});

describe('MA-501: how it grew', () => {
	const point = (day: string) => ({
		day,
		label: `Wed 1 Jan ${day.slice(0, 4)}`,
		fig: gbp('1'),
		note: 'that day',
		y: 1
	});
	it('MA-501: lists every value the furthest range has, the newest first', () => {
		const ranges = [
			{ points: [point('2026-01-01'), point('2026-06-01')] },
			{ points: [point('2022-01-01'), point('2026-06-01')] },
			{ points: [], off: 'no value so old' },
			{ points: [point('2024-01-01')] }
		] as unknown as GrewSection['ranges'];
		expect(grownOf({ ranges }).map((p) => p.day)).toEqual(['2026-06-01', '2022-01-01']);
		expect(grownOf({ ranges: [] })).toEqual([]);
		expect(yearOf('Wed 1 Jan 2025')).toBe('2025');
	});

	it('MA-501: an account’s balances the same way', () => {
		const points = [
			{ day: 'a', label: 'A', balance: gbp('1') },
			{ day: 'b', label: 'B', balance: gbp('2') }
		] as unknown as Parameters<typeof balancesOf>[0]['points'];
		expect(balancesOf({ points })).toEqual([
			{ day: 'b', label: 'B', fig: gbp('2') },
			{ day: 'a', label: 'A', fig: gbp('1') }
		]);
	});

	it('MA-501: with amounts hidden what is inside an account has its names alone', () => {
		const rows = [{ name: 'World Index Fund', fig: gbp('4'), share: 0.68, shareText: '68%' }];
		const inside = { kind: 'inside', title: 'Inside', rows } as unknown as InsideSection;
		expect(bareOf(inside).rows).toEqual([{ name: 'World Index Fund', fig: gbp('4') }]);
	});
});
