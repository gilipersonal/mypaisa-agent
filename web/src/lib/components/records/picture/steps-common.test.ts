import { describe, expect, it } from 'vitest';
import type { LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import type { Picture } from '#lib/wealth/picture.ts';
import {
	arriveOnce,
	counted,
	dayAfter,
	daysBetween,
	figOf,
	isLong,
	keyOf,
	many,
	monthOf,
	partsOf,
	sayOf,
	saysFigs
} from './steps-common.ts';

const inr = (amount: string) => ({ amount, currency: 'INR' as const });

describe('MA-489 1a: the days a drawing names', () => {
	it('reads a day from its own text, the same on any clock', () => {
		expect(partsOf('2026-12-31')).toEqual({ d: 31, m: 11, y: 2026, month: 'Dec' });
		expect(partsOf('2027-01-01')).toEqual({ d: 1, m: 0, y: 2027, month: 'Jan' });
		expect(monthOf(14)).toBe('Mar');
	});

	it('counts days across a year, a leap day and a clock change', () => {
		expect(dayAfter('2026-12-02', -267)).toMatchObject({ d: 10, month: 'Mar', y: 2026 });
		expect(dayAfter('2028-02-28', 1)).toMatchObject({ d: 29, month: 'Feb' });
		expect(daysBetween('2026-03-10', '2029-03-10')).toBe(1096);
		expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
	});

	it('writes counts plainly', () => {
		expect(counted(1096)).toBe('1,096');
		expect(counted(829)).toBe('829');
		expect(many(1, 'premium')).toBe('1 premium');
		expect(many(7, 'premium')).toBe('7 premiums');
	});
});

describe('MA-489 1a: a figure is the one the page has', () => {
	const picture: Picture = {
		today: '2026-12-02',
		rest: [],
		sums: [{ key: 'land', label: 'at maturity', fig: inr('617538') }],
		facts: [
			{ id: 'rate', label: 'Rate', text: '7.1%', lights: ['interest'] },
			{ id: 'back', label: 'Comes back', fig: inr('825000'), lights: ['back', 'in'] }
		],
		says: [
			{ key: 'day:0', text: [{ text: 'Pays ' }, { fig: inr('24000') }, { text: ', leaving ' }, { fig: inr('48000') }] }
		]
	};

	it('takes the sum’s, then the fact’s that lights it first, and else none', () => {
		expect(figOf(picture, 'land')?.amount).toBe('617538');
		expect(figOf(picture, 'back')?.amount).toBe('825000');
		expect(figOf(picture, 'gone', 'land')?.amount).toBe('617538');
		expect(figOf(picture, 'in')).toBeUndefined();
		expect(figOf(picture, 'interest')).toBeUndefined();
		expect(figOf(undefined, 'land')).toBeUndefined();
	});

	it('reads the amounts of a sentence in order', () => {
		expect(saysFigs(picture, 'day:0').map((f) => f.amount)).toEqual(['24000', '48000']);
		expect(saysFigs(picture, 'day:9')).toEqual([]);
		expect(sayOf(undefined, 'day:0')).toBeUndefined();
	});

	it('presses the first key that has a sentence', () => {
		expect(keyOf(picture, ['open', 'day:0'])).toBe('day:0');
		expect(keyOf(picture, ['open', 'end'])).toBe('open');
	});

	it('knows an amount too long for a phone’s column', () => {
		expect(isLong(inr('12000000.50'))).toBe(true);
		expect(isLong(inr('1200000.50'))).toBe(false);
	});
});

describe('MA-489 1a: a drawing arrives once', () => {
	const card = {} as HTMLElement;
	function stage(at: { reduced?: boolean; curtained?: boolean } = {}) {
		const said: string[] = [];
		let see: () => void = () => undefined;
		let lift: () => void = () => undefined;
		const env: LeavesEnv = {
			frame: () => 0,
			cancel: () => undefined,
			later: () => () => {
				said.push('later stopped');
			},
			reduced: () => at.reduced === true,
			curtained: () => at.curtained === true,
			onLift: (go) => {
				lift = go;
				return () => said.push('curtain unwatched');
			},
			seen: (_, go) => {
				see = go;
				said.push('watched');
				return () => said.push('unwatched');
			},
			spring: () => 'ease'
		};
		const stop = arriveOnce(
			card,
			(player) => {
				said.push('played');
				player.later(() => undefined, 10);
			},
			env
		);
		return {
			said,
			stop,
			see: () => {
				see();
			},
			lift: () => {
				lift();
			}
		};
	}

	it('plays when it is seen, and leaving stops it', () => {
		const { said, see, stop } = stage();
		expect(said).toEqual(['watched']);
		see();
		stop();
		expect(said).toEqual(['watched', 'played', 'unwatched', 'later stopped']);
	});

	it('waits for the curtain, and leaving before it lifts plays nothing', () => {
		const early = stage({ curtained: true });
		early.stop();
		expect(early.said).toEqual(['curtain unwatched']);
		const { said, lift, see } = stage({ curtained: true });
		lift();
		see();
		expect(said).toEqual(['watched', 'played']);
	});

	it('simply stands under Reduce Motion', () => {
		const { said, stop } = stage({ reduced: true });
		stop();
		expect(said).toEqual([]);
	});
});
