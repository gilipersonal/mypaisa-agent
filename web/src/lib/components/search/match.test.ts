// MA-502: what answers a question, on a made-up household known by heart.
import { describe, expect, it } from 'vitest';
import { answer, indexOf, labelOf, narrowing, sorts, tally, type Asked } from './match.ts';
import { ISLES, manyOf, source } from './made-up.ts';
import type { FindMark, FindSource, Sort } from './types.ts';
import { ASKS, ASSET_TYPES, DEBT_TYPES, KINDS, MONTHS, ON_ASSETS, ON_DEBTS, SOON } from './words.ts';
import { debtsSource } from './debts.ts';
import { only, WHOLE } from '../debts/page/cases.ts';

const index = indexOf(source());
const ask = (text: string, marks: FindMark[] = [], sort: Sort = 'big'): Asked => ({ text, marks, sort });
const say = (text: string, marks: FindMark[] = [], o: { hidden?: boolean; sort?: Sort } = {}) =>
	answer(index, ask(text, marks, o.sort), o.hidden ?? false);
const ids = (text: string, marks: FindMark[] = [], o = {}) => say(text, marks, o).rows.map((r) => r.record.id);
const types = (text: string) => say(text).types.map((t) => t.type.id);

describe('MA-502: what is found', () => {
	it('MA-502: nothing typed is the wall, and so are blanks', () => {
		expect(say('').mode).toBe('wall');
		expect(say('   ').mode).toBe('wall');
	});

	it('MA-502: fd is the fixed deposits, whole, the largest first', () => {
		const a = say('fd');
		expect([a.mode, a.whole?.id, a.rows.map((r) => r.record.id)]).toEqual(['type', 'fixed_deposit', ['fd1', 'fd2']]);
		// the savers are deposits for a fixed term too
		expect(types('term deposits')).toEqual(['fixed_deposit']);
	});

	it('MA-502: a word for a kind is the kind, not each finer type that has the word in its name', () => {
		expect(types('deposit')).toEqual(['deposits']);
		expect(say('deposits').whole?.id).toBe('deposits');
		expect(types('pension')).toEqual(['pensions']);
	});

	it('MA-502: 2027 is what ends in it, and says when', () => {
		expect(say('2027').rows.map((r) => [r.record.id, r.why])).toEqual([
			['saver', 'Matures Sep 2027'],
			['fd2', 'Matures Mar 2027']
		]);
		expect(ids('next year')).toEqual(['saver', 'fd2']);
		expect(ids('march 2027')).toEqual(['fd2']);
		expect(ids('handover 2028')).toEqual(['lake']);
		expect(ids('2028')).toEqual(['lake', 'fd1']);
	});

	it('MA-502: a slip finds what was meant, and says what that was', () => {
		const a = say('pention');
		expect([a.whole?.id, a.took]).toEqual(['pensions', 'pension']);
		expect(say('pension').took).toBeUndefined();
	});

	it('MA-502: every word has to be found, wherever it stands', () => {
		expect(ids('lotus 2028')).toEqual(['fd1']);
		expect(ids('mashu fund')).toEqual(['growth']);
		expect(ids('lotus mashu')).toEqual([]);
		expect(ids('flats in india')).toEqual(['hill', 'lake']);
	});

	it('MA-502: fund is the funds, and the PPF only beside a word of its own', () => {
		expect(ids('fund')).toEqual(['world', 'growth']);
		expect(types('fund')).toEqual(['mutual_fund', 'oeic']);
		expect(ids('provident fund')).toEqual(['ppf']);
	});

	it('MA-502: one record of three members is found under each of them', () => {
		for (const name of ['akash', 'mashu', 'mani']) expect(ids(name)).toContain('hill');
		for (const v of ['Akash', 'Mashu', 'Mani']) expect(ids('', [{ f: 'who', v }])).toContain('hill');
		expect(ids('joint')).toEqual(['home', 'hill']);
	});

	it('MA-502: a name that begins as it was typed comes before a larger one', () => {
		expect(ids('sa')).toEqual(['saver', 'pot', 'current', 'old']);
		// a word with a slip in it begins a name too
		expect(ids('silvar')).toEqual(['silver']);
	});

	it('MA-502: a word no record has, which names types together, offers their records', () => {
		const a = say('real estate house');
		expect(a.rows.map((r) => r.record.id)).toEqual(['home', 'hill', 'lake']);
	});

	it('MA-502: why a record was found is said where its own lines do not show it', () => {
		const a = say('locked');
		expect(a.rows.find((r) => r.record.id === 'work')?.why).toBe('Locked until 57');
		expect(a.rows.find((r) => r.record.id === 'nps')?.why).toBe('Locked, no date on record');
		expect(say('elm').rows[0]?.why).toBe('');
		// under its own type's card it need not say that it is one
		expect(say('mutual').rows[0]?.why).toBe('Mutual fund');
		expect(say('', [{ f: 'sub', v: 'fixed_deposit' }]).rows.every((r) => r.why === '')).toBe(true);
		expect(say('stock').rows.map((r) => [r.record.id, r.why])).toEqual([['isa', '']]);
	});

	it('MA-502 R1-f708: each answer says why it is there, and the words drawn on a record find it', () => {
		const on = indexOf(debtsSource(WHOLE, { hidden: false }));
		const plans = answer(on, ask('klarna'), false).rows;
		expect(plans.map((r) => r.why)).toEqual(plans.map(() => 'Buy now, pay later'));
		expect(plans.length).toBeGreaterThan(0);
		expect(say('matured').rows.map((r) => [r.record.id, r.why])).toEqual([['old', 'Matured Oct 2026']]);
		expect(ids('handover')).toEqual(['lake']);
		expect(ids('slow to sell')).toEqual(['home', 'hill', 'lake']);
		expect(say('until 57').rows.map((r) => [r.record.id, r.why])).toEqual([['work', 'Locked until 57']]);
	});

	it('MA-502: in 200 records it is still the whole type, and every one of them', () => {
		const many = indexOf(manyOf(200));
		const a = answer(many, ask('lotus'), false);
		expect(many.rows).toHaveLength(200);
		expect(a.rows.length).toBeGreaterThan(70);
		expect(new Set(a.rows.map((r) => r.record.id)).size).toBe(a.rows.length);
		// the api's figure is of its own count, so none is said of another
		expect(many.source.subs.find((s) => s.id === 'fixed_deposit')?.fig).toBeUndefined();
	});
});

describe('MA-502: the order', () => {
	it('MA-502: with amounts hidden it is by name, and says nothing of size', () => {
		expect(ids('', [{ f: 'type', v: 'investments' }])).toEqual(['isa', 'world', 'growth', 'silver']);
		expect(ids('', [{ f: 'type', v: 'investments' }], { hidden: true })).toEqual(['growth', 'silver', 'isa', 'world']);
		expect(sorts(say('', [{ f: 'type', v: 'investments' }]), true)).toEqual([]);
		expect(sorts(say('', [{ f: 'type', v: 'deposits' }]), true)).toEqual(['soon', 'name']);
	});

	it('MA-502: soonest puts what has no end last, and by name or size where two are equal', () => {
		const all: FindMark[] = [{ f: 'type', v: 'deposits' }];
		expect(ids('', all, { sort: 'soon' })).toEqual(['old', 'fd2', 'saver', 'fd1', 'ppf']);
		expect(ids('', all, { sort: 'name' })).toEqual(['fd2', 'fd1', 'old', 'ppf', 'saver']);
		expect(ids('', [{ f: 'type', v: 'property' }], { sort: 'soon' })).toEqual(['lake', 'home', 'hill']);
		expect(ids('', [{ f: 'type', v: 'property' }], { sort: 'soon', hidden: true })).toEqual(['lake', 'hill', 'home']);
		expect(sorts(say('', all), false)).toEqual(['big', 'soon', 'name']);
		expect(sorts(say('lotus'), false)).toEqual([]);
	});

	it('MA-502: a year chosen on the wall is in the order of its days', () => {
		expect(say('', [{ f: 'year', v: '2027' }]).rows.map((r) => [r.record.id, r.why])).toEqual([
			['fd2', 'Matures Mar 2027'],
			['saver', 'Matures Sep 2027']
		]);
	});
});

describe('MA-502: a word spelt right is what it says', () => {
	const debts = (cards = true) =>
		indexOf(
			debtsSource(
				only((d) => cards || d.kind !== 'credit_card'),
				{ hidden: false }
			)
		);
	const asked = (on: typeof index, text: string) => answer(on, ask(text), false);

	it('MA-502 R1-f702 QA-s8: gold, plot, land, debt, cash and card lead where they should, and to no other word’s records', () => {
		for (const [text, kind] of [
			['gold', 'investments'],
			['plot', 'property'],
			['land', 'property']
		] as const) {
			const a = asked(index, text);
			expect([a.mode, a.took, a.nothing?.close?.id], text).toEqual(['none', undefined, kind]);
		}
		for (const text of ['debt', 'debts', 'card', 'mort']) {
			const a = asked(index, text);
			expect([a.mode, a.took, a.nothing?.other?.to], text).toEqual(['none', undefined, '/debts']);
		}
		const cash = asked(debts(), 'cash');
		expect([cash.mode, cash.took, cash.nothing?.other?.to]).toEqual(['none', undefined, '/assets']);
		const card = asked(debts(false), 'card');
		expect([card.mode, card.took]).toEqual(['none', undefined]);
		expect(asked(debts(), 'card').rows.length).toBeGreaterThan(0);
	});

	it('MA-502 R1-f702: no word of words.ts is ever taken for a slip, on either page, whatever is on record there', () => {
		const types = [KINDS, ASSET_TYPES, DEBT_TYPES].flatMap((all) => Object.values(all));
		const said = [
			...types.flatMap((t) => [...t.words, ...(t.narrow ?? []), ...(t.weak ?? []), ...(t.nearby ?? []), t.one, t.many]),
			...[...Object.values(ASSET_TYPES), ...Object.values(DEBT_TYPES)].flatMap((t) => [t.name, t.each]),
			...SOON.flatMap((s) => [s.label, ...s.words.split(' ')]),
			...ASKS.flatMap((a) => [a.label, ...a.words.split(' ')]),
			...MONTHS,
			...ON_DEBTS.words,
			...ON_ASSETS.words
		];
		expect(said.length).toBeGreaterThan(150);
		// each page whole, and with one record alone, where the most words are not on record
		const [home] = ISLES.kinds;
		const few = { ...ISLES, kinds: home ? [{ ...home, things: home.things.slice(0, 1) }] : [] };
		const one = debtsSource(
			only((d) => d.kind === 'mortgage'),
			{ hidden: false }
		);
		const pages: FindSource[] = [source(), source({ isles: few }), debts().source, one];
		for (const page of pages) {
			const on = indexOf(page);
			for (const words of said)
				for (const text of [words, ...words.split(/[ ,]+/)])
					if (text !== '') expect(asked(on, text).took, `${text} on ${page.page}`).toBeUndefined();
		}
	});

	it('MA-502 R1-f702: a short slip is not taken for a member’s name, nor any slip for a word that says nothing', () => {
		expect(say('mami').took).toBeUndefined();
		expect(say('mashi').took).toBe('mashu');
		const on = indexOf(
			source({
				isles: {
					...ISLES,
					kinds: ISLES.kinds.map((k) => ({ ...k, things: k.things.map((t) => ({ ...t, name: `${t.name} whose` })) }))
				}
			})
		);
		expect(asked(on, 'whoze').took).toBeUndefined();
	});

	it('MA-502 R2-f702: four letters are never taken for the beginning of a longer word', () => {
		for (const text of ['bill', 'bills', 'will', 'wales']) {
			const a = say(text);
			expect([a.mode, a.took, a.rows], text).toEqual(['none', undefined, []]);
		}
		// a slip in a whole word of four is forgiven still, and so is one in the beginning of a longer word from five on
		expect(say('hlil').took).toBe('hill');
		expect(say('bulli').rows.map((r) => r.record.id)).toEqual(['silver']);
		expect(say('bukli').took).toBe('bullion');
	});

	it('MA-502 R2-f703: a slip in a name that ends in s is as long as it was typed', () => {
		expect(say('akahs').took).toBe('akash');
		expect(ids('akahs')).toEqual(ids('akash'));
		for (const text of ['mami', 'aurn', 'debts', 'banks', 'cards']) expect(say(text).took, text).toBeUndefined();
	});

	it('MA-502 R1-f709: what a slip was taken for is shown as it is written', () => {
		expect(say('lotsu bank').took).toBe('lotus bank');
		expect(say('exchnage').took).toBeUndefined();
		const axis = ISLES.kinds.map((k) => ({
			...k,
			things: k.things.map((t) =>
				t.held === 'Harbour' ? { ...t, held: 'Axis Ports', name: 'Current · Axis Ports' } : t
			)
		}));
		const on = indexOf(source({ isles: { ...ISLES, kinds: axis } }));
		expect(asked(on, 'axsis ports').took).toBe('axis ports');
		expect(asked(on, 'axis prots').took).toBe('axis ports');
	});
});

describe('MA-502: amounts hidden', () => {
	const gift = (hidden: boolean) => {
		const kinds = ISLES.kinds.map((k) => ({
			...k,
			things: k.things.map((t) =>
				t.id === 'pot'
					? { ...t, name: 'Gift £48,250 from Dad', held: 'Jar £731', note: 'Akash · ₹65 lakh' }
					: t.id === 'current'
						? { ...t, name: 'Gift £5,100 from Mum' }
						: t
			)
		}));
		return indexOf(source({ isles: { ...ISLES, kinds }, hidden }));
	};
	const ids = (text: string, hidden: boolean) => answer(gift(hidden), ask(text), hidden).rows.map((r) => r.record.id);

	it('MA-502 R1-f704: an amount in a name, or beside one, is found while it is shown, and no digit of it while it is not', () => {
		for (const text of ['£48,250', '48', '48 250', 'gift 48', '731']) {
			expect(ids(text, false), text).toEqual(['pot']);
			expect(ids(text, true), text).toEqual([]);
		}
		for (const digit of '0123456789') expect(ids(digit, true)).not.toContain('pot');
		expect(ids('gift dad', true)).toEqual(['pot']);
	});

	it('MA-502 R2-f704: nor is one in the name of who holds it on a chip, or on the choice pressed', () => {
		const labels = (hidden: boolean) => {
			const on = gift(hidden);
			const cash = answer(on, ask('', [{ f: 'type', v: 'cash' }]), hidden);
			const held = narrowing(on, cash, [{ f: 'type', v: 'cash' }]).find((w) => w.id === 'held');
			return [...(held?.values.map((v) => v.label) ?? []), labelOf(on, 'held', 'Jar £731')];
		};
		expect(labels(false)).toEqual(['Harbour', 'Jar £731', 'Jar £731']);
		expect(labels(true)).toEqual(['Harbour', 'Jar hidden', 'Jar hidden']);
		// it narrows to the same record
		const kept = answer(gift(true), ask('', [{ f: 'held', v: 'Jar £731' }]), true);
		expect(kept.rows.map((r) => r.record.id)).toEqual(['pot']);
	});

	it('MA-502 R1-f704: nor does their order say which of two covered amounts is the smaller', () => {
		expect(ids('gift', false)).toEqual(['pot', 'current']);
		// "Gift from Dad" comes before "Gift from Mum", whichever has the smaller number in it
		expect(ids('gift', true)).toEqual(['pot', 'current']);
	});
});

describe('MA-502: nothing found', () => {
	const none = (text: string, marks: FindMark[] = []) => {
		const a = say(text, marks);
		expect(a.mode).toBe('none');
		return a.nothing;
	};
	it('MA-502: a year nothing ends in is named, and an amount is not searched', () => {
		expect(none('2041')?.say).toBe('Nothing on record ends in 2041.');
		expect(none('£4,500')?.say).toBe('Amounts are not searched. Try a name, a type, a bank or a year.');
		expect(none('65 lakh')?.say).toMatch(/^Amounts/);
	});

	it('MA-502: a loan is on Debts, and the way there is offered', () => {
		const at = none('mortgage');
		expect([at?.say, at?.other?.to, at?.close]).toEqual(['Loans and cards are on Debts.', '/debts', undefined]);
	});

	it('MA-502: the nearest type is offered, and with no such thing what to try', () => {
		expect(none('annuity')?.close?.id).toBe('pensions');
		expect(none('annuity')?.say).toBe('The nearest type is Pensions.');
		expect(none('xxpensions')?.close?.id).toBe('pensions');
		expect(none('zzz')).toEqual({
			say: 'Try a name, a type, a bank or a year.',
			close: undefined,
			other: undefined
		});
	});

	it('MA-502: marks that leave nothing say so, and a type pressed has no nearest', () => {
		expect(none('zzz', [{ f: 'who', v: 'Mani' }])?.say).toBe('Take one of the marks above away, or start again.');
		expect(none('annuity', [{ f: 'type', v: 'cash' }])?.close).toBeUndefined();
	});
});

describe('MA-502: narrowing', () => {
	const ways = (text: string, marks: FindMark[] = []) =>
		narrowing(index, say(text, marks), marks).map((w) => [w.id, w.values.map((v) => `${v.label} ${String(v.count)}`)]);

	it('MA-502: only what would cut the list is offered, and a finer type once one kind is left', () => {
		expect(ways('')).toEqual([]);
		expect(ways('zzz')).toEqual([]);
		expect(ways('lotus')).toEqual([['year', ['2027 1', '2028 1']]]);
		expect(ways('', [{ f: 'type', v: 'deposits' }])).toEqual([
			['sub', ['Fixed deposits 2', 'Fixed savers 2', 'PPF 1']],
			['year', ['This year 1', '2027 2', '2028 1', '2031 1']],
			['tag', ['Fixed term 4', 'Locked 1']],
			['who', ['Akash 2', 'Mashu 1', 'Mani 2']],
			['where', ['India 3', 'UK 2']],
			['held', ['Lotus Bank 2', 'Northgate 2', 'Banyan Bank 1']]
		]);
		expect(ways('mani').find(([id]) => id === 'sub')).toBeUndefined();
	});

	it('MA-502: marks are all asked together, and a value with no name of its own is its word', () => {
		expect(ids('', [{ f: 'who', v: 'Mani' }, { f: 'year', v: '2027' }])).toEqual(['fd2']); // prettier-ignore
		expect(ids('', [{ f: 'held', v: 'Northgate' }])).toEqual(['saver', 'old']);
		expect(ids('', [{ f: 'tag', v: 'now' }])).toContain('isa');
		const held = { id: 'held' as const };
		expect(tally(index, held, source().records).map((v) => v.label)).toContain('Oakwood');
	});

	it('MA-502: one record of a type is the record, large, and not its type', () => {
		const a = say('', [{ f: 'sub', v: 'ppf' }]);
		expect([a.mode, a.whole]).toEqual(['found', undefined]);
	});
});

describe('MA-502: a name asked for by its first letters', () => {
	const [, , shares] = ISLES.kinds;
	const [isa] = shares?.things ?? [];
	const named = (id: string, name: string) => (isa ? [{ ...isa, id, name, note: 'Akash · ISA' }] : []);
	const kinds = ISLES.kinds.map((k) =>
		k === shares ? { ...k, things: [...k.things, ...named('oak', 'Larch & Thorn'), ...named('att', 'AT&T')] } : k
	);
	const at = indexOf(source({ isles: { ...ISLES, kinds } }));
	const found = (text: string, from = at) => answer(from, ask(text), false);

	it('MA-502 QA2-s7: l&t is what the letters stand for, and nothing else', () => {
		for (const text of ['l&t', 'L & T', 'l and t', 'l&'])
			expect(
				found(text).rows.map((r) => r.record.id),
				text
			).toEqual(['oak']);
		expect(found('at&t').rows.map((r) => r.record.id)).toEqual(['att']);
		expect(found('larch & t').rows.map((r) => r.record.id)).toEqual(['oak']);
	});

	it('MA-502 QA2-s7: where no name has the letters nothing is found, and no letter is taken for a beginning', () => {
		for (const text of ['l&t', 'h&f', 'l&']) expect(found(text, index).mode, text).toBe('none');
	});
});
