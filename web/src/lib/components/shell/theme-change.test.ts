import { describe, expect, it, vi } from 'vitest';
import {
	CIRCLE,
	CIRCLE_MS,
	FADE_MS,
	FADING,
	STILL_MS,
	TAP_FRESH_MS,
	Taps,
	changeTheme,
	circle,
	reach,
	type ThemeEnv
} from './theme-change.ts';

function setup(opts: { reduced?: boolean; vt?: boolean; skipped?: boolean } = {}) {
	const classes = new Set<string>();
	const style: Record<string, string> = {};
	const animations: { frames: unknown; o: unknown }[] = [];
	const later: { fn: () => void; ms: number }[] = [];
	const order: string[] = [];
	const root = {
		classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
		style: { setProperty: (k: string, v: string) => (style[k] = v) },
		animate: (frames: unknown, o: unknown) => animations.push({ frames, o })
	} as unknown as HTMLElement;
	const env: ThemeEnv = {
		root: () => root,
		reduced: () => opts.reduced ?? false,
		transition:
			opts.vt === false
				? undefined
				: (update) => {
						order.push(`transition (circle class ${classes.has(CIRCLE) ? 'on' : 'off'})`);
						update();
						return { ready: opts.skipped ? Promise.reject(new Error('skipped')) : Promise.resolve() };
					},
		size: () => ({ w: 1440, h: 900 }),
		later: (fn, ms) => later.push({ fn, ms })
	};
	const commit = vi.fn(() => {
		order.push(`commit (fading ${classes.has(FADING) ? 'on' : 'off'})`);
	});
	return { env, classes, style, animations, later, order, commit };
}

describe('MA-390 2a: the light spreads from your tap', () => {
	it('reaches the farthest corner from the tap', () => {
		expect(reach({ x: 0, y: 0 }, { w: 300, h: 400 })).toBe(500);
		expect(reach({ x: 300, y: 400 }, { w: 300, h: 400 })).toBe(500);
		expect(circle(12, { x: 3, y: 4 })).toBe('circle(12px at 3px 4px)');
	});

	it('grows the new theme as a circle from the tap, in 520 ms, as one View Transition', async () => {
		const t = setup();
		changeTheme(t.env, t.commit, { x: 1300, y: 60 });
		expect(t.order).toEqual(['transition (circle class on)', 'commit (fading off)']);
		await Promise.resolve();
		await Promise.resolve();
		expect(t.animations).toHaveLength(1);
		const r = reach({ x: 1300, y: 60 }, { w: 1440, h: 900 });
		expect(t.animations[0]).toEqual({
			frames: { clipPath: ['circle(0px at 1300px 60px)', `circle(${String(r)}px at 1300px 60px)`] },
			o: expect.objectContaining({ duration: CIRCLE_MS, pseudoElement: '::view-transition-new(root)' }) as unknown
		});
		t.later.forEach((l) => {
			l.fn();
		});
		expect(t.classes.has(CIRCLE)).toBe(false);
	});

	it('still makes the change when the browser skips the transition', async () => {
		const t = setup({ skipped: true });
		changeTheme(t.env, t.commit, { x: 1, y: 1 });
		await new Promise((done) => setTimeout(done, 0));
		expect(t.commit).toHaveBeenCalledOnce();
		expect(t.animations).toHaveLength(0);
	});

	it('cross-fades in 200 ms when the system made the change, with no tap', () => {
		const t = setup();
		changeTheme(t.env, t.commit);
		expect(t.order).toEqual(['commit (fading on)']);
		expect(t.style['--tc-d']).toBe(`${String(FADE_MS)}ms`);
		expect(t.later[0]?.ms).toBe(FADE_MS + 50);
		t.later[0]?.fn();
		expect(t.classes.has(FADING)).toBe(false);
	});

	it('cross-fades in a browser with no View Transitions', () => {
		const t = setup({ vt: false });
		changeTheme(t.env, t.commit, { x: 1, y: 1 });
		expect(t.order).toEqual(['commit (fading on)']);
	});

	it('cross-fades in 150 ms under Reduce Motion, tap or not', () => {
		const t = setup({ reduced: true });
		changeTheme(t.env, t.commit, { x: 1, y: 1 });
		expect(t.style['--tc-d']).toBe(`${String(STILL_MS)}ms`);
		expect(t.animations).toHaveLength(0);
	});
});

describe('Taps: where a change grows from', () => {
	const box = (left: number, top: number, width: number, height: number) => ({
		getBoundingClientRect: () => ({ left, top, width, height })
	});

	it('is the last tap while it is fresh', () => {
		let now = 0;
		const taps = new Taps(() => now);
		taps.tap(100, 40);
		now = TAP_FRESH_MS;
		expect(taps.point(box(0, 0, 10, 10))).toEqual({ x: 100, y: 40 });
		now = TAP_FRESH_MS + 1;
		expect(taps.point(box(0, 0, 10, 10))).toEqual({ x: 5, y: 5 });
	});

	it('is the focused control’s centre after a key press, and nothing with nothing focused', () => {
		const taps = new Taps(() => 0);
		taps.tap(100, 40);
		taps.key();
		expect(taps.point(box(10, 20, 40, 20))).toEqual({ x: 30, y: 30 });
		expect(taps.point(null)).toBeUndefined();
		expect(taps.point(box(0, 0, 0, 0))).toBeUndefined();
	});

	it('listens on the window for taps and keys, and stops', () => {
		const added = new Map<string, (e: unknown) => void>();
		const removed: string[] = [];
		const win = {
			addEventListener: (type: string, fn: (e: unknown) => void) => added.set(type, fn),
			removeEventListener: (type: string) => removed.push(type)
		} as unknown as Window;
		const taps = new Taps(() => 0);
		const stop = taps.watch(win);
		added.get('pointerdown')?.({ clientX: 7, clientY: 8 });
		expect(taps.point(null)).toEqual({ x: 7, y: 8 });
		added.get('keydown')?.({});
		expect(taps.point(null)).toBeUndefined();
		stop();
		expect(removed).toEqual(['pointerdown', 'keydown']);
	});
});
