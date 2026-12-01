import { describe, expect, it } from 'vitest';
import { StubHousehold } from './household.ts';
import {
	amountIn,
	BONDS_SPEC,
	bondsOwner,
	CHECK_GROUPS,
	FAILING,
	kindRunOf,
	nextOnDay,
	ownersOf,
	rateNote,
	secondCheckFails,
	specFor,
	SPECS,
	unitsText,
	whoseText,
	type Ctx
} from './register.ts';

const ctx = (me?: string): Ctx => ({ h: new StubHousehold(me ? { me } : {}), now: new Date('2026-10-26T09:40:00Z') });

describe('MA-197 AC1: the stub’s kind specs, over the design figure set', () => {
	it('starts the record its words name, and nothing for other words', () => {
		expect(specFor('£5,000 in Monzo savings')?.id).toBe('monzo_savings');
		expect(specFor('our flat in Pune, half each')?.id).toBe('pune');
		expect(specFor('SBI fixed deposit of 5 lakh')?.id).toBe('sbi_fd');
		expect(specFor('Parag Parikh flexi cap for Asha')?.id).toBe('ppfas');
		expect(specFor('My 120 Infosys shares')?.id).toBe('infosys');
		expect(specFor('My euros account at Wise')?.id).toBe('wise');
		expect(specFor('What is due this week?')).toBeUndefined();
		expect(SPECS).not.toContain(BONDS_SPEC);
		expect(BONDS_SPEC.match.test('Premium Bonds')).toBe(false);
	});

	it('reads an amount as typed, with its currency when it has one', () => {
		expect(amountIn('£5,000')).toEqual({ n: 5000, ccy: 'GBP' });
		expect(amountIn('₹1,20,000')).toEqual({ n: 120000, ccy: 'INR' });
		expect(amountIn('$2,600.50')).toEqual({ n: 2600.5, ccy: 'USD' });
		expect(amountIn('€1,170')).toEqual({ n: 1170, ccy: 'EUR' });
		expect(amountIn('18k a month')).toEqual({ n: 18000 });
		expect(amountIn('5 lakh')).toEqual({ n: 500000 });
		expect(amountIn('1.1 crore')).toEqual({ n: 11000000 });
		expect(amountIn('nothing here')).toBeUndefined();
	});

	it('works the day, the units and the rate out as the boards write them', () => {
		expect(nextOnDay('2026-10-26', 10)).toBe('2026-11-10');
		expect(nextOnDay('2026-10-05', 10)).toBe('2026-10-10');
		expect(nextOnDay('2026-12-26', 10)).toBe('2027-01-10');
		expect(unitsText(6437.512)).toBe('6,437.512');
		expect(unitsText(120)).toBe('120.000');
		expect(rateNote('INR', ctx())).toBe('at ₹112.50 per £, ECB, Fri 23 Oct');
		expect(rateNote('EUR', ctx())).toBe('at €1.17 per £, ECB, Fri 23 Oct');
	});
});

describe('MA-197 AC2: whose, and how a joint record is shared', () => {
	it('says one owner, Joint while the shares are asked, half each, or the split typed', () => {
		const c = ctx();
		expect(whoseText({}, c)).toBe('Arun, all of it');
		expect(whoseText({ whose: 'asha' }, c)).toBe('Asha, all of it');
		expect(whoseText({ whose: 'joint' }, c)).toBe('Joint, Arun and Asha');
		expect(whoseText({ whose: 'joint', shares: 'half' }, c)).toBe('Arun and Asha, half each');
		expect(whoseText({ whose: 'joint', shares: '60' }, c)).toBe('Arun 60% · Asha 40%');
		expect(ownersOf({ whose: 'joint' }, c)).toEqual([
			['arun', 50],
			['asha', 50]
		]);
		expect(ownersOf({ whose: 'zed' }, c)).toEqual([['zed', 100]]);
		expect(whoseText({ whose: 'zed' }, c)).toBe('zed, all of it');
	});

	it('reads whose in words: a name, Joint, or the member’s own', () => {
		const c = ctx('asha');
		const whose = SPECS[0]?.slots({}, c)[0];
		expect(whose?.read('both of us')).toBe('joint');
		expect(whose?.read('Arun')).toBe('arun');
		expect(whose?.read('mine')).toBe('asha');
		expect(whose?.read('the dog')).toBeUndefined();
		const shares = SPECS[0]?.slots({ whose: 'joint' }, c)[1];
		expect(shares?.read('50/50')).toBe('half');
		expect(shares?.read('just one number 70')).toBeUndefined();
		expect(shares?.read('Arun 55, Asha 45')).toBe('55');
	});
});

const [MONZO, PUNE, SBI, PPFAS, INFOSYS, WISE] = SPECS;
/** A household with nobody in it: every name a spec reads falls back to the id it has. */
const lone = (): Ctx =>
	({
		h: { members: [], member: () => undefined, me: 'x', today: '2026-10-26', rates: new StubHousehold().rates },
		now: new Date('2026-10-26T09:40:00Z')
	}) as unknown as Ctx;

describe('MA-197 AC1: every spec draws a card before anything is answered', () => {
	it('draws its lines, its saved lines, its hint, its plain line and its technical lines from no answers', () => {
		for (const c of [ctx(), lone()]) {
			for (const spec of [...SPECS, BONDS_SPEC]) {
				expect(spec.over(c)).toMatch(/^New /);
				expect(spec.title({})).not.toBe('');
				expect(spec.lines({}, c).length).toBeGreaterThan(1);
				expect(spec.saved({}, c).every((l) => l.mark === 'said' || l.mark === 'estimate')).toBe(true);
				expect(typeof spec.hint({}, c)).toBe('string');
				expect(spec.plain({})).not.toBe('');
				expect(spec.tech({}, c).length).toBeGreaterThan(1);
				expect(spec.asset({}, c).id).not.toBe('');
				expect(spec.slots({}, c).length).toBeGreaterThan(0);
				expect(spec.edits?.({}, c).length ?? 0).toBeGreaterThanOrEqual(0);
			}
		}
		expect(MONZO?.start('no amount here')).toEqual({ balance: '0', said: '' });
		expect(PPFAS?.over(lone())).toBe('New mutual fund · for asha');
		expect(bondsOwner(lone())).toBe('');
		expect(whoseText({ whose: 'joint' }, lone())).toBe('x, all of it');
		expect(SBI?.lines({ interest: 'weird' }, ctx()).find((l) => l.key === 'interest')?.value).toBe('');
	});

	it('keeps a rent day typed, and saves a deposit paid out at its principal', () => {
		expect(PUNE?.asset({ rentday: '5' }, ctx())).toMatchObject({ id: 'pune', rent_day: 5 });
		expect(PUNE?.asset({ rentday: 'skip' }, ctx())).not.toHaveProperty('rent_day');
		expect(SBI?.asset({ interest: 'paid' }, ctx())).toMatchObject({ value: 500000, at_maturity: 500000 });
		expect(SBI?.asset({ interest: 'added' }, ctx())).toMatchObject({ value: 517908, at_maturity: 617538 });
		expect(PPFAS?.saved({}, ctx()).find((l) => l.key === 'sip')?.value).toBe('₹10,000 on the 10th, monthly');
		expect(INFOSYS?.tech({ cost: 'estimate:120000' }, ctx()).at(-1)?.value).toBe('estimate · your answer');
	});

	it('reads only what it can, and asks again for a currency it does not hold', () => {
		const c = ctx();
		const [balance, bank] = MONZO?.edits?.({}, c) ?? [];
		expect(balance?.read('a lot')).toBeUndefined();
		expect(bank?.read('   ')).toBeUndefined();
		expect(PUNE?.slots({}, c)[0]?.read('none')).toBeUndefined();
		expect(SBI?.slots({ whose: 'arun' }, c)[1]?.read('hmm')).toBeUndefined();
		const cost = INFOSYS?.slots({}, c)[0];
		expect(cost?.read('   ', 'buys')).toBeUndefined();
		expect(cost?.read('lots', 'estimate')).toBeUndefined();
		expect(WISE?.slots({ ccy: 'USD' }, c)[0]?.read('some')).toBeUndefined();
		expect(BONDS_SPEC.slots({}, c)[0]?.read('some')).toBeUndefined();
		expect(BONDS_SPEC.slots({}, c)[0]?.read('2000')).toBe('2000');
		expect(PPFAS?.slots({}, c)[0]?.read('nothing to read')).toBeUndefined();
	});
});

describe('MA-197 AC7: the kind’s generated cases', () => {
	it('are 24 in four groups, and the three a first failing run names sit in their groups', () => {
		expect(CHECK_GROUPS.reduce((n, g) => n + g.total, 0)).toBe(24);
		const start = (name: string) => {
			let at = 0;
			for (const g of CHECK_GROUPS) {
				if (g.name === name) return [at, at + g.total];
				at += g.total;
			}
			return [0, 0];
		};
		for (const f of FAILING) {
			const [from = 0, to = 0] = start(f.group);
			expect(f.at).toBeGreaterThanOrEqual(from);
			expect(f.at).toBeLessThan(to);
		}
	});

	it('reads the preview’s switches from the address: a failing run, a failing passkey', () => {
		expect(kindRunOf('?kind=fail')).toBe('fail');
		expect(kindRunOf('?local')).toBe('pass');
		expect(kindRunOf('')).toBe('pass');
		expect(secondCheckFails('?local&second=fail')).toBe(true);
		expect(secondCheckFails('?local')).toBe(false);
	});
});
