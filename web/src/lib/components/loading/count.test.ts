import { afterEach, describe, expect, it, vi } from 'vitest';
import { BRISK, COUNT_MS, REVEAL_MS, afterReveal, browserCountEnv, countUp, type CountEnv } from './count.ts';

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

describe('MA-391: the brisk count (Budget’s surplus, the Projection’s end year) keeps its own pace', () => {
	/** Every frame a brisk count shows, one each 50 ms, until it lands. */
	function brisk(to: string) {
		const f = fakeEnv();
		const shown: (string | undefined)[] = [];
		countUp(to, (v) => shown.push(v), false, f.env, BRISK);
		let t = 0;
		for (; f.waiting() > 0; t += 50) f.tick(t);
		return { shown, took: t - 50 };
	}

	it('takes 750 ms, fast then settling, in whole units that only rise', () => {
		const { shown, took } = brisk('1000');
		expect(took).toBe(750);
		const seen = shown.slice(0, -1).map(Number);
		expect(shown.at(-1)).toBeUndefined();
		expect(seen.every(Number.isInteger)).toBe(true);
		expect(seen).toEqual([...seen].sort((a, b) => a - b));
		// half way through its time it is most of the way there
		expect(seen[Math.ceil(seen.length / 2)]).toBeGreaterThan(800);
	});

	it('never shows the figure’s last unit before it lands, however small; the other pace may', () => {
		for (const [to, last] of [
			['3', 2],
			['1946.37', 1945],
			['-1200', -1199]
		] as const) {
			const { shown, took } = brisk(to);
			expect(took).toBe(750);
			expect(Math.abs(Number(shown.at(-2)))).toBeLessThanOrEqual(Math.abs(last));
		}
		const f = fakeEnv();
		const shown: (string | undefined)[] = [];
		countUp('3', (v) => shown.push(v), false, f.env);
		f.tick(0);
		f.tick(COUNT_MS / 2);
		expect(shown.at(-1)).toBeUndefined();
	});

	it('starts below nought at 0, never -0', () => {
		expect(brisk('-1200').shown.slice(0, 2)).toEqual(['0', '0']);
	});

	it('holds at its start however long the curtain is down', () => {
		const f = fakeEnv({ curtained: true });
		const shown: (string | undefined)[] = [];
		countUp('500', (v) => shown.push(v), false, f.env, BRISK);
		f.tick(4000);
		expect(shown).toEqual(['0']);
		f.lift();
		f.tick(4016);
		expect(shown.at(-1)).toBe('0');
		f.tick(4016 + BRISK.ms);
		expect(shown.at(-1)).toBeUndefined();
	});

	it('a stop before the curtain lifts leaves nothing to play', () => {
		const f = fakeEnv({ curtained: true });
		const shown: (string | undefined)[] = [];
		countUp('500', (v) => shown.push(v), false, f.env, BRISK)();
		f.lift();
		expect(f.waiting()).toBe(0);
		expect(shown).toEqual(['0', undefined]);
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
