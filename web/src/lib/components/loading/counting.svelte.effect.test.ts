// MA-391: when a headline figure counts, run as the browser runs it, on frames and a curtain a test plays: once, never
// with amounts hidden, and landing at once when it is put in another currency.
import { flushSync } from 'svelte';
import { describe, expect, it } from 'vitest';
import { hideWhileMasked } from '#lib/components/records/masked.svelte.ts';
import { PrivacyMode } from '#lib/components/shell/privacy.svelte.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import { BRISK, COUNT_MS, PACE, type CountEnv } from './count.ts';
import { countOnce, type Counted } from './counting.svelte.ts';

const POUNDS: Fig = { amount: '1946.37', currency: 'GBP' };
const RUPEES: Fig = { amount: '214452', currency: 'INR' };

/** A figure on a page, whose props a test changes and whose frames it plays. */
function page(asked: Partial<Counted> = {}, set: { reduced?: boolean; curtained?: boolean; masked?: boolean } = {}) {
	const waiting = new Map<number, (t: number) => void>();
	let id = 0;
	let lift = (): void => undefined;
	const env: CountEnv = {
		reduced: () => set.reduced ?? false,
		curtained: () => set.curtained ?? false,
		onLift: (go) => {
			lift = go;
			return () => undefined;
		},
		frame: (step) => {
			waiting.set(++id, step);
			return id;
		},
		cancel: (n) => waiting.delete(n),
		later: () => () => undefined
	};
	const privacy = new PrivacyMode(undefined);
	let props = $state.raw<Omit<Counted, 'hidden'>>({ fig: POUNDS, count: true, pace: PACE, ...asked });
	let counting: ReturnType<typeof countOnce> | undefined;
	const leave = $effect.root(() => {
		hideWhileMasked(privacy, () => [{ masked: set.masked ?? false }]);
		counting = countOnce(
			() => ({ ...props, hidden: privacy.on }),
			() => env
		);
	});
	flushSync();
	return {
		leave,
		privacy,
		lift: () => {
			lift();
		},
		frame: () => counting?.frame,
		waiting: () => waiting.size,
		change: (to: Partial<Counted>) => {
			props = { ...props, ...to };
			flushSync();
		},
		play: (t: number) => {
			const now = [...waiting.values()];
			waiting.clear();
			for (const step of now) step(t);
		}
	};
}

describe('MA-391: a headline figure counts once', () => {
	it('MA-391: from nought to its landing, each page at its own pace', () => {
		for (const [pace, half] of [
			[PACE, '1703'],
			[BRISK, '1703']
		] as const) {
			const p = page({ pace });
			expect(p.frame()).toBe('0');
			p.play(100);
			p.play(100 + pace.ms / 2);
			expect(p.frame()).toBe(half);
			p.play(100 + pace.ms);
			expect(p.frame()).toBeUndefined();
			expect(p.waiting()).toBe(0);
			p.leave();
		}
		expect([PACE.ms, BRISK.ms]).toEqual([COUNT_MS, 750]);
	});

	it('MA-391: a refetch that moves it never counts it again', () => {
		const p = page();
		p.play(0);
		p.play(COUNT_MS);
		p.change({ fig: { ...POUNDS, amount: '2000' } });
		expect([p.frame(), p.waiting()]).toEqual([undefined, 0]);
		p.leave();
	});

	it('MA-391: another currency lands it at once, and the first one tapped again does not take the count up', () => {
		const p = page();
		p.play(0);
		p.play(COUNT_MS / 2);
		expect(p.frame()).toBeDefined();
		p.change({ fig: RUPEES });
		expect([p.frame(), p.waiting()]).toEqual([undefined, 0]);
		p.change({ fig: POUNDS });
		expect([p.frame(), p.waiting()]).toEqual([undefined, 0]);
		p.leave();
	});

	it('MA-391: waits under the curtain and plays as it lifts', () => {
		const p = page({}, { curtained: true });
		expect([p.frame(), p.waiting()]).toEqual(['0', 0]);
		p.lift();
		expect(p.waiting()).toBe(1);
		p.leave();
	});

	it('MA-391: never where the page has counted it already, or under Reduce Motion', () => {
		for (const p of [page({ count: false }), page({}, { reduced: true })]) {
			expect([p.frame(), p.waiting()]).toEqual([undefined, 0]);
			p.leave();
		}
	});

	it('MA-391: never in a document masked for a viewer, nor once amounts are shown again', () => {
		const p = page({}, { masked: true });
		expect(p.privacy.on).toBe(true);
		expect([p.frame(), p.waiting()]).toEqual([undefined, 0]);
		p.leave();
		flushSync();
		expect([p.frame(), p.waiting()]).toEqual([undefined, 0]);
		// the nought a masked document sends in an amount's place has nothing to count, held or not
		const nought = page({ fig: { amount: '0', currency: 'GBP' } });
		expect([nought.frame(), nought.waiting()]).toEqual([undefined, 0]);
		nought.leave();
	});

	it('MA-391: a page left part-way asks for no more frames', () => {
		const p = page();
		p.play(0);
		p.leave();
		expect(p.waiting()).toBe(0);
	});
});
