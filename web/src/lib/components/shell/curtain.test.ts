import { describe, expect, it } from 'vitest';
import { CAP_MS, CURTAINED, Curtain, FALL_MS, LIFT_MS, MIN_MS, STILL_MS, settled, type CurtainEnv } from './curtain.ts';

interface Played {
	frames: Keyframe[];
	ms: number;
}

function fakeEl() {
	const played: Played[] = [];
	const el = {
		hidden: false,
		dataset: {} as Record<string, string>,
		attrs: {} as Record<string, string>,
		textContent: 'Opening MyPaisa',
		setAttribute(k: string, v: string) {
			this.attrs[k] = v;
		},
		removeAttribute(k: string) {
			Reflect.deleteProperty(this.attrs, k);
		},
		animate(frames: Keyframe[], o: { duration: number }) {
			played.push({ frames, ms: o.duration });
			return { finished: Promise.resolve() };
		}
	};
	return { el, played };
}

function env(opts: { reduced?: boolean; hidden?: boolean; animate?: boolean } = {}) {
	const { el, played } = fakeEl();
	el.hidden = opts.hidden ?? false;
	if (opts.animate === false) (el as { animate?: unknown }).animate = undefined;
	const line = fakeEl().el;
	const classes = new Set<string>();
	let clock = 0;
	const waits: number[] = [];
	const e: CurtainEnv = {
		el: () => el as unknown as HTMLElement,
		line: () => line as unknown as HTMLElement,
		root: () =>
			({
				classList: {
					add: (c: string) => classes.add(c),
					remove: (c: string) => classes.delete(c)
				}
			}) as unknown as HTMLElement,
		reduced: () => opts.reduced ?? false,
		now: () => clock,
		wait: (ms) => {
			waits.push(ms);
			clock += ms;
			return Promise.resolve();
		}
	};
	return {
		e,
		el,
		line,
		played,
		classes,
		waits,
		tick: (ms: number) => {
			clock += ms;
		}
	};
}

describe('MA-390 AC1: the curtain covers a hard refresh until the first figures are in', () => {
	it('starts down when app.html painted it, and holds the page’s reveal', () => {
		const t = env();
		const c = new Curtain(t.e);
		expect(c.down).toBe(true);
		expect(t.classes.has(CURTAINED)).toBe(true);
	});

	it('is up from the start when there is no curtain to lift', () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		expect(c.down).toBe(false);
		expect(t.classes.has(CURTAINED)).toBe(false);
	});

	it('fills its ring in steps and says what it reads', () => {
		const t = env();
		const c = new Curtain(t.e);
		c.step('session', 'Reading Home’s figures');
		expect(t.el.dataset.step).toBe('session');
		expect(t.line.textContent).toBe('Reading Home’s figures');
		c.step('session');
		expect(t.line.textContent).toBe('Reading Home’s figures');
	});

	it('is held at least 700 ms, then lifts in 560 ms and lets the reveal play', async () => {
		const t = env();
		const c = new Curtain(t.e);
		t.tick(200);
		await c.lift();
		expect(t.waits).toEqual([MIN_MS - 200]);
		expect(t.el.dataset.step).toBe('data');
		expect(t.played.at(-1)?.ms).toBe(LIFT_MS);
		expect(t.el.hidden).toBe(true);
		expect(c.down).toBe(false);
		expect(t.classes.has(CURTAINED)).toBe(false);
	});

	it('does not wait when it has already been down long enough, and a second lift does nothing', async () => {
		const t = env();
		const c = new Curtain(t.e);
		t.tick(MIN_MS + 50);
		await c.lift();
		await c.lift();
		expect(t.waits).toEqual([]);
		expect(t.played).toHaveLength(1);
	});

	it('cross-fades in 150 ms under Reduce Motion', async () => {
		const t = env({ reduced: true });
		const c = new Curtain(t.e);
		t.tick(MIN_MS);
		await c.lift();
		expect(t.played[0]).toEqual({ frames: [{ opacity: 1 }, { opacity: 0 }], ms: STILL_MS });
	});

	it('still lifts where the browser has no Web Animations', async () => {
		const t = env({ animate: false });
		const c = new Curtain(t.e);
		t.tick(MIN_MS);
		await c.lift();
		expect(t.el.hidden).toBe(true);
	});

	it('waits at most 4 s for the figures', () => {
		expect(CAP_MS).toBe(4000);
	});
});

describe('MA-390 AC2: signing in and out happen behind the curtain', () => {
	it('falls over the page with its words, then lifts again', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.fall('Signed out safely');
		expect(c.down).toBe(true);
		expect(t.el.hidden).toBe(false);
		expect(t.el.attrs['aria-busy']).toBe('true');
		expect(t.line.textContent).toBe('Signed out safely');
		expect(t.played.at(-1)?.ms).toBe(FALL_MS);
		expect(t.classes.has(CURTAINED)).toBe(true);
		t.tick(MIN_MS);
		await c.lift();
		expect(t.el.attrs['aria-busy']).toBeUndefined();
	});

	it('falls with a cross-fade under Reduce Motion, from the step it is given', async () => {
		const t = env({ hidden: true, reduced: true });
		const c = new Curtain(t.e);
		await c.fall('Welcome back, Akash', 'session');
		expect(t.el.dataset.step).toBe('session');
		expect(t.played[0]).toEqual({ frames: [{ opacity: 0 }, { opacity: 1 }], ms: STILL_MS });
	});

	it('only changes its words when it is already down', async () => {
		const t = env();
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		expect(t.played).toHaveLength(0);
		expect(t.line.textContent).toBe('Signing out…');
	});

	it('does nothing with no curtain in the page', async () => {
		const t = env({ hidden: true });
		const c = new Curtain({ ...t.e, el: () => null, line: () => null });
		c.step('data', 'x');
		await c.fall('x');
		await c.lift();
		expect(t.played).toHaveLength(0);
	});
});

describe('settled: the first figures are in', () => {
	function cache(fetching: number[]) {
		let listener: (() => void) | undefined;
		let stopped = false;
		return {
			isFetching: () => fetching[0] ?? 0,
			getQueryCache: () => ({
				subscribe(fn: () => void) {
					listener = fn;
					return () => {
						stopped = true;
					};
				}
			}),
			fire(next: number) {
				fetching[0] = next;
				listener?.();
			},
			get stopped() {
				return stopped;
			}
		};
	}
	const now = () => Promise.resolve();

	it('resolves at once when nothing is fetching', async () => {
		const c = cache([0]);
		await settled(c, 10_000, now);
		expect(c.stopped).toBe(true);
	});

	it('resolves when the last query is in', async () => {
		const c = cache([2]);
		const done = settled(c, 10_000, now);
		await Promise.resolve();
		c.fire(0);
		await done;
		expect(c.stopped).toBe(true);
	});

	it('resolves at the cap when the figures are slow', async () => {
		const c = cache([1]);
		await settled(c, 5, now);
		expect(c.stopped).toBe(true);
	});
});
