// MA-477: owed and net worth roll to another month's together in about 300 ms, and simply change under Reduce Motion.
import { describe, expect, it, vi } from 'vitest';
import type { Decimal } from '#lib/formatting/money.ts';
import { TURN_MS, rollTo } from './roll.ts';

/** A clock a test turns by hand. */
function clock(reduced = false) {
	const waiting = new Map<number, (t: number) => void>();
	let id = 0;
	return {
		env: {
			reduced: () => reduced,
			frame: (step: (t: number) => void) => {
				waiting.set(++id, step);
				return id;
			},
			cancel: (n: number) => {
				waiting.delete(n);
			}
		},
		waiting,
		turn: (t: number) => {
			const now = [...waiting.values()];
			waiting.clear();
			for (const step of now) step(t);
		}
	};
}
const FROM: Decimal[] = ['319303', '859224'];
const TO: Decimal[] = ['250121', '928406'];

describe('MA-477: the figures roll', () => {
	it('MA-477 AC3: each goes from where it stood towards the month picked, then gives way to the month’s own', () => {
		const { env, waiting, turn } = clock();
		const show = vi.fn<(figures: readonly Decimal[] | undefined) => void>();
		rollTo(FROM, TO, show, env);
		expect(show).toHaveBeenLastCalledWith(FROM);
		turn(1000);
		turn(1000 + TURN_MS / 2);
		const [owed, net] = (show.mock.lastCall?.[0] ?? []).map(Number);
		expect(owed).toBeLessThan(319303);
		expect(owed).toBeGreaterThan(250121);
		expect(net).toBeGreaterThan(859224);
		expect(net).toBeLessThan(928406);
		turn(1000 + TURN_MS);
		expect(show).toHaveBeenLastCalledWith(undefined);
		expect(waiting.size).toBe(0);
	});

	it('MA-477 AC3: under Reduce Motion they simply change, and the same figures never roll', () => {
		for (const [from, reduced] of [
			[FROM, true],
			[TO, false]
		] as const) {
			const { env, waiting } = clock(reduced);
			const show = vi.fn();
			rollTo(from, TO, show, env)();
			expect(show).toHaveBeenCalledExactlyOnceWith(undefined);
			expect(waiting.size).toBe(0);
		}
	});

	it('MA-477 AC3: stopped, it asks for no more frames', () => {
		const { env, waiting, turn } = clock();
		const show = vi.fn();
		const stop = rollTo(FROM, TO, show, env);
		turn(0);
		stop();
		expect(waiting.size).toBe(0);
	});

	it('MA-477 AC3: a figure with nowhere to roll from stands at its own', () => {
		const { env, turn } = clock();
		const show = vi.fn<(figures: readonly Decimal[] | undefined) => void>();
		rollTo(['319303'], TO, show, env);
		turn(0);
		turn(100);
		expect(show.mock.lastCall?.[0]?.[1]).toBe('928406');
	});
});
