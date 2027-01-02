// MA-502: what Assets and Debts hand the search, from a made-up household and from what the backend writes.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { memberKeys } from '#lib/api/queries.ts';
import { appSession } from '#lib/auth/session.ts';
import type { DebtsDrawn } from '#lib/wealth/debt-drawn.ts';
import { dated, endless, only, WHOLE } from '../debts/page/cases.ts';
import { hidePage } from '../debts/hide.ts';
import { pageOf } from '../records/isles/made-up.ts';
import { assetsSource, thisYear } from './assets.ts';
import { debtsSource } from './debts.ts';
import { ISLES, source } from './made-up.ts';
import { answer, indexOf, tally } from './match.ts';
import type { FindMark, FindSource } from './types.ts';
import { placeOf } from './words.ts';

const of = (id: string, from = source()) => from.records.find((r) => r.id === id);

describe('MA-502: Assets', () => {
	it('MA-502: a record is named without who holds it, or whose it is, which its second line says', () => {
		expect([of('fd1')?.name, of('fd1')?.held]).toEqual(['Fixed Deposit 5 yrs', 'Lotus Bank']);
		expect([of('pot')?.name, of('pot')?.held]).toEqual(['Savings', undefined]);
		expect(of('home')?.name).toBe('Home, Elm Street');
	});

	it('MA-502: its amount is in the page’s currency', () => {
		expect(of('fd1')?.fig).toEqual({ amount: '11000', currency: 'GBP' });
	});

	it('MA-502: when it ends is said as it is known: a month, a year, or a day gone by', () => {
		expect(of('fd1')?.end).toEqual({ year: '2028', month: 3, on: '2028-04-09', say: 'Matures Apr 2028' });
		expect(of('lake')?.end).toEqual({ year: '2028', on: '2028-12', say: 'Handover 2028' });
		expect(of('old')?.end?.say).toBe('Matured Oct 2026');
		expect(of('home')?.end).toBeUndefined();
	});

	it('MA-502: two facts stand on its card', () => {
		const facts = (id: string) => of(id)?.facts.map((f) => `${f.label}: ${f.text ?? ''}`);
		expect(facts('fd1')).toEqual(['Whose: Mani, India', 'Matures: Apr 2028']);
		expect(facts('work')).toEqual(['Whose: Akash, UK', 'Locked: until 57']);
		expect(facts('home')).toEqual(['Whose: Joint, UK', 'To sell: Slow']);
		expect(facts('isa')).toEqual(['Whose: Akash, UK', 'Can be sold: Any day']);
		expect(facts('pot')).toEqual(['Whose: Akash, UK', 'Can be used: Now']);
	});

	it('MA-502: a home being built is that, whatever it will be', () => {
		expect([of('lake')?.sub, of('lake')?.pic.what]).toEqual(['building', 'building']);
	});

	it('MA-502: a gain is not in a picture while amounts are hidden', () => {
		const kinds = ISLES.kinds.map((k) => ({ ...k, things: k.things.map((t) => ({ ...t, up: 0.4 })) }));
		const isles = { ...ISLES, kinds };
		expect(of('home', source({ isles }))?.pic.look.up).toBe(0.4);
		expect(of('home', source({ isles, hidden: true }))?.pic.look).not.toHaveProperty('up');
		expect(of('home', source({ isles: { ...isles, even: true } }))?.pic.look).not.toHaveProperty('up');
	});

	it('MA-502: with less said of them the records are still found, and nothing is made up', () => {
		const plain = assetsSource(pageOf(), { hidden: false, year: 2026 });
		expect(plain.subs).toEqual([]);
		expect(plain.records.every((r) => r.held === undefined && r.pic.what.length > 0)).toBe(true);
		expect(answer(indexOf(plain), { text: 'deposit', marks: [], sort: 'big' }, false).whole?.id).toBe('deposits');
		const [first] = ISLES.kinds;
		const bare = (first?.things ?? []).map(({ tags: _tags, ...t }) => ({ ...t, who: [], where: 'FR' }));
		const isles = { ...ISLES, kinds: first ? [{ ...first, things: bare }] : [] };
		const home = of('home', source({ isles }));
		expect([home?.whose, home?.where, home?.state, home?.tags]).toEqual(['', 'FR', '', []]);
		expect(home?.facts).toEqual([{ label: 'Whose', text: 'Not on record, FR' }]);
		// a member the page does not name is called by what it has
		const odd = bare.map((t) => ({ ...t, who: ['zed'] }));
		const isle = first ? [{ ...first, things: odd }] : [];
		expect(of('home', source({ isles: { ...ISLES, kinds: isle } }))?.whose).toBe('zed');
		const soon = odd.map((t) => ({ ...t, tags: { nature: 'movable' as const, liquidity: 'locked_in' as const } }));
		const locked = of('home', source({ isles: { ...ISLES, kinds: first ? [{ ...first, things: soon }] : [] } }));
		expect([locked?.state, locked?.facts[1]?.text]).toEqual(['Locked, no date on record', 'No date on record']);
	});

	it('MA-502: a country is as its records’ lines name it', () => {
		expect([placeOf('GB').name, placeOf('IN').name, placeOf(undefined).name]).toEqual(['UK', 'India', '']);
	});
});

/** The words of `What`, as `web/src/lib/wealth/what.ts` has them. */
const WORDS = (() => {
	const file = readFileSync(new URL('../../wealth/what.ts', import.meta.url), 'utf8');
	return [...file.slice(0, file.indexOf('WhatForm')).matchAll(/'([a-z_]+)'/g)].map(([, w]) => w ?? '');
})();
const inWords = (ids: readonly string[]) => ids.toSorted((a, b) => WORDS.indexOf(a) - WORDS.indexOf(b));

describe('MA-502: the order tells nothing while amounts are hidden', () => {
	it('MA-502: on each island the finer types come in the order of What, whichever is worth more', () => {
		const kinds = ISLES.kinds.map((k) => ({
			...k,
			things: k.things.toReversed(),
			...(k.types && { types: k.types.toReversed() })
		}));
		const { subs, types } = source({ isles: { ...ISLES, kinds }, hidden: true });
		for (const { id } of types) {
			const mine = subs.filter((s) => s.of === id).map((s) => s.id);
			expect(mine.every((w) => WORDS.includes(w))).toBe(true);
			expect(mine).toEqual(inWords(mine));
		}
	});

	it('MA-502: the debts’ types come in it too, each drawn the same whichever is the largest', () => {
		const turned = { ...WHOLE, drawn: { ...WHOLE.drawn, debts: WHOLE.drawn.debts.toReversed() } };
		const [one, other] = [WHOLE, turned].map((page) => debtsSource(page, { hidden: true }).types);
		const ids = one?.map((t) => t.id) ?? [];
		expect(ids.length).toBeGreaterThan(3);
		expect(ids).toEqual(inWords(ids));
		const drawn = (types = one) => types?.map(({ id, pic }) => [id, pic.what, pic.debt?.where, pic.debt?.form]);
		expect(drawn(other)).toEqual(drawn());
	});

	it('MA-502: as many of two banks, members or places go by name', () => {
		const there = source();
		const back = { ...there, records: there.records.toReversed() };
		const said = (s: FindSource) => s.facets.map((f) => tally(indexOf(s), f, s.records).map((v) => v.id));
		expect(said(back)).toEqual(said(there));
	});
});

describe('MA-502: Debts', () => {
	const debts = debtsSource(WHOLE, { hidden: false });
	const index = indexOf(debts);
	const ids = (text: string) => answer(index, { text, marks: [], sort: 'big' }, false).rows.map((r) => r.record.id);

	it('MA-502: a loan is called as the picture calls it, and found by all of its words', () => {
		expect(of('home_loan_1', debts)?.name).toBe('Park Road');
		expect(ids('lake view')).toEqual(['home_loan_2']);
		expect(ids('pre-emi')).toEqual(['home_loan_2']);
		expect(ids('car')).toEqual(expect.arrayContaining(['car_loan_1', 'car']));
		expect(ids('car loans')).toEqual(['car_loan_1', 'car']);
		expect(ids('house')).toEqual(expect.arrayContaining(['mortgage', 'home_loan_1']));
	});

	it('MA-502: when it ends, a planned payoff apart from a last payment', () => {
		expect(of('mortgage', debts)?.end?.say).toMatch(/^Ends [A-Z][a-z]{2} 20\d\d$/);
		const paid = debts.records.find((r) => r.end?.say.startsWith('To be paid off'));
		expect(paid?.facts[1]?.label).toBe('Planned payoff');
		expect(ids('mortgage')).toEqual(['mortgage']);
	});

	it('MA-502 R1-f701: an end that is not the one its record has is said as the page says it, and found by both', () => {
		const cases = JSON.parse(
			readFileSync(new URL('../../../../../backend/tests/golden/debt-drawn/world.cases.json', import.meta.url), 'utf8')
		) as { drawn: DebtsDrawn };
		const from = debtsSource({ ...WHOLE, drawn: cases.drawn }, { hidden: false });
		const all = indexOf(from);
		const ask = (text: string) => answer(all, { text, marks: [], sort: 'big' }, false).rows;
		const why = (text: string, id: string) => ask(text).find((r) => r.record.id === id)?.why;
		const ends = (id: string) => of(id, from)?.facts[1];

		// its planned day has gone by: it is taken as cleared, and never still to come
		expect(of('payoff_gone', from)?.end).toEqual({
			year: '2027',
			month: 0,
			on: '2027-01',
			say: 'Taken as cleared in Jan 2027'
		});
		expect(ends('payoff_gone')).toEqual({
			label: 'Ends',
			text: 'Jan 2027, taken as cleared; planned for Oct 2026'
		});
		expect(why('2027', 'payoff_gone')).toBe('Taken as cleared in Jan 2027');
		expect(why('october 2026', 'payoff_gone') ?? why('oct 2026', 'payoff_gone')).toBe('Planned for Oct 2026');

		// an end date with no payment to lead to it is a date all the same
		const alone = of('date_alone', from);
		expect(alone?.end).toEqual({ year: '2027', month: 4, on: '2027-05', say: 'End date May 2027' });
		expect([alone?.state, alone?.tags]).toEqual(['', []]);
		expect(ends('date_alone')).toEqual({ label: 'Ends', text: 'May 2027, its end date on record' });
		for (const text of ['2027', 'may', 'friend may 2027'])
			expect(why(text, 'date_alone'), text).toBe('End date May 2027');
		expect(ask('no end date').map((r) => r.record.id)).not.toContain('date_alone');

		// and one with neither has none
		expect([of('nothing_known', from)?.end, of('nothing_known', from)?.state]).toEqual([
			undefined, 'No end date on record'
		]); // prettier-ignore
	});

	it('MA-502 R1-f701: where the payments make another month than the record’s, both are said', () => {
		const other = debtsSource(
			only(
				(d) => d.end.how === 'payments',
				(d) => ({ ...d, end: { ...d.end, recorded: 'May 2029' } })
			),
			{ hidden: false }
		).records[0];
		expect(other?.end?.say).toMatch(/^Ends [A-Z][a-z]{2} 20\d\d$/);
		expect(other?.planned).toEqual({ words: 'May 2029', say: 'Its record says May 2029' });
		expect(other?.facts[1]?.text).toMatch(/, its record says May 2029$/);
	});

	it('MA-502: a card with nothing owed says so; one whose balance is hidden, or owed, is only a card', () => {
		const card = (amount: string) =>
			only(
				() => true,
				(d) => (d.kind === 'credit_card' ? { ...d, now: { ...d.now, amount } } : d)
			);
		const state = (amount: string, hidden = false) =>
			debtsSource(card(amount), { hidden }).records.find((r) => r.type === 'credit_card')?.state;
		expect(state('0')).toBe('Nothing owed');
		// one in credit owes nothing either
		expect(state('-35')).toBe('Nothing owed');
		expect(state('0.00', true)).toBe('A card has no end date');
		expect(state('120')).toBe('A card has no end date');
	});

	it.each([
		// a card never billed and one cleared on a day; then cards billed for nothing and for something, and loans paid off
		{ name: 'world.cards.json', clear: ['cleared_on_a_day', 'credit', 'no_statement'] },
		{ name: 'world.hard.json', clear: ['for_nothing', 'no_day', 'nothing_alone', 'paid_readings', 'today_clear'] },
		{ name: 'world.cases.json', clear: ['nothing_left'] }
	])(
		'MA-502 R2-f701: what owes nothing is never called paid, for the page cannot know it: $name',
		({ name, clear }) => {
			const url = new URL(`../../../../../backend/tests/golden/debt-drawn/${name}`, import.meta.url);
			const { drawn } = JSON.parse(readFileSync(url, 'utf8')) as { drawn: DebtsDrawn };
			const from = debtsSource({ ...WHOLE, drawn }, { hidden: false });
			const all = indexOf(from);
			const ask = (text: string, marks: FindMark[] = []) =>
				answer(all, { text, marks, sort: 'big' }, false).rows.map((r) => [r.record.id, r.why]);
			const said = clear.map((id) => [id, 'Nothing owed']);

			for (const id of clear) {
				const record = of(id, from);
				expect([record?.state, record?.facts[1]], id).toEqual([
				'Nothing owed', { label: 'Today', text: 'Nothing owed' }
			]); // prettier-ignore
			}
			for (const { state, facts, tags } of from.records)
				expect([state, ...facts.map((f) => f.text), ...tags.map((t) => t.say)].join()).not.toMatch(/\bpaid\b(?! off)/i);

			// the choice on the wall has its own words, and holds these alone
			const tag = from.facets.find((f) => f.id === 'tag') ?? expect.fail();
			const chip = tally(all, tag, from.records).find((v) => v.id === 'clear');
			expect([chip?.label, chip?.count]).toEqual(['Nothing owed', clear.length]);
			expect(
				ask('', [{ f: 'tag', v: 'clear' }])
					.map(([id]) => id)
					.toSorted()
			).toEqual(clear);

			// what a person would type finds them still, and each says what is known of it
			for (const text of ['nothing owed', 'paid in full', 'paid off', 'cleared', 'clear'])
				expect(
					ask(text)
						.filter(([id]) => clear.includes(id ?? ''))
						.toSorted(),
					text
				).toEqual(said);
			// and "owed" alone does not ask for what is not
			for (const text of ['owed', 'owe']) expect(ask(text), text).toEqual([]);
		}
	);

	it('MA-502: one with no end date on record says so, and nothing of a payment it does not have', () => {
		const open = debtsSource(
			only(() => true, endless),
			{ hidden: false }
		).records[0];
		expect([open?.state, open?.end, open?.facts[1]?.text]).toEqual([
			'No end date on record', undefined, 'No end date on record'
		]); // prettier-ignore
		expect(
			debtsSource(
				only(() => true, dated),
				{ hidden: false }
			).records[0]?.facts
		).toHaveLength(2);
	});

	it('MA-502: with amounts hidden nothing that says one is left, and the types keep their order', () => {
		const page = { ...WHOLE, drawn: hidePage(WHOLE.drawn) };
		const hid = debtsSource(page, { hidden: true });
		expect(hid.records.every((r) => r.fig.amount === '0')).toBe(true);
		expect(hid.types.map((t) => t.id)).toEqual(debts.types.map((t) => t.id));
	});

	it('MA-504 R1-a5: a loan’s picture is as far on as it is repaid, and with amounts hidden it says nothing of it', () => {
		const repaid = { share: 0.35, text: '35% repaid' };
		const page = { ...WHOLE, groups: WHOLE.groups.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...r, repaid })) })) };
		const full = (hidden: boolean) => {
			const { records, types } = debtsSource(page, { hidden });
			const fills = (what: string) => what === 'personal_loan' || what === 'bnpl';
			return [
				records.filter((r) => fills(r.type)).map((r) => r.pic),
				types.filter((t) => fills(t.id)).map((t) => t.pic)
			].map((pics) => new Set(pics.flatMap(({ look, debt }) => [look.full, debt?.repaid])));
		};
		expect(full(false)).toEqual([new Set([0.35]), new Set([0.35])]);
		expect(full(true)).toEqual([new Set([undefined]), new Set([undefined])]);
	});

	it('MA-502: every debt the backend writes is found by its own name, and under each of its owners', () => {
		const file = (name: string) => {
			const url = new URL(`../../../../../backend/tests/golden/debt-drawn/${name}`, import.meta.url);
			return JSON.parse(readFileSync(url, 'utf8')) as { drawn: DebtsDrawn };
		};
		for (const name of [
			'debts.akash.household.GBP.json',
			'debts.akash.household.INR.json',
			'debts.akash.mashu.GBP.json',
			'world.many.json',
			'world.cases.json'
		]) {
			const from = debtsSource({ ...WHOLE, drawn: file(name).drawn }, { hidden: false });
			const all = indexOf(from);
			for (const r of from.records) {
				const found = answer(all, { text: r.name, marks: [], sort: 'big' }, false).rows.map((x) => x.record.id);
				expect(found, `${name} ${r.id}`).toContain(r.id);
				for (const v of r.who)
					expect(
						answer(all, { text: '', marks: [{ f: 'who', v }], sort: 'big' }, false).rows.map((x) => x.record)
					).toContain(r);
			}
			// a type's figure is the api's, or none
			expect(from.types.reduce((n, t) => n + t.count, 0)).toBe(from.records.length);
		}
	});
});

describe('MA-502: the year it is', () => {
	it('MA-502 QA-s10: is the household’s own where its document says the day, and London’s where it does not', () => {
		const later = new Date('2027-01-02T09:00:00Z');
		expect(thisYear({ ...ISLES, today: '2026-12-02' }, later)).toBe(2026);
		expect(thisYear(ISLES, later)).toBe(2027);
		// in London it is the new year already, whatever this device's clock calls it
		expect(thisYear(ISLES, new Date('2026-12-31T23:59:00Z'))).toBe(2026);
	});
});

describe('MA-502: who a record is of, in one person’s view', () => {
	const PEOPLE = { akash: 'Akash', mashu: 'Mashu', mani: 'Mani' } as const;
	beforeEach(() => {
		const members = Object.entries(PEOPLE).map(([id, name]) => ({ id, name, role: 'member' }));
		appSession().queries.setQueryData(memberKeys.all, { me: 'akash', members });
	});
	afterEach(() => {
		appSession().queries.clear();
	});

	for (const [me, name] of Object.entries(PEOPLE)) {
		it(`MA-502 QA2-s3: ${name}’s own view of Assets names them as the household does`, () => {
			const kinds = ISLES.kinds.map((k) => ({ ...k, things: k.things.filter((t) => t.who.includes(me)) }));
			const from = source({ isles: { ...ISLES, kinds, members: [] } });
			expect(from.records.length).toBeGreaterThan(0);
			for (const r of from.records) expect(Object.values(PEOPLE), r.id).toEqual(expect.arrayContaining([...r.who]));
			expect(from.records.filter((r) => r.whose !== 'Joint').every((r) => r.whose === name)).toBe(true);
			expect(from.facets.find((f) => f.id === 'who')?.values?.map((v) => v.label)).toEqual(['Akash', 'Mashu', 'Mani']);
		});

		it(`MA-502 QA2-s3: ${name}’s own view of Debts names them as the household does`, () => {
			appSession().queries.setQueryData(memberKeys.all, {
				me: 'akash',
				members: Object.entries(PEOPLE).map(([id, name]) => ({ id, name: `${name} Rao`, role: 'member' }))
			});
			const owed = only(
				() => true,
				(d) => ({ ...d, owners: ['akash', 'mashu', 'mani'], who: 'Joint' })
			);
			const { chart: _chart, ...summary } = owed.summary;
			const from = debtsSource({ ...owed, summary }, { hidden: false });
			expect(from.records.every((r) => r.who.includes(`${PEOPLE[me as keyof typeof PEOPLE]} Rao`))).toBe(true);
		});
	}
});
