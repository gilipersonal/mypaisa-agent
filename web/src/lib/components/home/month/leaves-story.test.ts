// MA-483: what a pressed payout says, for every case the api can send, and the card drawn with one open. The names and
// the figures are made up.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { homeSeam } from '#lib/api/wealth-api.ts';
import type { Payout, PayoutStory, Payouts } from '#lib/wealth/home.ts';
import { LeavesOpen } from './leaves-open.svelte.ts';
import type { LeavesEnv } from './leaves-motion.ts';
import { backOf, isSame, openSaid, openedBy, storyOf, whenSaid, type Opened } from './leaves-story.ts';
import { daysOf, type PayDay } from './leaves.ts';
import PayoutCase from './PayoutCase.svelte';

const gbp = (amount: number) => ({ amount: String(amount), currency: 'GBP' }) as const;
const FULL: PayoutStory = { rate: '6.6%', put: gbp(1200), earned: gbp(80), opened: '18 Mar 2026', gone: 0.77 };
const payout = (id: string, more: Partial<Payout> = {}): Payout => ({
	...{ id, name: `Lotus Bank ${id}`, href: `/assets/${id}`, whose: 'Akash', place: 'Lotus Bank', digits: `…${id}` },
	...{ day: '18 Mar 2027', on: '2027-03-18', days: 84, atMonth: 3, wait: 'in 12 weeks', what: '1 yr deposit' },
	...{ gets: gbp(1280), soFar: gbp(1280), story: FULL },
	...more
});
const dayOf = (...items: Payout[]): PayDay => {
	const [day] = daysOf(items);
	if (!day) throw new Error('none');
	return day;
};
const late = { day: 'Was due 12 Dec 2026', on: '2026-12-12', days: -12, wait: 'was due' };
const today = { day: '24 Dec 2026', on: '2026-12-24', days: 0, wait: 'today' };
const said = (day: PayDay, id?: string, paid = false) => {
	const { parts } = storyOf(day, id, paid);
	return parts.map((p) => p.terms.map((t) => `${t.sign ?? ''}${t.fig.amount} ${t.label}`).join(' '));
};

describe('MA-483 AC1: the other side of the leaf', () => {
	it('MA-483 AC1: the days left, one day, today, and a day gone by with no minus', () => {
		const back = (more: Partial<Payout> = {}) => Object.values(backOf(dayOf(payout('1', more)))).join('|');
		expect(back()).toBe('18 Mar|84|days');
		expect(back({ days: 1, on: '2026-12-25' })).toBe('25 Dec|1|day');
		expect(back(today)).toBe('24 Dec|Today|');
		expect(back(late)).toBe('12 Dec|12|days ago');
		expect(back({ ...late, days: -1 })).toBe('12 Dec|1|day ago');
	});

	it('MA-483 AC1: when it pays, in words', () => {
		const when = (more: Partial<Payout> = {}, paid = false) => whenSaid(dayOf(payout('1', more)), paid);
		expect(when()).toBe('Pays out on 18 Mar 2027, in 84 days');
		expect(when({}, true)).toBe('Paid out on 18 Mar 2027');
		expect(when(today)).toBe('Pays out today, 24 Dec 2026');
		expect(when({ days: 1, day: '25 Dec 2026' })).toBe('Pays out tomorrow, 25 Dec 2026');
		expect(when(late)).toBe('Was due 12 Dec 2026, 12 days ago');
		expect(when(late, true)).toBe('Paid out on 12 Dec 2026');
	});
});

describe('MA-483 AC2: the story', () => {
	it('MA-483 AC2: put in and earned make what it pays, and its time runs from the day it opened', () => {
		const day = dayOf(payout('1'));
		expect(storyOf(day, '1', false)).toMatchObject({
			lead: '1 yr deposit at 6.6%',
			time: { opened: '18 Mar 2026', to: '18 Mar 2027', label: 'pays out', gone: 0.77 }
		});
		expect(said(day, '1')).toEqual(['1200 put in +80 earned by then =1280 pays out']);
	});

	it('MA-483 AC2: paid, today and overdue each say so', () => {
		const paid = storyOf(dayOf(payout('1')), '1', true);
		expect([paid.lead, paid.time?.label]).toEqual(['1 yr deposit at 6.6% · Paid out on 18 Mar 2027', 'paid out']);
		expect(said(dayOf(payout('1')), '1', true)).toEqual(['1200 put in +80 earned =1280 paid out']);
		const due = storyOf(dayOf(payout('1', late)), '1', false);
		expect([due.lead, due.time?.label, due.time?.to]).toEqual([
			'1 yr deposit at 6.6% · Was due 12 Dec 2026, 12 days ago',
			'was due',
			'12 Dec 2026'
		]);
		expect(storyOf(dayOf(payout('1', today)), '1', false).lead).toContain('Pays out today');
		expect(said(dayOf(payout('1', today)), '1')).toEqual(['1200 put in +80 earned =1280 pays out']);
	});

	it('MA-483 AC2: a piece that is missing is not there, and what is there still reads', () => {
		const { put, earned, ...bare } = FULL;
		const only = (story: PayoutStory | undefined, more: Partial<Payout> = {}) => {
			const { story: _full, ...rest } = payout('1', more);
			return dayOf(story ? { ...rest, story } : rest);
		};
		expect(said(only({ ...bare, put: put ?? gbp(0) }), '1')).toEqual(['1200 put in 1280 pays out']);
		expect(said(only({ ...bare, earned: earned ?? gbp(0) }), '1')).toEqual(['80 earned by then 1280 pays out']);
		// with nothing to say, the day and the days left still are
		const none = { lead: 'Pays out on 18 Mar 2027, in 84 days', parts: [], time: undefined };
		expect(storyOf(only(undefined), '1', false)).toEqual(none);
		expect(storyOf(only({}), '1', false)).toEqual(none);
		expect(storyOf(only({ gone: 0.5 }), '1', false)).toEqual(none);
		expect(storyOf(only({ rate: '5%' }), '1', false).lead).toContain('1 yr deposit at 5%');
		const { what: _what, ...unnamed } = payout('1', { story: { rate: '5%' } });
		expect(storyOf(dayOf(unnamed), '1', false).lead).toContain('At 5%');
		// no place for today: the ends stay, and there is no line
		expect(storyOf(only({ opened: '18 Mar 2026' }), '1', false).time).toMatchObject({ gone: undefined });
		expect(storyOf(only({ ...FULL, gone: 1.2 }), '1', false).time?.gone).toBe(1);
	});

	it('MA-483 AC2: the api’s own words stand in place of the sum', () => {
		const says = 'What was put in is not on record.';
		const { put: _put, earned: _earned, ...bare } = FULL;
		const [part] = storyOf(dayOf(payout('1', { story: { ...bare, says } })), '1', false).parts;
		expect(part).toMatchObject({ says, terms: [] });
		// one that pays back less has what was put in beside what it pays, and no gain
		const less = { ...bare, put: gbp(1300), says: 'It pays back less than was put in.' };
		expect(said(dayOf(payout('1', { story: less })), '1')).toEqual(['1300 put in 1280 pays out']);
	});

	it('MA-483 AC3: a day’s payouts are one sum when the api adds them up, and the two are one thing', () => {
		const other = { gets: gbp(500), soFar: gbp(1780), story: { ...FULL, put: gbp(470), earned: gbp(30) } };
		const both = { on: '2027-03-18', gets: gbp(1780), story: { ...FULL, put: gbp(1670), earned: gbp(110) } };
		const sum = (second: Partial<Payout>, id?: string) => {
			const story = storyOf(dayOf(payout('1'), payout('2', second)), id, false, both);
			return story.parts.map((p) => p.terms.map((t) => `${t.sign ?? ''}${t.fig.amount}`).join(' '));
		};
		expect(sum(other)).toEqual(['1670 +110 =1780']);
		expect(sum(other, '2'), 'one of them alone is that one alone').toEqual(['470 +30 =500']);
		const unlike = { ...other, story: { ...other.story, rate: '7%' } };
		expect(sum(unlike), 'two rates keep a line each').toEqual(['1200 +80 =1280', '470 +30 =500']);
	});

	it('MA-483 AC3: with no sum from the api a day’s payouts each keep their own line', () => {
		const other = { gets: gbp(500), soFar: gbp(1780), story: { ...FULL, put: gbp(470), earned: gbp(30) } };
		const day = dayOf(payout('1'), payout('2', other));
		const both = storyOf(day, undefined, false);
		expect(both.lead).toBe('Both: 1 yr deposit at 6.6%');
		expect(both.parts.map((p) => [p.name, p.about, p.time])).toEqual([
			['Lotus Bank …1', undefined, undefined],
			['Lotus Bank …2', undefined, undefined]
		]);
		expect(both.time?.opened).toBe('18 Mar 2026');
		expect(said(day).join()).not.toContain('1780');
		expect(storyOf(dayOf(...['1', '2', '3'].map((x) => payout(x))), undefined, false).lead).toMatch(/^All 3: /);
		// one of them alone is that one alone
		expect(said(day, '2')).toEqual(['470 put in +30 earned by then =500 pays out']);
		const apart = storyOf(
			dayOf(payout('1'), payout('2', { story: { rate: '5%', opened: '1 May 2025', gone: 0.9 } })),
			undefined,
			false
		);
		expect(apart.lead).toBe('Pays out on 18 Mar 2027, in 84 days');
		expect(apart.parts.map((p) => [p.about, p.time?.opened])).toEqual([
			['1 yr deposit at 6.6%', '18 Mar 2026'],
			['1 yr deposit at 5%', '1 May 2025']
		]);
	});

	it('MA-483 AC1: a leaf opens its one payout, or its day; what is said has no amount in it', () => {
		const [one, two] = [dayOf(payout('1')), dayOf(payout('1'), payout('2'))];
		expect([openedBy(one), openedBy(two)]).toEqual([
			{ on: '2027-03-18', id: '1' },
			{ on: '2027-03-18', id: undefined }
		]);
		expect(isSame(openedBy(one), { on: '2027-03-18', id: '1' })).toBe(true);
		expect([isSame(openedBy(one), openedBy(two)), isSame(undefined, undefined)]).toEqual([false, false]);
		expect(openSaid(one, '1', false)).toBe('Lotus Bank …1. Pays out on 18 Mar 2027, in 84 days.');
		expect(openSaid(two, undefined, true)).toBe('2 payouts. Paid out on 18 Mar 2027.');
	});
});

const GOLDEN = fileURLToPath(new URL('../../../../../../backend/tests/golden/home-page/board.json', import.meta.url));
const board = homeSeam(JSON.parse(readFileSync(GOLDEN, 'utf8')) as components['schemas']['Home']).page;
const still: LeavesEnv = {
	...{ reduced: () => true, curtained: () => false, frame: () => 0, cancel: () => undefined, spring: () => 'ease' },
	...{ onLift: () => () => undefined, seen: () => () => undefined, later: () => () => undefined }
};
const nothing = {
	...{ querySelector: () => null, closest: () => null, focus: () => undefined, parentElement: null },
	getBoundingClientRect: () => ({ top: 0 })
} as unknown as HTMLElement;

describe('MA-483: the card with a payout open', () => {
	const pay: Payouts = {
		items: [
			payout('1', { share: 0.6 }),
			payout('2', { share: 0.3 }),
			payout('3', { share: 0.1, on: '2027-06-03', day: '3 Jun 2027', days: 161, atMonth: 6 })
		],
		total: gbp(3840),
		more: 0
	};
	const draw = (what: Opened | undefined, { month = 0, hidden = false, payouts = pay } = {}) => {
		if (!board) throw new Error('no page');
		const opening = new LeavesOpen(still);
		if (what) opening.toggle(nothing, what, month, nothing, '');
		return render(PayoutCase, { props: { page: board, payouts, opening, month, hidden } }).body;
	};
	const count = (html: string, what: string) => html.split(what).length - 1;

	it('MA-483 AC1: at rest every row and leaf is a button that is closed, and there is no story', () => {
		const html = draw(undefined);
		expect([count(html, 'aria-expanded="false"'), count(html, 'aria-expanded="true"')]).toEqual([5, 0]);
		expect(html).not.toMatch(/hm-story|hm-other|hm-lit|aria-controls/);
	});

	it('MA-483 AC1: one open is the only one, with its leaf turned, its strip lit and its two ways on', () => {
		const html = draw({ on: '2027-06-03', id: '3' });
		// its row and its leaf, which has that one payout alone
		expect([count(html, 'aria-expanded="true"'), count(html, 'hm-story')]).toEqual([2, 1]);
		expect([count(html, 'hm-turned'), count(html, 'hm-other'), count(html, 'hm-lit')]).toEqual([1, 1, 1]);
		expect(html).toContain('href="/assets/3"');
		expect(html).toContain(`See Home in ${board?.months[6]?.label ?? '?'}`);
		const [, id] = /aria-controls="([^"]+)"/.exec(html) ?? [];
		expect(html).toContain(`id="${id ?? '?'}"`);
	});

	it('MA-483 AC3: a leaf two share opens both, and lights both', () => {
		const html = draw({ on: '2027-03-18', id: undefined });
		expect([count(html, 'aria-expanded="true"'), count(html, 'hm-lit'), count(html, 'hm-which')]).toEqual([1, 2, 2]);
		expect(html).toContain('Open Deposits');
	});

	it('MA-483 AC4: with amounts hidden there is no amount and nothing lit, and its time is still there', () => {
		const html = draw({ on: '2027-03-18', id: '1' }, { hidden: true });
		expect(html).not.toMatch(/£\s?\d/);
		expect(html).not.toContain('hm-lit');
		expect(html).toContain('--gone: 0.77');
	});

	it('MA-483 AC2: one already paid keeps its tick, says so, and does not offer the month shown', () => {
		const html = draw({ on: '2027-06-03', id: '3' }, { month: 6 });
		expect(html).toContain('Paid out on 3 Jun 2027');
		expect(html).not.toMatch(/hm-turned|hm-other|See Home in|hm-lit/);
	});

	it('MA-483 AC2: with no month on the line there is no way to it, and a sum assured is a record', () => {
		const { atMonth: _month, ...far } = payout('9', { note: 'sum assured' });
		const html = draw({ on: far.on, id: '9' }, { payouts: { items: [far], total: gbp(1), more: 0 } });
		expect(html).toContain('Open this record');
		expect(html).not.toContain('See Home in');
	});
});
