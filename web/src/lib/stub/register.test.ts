import { describe, expect, it } from 'vitest';
import { dayLabel } from './dates.ts';
import { SCENES } from './figures-v5.ts';
import { StubHousehold } from './household.ts';
import { MEMBERS, adminOf, assetOf, figuresWith, nameOf, nonAdmins } from './oracle.ts';
import {
	amountIn,
	BONDS_SPEC,
	bondsOwner,
	CHECK_GROUPS,
	failing,
	jointIds,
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

const ctx = (me?: string): Ctx => ({ h: new StubHousehold(me ? { me } : {}), now: new Date('2026-12-02T09:40:00Z') });
/** The set's admin, its first member who is not, and Joint: the owners of the household's shared home. */
const ADMIN = adminOf();
const [OTHER = ADMIN, THIRD = ADMIN] = nonAdmins();
const JOINT = assetOf('home').owners.map(([id]) => id);
const jointNames = JOINT.map((id) => nameOf(id));

describe('MA-197 AC1: the stub’s kind specs, over the design figure set', () => {
	it('starts the record its words name, and nothing for other words', () => {
		expect(specFor('£5,000 in Monzo savings')?.id).toBe('monzo_savings');
		expect(specFor('our flat in Pune, half each')?.id).toBe('pune');
		expect(specFor('SBI fixed deposit of 5 lakh')?.id).toBe('sbi_fd');
		expect(specFor(`Parag Parikh flexi cap for ${OTHER.name}`)?.id).toBe('ppfas');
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
		const day = dayLabel(SCENES.clock.rate_day);
		expect(rateNote('INR', ctx())).toBe(`at ₹${SCENES.clock.gbp_inr.toFixed(2)} per £, ECB, ${day}`);
		expect(rateNote('EUR', ctx())).toBe(`at €${SCENES.clock.eur_per_gbp.toFixed(2)} per £, ECB, ${day}`);
	});
});

describe('MA-197 AC2: whose, and how a joint record is shared', () => {
	it('says one owner, Joint while the shares are asked, half each, or the split typed', () => {
		const c = ctx();
		expect(whoseText({}, c)).toBe(`${ADMIN.name}, all of it`);
		expect(whoseText({ whose: OTHER.id }, c)).toBe(`${OTHER.name}, all of it`);
		expect(whoseText({ whose: THIRD.id }, c)).toBe(`${THIRD.name}, all of it`);
		expect(whoseText({ whose: 'joint' }, c)).toBe(`Joint, ${jointNames.join(' and ')}`);
		expect(whoseText({ whose: 'joint', shares: 'half' }, c)).toBe(`${jointNames.join(' and ')}, half each`);
		expect(whoseText({ whose: 'joint', shares: '60' }, c)).toBe(
			`${jointNames[0] ?? ''} 60% · ${jointNames[1] ?? ''} 40%`
		);
		expect(ownersOf({ whose: 'joint' }, c)).toEqual(JOINT.map((id) => [id, 50]));
		expect(ownersOf({ whose: 'zed' }, c)).toEqual([['zed', 100]]);
		expect(whoseText({ whose: 'zed' }, c)).toBe('zed, all of it');
	});

	it('reads whose in words: a name, Joint, or the member’s own', () => {
		const c = ctx(OTHER.id);
		const whose = SPECS[0]?.slots({}, c)[0];
		expect(whose?.chips.map((x) => x.id)).toEqual([...MEMBERS.map((m) => m.id), 'joint']);
		expect(whose?.read('both of us')).toBe('joint');
		expect(whose?.read(ADMIN.name)).toBe(ADMIN.id);
		expect(whose?.read(`it is ${THIRD.name}’s`)).toBe(THIRD.id);
		expect(whose?.read('mine')).toBe(OTHER.id);
		expect(whose?.read('the dog')).toBeUndefined();
		const shares = SPECS[0]?.slots({ whose: 'joint' }, c)[1];
		expect(shares?.read('50/50')).toBe('half');
		expect(shares?.read('just one number 70')).toBeUndefined();
		expect(shares?.read(`${jointNames[0] ?? ''} 55, ${jointNames[1] ?? ''} 45`)).toBe('55');
		expect(shares?.read(`${jointNames[1] ?? ''} 55, ${jointNames[0] ?? ''} 45`)).toBe('45');
	});

	it('MA-380 AC2: Joint is the members who share the household’s records, read from them', () => {
		expect(jointIds(new StubHousehold())).toEqual(JOINT);
		// A planted fault: the shared records moved to another pair, and Joint follows them.
		const moved = new StubHousehold({
			figures: figuresWith((set) => {
				for (const r of [...set.assets, ...set.debts])
					if (r.owners.length > 1)
						r.owners = [
							[ADMIN.id, 50],
							[THIRD.id, 50]
						];
			})
		});
		expect(jointIds(moved)).toEqual(MEMBERS.map((m) => m.id).filter((id) => id === ADMIN.id || id === THIRD.id));
		// Nothing shared: the first two members.
		expect(jointIds(new StubHousehold({ empty: true }))).toEqual(MEMBERS.slice(0, 2).map((m) => m.id));
	});
});

const [MONZO, PUNE, SBI, PPFAS, INFOSYS, WISE] = SPECS;
/** A household with nobody in it: every name a spec reads falls back to the id it has. */
const lone = (): Ctx =>
	({
		h: {
			members: [],
			member: () => undefined,
			me: 'x',
			today: SCENES.clock.today,
			rates: new StubHousehold().rates,
			assets: [],
			debts: []
		},
		now: new Date('2026-12-02T09:40:00Z')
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
		expect(PPFAS?.over(lone())).toBe(`New mutual fund · for ${assetOf('ppfas').owners[0]?.[0] ?? ''}`);
		expect(bondsOwner(lone())).toBe('');
		expect(whoseText({ whose: 'joint' }, lone())).toBe('x, all of it');
		expect(SBI?.lines({ interest: 'weird' }, ctx()).find((l) => l.key === 'interest')?.value).toBe('');
	});

	it('keeps a rent day typed, and saves a deposit paid out at its principal', () => {
		expect(PUNE?.asset({ rentday: '5' }, ctx())).toMatchObject({ id: 'pune', rent_day: 5 });
		expect(PUNE?.asset({ rentday: 'skip' }, ctx())).not.toHaveProperty('rent_day');
		const fd = assetOf('sbi_fd');
		expect(SBI?.asset({ interest: 'paid' }, ctx())).toMatchObject({ value: fd.principal, at_maturity: fd.principal });
		expect(SBI?.asset({ interest: 'added' }, ctx())).toMatchObject({ value: fd.value, at_maturity: fd.at_maturity });
		expect(PPFAS?.saved({}, ctx()).find((l) => l.key === 'sip')?.value).toBe('₹10,000 on the 10th, monthly');
		expect(INFOSYS?.tech({ cost: 'estimate:120000' }, ctx()).at(-1)?.value).toBe('estimate · your answer');
	});

	it('reads only what it can, and asks again for a currency it does not hold', () => {
		const c = ctx();
		const [balance, bank] = MONZO?.edits?.({}, c) ?? [];
		expect(balance?.read('a lot')).toBeUndefined();
		expect(bank?.read('   ')).toBeUndefined();
		expect(PUNE?.slots({}, c)[0]?.read('none')).toBeUndefined();
		expect(SBI?.slots({ whose: ADMIN.id }, c)[1]?.read('hmm')).toBeUndefined();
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
		const cases = failing(ctx());
		expect(cases.at(-1)?.words).toBe(`“Premium Bonds for ${bondsOwner(ctx())}”`);
		expect(bondsOwner(ctx())).toBe(OTHER.name);
		for (const f of cases) {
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
