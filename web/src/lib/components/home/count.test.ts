import { afterEach, describe, expect, it, vi } from 'vitest';
import { COUNT_MS, REVEAL_MS, afterReveal, browserCountEnv, countUp, type CountEnv } from './count.ts';

function fakeEnv(opts: { reduced?: boolean; curtained?: boolean } = {}) {
	const frames = new Map<number, (t: number) => void>();
	let next = 0;
	let lift: (() => void) | undefined;
	let stopped = 0;
	const timers: { go: () => void; ms: number; live: boolean }[] = [];
	const env: CountEnv = {
		reduced: () => opts.reduced ?? false,
		curtained: () => opts.curtained ?? false,
		onLift(go) {
			lift = go;
			return () => {
				stopped += 1;
			};
		},
		frame(step) {
			next += 1;
			frames.set(next, step);
			return next;
		},
		cancel(id) {
			frames.delete(id);
		},
		later(go, ms) {
			const t = { go, ms, live: true };
			timers.push(t);
			return () => {
				t.live = false;
			};
		}
	};
	/** Runs every waiting frame at time `t`. */
	const tick = (t: number) => {
		const now = [...frames.entries()];
		frames.clear();
		for (const [, step] of now) step(t);
	};
	return {
		env,
		tick,
		lift: () => lift?.(),
		waiting: () => frames.size,
		timers,
		get stopped() {
			return stopped;
		}
	};
}

describe('MA-390 AC3: a page’s headline figure counts up once as it reveals', () => {
	it('counts from nought to the figure in frames, then hands back to the figure itself', () => {
		const f = fakeEnv();
		const shown: (string | undefined)[] = [];
		countUp('444951', (v) => shown.push(v), false, f.env);
		expect(shown).toEqual(['0']);
		f.tick(1000);
		f.tick(1000 + COUNT_MS / 2);
		f.tick(1000 + COUNT_MS);
		expect(shown[1]).toBe('0');
		const mid = Number(shown[2]);
		expect(mid).toBeGreaterThan(222_000);
		expect(mid).toBeLessThan(444_951);
		expect(shown.at(-1)).toBeUndefined();
		expect(f.waiting()).toBe(0);
	});

	it('counts down to a figure below nought too', () => {
		const f = fakeEnv();
		const shown: (string | undefined)[] = [];
		countUp('-1200', (v) => shown.push(v), false, f.env);
		f.tick(0);
		f.tick(COUNT_MS / 3);
		expect(Number(shown[2])).toBeLessThan(0);
	});

	it('has no count with amounts hidden, under Reduce Motion, or for nought or no number', () => {
		for (const [to, hidden, reduced] of [
			['500', true, false],
			['500', false, true],
			['0', false, false],
			['abc', false, false]
		] as const) {
			const f = fakeEnv({ reduced });
			const show = vi.fn();
			countUp(to, show, hidden, f.env)();
			expect(show).not.toHaveBeenCalled();
			expect(f.waiting()).toBe(0);
		}
	});

	it('waits while the curtain is down and plays as it lifts', () => {
		const f = fakeEnv({ curtained: true });
		const shown: (string | undefined)[] = [];
		const stop = countUp('900', (v) => shown.push(v), false, f.env);
		expect(f.waiting()).toBe(0);
		expect(shown).toEqual(['0']);
		f.lift();
		expect(f.waiting()).toBe(1);
		f.tick(0);
		f.tick(COUNT_MS);
		expect(shown.at(-1)).toBeUndefined();
		stop();
		expect(f.stopped).toBe(1);
		// stopped after it landed: nothing more is shown
		expect(shown.filter((v) => v === undefined)).toHaveLength(1);
	});

	it('a stop part-way lands the figure at once and asks for no more frames', () => {
		const f = fakeEnv();
		const shown: (string | undefined)[] = [];
		const stop = countUp('900', (v) => shown.push(v), false, f.env);
		f.tick(0);
		stop();
		expect(shown.at(-1)).toBeUndefined();
		expect(f.waiting()).toBe(0);
		f.lift();
		expect(f.waiting()).toBe(0);
	});
});

describe('MA-390 AC3: a page’s cascade plays once', () => {
	it('settles a cascade’s length after the figures land', () => {
		const f = fakeEnv();
		const go = vi.fn();
		const stop = afterReveal(go, f.env);
		expect(f.timers).toHaveLength(1);
		expect(f.timers[0]?.ms).toBe(REVEAL_MS);
		f.timers[0]?.go();
		expect(go).toHaveBeenCalledTimes(1);
		stop();
		expect(f.timers[0]?.live).toBe(false);
	});

	it('waits for the curtain, and a stop before it lifts leaves nothing waiting', () => {
		const f = fakeEnv({ curtained: true });
		const go = vi.fn();
		const stop = afterReveal(go, f.env);
		expect(f.timers).toHaveLength(0);
		f.lift();
		expect(f.timers).toHaveLength(1);
		stop();
		expect(f.stopped).toBe(1);
		expect(f.timers[0]?.live).toBe(false);
	});
});

describe('the browser’s count environment', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('reads Reduce Motion and the curtain, and watches the curtain lift once', () => {
		const classes = new Set(['mp-curtained']);
		const root = { classList: { contains: (c: string) => classes.has(c) } };
		let fire: (() => void) | undefined;
		let disconnected = 0;
		class FakeObserver {
			constructor(cb: () => void) {
				fire = cb;
			}
			observe() {
				return undefined;
			}
			disconnect() {
				disconnected += 1;
			}
		}
		vi.stubGlobal('document', { documentElement: root });
		vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
		vi.stubGlobal('MutationObserver', FakeObserver);
		vi.stubGlobal('requestAnimationFrame', () => 7);
		const cancelled: number[] = [];
		vi.stubGlobal('cancelAnimationFrame', (id: number) => cancelled.push(id));

		const env = browserCountEnv();
		expect(env.reduced()).toBe(true);
		expect(env.curtained()).toBe(true);
		const go = vi.fn();
		const stop = env.onLift(go);
		fire?.();
		expect(go).not.toHaveBeenCalled();
		classes.clear();
		fire?.();
		expect(go).toHaveBeenCalledTimes(1);
		expect(disconnected).toBe(1);
		stop();
		expect(disconnected).toBe(2);
		expect(env.frame(() => undefined)).toBe(7);
		env.cancel(7);
		expect(cancelled).toEqual([7]);
		vi.useFakeTimers();
		const later = vi.fn();
		env.later(later, 50)();
		env.later(later, 50);
		vi.advanceTimersByTime(60);
		expect(later).toHaveBeenCalledTimes(1);
		vi.useRealTimers();
	});
});
