import { describe, expect, it } from 'vitest';
import {
	AdminRefused,
	CheckStopped,
	accessQuery,
	actionKey,
	addDays,
	alertsQuery,
	ceilingVerdict,
	checkWaysQuery,
	daysBetween,
	devicesQuery,
	ladderAt,
	ordinal,
	peopleQuery,
	reachChoices,
	renewalDates,
	spendQuery,
	stepAt,
	stepsValid
} from './admin.ts';
import { StubAdminSource } from '../stub/admin.ts';
import { nonAdmins } from '../stub/oracle.ts';

const STEPS = { heads: 70, savers: 85, essentials: 95 };

describe('MA-76 AC5: a challenge is bound to every value of its action', () => {
	it('keys an action by its kind and values, whatever their order', () => {
		expect(actionKey({ kind: 'ceiling', usd: 140, pastCredit: false })).toBe(
			actionKey({ pastCredit: false, usd: 140, kind: 'ceiling' } as const)
		);
		expect(actionKey({ kind: 'ceiling', usd: 140, pastCredit: false })).not.toBe(
			actionKey({ kind: 'ceiling', usd: 150, pastCredit: false })
		);
		const a = actionKey({
			kind: 'routing',
			routes: [{ id: 'holding', push: 'Own', email: 'Own' }],
			holdingValues: true
		});
		const b = actionKey({
			kind: 'routing',
			routes: [{ id: 'holding', push: 'Own', email: 'Off' }],
			holdingValues: true
		});
		expect(a).not.toBe(b);
	});

	it('names its refusals and stops', () => {
		const r = new AdminRefused('stale', 'Too old.', '10:12');
		expect([r.name, r.reason, r.message, r.madeAt]).toEqual(['AdminRefused', 'stale', 'Too old.', '10:12']);
		const s = new CheckStopped('closed', 'apple');
		expect([s.name, s.reason, s.way]).toEqual(['CheckStopped', 'closed', 'apple']);
	});
});

describe('MA-116 AC4: the ladder’s rules', () => {
	it('puts MyPaisa on the step a share of the ceiling reaches', () => {
		expect([0, 69.9, 70, 85, 95, 100, 140].map((p) => stepAt(p, STEPS))).toEqual([
			'Normal',
			'Normal',
			'A heads-up',
			'Savers',
			'Essentials only',
			'Templates only',
			'Templates only'
		]);
	});

	it('works out the steps at a ceiling, to the dollar', () => {
		expect(ladderAt(160, STEPS).map((r) => r.usd)).toEqual([112, 136, 152, 160]);
	});

	it('keeps each step five points above the one below, under 100%', () => {
		expect(stepsValid(STEPS)).toBe(true);
		expect(stepsValid({ heads: 70, savers: 74, essentials: 95 })).toBe(false);
		expect(stepsValid({ heads: 70, savers: 85, essentials: 96 })).toBe(false);
		expect(stepsValid({ heads: 4, savers: 85, essentials: 95 })).toBe(false);
	});

	it('judges a ceiling against the floor, the hard limit, the credit and what is spent', () => {
		const l = { floor: 10, hard: 160, dev: 40, credit: 200, spent: 18.02 };
		expect(ceilingVerdict(140, 160, l)).toEqual({ ok: true, pastCredit: 0, belowSpent: false });
		expect(ceilingVerdict(15, 160, l)).toEqual({ ok: true, pastCredit: 0, belowSpent: true });
		expect(ceilingVerdict(180, 160, { ...l, hard: 200 })).toEqual({ ok: true, pastCredit: 20, belowSpent: false });
		expect(ceilingVerdict(180, 160, l)).toEqual({ ok: false, why: 'above-hard' });
		expect(ceilingVerdict(5, 160, l)).toEqual({ ok: false, why: 'below-floor' });
		expect(ceilingVerdict(160, 160, l)).toEqual({ ok: false, why: 'unchanged' });
		expect(ceilingVerdict(1.5, 160, l)).toEqual({ ok: false, why: 'not-whole' });
	});

	it('works out the renewal’s dates and days', () => {
		expect(renewalDates(3, '2026-10-26')).toEqual({ next: '2026-11-03', last: '2026-10-03' });
		expect(renewalDates(28, '2026-10-26')).toEqual({ next: '2026-10-28', last: '2026-09-28' });
		expect(renewalDates(3, '2026-12-26').next).toBe('2027-01-03');
		expect(daysBetween('2026-10-03', '2026-11-03')).toBe(31);
		expect(addDays('2026-11-01', -1)).toBe('2026-10-31');
		expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 28].map(ordinal)).toEqual([
			'1st',
			'2nd',
			'3rd',
			'4th',
			'11th',
			'12th',
			'13th',
			'21st',
			'22nd',
			'23rd',
			'28th'
		]);
	});

	it('lets holding alerts reach only their own member', () => {
		expect(reachChoices({ id: 'holding' })).toEqual(['Own', 'Off']);
		expect(reachChoices({ id: 'claude' })).toEqual(['All', 'Off']);
	});
});

describe('the Admin center’s queries', () => {
	it('key each read under admin, and read through the source', async () => {
		const s = new StubAdminSource();
		const qs = [
			accessQuery(s),
			peopleQuery(s),
			devicesQuery(s, nonAdmins()[0]?.id ?? ''),
			spendQuery(s),
			alertsQuery(s),
			checkWaysQuery(s)
		];
		expect(new Set(qs.map((q) => q.queryKey.join('/').split('/')[0]))).toEqual(new Set(['admin']));
		for (const q of qs) await expect(q.queryFn()).resolves.toBeTruthy();
	});
});
