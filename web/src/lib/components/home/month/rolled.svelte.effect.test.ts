// MA-477, MA-492: a figure that changes where it stands rolls there from where it was, from part way if it was still
// rolling, and is simply the new one under a finger, with amounts hidden, or in another currency.
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { TURN_MS } from './roll.ts';
import { rolled, type Standing } from './rolled.svelte.ts';

/** Two figures standing at one month, on a clock a test turns by hand. */
function stage(first: Standing) {
	const waiting = new Map<number, (t: number) => void>();
	let id = 0;
	let now = $state.raw(first);
	let still = $state(false);
	let shown: { readonly figures: readonly string[] } | undefined;
	const stop = $effect.root(() => {
		shown = rolled(
			() => now,
			() => still,
			{
				reduced: () => false,
				frame: (step) => {
					waiting.set(++id, step);
					return id;
				},
				cancel: (n) => {
					waiting.delete(n);
				}
			}
		);
	});
	flushSync();
	return {
		stop,
		waiting,
		figures: () => shown?.figures,
		move: (to: Standing) => {
			now = to;
			flushSync();
		},
		hold: (on: boolean) => {
			still = on;
			flushSync();
		},
		turn: (t: number) => {
			const steps = [...waiting.values()];
			waiting.clear();
			for (const step of steps) step(t);
		}
	};
}
const at = (...figures: string[]): Standing => ({ currency: 'GBP', figures });

describe('MA-492: figures that roll where they stand', () => {
	it('MA-492 AC2: it stands at its own, then rolls to the next, and lands on it', () => {
		const s = stage(at('319303', '859224'));
		expect(s.figures()).toEqual(['319303', '859224']);
		expect(s.waiting.size).toBe(0);
		s.move(at('304049', '874478'));
		expect(s.figures()).toEqual(['319303', '859224']);
		s.turn(0);
		s.turn(TURN_MS / 2);
		expect(s.figures()?.[0]).toMatch(/^3\d{5}$/);
		expect(s.figures()).not.toEqual(['304049', '874478']);
		s.turn(TURN_MS);
		expect(s.figures()).toEqual(['304049', '874478']);
		expect(s.waiting.size).toBe(0);
		s.stop();
	});

	it('MA-492 AC2: another month in the middle takes it on from where it is', () => {
		const s = stage(at('100000'));
		s.move(at('900000'));
		s.turn(0);
		s.turn(TURN_MS / 2);
		const [half] = s.figures() ?? [];
		s.move(at('200000'));
		expect(s.figures()).toEqual([half]);
		expect(s.waiting.size).toBe(1);
		s.stop();
	});

	it('MA-492 AC2: under a finger, and in another currency, it is simply the new one', () => {
		const s = stage(at('100000'));
		s.hold(true);
		s.move(at('900000'));
		expect(s.figures()).toEqual(['900000']);
		s.hold(false);
		s.move({ currency: 'INR', figures: ['99162000'] });
		expect(s.figures()).toEqual(['99162000']);
		expect(s.waiting.size).toBe(0);
		s.stop();
	});
});
