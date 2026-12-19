import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	AHEAD_MS,
	ARRIVE_MS,
	ARRIVING,
	BEAT_MS,
	BOUNCE_MS,
	BOX_DOWN_MS,
	BOX_MS,
	CAP_MS,
	CASCADE_MS,
	CURTAINED,
	Curtain,
	DONE_HOLD_MS,
	DONE_LINE_AT,
	DRAIN_AT,
	DRAIN_MS,
	FADE_MS,
	COVERED_AT,
	FALL_MS,
	LAND_AT,
	LAND_MS,
	LAUNCH_LIFT_MS,
	LIFT_MS,
	MIN_MS,
	NAME_AT,
	OPENING,
	RING_AT,
	RING_FULL_MS,
	STILL_HOLD_MS,
	STILL_MS,
	STILL_STEP_MS,
	TRACK_AT,
	TRAVEL_MS,
	UP_MS,
	WELCOME_HOLD_MS,
	BACK,
	BACK_SUB,
	BACK_WORDS_AT,
	BRAND_IN_MS,
	CENTER_MS,
	CHECKING,
	CHECKING_SUB,
	CREEP_AT,
	CREEP_MS,
	CREEP_TO,
	DRAWN_MS,
	FAST_RATE,
	GATHERING,
	GATHER_CASCADE_MS,
	GATHER_FADE_AT,
	GATHER_FADE_MS,
	GATHER_MS,
	GO_AT,
	GO_MS,
	GOING,
	GOING_SUB,
	HANDING,
	HAND_CAP_MS,
	HAND_RING_AT,
	HOME_MS,
	LANDED_AT,
	ORBIT_OUT_MS,
	PAIR_AT,
	PAIR_MS,
	PAIR_OUT_MS,
	PRESS_AT,
	RELEASE_AT,
	RING_CLOSE_MS,
	RING_OUT_MS,
	SETTLE_MS,
	SLOW_AT,
	SLOW_SUB,
	SLOW_UNSURE_SUB,
	STAYED_MS,
	STILL_CHECKING,
	STOP_MS,
	SUB_AT,
	WORDS_AT,
	WORDS_OUT_MS,
	measureGather,
	settled,
	swapTheme,
	timer,
	tokenEase,
	watchStay,
	type CurtainEnv,
	type Gather,
	type Part
} from './curtain.ts';

/** One animation as the curtain asked for it: which element, its frames and options, and the clock when it began. */
interface Played {
	who: string;
	frames: Keyframe[];
	ms: number;
	delay: number;
	easing: string | undefined;
	fill: string | undefined;
	iterations: number | undefined;
	at: number;
}

function env(
	opts: {
		reduced?: boolean;
		hidden?: boolean;
		animate?: boolean;
		origin?: { x: number; y: number; scale: number } | null;
		handing?: boolean;
		paintedAt?: number;
		gather?: Gather | null;
		transforms?: Partial<Record<Part, string>>;
		/** The clock stands still: no wait ever ends (to see what is said before one does). */
		frozen?: boolean;
		/** The curtain's own animations never finish (to see what waits for one to end, R2-f3). */
		pending?: boolean;
	} = {}
) {
	let clock = 0;
	const log: Played[] = [];
	// every animation's start and every cancel, in the order they happened (the fake clock does not move in a fade)
	const events: string[] = [];
	const said: { at: number; text: string }[] = [];
	// the curtain's pending animations, ended by finish()
	const finishers: (() => void)[] = [];
	const steps: { at: number; step: string }[] = [];
	function fake(who: string) {
		const node = {
			hidden: false,
			dataset: {} as Record<string, string>,
			attrs: {} as Record<string, string>,
			textContent: '',
			cancelled: 0,
			/** The clock at each cancel of an animation on this element. */
			cancelledAt: [] as number[],
			setAttribute(k: string, v: string) {
				this.attrs[k] = v;
			},
			removeAttribute(k: string) {
				Reflect.deleteProperty(this.attrs, k);
			},
			animate(frames: Keyframe[], o: KeyframeAnimationOptions) {
				events.push(`start ${who} ${String(o.duration)}`);
				log.push({
					who,
					frames,
					ms: Number(o.duration),
					delay: o.delay ?? 0,
					easing: o.easing,
					fill: o.fill,
					iterations: o.iterations,
					at: clock
				});
				return {
					finished:
						opts.pending && who === 'curtain'
							? new Promise<void>((done) => {
									finishers.push(done);
								})
							: Promise.resolve(),
					cancel: () => {
						node.cancelled += 1;
						node.cancelledAt.push(clock);
						events.push(`cancel ${who}`);
					}
				};
			}
		};
		return node;
	}
	const el = fake('curtain');
	el.hidden = opts.hidden ?? false;
	if (opts.animate === false) (el as { animate?: unknown }).animate = undefined;
	// the ring's step, as the page would see it change
	const store: Record<string, string> = {};
	el.dataset = new Proxy(store, {
		set(target, key: string, value: string) {
			target[key] = value;
			if (key === 'step') steps.push({ at: clock, step: value });
			return true;
		}
	});
	const line = fake('line');
	let lineText = 'Opening MyPaisa';
	Object.defineProperty(line, 'textContent', {
		get: () => lineText,
		set: (v: string) => {
			lineText = v;
			said.push({ at: clock, text: v });
		}
	});
	const parts = new Map<Part, ReturnType<typeof fake>>();
	const part = (name: Part) => {
		if (!parts.has(name)) {
			const p = fake(name);
			if (name === 'done' || name === 'sub') p.attrs.hidden = '';
			parts.set(name, p);
		}
		return parts.get(name);
	};
	const classes = new Set<string>();
	const waits: number[] = [];
	const drawn: { at: number; rate: number }[] = [];
	// the page under the curtain, made inert while the hand-off covers it
	const page = Object.assign(fake('page'), {
		/** What the page holds: its Google button and its other links (MA-436). */
		inside: new Set<unknown>(),
		contains(node: unknown) {
			return this.inside.has(node);
		}
	});
	// the keyboard's focus (MA-436): the body until something on the page takes it
	const doc: { body?: unknown } = {};
	const body = { name: 'body', ownerDocument: doc };
	doc.body = body;
	let focus: unknown = body;
	/** An element on the page that can take the focus; `isConnected` false once it has left the page. */
	const focusTarget = (name: string) => {
		const node = {
			name,
			isConnected: true,
			ownerDocument: doc,
			focusedAt: [] as number[],
			focus(o?: FocusOptions) {
				events.push(`focus ${name} ${String(o?.preventScroll ?? false)}`);
				this.focusedAt.push(clock);
				focus = node;
			}
		};
		page.inside.add(node);
		return node;
	};
	// the hand-off's watches (F2): its cap, and whether the browser left
	const timers: { ms: number; fn: () => void; off: boolean }[] = [];
	const stays: { ms: number; back: () => void; off: boolean }[] = [];
	// every line the sub says, in order
	const subs: string[] = [];
	// the browser's bar: true when it took the curtain's navy, false when the page's own (R1-f6)
	const themes: { at: number; down: boolean }[] = [];
	const e: CurtainEnv = {
		el: () => el as unknown as HTMLElement,
		line: () => line as unknown as HTMLElement,
		part: (name) => part(name) as unknown as Element,
		page: () => page as unknown as Element,
		focused: () => focus as Element | null,
		root: () =>
			({
				classList: {
					add: (c: string) => classes.add(c),
					remove: (c: string) => classes.delete(c)
				}
			}) as unknown as HTMLElement,
		reduced: () => opts.reduced ?? false,
		ease: (token) => `ease:${token}`,
		origin: () => (opts.origin === undefined ? { x: -400, y: -300, scale: 0.56 } : opts.origin),
		handing: () => opts.handing ?? false,
		paintedAt: () => opts.paintedAt ?? 0,
		drawn: (rate) => {
			drawn.push({ at: clock, rate });
			return Promise.resolve();
		},
		gather: () => opts.gather ?? null,
		transformOf: (name) => opts.transforms?.[name] ?? null,
		now: () => clock,
		wait: (ms) => {
			waits.push(ms);
			if (opts.frozen) return new Promise(() => undefined);
			clock += ms;
			return Promise.resolve();
		},
		later: (fn, ms) => {
			const t = { ms, fn, off: false };
			timers.push(t);
			return () => {
				t.off = true;
			};
		},
		stayed: (back, ms) => {
			const w = { ms, back, off: false };
			stays.push(w);
			return () => {
				w.off = true;
			};
		},
		theme: (down) => {
			themes.push({ at: clock, down });
			events.push(`theme ${String(down)}`);
		}
	};
	const sub = part('sub');
	if (sub) {
		let text = '';
		Object.defineProperty(sub, 'textContent', {
			get: () => text,
			set: (v: string) => {
				text = v;
				subs.push(v);
			}
		});
	}
	return {
		e,
		el,
		line,
		part,
		log,
		said,
		steps,
		classes,
		waits,
		drawn,
		page,
		body,
		focusTarget,
		/** The keyboard's focus moves to `node` (the body when `inert` blurs what had it). */
		focusOn: (node: unknown) => {
			focus = node;
		},
		get focus() {
			return focus;
		},
		timers,
		stays,
		subs,
		themes,
		events,
		/** Every watch still armed, its time come. */
		fire: () => {
			for (const t of timers.filter((w) => !w.off)) t.fn();
		},
		/** Every pending animation of the curtain's own ends. */
		finish: () => {
			for (const done of finishers.splice(0)) done();
		},
		played: () => log.filter((p) => p.who === 'curtain'),
		of: (who: string) => log.filter((p) => p.who === who),
		get clock() {
			return clock;
		},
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
		expect(c.arriving).toBe(false);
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

	it('MA-435 AC3: with no navy hero, closes its ring in 240 ms, is held at least 700 ms from the first paint, then lifts in 560 ms on --mo-sheet (1c)', async () => {
		const t = env();
		const c = new Curtain(t.e);
		t.tick(200);
		await c.lift();
		expect(t.waits).toEqual([RING_CLOSE_MS, MIN_MS - 200 - RING_CLOSE_MS]);
		expect(t.el.dataset.step).toBe('data');
		expect(t.played().at(-1)).toMatchObject({ ms: LAUNCH_LIFT_MS, easing: 'ease:mo-sheet' });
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
		expect(t.waits).toEqual([RING_CLOSE_MS]);
		expect(t.played()).toHaveLength(1);
	});

	it('cross-fades in 150 ms under Reduce Motion', async () => {
		const t = env({ reduced: true });
		const c = new Curtain(t.e);
		t.tick(MIN_MS);
		await c.lift();
		expect(t.played()[0]).toMatchObject({ frames: [{ opacity: 1 }, { opacity: 0 }], ms: STILL_MS, easing: 'linear' });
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
		expect(t.page.attrs['aria-busy']).toBe('true');
		expect(t.el.attrs['aria-busy']).toBeUndefined();
		expect(t.line.textContent).toBe('Signed out safely');
		expect(t.played().at(-1)?.ms).toBe(FALL_MS);
		expect(t.classes.has(CURTAINED)).toBe(true);
		t.tick(MIN_MS);
		await c.lift();
		expect(t.page.attrs['aria-busy']).toBeUndefined();
	});

	it('falls with a cross-fade under Reduce Motion, from the step it is given', async () => {
		const t = env({ hidden: true, reduced: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…', 'session');
		expect(t.el.dataset.step).toBe('session');
		expect(t.played()[0]).toMatchObject({ frames: [{ opacity: 0 }, { opacity: 1 }], ms: STILL_MS });
	});

	it('only changes its words when it is already down', async () => {
		const t = env();
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		expect(t.played()).toHaveLength(0);
		expect(t.line.textContent).toBe('Signing out…');
	});

	it('does nothing with no curtain in the page', async () => {
		const t = env({ hidden: true });
		const c = new Curtain({ ...t.e, el: () => null, line: () => null });
		c.step('data', 'x');
		await c.fall('x');
		await c.done('x', 'y');
		await c.arrive('x');
		await c.lift();
		expect(t.log).toHaveLength(0);
	});
});

describe('MA-432 AC3: signing out, the curtain rises, the mark lands and the ring drains (board A, a2)', () => {
	it('rises 200 ms after Sign out, from the foot of the window, in 640 ms on the soft spring', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		expect(t.waits).toEqual([BEAT_MS]);
		expect(t.el.dataset.mode).toBe('out');
		expect(t.played()).toEqual([
			expect.objectContaining({
				frames: [{ transform: 'translateY(calc(100% + 8px))' }, { transform: 'none' }],
				ms: 640,
				easing: 'ease:mo-spring-soft',
				at: BEAT_MS
			})
		]);
	});

	it('lands the mark in its ring, brings up the name and drains the ring once, each at its time', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		expect(t.of('mark')).toEqual([
			expect.objectContaining({
				frames: [
					{ opacity: 0, transform: 'translateY(36px) scale(0.72)' },
					{ opacity: 1, transform: 'none' }
				],
				ms: 520,
				delay: 320,
				easing: 'ease:mo-spring-soft',
				fill: 'backwards'
			})
		]);
		expect(t.of('name')).toEqual([expect.objectContaining({ ms: 340, delay: 440, easing: 'ease:mo-smooth' })]);
		expect(t.of('fill')).toEqual([
			expect.objectContaining({
				frames: [{ strokeDashoffset: 0 }, { strokeDashoffset: 100 }],
				ms: 720,
				delay: 660,
				easing: 'ease:mo-smooth'
			})
		]);
	});

	it('says “Signed out safely” and its line only once the ring has drained, rising 8 px in 340 ms', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		t.tick(300); // the api answered
		await c.done('Signed out safely', 'This browser has forgotten your sign-in.');
		expect(t.clock).toBe(BEAT_MS + DRAIN_AT + DRAIN_MS);
		expect(t.part('doneText')?.textContent).toBe('Signed out safely');
		expect(t.part('sub')?.textContent).toBe('This browser has forgotten your sign-in.');
		expect(t.part('done')?.attrs.hidden).toBeUndefined();
		expect(t.part('sub')?.attrs.hidden).toBeUndefined();
		const up = [
			{ opacity: 0, transform: 'translateY(8px)' },
			{ opacity: 1, transform: 'none' }
		];
		expect(t.of('done')).toEqual([
			expect.objectContaining({ frames: up, ms: 340, delay: 0, easing: 'ease:mo-smooth' })
		]);
		expect(t.of('sub')).toEqual([expect.objectContaining({ frames: up, ms: 340, delay: 70 })]);
	});

	it('holds at least 1 s on “Signed out safely”, then fades in 320 ms as the sign-in box rises in 380 ms', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		await c.done('Signed out safely', 'line');
		const said = t.clock;
		t.tick(250);
		c.step('session'); // the layout, on the sign-in page
		await c.lift();
		expect(t.waits.at(-1)).toBe(DONE_HOLD_MS - 250);
		expect(t.played().at(-1)).toMatchObject({ frames: [{ opacity: 1 }, { opacity: 0 }], ms: 320, easing: 'linear' });
		expect(t.played().at(-1)?.at).toBe(said + DONE_HOLD_MS);
		expect(t.of('doorBox')).toEqual([
			expect.objectContaining({
				frames: [
					{ opacity: 0, transform: 'translateY(8px)' },
					{ opacity: 1, transform: 'none' }
				],
				ms: 380,
				easing: 'ease:mo-smooth'
			})
		]);
		// hidden again, as app.html leaves it after a launch
		expect(t.el.hidden).toBe(true);
		expect(t.el.dataset.mode).toBeUndefined();
		expect(t.part('done')?.attrs.hidden).toBe('');
		expect(t.part('sub')?.attrs.hidden).toBe('');
	});

	it('when the api could not be reached it never says “safely”: it holds the least, then fades', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		await c.lift();
		expect(t.waits).toEqual([BEAT_MS, MIN_MS]);
		expect(t.part('done')?.attrs.hidden).toBe('');
		expect(t.of('done')).toHaveLength(0);
		expect(t.said.map((s) => s.text)).not.toContain('Signed out safely');
		expect(t.played().at(-1)?.ms).toBe(FADE_MS);
	});
});

describe('MA-432 AC3: signing in, the mark leads, bounces once, and the curtain lifts away (board A, a3)', () => {
	async function signIn(t: ReturnType<typeof env>) {
		const c = new Curtain(t.e);
		// the line holds the door's last words, from its own launch
		t.line.textContent = 'Checking it’s you';
		t.said.length = 0;
		await c.arrive('Welcome back, Akash');
		return c;
	}

	it('fades over the door in 260 ms as its box steps down, and keeps the welcome for the close', async () => {
		const t = env({ hidden: true });
		const c = await signIn(t);
		expect(c.down).toBe(true);
		expect(c.arriving).toBe(true);
		expect(t.el.dataset.mode).toBe('in');
		expect(t.played()[0]).toMatchObject({ frames: [{ opacity: 0 }, { opacity: 1 }], ms: 260, easing: 'linear', at: 0 });
		expect(t.of('doorBox')).toEqual([
			expect.objectContaining({
				frames: [
					{ opacity: 1, transform: 'none' },
					{ opacity: 0, transform: 'translateY(8px)' }
				],
				ms: 200,
				fill: 'forwards'
			})
		]);
		expect(t.said.map((s) => s.text)).not.toContain('Welcome back, Akash');
	});

	it('the door’s mark travels into the ring in 620 ms on --mo-travel; the track and the words come in at 480 ms', async () => {
		const t = env({ hidden: true, origin: { x: -400, y: -300, scale: 0.56 } });
		await signIn(t);
		expect(t.of('mark')).toEqual([
			expect.objectContaining({
				frames: [{ transform: 'translate(-400px, -300px) scale(0.56)' }, { transform: 'none' }],
				ms: 620,
				easing: 'ease:mo-travel',
				fill: 'backwards'
			})
		]);
		expect(t.of('track')).toEqual([expect.objectContaining({ ms: 150, delay: 480, easing: 'linear' })]);
		expect(t.of('name')).toEqual([expect.objectContaining({ ms: 340, delay: 480 })]);
		expect(t.of('line').some((p) => p.delay === 480)).toBe(true);
	});

	it('with no door mark to leave from, the mark lands in its ring instead', async () => {
		const t = env({ hidden: true, origin: null });
		await signIn(t);
		expect(t.of('mark')[0]).toMatchObject({ ms: LAND_MS, easing: 'ease:mo-spring-soft' });
	});

	it('the ring fills 35%, 60%, full no sooner than 0.6, 1.05 and 1.5 s, then the mark bounces once with the welcome', async () => {
		const t = env({ hidden: true });
		const c = await signIn(t);
		c.step('session', 'Reading Home’s figures'); // the layout, once Home is in
		await c.lift();
		expect(t.steps.filter((s) => s.at > 0)).toEqual([
			{ at: 600, step: 'shell' },
			{ at: 1050, step: 'session' },
			{ at: 1500, step: 'data' }
		]);
		expect(t.said).toEqual([
			{ at: 0, text: OPENING },
			{ at: 1050, text: 'Reading Home’s figures' },
			{ at: 2000, text: 'Welcome back, Akash' }
		]);
		expect(t.of('logo')).toEqual([
			expect.objectContaining({
				frames: [
					{ transform: 'none', easing: 'ease:mo-snappy' },
					{ transform: 'scale(1.1)', offset: 0.35, easing: 'ease:mo-bouncy' },
					{ transform: 'none' }
				],
				ms: 460,
				at: 2000
			})
		]);
	});

	it('lifts away at 2.6 s in 640 ms on the soft spring, its content 56 px ahead, as the cards cascade in', async () => {
		const t = env({ hidden: true });
		const c = await signIn(t);
		await c.lift();
		const lift = t.played().at(-1);
		expect(lift).toMatchObject({
			frames: [{ transform: 'none' }, { transform: 'translateY(calc(-100% - 48px))' }],
			ms: 640,
			easing: 'ease:mo-spring-soft',
			at: 2600
		});
		expect(t.of('in')).toEqual([
			expect.objectContaining({
				frames: [
					{ opacity: 1, transform: 'none' },
					{ opacity: 0, transform: 'translateY(-56px)' }
				],
				ms: 380,
				at: 2600,
				fill: 'forwards'
			})
		]);
		expect(t.part('in')?.cancelled).toBe(1); // put back once the curtain is hidden
		expect(t.classes.has(CURTAINED)).toBe(false);
		expect(t.waits.at(-1)).toBe(CASCADE_MS - LIFT_MS);
		expect(t.classes.has(ARRIVING)).toBe(false);
		expect(c.down).toBe(false);
		expect(c.arriving).toBe(false);
		expect(t.el.dataset.ring).toBeUndefined();
	});

	it('a page that is slow to read keeps the ring at its step: it closes when the figures are in, not before', async () => {
		const t = env({ hidden: true });
		const c = await signIn(t);
		t.tick(3500);
		const late = t.clock;
		c.step('session');
		await c.lift();
		const data = t.steps.find((s) => s.step === 'data');
		expect(data?.at).toBe(late);
		expect(t.played().at(-1)?.at).toBe(late + RING_FULL_MS + WELCOME_HOLD_MS);
	});
});

describe('MA-432 AC3: under Reduce Motion every change is a 150 ms cross-fade and nothing travels (board A, a4)', () => {
	it('signing in: a cross-fade in, the ring jumps every 500 ms, the welcome held 800 ms, a cross-fade out', async () => {
		const t = env({ hidden: true, reduced: true });
		const c = new Curtain(t.e);
		await c.arrive('Welcome back, Akash');
		expect(t.el.dataset.ring).toBeUndefined();
		c.step('session', 'Reading Home’s figures');
		await c.lift();
		expect(t.steps).toEqual([
			{ at: 0, step: 'shell' },
			{ at: 0, step: 'shell' },
			{ at: 500, step: 'session' },
			{ at: 1000, step: 'data' }
		]);
		expect(t.said.at(-1)).toEqual({ at: 1000, text: 'Welcome back, Akash' });
		expect(t.played()).toEqual([
			expect.objectContaining({ frames: [{ opacity: 0 }, { opacity: 1 }], ms: 150, easing: 'linear' }),
			expect.objectContaining({ frames: [{ opacity: 1 }, { opacity: 0 }], ms: 150, easing: 'linear', at: 1800 })
		]);
		for (const still of ['mark', 'logo', 'track', 'name', 'in', 'doorBox']) expect(t.of(still)).toEqual([]);
		expect(t.classes.has(ARRIVING)).toBe(false);
	});

	it('signing out: a cross-fade in at once, the ring already empty, “Signed out safely” there at once, held 1 s', async () => {
		const t = env({ hidden: true, reduced: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		expect(t.waits).toEqual([]);
		expect(t.el.dataset.mode).toBe('out');
		await c.done('Signed out safely', 'line');
		expect(t.waits).toEqual([]);
		expect(t.part('done')?.attrs.hidden).toBeUndefined();
		await c.lift();
		expect(t.waits).toEqual([DONE_HOLD_MS]);
		expect(t.played().map((p) => p.ms)).toEqual([STILL_MS, STILL_MS]);
		for (const still of ['mark', 'name', 'fill', 'done', 'sub', 'doorBox']) expect(t.of(still)).toEqual([]);
	});
});

describe('MA-432 AC4: the curtain keeps the board’s timings, and nothing loops', () => {
	it('holds a2’s, a3’s and a4’s numbers', () => {
		expect({ BEAT_MS, FALL_MS, LAND_AT, LAND_MS, NAME_AT, UP_MS, DRAIN_AT, DRAIN_MS, DONE_LINE_AT }).toEqual({
			BEAT_MS: 200,
			FALL_MS: 640,
			LAND_AT: 320,
			LAND_MS: 520,
			NAME_AT: 440,
			UP_MS: 340,
			DRAIN_AT: 660,
			DRAIN_MS: 720,
			DONE_LINE_AT: 70
		});
		expect({ DONE_HOLD_MS, FADE_MS, BOX_MS }).toEqual({ DONE_HOLD_MS: 1000, FADE_MS: 320, BOX_MS: 380 });
		expect({ ARRIVE_MS, BOX_DOWN_MS, TRAVEL_MS, TRACK_AT, RING_FULL_MS, BOUNCE_MS, WELCOME_HOLD_MS }).toEqual({
			ARRIVE_MS: 260,
			BOX_DOWN_MS: 200,
			TRAVEL_MS: 620,
			TRACK_AT: 480,
			RING_FULL_MS: 500,
			BOUNCE_MS: 460,
			WELCOME_HOLD_MS: 600
		});
		expect(RING_AT).toEqual({ shell: 600, session: 1050, data: 1500 });
		expect({ LIFT_MS, AHEAD_MS, CASCADE_MS }).toEqual({ LIFT_MS: 640, AHEAD_MS: 380, CASCADE_MS: 935 });
		expect({ STILL_MS, STILL_STEP_MS, STILL_HOLD_MS, LAUNCH_LIFT_MS, MIN_MS }).toEqual({
			STILL_MS: 150,
			STILL_STEP_MS: 500,
			STILL_HOLD_MS: 800,
			LAUNCH_LIFT_MS: 560,
			MIN_MS: 700
		});
	});

	it('every animation of a sign-out and a sign-in runs once', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		await c.done('Signed out safely', 'line');
		await c.lift();
		await c.arrive('Welcome back, Akash');
		await c.lift();
		expect(t.log.length).toBeGreaterThan(10);
		for (const p of t.log) expect(p.iterations ?? 1).toBe(1);
	});

	it('reads its curves from the motion tokens by name, falling back to --mo-smooth, then a plain curve', () => {
		const tokens: Record<string, string> = {
			'--mo-spring-soft': ' linear(0, 1) ',
			'--mo-smooth': 'cubic-bezier(0.22, 1, 0.36, 1)'
		};
		const read = (name: string) => tokens[name] ?? '';
		expect(tokenEase(read, () => true, 'mo-spring-soft')).toBe('linear(0, 1)');
		expect(tokenEase(read, (v) => !v.startsWith('linear('), 'mo-spring-soft')).toBe('cubic-bezier(0.22, 1, 0.36, 1)');
		expect(
			tokenEase(
				() => '',
				() => true,
				'mo-spring-soft'
			)
		).toBe('ease-out');
	});
});

describe('MA-432 AC3: app.html paints the curtain the board draws', () => {
	const html = readFileSync(fileURLToPath(new URL('../../../app.html', import.meta.url)), 'utf8');

	it('carries 40 px of navy below the window, so the spring’s overshoot never shows a gap', () => {
		expect(html).toMatch(/\.mpc \{[^}]*inset: 0 0 -40px 0;[^}]*padding-bottom: 40px;/);
	});

	it('has “Signed out safely” and its line, hidden until a sign-out reaches the api', () => {
		expect(html).toMatch(/<p class="mpc-ok" hidden>[\s\S]*<span id="mp-curtain-done"><\/span>/);
		expect(html).toContain('<p class="mpc-sub" id="mp-curtain-sub" hidden></p>');
	});

	it('moves the ring only where motion is allowed: under Reduce Motion it jumps', () => {
		const still = html.indexOf('@media (prefers-reduced-motion: no-preference)');
		expect(still).toBeGreaterThan(0);
		const moves = [...html.matchAll(/transition: stroke-dashoffset/g)].map((m) => m.index);
		expect(moves.length).toBeGreaterThan(0);
		for (const at of moves) expect(at).toBeGreaterThan(still);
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

/** Lets the curtain's own timers (which resolve at once on the test's clock) run. */
const flush = () =>
	new Promise<void>((done) => {
		setTimeout(done, 0);
	});

const HERO: Gather = { clip: 'inset(96px 40px 540px 296px round 24px)', to: { x: -680, y: -413, scale: 0.59 } };

describe('MA-435 AC3: the hard refresh opens behind the mark drawing itself, and lifts into the page (board 2a)', () => {
	it('MA-435 AC3: once the figures are in it lets the drawing finish 1.4 times faster, then closes the ring in 240 ms', async () => {
		const t = env();
		const c = new Curtain(t.e);
		c.step('session', 'Reading Home’s figures');
		t.tick(450); // a fast load
		await c.lift();
		expect(t.drawn).toEqual([{ at: 450, rate: FAST_RATE }]);
		expect(t.steps.find((s) => s.step === 'data')?.at).toBe(450);
		expect(t.waits[0]).toBe(RING_CLOSE_MS);
	});

	it('MA-435 AC3: is held from the first paint, not from when the app’s script came in', async () => {
		const t = env({ paintedAt: 300 });
		const c = new Curtain(t.e);
		t.tick(600);
		await c.lift();
		expect(t.waits).toEqual([RING_CLOSE_MS, MIN_MS - (600 + RING_CLOSE_MS - 300)]);
	});

	it('MA-435 AC3: a page slow to read creeps the ring from 60% towards 83% after the session; the figures stop it', () => {
		const t = env();
		const c = new Curtain(t.e);
		c.step('session', 'Reading Home’s figures');
		c.step('session');
		expect(t.of('fill')).toEqual([
			expect.objectContaining({
				frames: [{ strokeDashoffset: 40 }, { strokeDashoffset: CREEP_TO }],
				ms: CREEP_MS,
				delay: CREEP_AT,
				easing: 'cubic-bezier(0.25, 0.6, 0.4, 1)',
				fill: 'forwards'
			})
		]);
		c.step('data');
		expect(t.part('fill')?.cancelled).toBe(1);
	});

	it('MA-435 AC3: at the cap it lifts without closing the ring and without waiting on the drawing', async () => {
		const t = env();
		const c = new Curtain(t.e);
		c.step('session');
		t.tick(4000);
		await c.lift(true);
		expect(t.drawn).toEqual([]);
		expect(t.steps.map((s) => s.step)).not.toContain('data');
		expect(t.el.hidden).toBe(true);
	});

	it('MA-435 AC3: the 4 s cap counts from the first paint on a hard refresh, and from the move otherwise', async () => {
		const t = env({ paintedAt: 100 });
		const c = new Curtain(t.e);
		t.tick(1500);
		expect(c.capLeft()).toBe(CAP_MS - 1400);
		t.tick(5000);
		expect(c.capLeft()).toBe(0);
		const out = env({ hidden: true, paintedAt: 100 });
		const o = new Curtain(out.e);
		out.tick(9000);
		await o.fall('Signing out…');
		expect(o.capLeft()).toBe(CAP_MS);
	});

	it('MA-435 AC3: with a navy hero, the navy gathers into it while the mark flies to the sidebar’s mark, then fades', async () => {
		const t = env({ gather: HERO });
		const c = new Curtain(t.e);
		c.step('session', 'Reading Home’s figures');
		t.tick(1200);
		await c.lift();
		const lift = 1200 + RING_CLOSE_MS;
		// the navy alone is clipped, so the mark flies free of it
		expect(t.of('navy')).toEqual([
			expect.objectContaining({
				frames: [{ clipPath: 'inset(0px 0px 0px 0px round 0px)' }, { clipPath: HERO.clip }],
				ms: GATHER_MS,
				easing: 'ease:mo-travel',
				fill: 'forwards',
				at: lift
			})
		]);
		expect(t.played()).toEqual([
			expect.objectContaining({
				frames: [{ opacity: 1 }, { opacity: 0 }],
				ms: GATHER_FADE_MS,
				easing: 'linear',
				at: lift + GATHER_FADE_AT
			})
		]);
		expect(t.of('logo')).toEqual([
			expect.objectContaining({
				frames: [{ transform: 'none' }, { transform: 'translate(-680px, -413px) scale(0.59)' }],
				ms: GATHER_MS,
				easing: 'ease:mo-travel',
				at: lift
			}),
			expect.objectContaining({ frames: [{ opacity: 1 }, { opacity: 0 }], ms: 1, delay: LANDED_AT })
		]);
		expect(t.of('brand')).toEqual([
			expect.objectContaining({
				frames: [{ opacity: 0 }, { opacity: 0, offset: LANDED_AT / (LANDED_AT + BRAND_IN_MS) }, { opacity: 1 }],
				ms: LANDED_AT + BRAND_IN_MS
			})
		]);
		expect(t.of('name')[0]).toMatchObject({ ms: WORDS_OUT_MS, easing: 'ease:mo-smooth', at: lift });
		expect(t.of('line').some((p) => p.ms === WORDS_OUT_MS && p.at === lift)).toBe(true);
		expect(t.of('ring')[0]).toMatchObject({ ms: RING_OUT_MS, at: lift });
		expect(t.of('orbit')[0]).toMatchObject({ ms: ORBIT_OUT_MS, at: lift });
		expect(t.waits.slice(-2)).toEqual([GATHER_FADE_AT, GATHER_CASCADE_MS - GATHER_FADE_AT - GATHER_FADE_MS]);
		await flush();
		expect(t.classes.has(GATHERING)).toBe(false);
		expect(t.classes.has(CURTAINED)).toBe(false);
		expect(t.el.hidden).toBe(true);
		expect(t.part('navy')?.cancelled).toBe(1); // the gathered navy is let go once the curtain is hidden
		expect(t.part('logo')?.cancelled).toBe(2);
		expect(c.down).toBe(false);
	});

	it('MA-435 AC3: the cards cascade under the gather: the class is on for the lift and goes when they are in', async () => {
		const t = env({ gather: HERO });
		const c = new Curtain(t.e);
		let during = false;
		const play = t.el.animate.bind(t.el);
		t.el.animate = (frames: Keyframe[], o: KeyframeAnimationOptions) => {
			during ||= t.classes.has(GATHERING) && !t.classes.has(CURTAINED);
			return play(frames, o);
		};
		await c.lift();
		expect(during).toBe(true);
	});

	it('MA-435 AC3: with no sidebar (390), the mark settles away as the navy gathers', async () => {
		const t = env({ gather: { clip: HERO.clip, to: null } });
		const c = new Curtain(t.e);
		await c.lift();
		expect(t.of('logo')).toEqual([
			expect.objectContaining({
				frames: [
					{ opacity: 1, transform: 'none' },
					{ opacity: 0, transform: 'scale(0.72)' }
				],
				ms: SETTLE_MS,
				easing: 'ease:mo-smooth'
			})
		]);
		expect(t.of('brand')).toEqual([]);
	});

	it('MA-435 AC3: after a sign-in the lift gathers into the hero too, in place of A’s lift', async () => {
		const t = env({ hidden: true, gather: HERO });
		const c = new Curtain(t.e);
		await c.arrive('Welcome back, Akash');
		await c.lift();
		expect(t.of('navy').some((p) => JSON.stringify(p.frames).includes(HERO.clip))).toBe(true);
		expect(t.of('in')).toEqual([]);
		expect(t.classes.has(ARRIVING)).toBe(false);
	});

	it('MA-435 AC4: under Reduce Motion nothing gathers or travels: the drawing is not waited on and it cross-fades', async () => {
		const t = env({ reduced: true, gather: HERO });
		const c = new Curtain(t.e);
		c.step('session');
		t.tick(MIN_MS);
		await c.lift();
		expect(t.drawn).toEqual([]);
		expect(t.of('fill')).toEqual([]);
		expect(t.played()).toEqual([expect.objectContaining({ frames: [{ opacity: 1 }, { opacity: 0 }], ms: STILL_MS })]);
		for (const still of ['logo', 'brand', 'ring', 'orbit', 'name']) expect(t.of(still)).toEqual([]);
		expect(t.classes.has(GATHERING)).toBe(false);
	});
});

describe('MA-435 AC3: where the navy gathers to, measured from the laid-out page (board 2a)', () => {
	const rect = (left: number, top: number, width: number, height: number) => ({
		left,
		top,
		width,
		height,
		right: left + width,
		bottom: top + height
	});
	function page(hero: ReturnType<typeof rect> | null, side: ReturnType<typeof rect> | null) {
		const box = (r: ReturnType<typeof rect>) => ({ getBoundingClientRect: () => r });
		const cur = {
			getBoundingClientRect: () => rect(0, 0, 1440, 940),
			querySelector: (q: string) =>
				q === '.mpc-mark' ? box(rect(660, 390, 120, 120)) : q === '.mpc-logo' ? box(rect(684, 414, 72, 72)) : null
		} as unknown as Element;
		const doc = {
			querySelectorAll: () => (hero ? [box(hero)] : []),
			querySelector: () => (side ? box(side) : null)
		} as unknown as Document;
		return { cur, doc };
	}

	it('MA-435 AC3: the clip leaves only the hero card, with its corner; the mark goes coin to coin', () => {
		const { cur, doc } = page(rect(296, 96, 1104, 304), rect(24, 20, 32, 32));
		const g = measureGather(cur, doc, 900, () => '24px');
		expect(g?.clip).toBe('inset(96px 40px 540px 296px round 24px)');
		expect(g?.to?.x).toBeCloseTo(24 + (32 * 23) / 48 - 720);
		expect(g?.to?.y).toBeCloseTo(20 + (32 * 25) / 48 - 450);
		expect(g?.to?.scale).toBeCloseTo((32 * 19.5) / (72 * 14.6));
	});

	it('MA-435 AC3: no sidebar mark in view: the navy gathers and the mark has nowhere to fly', () => {
		const { cur, doc } = page(rect(16, 120, 358, 240), rect(0, 0, 0, 0));
		expect(measureGather(cur, doc, 844, () => '')?.to).toBeNull();
		expect(measureGather(cur, doc, 844, () => '')?.clip).toMatch(/round 0px\)$/);
	});

	it('MA-435 AC3: no navy hero, or none in view, or no curtain: nothing to gather into (A’s lift)', () => {
		expect(measureGather(page(null, null).cur, page(null, null).doc, 900, () => '24px')).toBeNull();
		const below = page(rect(296, 950, 1104, 304), null);
		expect(measureGather(below.cur, below.doc, 900, () => '24px')).toBeNull();
		const flat = page(rect(296, 96, 0, 0), null);
		expect(measureGather(flat.cur, flat.doc, 900, () => '24px')).toBeNull();
		expect(measureGather(null, page(rect(0, 0, 10, 10), null).doc, 900)).toBeNull();
	});
});

describe('MA-435 AC2: the press of Google’s button brings the hand-off at once (board 1c, s1)', () => {
	it('MA-435 AC2: the curtain comes over 60 ms after the press, in 260 ms, with “Going to Google” and the password line', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.away();
		expect(t.waits).toEqual([PRESS_AT]);
		expect(c.down).toBe(true);
		expect(c.handing).toBe(true);
		expect(c.arriving).toBe(false);
		expect(t.el.dataset).toMatchObject({ mode: 'google', phase: 'away', ring: 'empty' });
		expect(t.classes.has(HANDING)).toBe(true);
		expect(t.classes.has(CURTAINED)).toBe(true);
		expect(t.page.attrs['aria-busy']).toBe('true');
		expect(t.el.attrs['aria-busy']).toBeUndefined();
		expect(t.line.textContent).toBe(GOING);
		expect(t.part('sub')?.textContent).toBe(GOING_SUB);
		expect(t.part('sub')?.attrs.hidden).toBeUndefined();
		expect(t.played()).toEqual([
			expect.objectContaining({
				frames: [{ opacity: 0 }, { opacity: 1 }],
				ms: ARRIVE_MS,
				easing: 'linear',
				at: PRESS_AT
			})
		]);
	});

	it('MA-435 AC2: the mark travels into its ring, the G and the line come in, then the dot runs to the G in 900 ms', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.away();
		expect(t.of('doorBox')[0]).toMatchObject({ ms: BOX_DOWN_MS, fill: 'forwards' });
		expect(t.of('mark')[0]).toMatchObject({ ms: TRAVEL_MS, easing: 'ease:mo-travel', fill: 'backwards' });
		expect(t.of('track')[0]).toMatchObject({ ms: STILL_MS, delay: TRACK_AT });
		expect(t.of('pair')[0]).toMatchObject({ frames: [{ opacity: 0 }, { opacity: 1 }], ms: PAIR_MS, delay: PAIR_AT });
		expect(t.of('name')[0]).toMatchObject({ ms: UP_MS, delay: WORDS_AT });
		expect(t.of('sub')[0]).toMatchObject({ ms: UP_MS, delay: SUB_AT });
		expect(t.of('logoDot')).toEqual([expect.objectContaining({ frames: [{ opacity: 1 }, { opacity: 1 }], ms: GO_AT })]);
		expect(t.of('handDot')).toEqual([
			expect.objectContaining({ frames: [{ opacity: 0 }, { opacity: 0 }], ms: GO_AT }),
			expect.objectContaining({
				frames: [
					{ transform: 'translateX(0px) rotate(0deg)', easing: 'ease:mo-smooth' },
					{ transform: 'translateX(0px) rotate(45deg)', offset: 0.35, easing: 'ease:mo-travel' }
				],
				ms: GO_MS,
				delay: GO_AT,
				fill: 'backwards'
			})
		]);
	});

	it('MA-435 AC4: under Reduce Motion it cross-fades in at once, with the dot already at Google, and nothing travels', async () => {
		const t = env({ hidden: true, reduced: true });
		const c = new Curtain(t.e);
		await c.away();
		expect(t.waits).toEqual([]);
		expect(t.el.dataset.phase).toBe('away');
		expect(t.played()).toEqual([expect.objectContaining({ ms: STILL_MS })]);
		for (const still of ['mark', 'pair', 'handDot', 'logoDot', 'doorBox', 'name']) expect(t.of(still)).toEqual([]);
	});

	it('MA-435 AC2: a cancel, a nonce that fails or the Back button stop the hand-off and lift it onto the page as it was', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.away();
		const at = t.clock;
		await c.release();
		const out = [{ opacity: 1 }, { opacity: 0 }];
		expect(t.of('handDot').at(-1)).toMatchObject({ frames: out, ms: STOP_MS, at });
		expect(t.of('logoDot').at(-1)).toMatchObject({ frames: [{ opacity: 0 }, { opacity: 1 }], ms: STOP_MS, at });
		expect(t.of('pair').at(-1)).toMatchObject({ frames: out, ms: PAIR_OUT_MS, at });
		expect(t.of('sub').at(-1)).toMatchObject({ frames: out, ms: STOP_MS, at });
		expect(t.played().at(-1)).toMatchObject({ frames: out, ms: FADE_MS, easing: 'linear', at: at + RELEASE_AT });
		expect(t.el.hidden).toBe(true);
		expect(c.down).toBe(false);
		expect(c.handing).toBe(false);
		expect(t.classes.has(HANDING)).toBe(false);
		expect(t.classes.has(CURTAINED)).toBe(false);
		expect(t.el.dataset.phase).toBeUndefined();
		expect(t.el.dataset.mode).toBeUndefined();
		expect(t.part('doorBox')?.cancelled).toBe(1); // the sign-in box stands where it was
		expect(t.part('sub')?.attrs.hidden).toBe('');
	});

	it('MA-435 AC4: released under Reduce Motion it cross-fades out in 150 ms', async () => {
		const t = env({ hidden: true, reduced: true });
		const c = new Curtain(t.e);
		await c.away();
		await c.release();
		expect(t.waits).toEqual([]);
		expect(t.played().map((p) => p.ms)).toEqual([STILL_MS, STILL_MS]);
	});

	it('MA-435 AC2: release does nothing unless the curtain is handing; a lift while handing is a release', async () => {
		const t = env();
		const c = new Curtain(t.e);
		await c.release();
		expect(t.played()).toEqual([]);
		expect(c.down).toBe(true);
		const h = env({ hidden: true });
		const d = new Curtain(h.e);
		await d.away();
		await d.lift();
		expect(h.drawn).toEqual([]);
		expect(h.played().at(-1)?.ms).toBe(FADE_MS);
		expect(d.down).toBe(false);
	});

	it('MA-435 AC2: the press does nothing when the curtain is already down', async () => {
		const t = env();
		const c = new Curtain(t.e);
		await c.away();
		expect(t.played()).toEqual([]);
		expect(c.handing).toBe(false);
	});
});

describe('MA-435 AC2: back from Google, the painted hand-off stays down to the answer (board 1c, s2 to s4)', () => {
	it('MA-435 AC2: the painted cover is taken as the hand-off: “Back from Google”, then “Checking with MyPaisa” from 0.7 s', async () => {
		const t = env({ handing: true });
		const c = new Curtain(t.e);
		await flush();
		expect(c.handing).toBe(true);
		expect(c.down).toBe(true);
		expect(t.el.dataset).toMatchObject({ mode: 'google', ring: 'empty' });
		expect(t.classes.has(HANDING)).toBe(true);
		expect(t.page.attrs['aria-busy']).toBe('true');
		expect(t.el.attrs['aria-busy']).toBeUndefined();
		expect(t.said.map((s) => s.text).slice(0, 2)).toEqual([BACK, CHECKING]);
		expect(t.waits[0]).toBe(BACK_WORDS_AT);
	});

	it('MA-435 AC2: past 4 s from the first paint the dot breathes and the words change once', async () => {
		const t = env({ handing: true });
		new Curtain(t.e).accepted(); // the page took Google's token (F3)
		await flush();
		expect(t.waits).toEqual([BACK_WORDS_AT, SLOW_AT - BACK_WORDS_AT]);
		expect(t.el.dataset.phase).toBe('slow');
		expect(t.said.map((s) => s.text)).toEqual([BACK, CHECKING, STILL_CHECKING]);
		expect(t.part('sub')?.textContent).toBe(SLOW_SUB);
	});

	it('MA-435 AC2: the answer brings the dot home from where it stands, the G steps away, the mark slides to the middle, then a3', async () => {
		const t = env({
			handing: true,
			transforms: { handDot: 'matrix(0.7, 0.7, -0.7, 0.7, 50, 0)', row: 'matrix(1, 0, 0, 1, -84, 0)' }
		});
		const c = new Curtain(t.e);
		await flush();
		const answer = t.clock;
		await c.arrive('Welcome back, Akash');
		const seat = answer + HOME_MS;
		expect(t.of('handDot')[0]).toMatchObject({
			frames: [
				{ transform: 'matrix(0.7, 0.7, -0.7, 0.7, 50, 0)', easing: 'ease:mo-smooth' },
				{ transform: 'translateX(0px) rotate(45deg)', offset: 0.55, easing: 'ease:mo-smooth' },
				{ transform: 'translateX(0px) rotate(0deg)' }
			],
			ms: HOME_MS,
			fill: 'forwards',
			at: answer
		});
		expect(t.el.dataset.phase).toBe('seat');
		expect(t.el.dataset.mode).toBe('in');
		expect(c.arriving).toBe(true);
		expect(c.handing).toBe(false);
		expect(t.of('pair')[0]).toMatchObject({ frames: [{ opacity: 1 }, { opacity: 0 }], ms: PAIR_OUT_MS, at: seat });
		expect(t.of('sub')[0]).toMatchObject({ ms: PAIR_OUT_MS, at: seat });
		expect(t.of('row')[0]).toMatchObject({
			frames: [{ transform: 'matrix(1, 0, 0, 1, -84, 0)' }, { transform: 'none' }],
			ms: CENTER_MS,
			easing: 'ease:mo-smooth',
			at: seat
		});
		expect(t.line.textContent).toBe(OPENING);
		c.step('session', 'Reading Home’s figures');
		await c.lift();
		const ring = seat + HAND_RING_AT - RING_AT.shell;
		expect(t.steps.filter((s) => s.at >= seat)).toEqual([
			{ at: ring + RING_AT.shell, step: 'shell' },
			{ at: ring + RING_AT.session, step: 'session' },
			{ at: ring + RING_AT.data, step: 'data' }
		]);
		expect(t.said.at(-1)).toEqual({ at: ring + RING_AT.data + RING_FULL_MS, text: 'Welcome back, Akash' });
		expect(t.el.hidden).toBe(true);
		expect(t.classes.has(HANDING)).toBe(false);
	});

	it('MA-435 AC4: under Reduce Motion the answer cross-fades the G away and a4 carries on: nothing travels', async () => {
		const t = env({ handing: true, reduced: true, transforms: { row: 'matrix(1, 0, 0, 1, -84, 0)' } });
		const c = new Curtain(t.e);
		await flush();
		const answer = t.clock;
		await c.arrive('Welcome back, Akash');
		expect(t.of('handDot')).toEqual([]);
		expect(t.of('row')).toEqual([]);
		expect(t.of('pair')[0]).toMatchObject({ ms: STILL_MS, at: answer });
		expect(t.el.dataset.ring).toBeUndefined();
		c.step('session', 'Reading Home’s figures');
		await c.lift();
		expect(t.steps.filter((s) => s.at >= answer).map((s) => s.at - answer)).toEqual([
			0,
			STILL_STEP_MS,
			2 * STILL_STEP_MS
		]);
	});

	it('MA-435 AC2: a refusal stops the hand-off in 150 ms and fades the curtain in 320 ms onto the refused page', async () => {
		const t = env({ handing: true });
		const c = new Curtain(t.e);
		await flush();
		const at = t.clock;
		await c.release();
		expect(t.of('handDot').at(-1)).toMatchObject({ ms: STOP_MS, at });
		expect(t.played().at(-1)).toMatchObject({ ms: FADE_MS, at: at + RELEASE_AT });
		expect(t.el.hidden).toBe(true);
		expect(t.classes.has(HANDING)).toBe(false);
		// the welcome and the ring never ran
		expect(t.of('logo')).toEqual([]);
		expect(t.steps).toEqual([]);
	});

	it('MA-435 AC4: every animation of the hand-off runs once; only the painted dot breathes, and only while it waits', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.away();
		await c.release();
		const b = env({ handing: true, gather: HERO });
		const d = new Curtain(b.e);
		await flush();
		await d.arrive('Welcome back, Akash');
		await d.lift();
		for (const p of [...t.log, ...b.log]) expect(p.iterations ?? 1).toBe(1);
	});
});

describe('MA-435 AC2: back from Google, the curtain says Google has said yes only once the page has taken its token (F3)', () => {
	it('MA-435 AC2: painted and before anything is checked it says only that MyPaisa is checking Google’s answer', async () => {
		const t = env({ handing: true });
		new Curtain(t.e);
		await flush();
		// a cancel, a forged state or a bare link: no token is ever taken, and nothing says Google said yes
		expect(t.subs[0]).toBe(BACK_SUB);
		expect(t.subs.at(-1)).toBe(SLOW_UNSURE_SUB);
		expect(t.subs.join(' ')).not.toContain('said yes');
	});

	it('MA-435 AC2: taken before 0.7 s, the words wait for 0.7 s; then “Google has said yes”, and the slow line says so', async () => {
		const still = env({ handing: true, frozen: true });
		const c = new Curtain(still.e);
		c.accepted();
		expect(still.subs).toEqual([BACK_SUB]);
		const t = env({ handing: true });
		const d = new Curtain(t.e);
		d.accepted();
		await flush();
		expect(t.subs).toContain(CHECKING_SUB);
		expect(t.subs.at(-1)).toBe(SLOW_SUB);
	});

	it('MA-435 AC2: taken after the slow line, the slow line says Google has said yes; a second take changes nothing', async () => {
		const t = env({ handing: true });
		const c = new Curtain(t.e);
		await flush();
		expect(t.subs.at(-1)).toBe(SLOW_UNSURE_SUB);
		c.accepted();
		expect(t.subs.at(-1)).toBe(SLOW_SUB);
		c.accepted();
		expect(t.subs.filter((w) => w === SLOW_SUB)).toHaveLength(1);
	});

	it('MA-435 AC2: at the press, or with no hand-off, a token taken says nothing', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.away();
		c.accepted();
		expect(t.subs).toEqual([GOING_SUB]);
		const u = env({ hidden: true });
		new Curtain(u.e).accepted();
		expect(u.subs).toEqual([]);
	});
});

describe('MA-435 AC4: the hand-off never stays beyond its wait (F2)', () => {
	it('MA-435 AC4: back from Google it is released 35 s after the first paint, onto the page as it stands', async () => {
		const t = env({ handing: true, paintedAt: 0 });
		const c = new Curtain(t.e);
		expect(t.timers.map((w) => w.ms)).toEqual([HAND_CAP_MS]);
		await flush();
		t.fire();
		await flush();
		expect(c.down).toBe(false);
		expect(c.handing).toBe(false);
		expect(t.el.hidden).toBe(true);
		expect(t.classes.has(HANDING)).toBe(false);
		expect(t.classes.has(CURTAINED)).toBe(false);
	});

	it('MA-435 AC4: the cap counts from the first paint, not from when the app’s script came in', () => {
		const t = env({ handing: true, paintedAt: -2000 });
		new Curtain(t.e);
		expect(t.timers.map((w) => w.ms)).toEqual([HAND_CAP_MS - 2000]);
	});

	it('MA-435 AC4: an answer before the cap stops it: a3 carries on, and the cap firing late does nothing', async () => {
		const t = env({ handing: true });
		const c = new Curtain(t.e);
		await flush();
		await c.arrive('Welcome back, Akash');
		expect(t.timers.every((w) => w.off)).toBe(true);
		for (const w of t.timers) w.fn();
		await flush();
		expect(c.down).toBe(true);
		expect(c.arriving).toBe(true);
	});

	it('MA-435 AC4: a refusal released first stops the cap', async () => {
		const t = env({ handing: true });
		const c = new Curtain(t.e);
		await c.release();
		expect(t.timers.every((w) => w.off)).toBe(true);
		expect(c.down).toBe(false);
	});

	it('MA-435 AC4: at the press, a browser that did not leave puts the page back as it was, then releases the curtain', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		const log: string[] = [];
		await c.away(() => log.push(`restore, down ${String(c.down)}`));
		expect(t.timers.map((w) => w.ms)).toEqual([HAND_CAP_MS]);
		c.gone();
		await flush();
		expect(t.stays.map((w) => w.ms)).toEqual([STAYED_MS]);
		t.stays[0]?.back();
		await flush();
		expect(log).toEqual(['restore, down true']); // the page is put back under the curtain, then it fades
		expect(c.down).toBe(false);
		expect(c.handing).toBe(false);
		expect([...t.timers, ...t.stays].every((w) => w.off)).toBe(true);
	});

	it('MA-435 AC4: at the press, 35 s with no answer puts the page back and releases it, gone or not', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		let restored = 0;
		await c.away(() => (restored += 1));
		t.fire();
		await flush();
		expect(restored).toBe(1);
		expect(c.down).toBe(false);
		t.fire(); // nothing armed is left
		expect(restored).toBe(1);
	});

	it('MA-435 AC4: the Back button’s release stops the watches: nothing puts the page back twice', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		let restored = 0;
		await c.away(() => (restored += 1));
		c.gone();
		await c.release();
		expect([...t.timers, ...t.stays].every((w) => w.off)).toBe(true);
		for (const w of t.stays) w.back();
		for (const w of t.timers) w.fn();
		await flush();
		expect(restored).toBe(0);
	});

	it('MA-435 AC4: gone does nothing when the curtain is not handing', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		c.gone();
		await flush();
		expect(t.stays).toEqual([]);
	});
});

describe('MA-435 AC4: a put-back brings the sign-in box back as the curtain fades, never after it (R1-f2)', () => {
	const rise = [
		{ opacity: 0, transform: 'translateY(8px)' },
		{ opacity: 1, transform: 'none' }
	];

	/** Pressed, then put back by `how`; what the box and the curtain did, in order. */
	async function putBack(how: (c: Curtain, t: ReturnType<typeof env>) => Promise<void>, reduced = false) {
		const t = env({ hidden: true, reduced });
		const c = new Curtain(t.e);
		await c.away(() => undefined);
		await how(c, t);
		expect(c.down).toBe(false);
		return t;
	}

	const paths: [string, (c: Curtain, t: ReturnType<typeof env>) => Promise<void>][] = [
		['a nonce that fails, or the Back button (release)', (c) => c.release()],
		[
			'the stay watch',
			async (c, t) => {
				c.gone();
				await flush();
				t.stays[0]?.back();
				await flush();
			}
		],
		[
			'the 35 s cap',
			async (_c, t) => {
				t.fire();
				await flush();
			}
		]
	];

	for (const [name, how] of paths)
		it(`MA-435 AC4: ${name}: the box's hold goes and it rises in 380 ms as the fade starts`, async () => {
			const t = await putBack(how);
			const fade = t.played().at(-1);
			expect(fade).toMatchObject({ frames: [{ opacity: 1 }, { opacity: 0 }], ms: FADE_MS });
			const box = t.of('doorBox');
			expect(box[0]).toMatchObject({ ms: BOX_DOWN_MS, fill: 'forwards' }); // held faded at the press
			expect(box.at(-1)).toMatchObject({
				frames: rise,
				ms: BOX_MS,
				easing: 'ease:mo-smooth',
				fill: 'backwards',
				at: fade?.at
			});
			// the hold is gone before the fade starts, once only, and the rise starts with it
			const fadeAt = t.events.lastIndexOf(`start curtain ${String(FADE_MS)}`);
			expect(t.events.indexOf('cancel doorBox')).toBeGreaterThan(-1);
			expect(t.events.indexOf('cancel doorBox')).toBeLessThan(fadeAt);
			expect(t.events.lastIndexOf(`start doorBox ${String(BOX_MS)}`)).toBeLessThan(fadeAt);
			expect(t.part('doorBox')?.cancelled).toBe(1);
		});

	it('MA-435 AC4: under Reduce Motion nothing held the box, so nothing rises', async () => {
		const t = await putBack((c) => c.release(), true);
		expect(t.of('doorBox')).toEqual([]);
	});

	it('MA-435 AC4: back from Google no box was held, so a refusal raises none', async () => {
		const t = env({ handing: true });
		const c = new Curtain(t.e);
		await c.release();
		expect(t.of('doorBox')).toEqual([]);
	});
});

describe('MA-435 AC2: back from Google the painted words become text without a blink (R1-f4)', () => {
	it('MA-435 AC2: “Back from Google” is put in as the line’s text with no cross-fade; later words still cross-fade', async () => {
		const t = env({ handing: true, frozen: true });
		new Curtain(t.e);
		await flush();
		expect(t.line.textContent).toBe(BACK);
		expect(t.said).toEqual([{ at: 0, text: BACK }]);
		expect(t.of('line')).toEqual([]);
		const u = env({ handing: true });
		new Curtain(u.e);
		await flush();
		expect(u.said.map((x) => x.text).slice(0, 2)).toEqual([BACK, CHECKING]);
		// every change after it cross-fades in 150 ms; only the painted words come in unfaded
		expect(u.of('line').length).toBeGreaterThan(0);
		expect(u.of('line')).toHaveLength(u.said.length - 1);
		expect(u.of('line').every((p) => p.ms === STILL_MS)).toBe(true);
	});
});

describe('MA-435 AC2: the curtain, a live region, is never busy; the page under it is (R1-f5)', () => {
	const covers: [string, (t: ReturnType<typeof env>) => Promise<Curtain>][] = [
		[
			'the press of Google’s button',
			async (t) => {
				const c = new Curtain(t.e);
				await c.away();
				return c;
			}
		],
		[
			'back from Google',
			(t) => {
				t.e.handing = () => true;
				t.el.hidden = false;
				return Promise.resolve(new Curtain(t.e));
			}
		],
		[
			'a sign-out',
			async (t) => {
				const c = new Curtain(t.e);
				await c.fall('Signing out…');
				return c;
			}
		],
		[
			'a sign-in',
			async (t) => {
				const c = new Curtain(t.e);
				await c.arrive('Welcome back');
				return c;
			}
		]
	];
	for (const [name, cover] of covers)
		it(`MA-435 AC2: ${name}: the page is busy while the curtain covers it, never the curtain, and neither once it lifts`, async () => {
			const t = env({ hidden: true });
			const c = await cover(t);
			expect(c.down).toBe(true);
			expect(t.el.attrs['aria-busy']).toBeUndefined();
			expect(t.page.attrs['aria-busy']).toBe('true');
			if (c.handing) await c.release();
			else {
				t.tick(DONE_HOLD_MS);
				await c.lift();
			}
			expect(c.down).toBe(false);
			expect(t.el.attrs['aria-busy']).toBeUndefined();
			expect(t.page.attrs['aria-busy']).toBeUndefined();
		});
});

describe('MA-435 AC3: while the curtain is down the browser’s bar is its navy, and the page’s own once it lifts (R1-f6)', () => {
	it('MA-435 AC3: a hard refresh starts navy (app.html) and the lift gives the bar back to the page', async () => {
		const t = env();
		const c = new Curtain(t.e);
		expect(t.themes).toEqual([]);
		await c.lift();
		expect(t.themes.map((x) => x.down)).toEqual([false]);
	});

	it('MA-435 AC3: the press of Google’s button turns it navy as the curtain comes over; a put-back gives it back', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.away();
		expect(t.themes).toEqual([{ at: PRESS_AT, down: true }]);
		await c.release();
		expect(t.themes.map((x) => x.down)).toEqual([true, false]);
	});

	it('MA-435 AC3: a sign-out and a sign-in turn it navy as they cover the page, and back as they lift', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		expect(t.themes.map((x) => x.down)).toEqual([true]);
		t.tick(DONE_HOLD_MS);
		await c.lift();
		await c.arrive('Welcome back');
		await c.lift();
		expect(t.themes.map((x) => x.down)).toEqual([true, false, true, false]);
	});
});

describe('MA-435 AC3: the sign-out’s rise turns the browser’s bar navy only once it covers the page (R2-f3, R3-f2)', () => {
	it('MA-435 AC3: the bar stays the page’s own while the curtain rises, and turns navy by the time the rise ends', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.fall('Signing out…');
		const rise = t.events.indexOf(`start curtain ${String(FALL_MS)}`);
		expect(rise).toBeGreaterThan(-1);
		expect(t.events.indexOf('theme true')).toBeGreaterThan(rise);
		expect(t.themes.map((x) => x.down)).toEqual([true]);
	});

	it('MA-435 AC3: before the rise covers the window the bar is not navy; at COVERED_AT it turns, while the rise goes on', async () => {
		const t = env({ hidden: true, pending: true });
		const c = new Curtain(t.e);
		const fell = c.fall('Signing out…');
		for (let i = 0; i < 20; i += 1) await Promise.resolve();
		expect(t.events).toContain(`start curtain ${String(FALL_MS)}`);
		expect(t.themes).toEqual([]);
		// the cover's timer, set as the rise starts (the fake clock stands at the rise's start)
		expect(t.timers.map((w) => w.ms)).toEqual([COVERED_AT]);
		t.tick(COVERED_AT);
		t.fire();
		expect(t.themes).toEqual([{ at: BEAT_MS + COVERED_AT, down: true }]);
		// the rise ends: the bar is not turned twice
		t.finish();
		await fell;
		expect(t.themes.map((x) => x.down)).toEqual([true]);
		expect(c.down).toBe(true);
	});

	it('MA-435 AC3: a rise that ends before its cover’s timer turns the bar then, and the timer does nothing after', async () => {
		const t = env({ hidden: true, pending: true });
		const c = new Curtain(t.e);
		const fell = c.fall('Signing out…');
		for (let i = 0; i < 20; i += 1) await Promise.resolve();
		t.finish();
		await fell;
		expect(t.themes.map((x) => x.down)).toEqual([true]);
		// the rise's end stops the timer
		expect(t.timers.map((w) => w.off)).toEqual([true]);
		t.tick(DONE_HOLD_MS);
		// the lift's own fades are pending too: each is ended as it starts
		const lift = c.lift();
		for (let i = 0; i < 100; i += 1) {
			await Promise.resolve();
			t.finish();
		}
		await lift;
		expect(c.down).toBe(false);
		expect(t.themes.map((x) => x.down)).toEqual([true, false]);
		// a stale cover timer, run anyway, leaves the page's own bar alone
		for (const w of t.timers) w.fn();
		expect(t.themes.map((x) => x.down)).toEqual([true, false]);
	});

	it('MA-435 AC3: COVERED_AT is where --mo-spring-soft first reaches 1, read from motion.css’s stops (R3-f2)', () => {
		const css = readFileSync(fileURLToPath(new URL('../../styles/motion.css', import.meta.url)), 'utf8');
		const token = /--mo-spring-soft:\s*linear\(([^)]*)\)/.exec(css)?.[1];
		expect(token).toBeDefined();
		const raw = (token ?? '').split(',').map((s) => s.trim().split(/\s+/));
		// linear()'s stops: a value and its place; the first and the last stand at 0% and 100% when they name none
		const stops = raw.map(([v, at], i) => ({
			v: Number(v),
			at: at === undefined ? (i === 0 ? 0 : 1) : Number(at.replace('%', '')) / 100
		}));
		expect(stops.length).toBeGreaterThan(10);
		for (const s of stops) expect(Number.isFinite(s.v) && Number.isFinite(s.at)).toBe(true);
		const k = stops.findIndex((s) => s.v >= 1);
		expect(k).toBeGreaterThan(0);
		const [a, b] = [stops[k - 1], stops[k]];
		if (!a || !b) throw new Error('motion.css: --mo-spring-soft has no stop before the one that reaches 1');
		const reaches = a.at + ((1 - a.v) / (b.v - a.v)) * (b.at - a.at);
		expect(COVERED_AT).toBe(Math.ceil(reaches * FALL_MS));
		// about 0.46 of the rise, well before its end
		expect(COVERED_AT).toBeGreaterThan(0.45 * FALL_MS);
		expect(COVERED_AT).toBeLessThan(0.475 * FALL_MS);
	});

	it('MA-435 AC3: the reduced sign-out and the other covers turn it navy as they come down, before their fade', async () => {
		const reduced = env({ hidden: true, reduced: true, pending: true });
		void new Curtain(reduced.e).fall('Signing out…');
		for (let i = 0; i < 20; i += 1) await Promise.resolve();
		expect(reduced.events.indexOf('theme true')).toBeGreaterThan(-1);
		expect(reduced.events.indexOf('theme true')).toBeLessThan(
			reduced.events.indexOf(`start curtain ${String(STILL_MS)}`)
		);
		const signIn = env({ hidden: true });
		await new Curtain(signIn.e).arrive('Welcome back');
		expect(signIn.events.indexOf('theme true')).toBeGreaterThan(-1);
		expect(signIn.events.indexOf('theme true')).toBeLessThan(
			signIn.events.indexOf(`start curtain ${String(ARRIVE_MS)}`)
		);
	});
});

describe('MA-435 AC3: swapTheme, the browser’s bar from app.html’s two theme-color tags (R1-f6)', () => {
	it('MA-435 AC3: down, each tag takes its curtain navy; up, the page’s own colour; a tag with neither is left alone', () => {
		const tag = (curtain?: string, page?: string) => ({
			content: 'as painted',
			dataset: { ...(curtain ? { curtain } : {}), ...(page ? { page } : {}) } as DOMStringMap
		});
		const light = tag('#13213A', '#F6F4F1');
		const dark = tag('#1A2944', '#0A0F18');
		const other = tag();
		swapTheme([light, dark, other], false);
		expect([light.content, dark.content, other.content]).toEqual(['#F6F4F1', '#0A0F18', 'as painted']);
		swapTheme([light, dark, other], true);
		expect([light.content, dark.content, other.content]).toEqual(['#13213A', '#1A2944', 'as painted']);
	});
});

describe('MA-435 AC2: with no page under it and no status line, the hand-off still covers and lets go', () => {
	it('MA-435 AC2: back from Google and at the press, nothing is asked of a page or a line that is not there', async () => {
		const t = env({ handing: true });
		t.e.page = () => null;
		t.e.line = () => null;
		const c = new Curtain(t.e);
		expect(c.handing).toBe(true);
		await c.release();
		expect(c.down).toBe(false);
		const u = env({ hidden: true });
		u.e.page = () => null;
		const d = new Curtain(u.e);
		await d.away();
		expect(d.handing).toBe(true);
		await d.release();
		expect(d.down).toBe(false);
	});
});

describe('MA-435 AC4: watchStay, whether the browser left for Google (F2)', () => {
	class Doc extends EventTarget {
		visibilityState: DocumentVisibilityState = 'visible';
		show(state: DocumentVisibilityState): void {
			this.visibilityState = state;
			this.dispatchEvent(new Event('visibilitychange'));
		}
	}
	afterEach(() => {
		vi.useRealTimers();
	});
	function watch(start: DocumentVisibilityState = 'visible') {
		vi.useFakeTimers();
		const win = new EventTarget();
		const doc = new Doc();
		doc.visibilityState = start;
		let back = 0;
		const stop = watchStay(win, doc, timer, () => (back += 1), STAYED_MS);
		return { win, doc, stop, back: () => back };
	}

	it('MA-435 AC4: still shown 15 s on with no pagehide (Stop, Esc, or no answer yet on a slow line), it calls back once', () => {
		const w = watch();
		vi.advanceTimersByTime(STAYED_MS - 1);
		expect(w.back()).toBe(0);
		vi.advanceTimersByTime(1);
		expect(w.back()).toBe(1);
		w.doc.show('hidden');
		w.doc.show('visible');
		vi.advanceTimersByTime(STAYED_MS);
		expect(w.back()).toBe(1);
	});

	it('MA-435 AC4: hidden, then shown again (Google’s page opened elsewhere and closed), it calls back at once', () => {
		const w = watch();
		w.doc.show('hidden');
		vi.advanceTimersByTime(STAYED_MS * 10);
		expect(w.back()).toBe(0);
		w.doc.show('visible');
		expect(w.back()).toBe(1);
		vi.advanceTimersByTime(STAYED_MS);
		expect(w.back()).toBe(1);
	});

	it('MA-435 AC4: hidden from the start, it waits to be shown again', () => {
		const w = watch('hidden');
		vi.advanceTimersByTime(STAYED_MS * 2);
		expect(w.back()).toBe(0);
		w.doc.show('visible');
		expect(w.back()).toBe(1);
	});

	it('MA-435 AC4: a pagehide means the browser left: nothing is called, whatever follows', () => {
		const w = watch();
		w.win.dispatchEvent(new Event('pagehide'));
		vi.advanceTimersByTime(STAYED_MS * 2);
		w.doc.show('hidden');
		w.doc.show('visible');
		expect(w.back()).toBe(0);
	});

	it('MA-435 AC4: stopped, it calls nothing', () => {
		const w = watch();
		w.stop();
		vi.advanceTimersByTime(STAYED_MS * 2);
		w.doc.show('hidden');
		w.doc.show('visible');
		expect(w.back()).toBe(0);
	});
});

describe('MA-435 AC2: while the hand-off covers it, the page under the curtain is inert', () => {
	it('MA-435 AC2: at the press the page goes inert as the curtain comes over, and comes back as it is released', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		await c.away();
		expect(t.page.attrs.inert).toBe('');
		await c.release();
		expect(t.page.attrs.inert).toBeUndefined();
	});

	it('MA-435 AC2: back from Google it is inert from the first paint, until the answer hands on to a3 or the release', async () => {
		const t = env({ handing: true });
		const c = new Curtain(t.e);
		expect(t.page.attrs.inert).toBe('');
		await c.arrive('Welcome back');
		expect(t.page.attrs.inert).toBeUndefined();
		const u = env({ handing: true });
		const d = new Curtain(u.e);
		await d.release();
		expect(u.page.attrs.inert).toBeUndefined();
	});

	it('MA-435 AC2: a launch, a sign-in and a sign-out never make the page inert', async () => {
		const t = env();
		const c = new Curtain(t.e);
		await c.lift();
		await c.arrive('Welcome back');
		await c.fall('Signing out…');
		expect(t.page.attrs.inert).toBeUndefined();
	});
});

/** The leaf rules of a style sheet (inside @media too), each with where it starts; comments dropped. */
function cssRules(css: string): { selector: string; body: string; at: number }[] {
	const text = css.replace(/\/\*[\s\S]*?\*\//g, (c) => ' '.repeat(c.length));
	return [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: (m[1] ?? '').trim(), body: m[2] ?? '', at: m.index }))
		.filter((r) => !r.selector.startsWith('@') && !/^(from|to|[\d.]+%)(\s*,|$)/.test(r.selector));
}

/** A selector list split at its top-level commas. */
function selectors(list: string): string[] {
	const out: string[] = [];
	let depth = 0;
	let from = 0;
	for (let i = 0; i < list.length; i += 1) {
		const ch = list[i];
		if (ch === '(') depth += 1;
		else if (ch === ')') depth -= 1;
		else if (ch === ',' && depth === 0) {
			out.push(list.slice(from, i).trim());
			from = i + 1;
		}
	}
	out.push(list.slice(from).trim());
	return out.filter(Boolean);
}

/** A selector's specificity [ids, classes, types] as Selectors 4 counts it: :is() and :not() take their most specific
 * argument, :where() counts nothing. Enough for app.html's own selectors. */
function specificity(selector: string): [number, number, number] {
	const total: [number, number, number] = [0, 0, 0];
	let rest = selector;
	const fn = /:(is|not|where)\(([^()]*)\)/;
	for (let m = fn.exec(rest); m; m = fn.exec(rest)) {
		if (m[1] !== 'where') {
			const best = selectors(m[2] ?? '')
				.map(specificity)
				.reduce<[number, number, number]>((a, b) => (weight3(b) > weight3(a) ? b : a), [0, 0, 0]);
			total[0] += best[0];
			total[1] += best[1];
			total[2] += best[2];
		}
		rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
	}
	const pseudoElements = rest.match(/::[\w-]+/g) ?? [];
	rest = rest.replace(/::[\w-]+/g, ' ');
	total[0] += (rest.match(/#[\w-]+/g) ?? []).length;
	total[1] += (rest.match(/\.[\w-]+|\[[^\]]*\]|:[\w-]+/g) ?? []).length;
	total[2] += (rest.match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) ?? []).length + pseudoElements.length;
	return total;
}

const weight3 = ([a, b, c]: [number, number, number]) => a * 1e6 + b * 1e3 + c;
const weight = (selector: string) => weight3(specificity(selector));

/** Whether a selector names a class as a class of its own (`.mpc-t`, never `.mpc-txt`). */
const names = (selector: string, cls: string) => new RegExp(`${cls.replace('.', '\\.')}(?![\\w-])`).test(selector);

describe('MA-435 AC1: the painted curtain, the painted script, the manifest and the token follow the boards', () => {
	const read = (p: string) => readFileSync(fileURLToPath(new URL(p, import.meta.url)), 'utf8');
	const html = read('../../../app.html');
	const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));

	it('MA-435 AC3: the curtain paints the full mark with its orbit, every stroke of the drawing a pathLength of 1', () => {
		expect(html).toContain('<path class="mpc-orb" pathLength="1" d="M41.32 14A20 20 0 1 1 34 6.68"></path>');
		expect(html).toContain('<circle class="mpc-coin" cx="24" cy="24" r="14.6"></circle>');
		expect(html).toContain('<circle class="mpc-dot" cx="38.14" cy="9.86" r="3.8"></circle>');
		expect(html.match(/<path\s+pathLength="1"/g)).toHaveLength(3);
	});

	it('MA-435 AC4: the drawing and the hand-off move only where motion is allowed', () => {
		const motion = style.indexOf('@media (prefers-reduced-motion: no-preference)');
		for (const name of ['mpc-w ', 'mpc-dot ', 'mpc-settle ', 'mpc-creep ', 'mpc-breath ']) {
			const at = style.indexOf(`animation: ${name}`);
			expect(at, name).toBeGreaterThan(motion);
		}
		expect(style).not.toMatch(/infinite/);
		expect(style).toContain('animation: mpc-breath var(--mo-breath, 2.4s) ease-in-out 12;');
	});

	it('MA-435 AC4: from the home screen the mark is held whole: the hold outranks every drawing rule, and the ring still fills (R1-f1)', () => {
		// web/scripts/curtain-check.js proves it in Chromium; this guard needs no browser, and fails on the old rule
		const rules = cssRules(style);
		const media = style.indexOf('@media (display-mode: standalone)');
		expect(media).toBeGreaterThan(0);
		const hold = rules.filter((r) => r.at > media);
		expect(hold).toHaveLength(1);
		const [over] = hold;
		expect(over?.body).toMatch(/(^|[\s;])animation: none;/);
		const drawn = ['.mpc-orb', '.mpc-coin', '.mpc-pound', '.mpc-dot', '.mpc-t'];
		const drawing = rules.filter(
			(r) => r !== over && /(^|[\s;])animation:/.test(r.body) && drawn.some((c) => names(r.selector, c))
		);
		// the drawing animates each of the five, and the hold names each
		for (const c of drawn) {
			expect(
				drawing.some((r) => names(r.selector, c)),
				c
			).toBe(true);
			expect(names(over?.selector ?? '', c), c).toBe(true);
		}
		expect(names(over?.selector ?? '', '.mpc-f')).toBe(false);
		const weakest = Math.min(...selectors(over?.selector ?? '').map(weight));
		for (const r of drawing)
			for (const sel of selectors(r.selector))
				expect(weight(sel), `${sel} against ${over?.selector ?? ''}`).toBeLessThan(weakest);
	});

	it('MA-435 AC4: the specificity guard bites: the old hold loses to the drawing, and :is() counts its most specific argument', () => {
		expect(specificity('.mpc .mpc-orb')).toEqual([0, 2, 0]);
		expect(specificity(':root:not(.mp-g) .mpc:not([data-mode]) .mpc-orb')).toEqual([0, 5, 0]);
		expect(specificity(':root:not(.mp-g) .mpc:not([data-mode]) .mpc-pound path + path + path')).toEqual([0, 5, 3]);
		expect(specificity('#mp-curtain :is(.mpc-orb, .mpc-pound path)')).toEqual([1, 1, 1]);
		expect(specificity('.mp-g .mpc:not([data-mode]) .mpc-line::before')).toEqual([0, 4, 1]);
		expect(weight('.mpc .mpc-orb')).toBeLessThan(weight(':root:not(.mp-g) .mpc:not([data-mode]) .mpc-orb'));
	});

	it('MA-435 AC2: on Google’s way back the launch’s words are hidden from a screen reader too, so only the painted ones are heard (R1-f4)', () => {
		// web/scripts/curtain-check.js reads Chromium's accessibility tree for it
		const rules = cssRules(style);
		const line = rules.find((r) => r.selector === '.mp-g .mpc:not([data-mode]) .mpc-line');
		const painted = rules.find((r) => r.selector === '.mp-g .mpc:not([data-mode]) .mpc-line::before');
		expect(line?.body).toMatch(/visibility: hidden;/);
		expect(painted?.body).toMatch(/visibility: visible;/);
		expect(painted?.body).toContain(`content: '${BACK}';`);
	});

	it('MA-435 AC3: the browser’s bar starts on the curtain’s navy, and each scheme names the page’s own colour to go back to (R1-f6)', () => {
		const metas = [...html.matchAll(/<meta\s+name="theme-color"([^>]*)\/>/g)].map((m) => m[1] ?? '');
		expect(metas).toHaveLength(2);
		const attr = (meta: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(meta)?.[1]?.toLowerCase();
		const want = {
			'(prefers-color-scheme: light)': { curtain: '#13213a', page: '#f6f4f1' },
			'(prefers-color-scheme: dark)': { curtain: '#1a2944', page: '#0a0f18' }
		};
		for (const meta of metas) {
			const media = attr(meta, 'media') as keyof typeof want;
			expect(want[media], media).toBeDefined();
			expect(attr(meta, 'content')).toBe(want[media].curtain);
			expect(attr(meta, 'data-curtain')).toBe(want[media].curtain);
			expect(attr(meta, 'data-page')).toBe(want[media].page);
		}
		// the navies are the curtain's own, the page colours the document's
		expect(style).toMatch(/\.mpc-bg \{[^}]*background: #13213a;/);
		expect(style).toMatch(/html:not\(\.t-light\) \.mpc-bg \{[^}]*background: #1a2944;/);
		expect(style).toMatch(/html \{[^}]*background: #f6f4f1;/);
		expect(style).toMatch(/html:not\(\.t-light\) \{[^}]*background: #0a0f18;/);
	});

	it('MA-435 AC3: the navy is its own layer behind the mark, so the lift can gather it alone', () => {
		expect(html).toMatch(/<div id="mp-curtain"[^>]*>\s*<div class="mpc-bg"><\/div>\s*<div class="mpc-in">/);
		expect(style).toMatch(/\.mpc-bg \{[^}]*background: #13213a;/);
		expect(style).not.toMatch(/\.mpc \{[^}]*background:/);
	});

	it('MA-435 AC2: on Google’s way back it paints the hand-off’s words before any script, and the drawing does not run there', () => {
		expect(style).toContain("content: 'Back from Google';");
		expect(style).toContain(`content: '${BACK_SUB}';`);
		expect(style.match(/:root:not\(\.mp-g\) \.mpc:not\(\[data-mode\]\)/g)?.length).toBeGreaterThanOrEqual(8);
		expect(html).toMatch(/<span class="mpc-g"\s*><svg viewBox="0 0 48 48"/);
	});

	it('MA-435 AC2: the painted script is the app’s own file, after the CSP, and runs nothing inline', () => {
		const head = html.slice(0, html.indexOf('</head>'));
		expect(head).toMatch(
			/%sveltekit\.head%\s*<!--[^>]*-->\s*<script src="%sveltekit\.assets%\/curtain\.js"><\/script>/
		);
		expect(html.match(/<script/g)).toHaveLength(1);
	});

	/** An object that answers only `keys`, and throws on anything else read of it, asked of it or listed. */
	function only<T extends object>(what: string, value: T, keys: readonly string[]): T {
		const refuse = (key: string | symbol) => {
			throw new Error(`curtain.js read ${what}.${String(key)}`);
		};
		return new Proxy(value, {
			get: (target, key) => (keys.includes(String(key)) ? Reflect.get(target, key) : refuse(key)),
			has: (_target, key) => refuse(key),
			ownKeys: () => refuse('(its keys)'),
			getOwnPropertyDescriptor: (_target, key) => refuse(key),
			set: (_target, key) => refuse(key)
		});
	}

	/** static/curtain.js run as the head runs it, with the address's path alone: `location` throws on any other key (the
	 * fragment, where Google's ID token sits, above all), the document gives only its root's classes, and there is no
	 * sessionStorage, localStorage, history, fetch or sendBeacon to reach. */
	function runCurtainJs(code: string, pathname: string, performance: object): Set<string> {
		const classes = new Set<string>();
		const add = (c: string) => classes.add(c);
		runInNewContext(code, {
			location: only('location', { pathname, hash: '#id_token=eyJ.secret', href: 'x' }, ['pathname']),
			document: only(
				'document',
				{ documentElement: only('documentElement', { classList: only('classList', { add }, ['add']) }, ['classList']) },
				['documentElement']
			),
			performance
		});
		return classes;
	}

	it('MA-435 AC2: curtain.js marks the first paint, and asks for the hand-off on /auth/google alone', () => {
		const code = read('../../../../static/curtain.js');
		const marks: string[] = [];
		expect([...runCurtainJs(code, '/auth/google', { mark: (n: string) => marks.push(n) })]).toEqual([HANDING]);
		expect(marks).toEqual(['mp-paint']);
		expect([...runCurtainJs(code, '/sign-in', { mark: () => undefined })]).toEqual([]);
		expect([...runCurtainJs(code, '/auth/google', {})]).toEqual([HANDING]); // no User Timing: still the hand-off
	});

	it('MA-435 AC2: curtain.js reads only the address’s path: a copy that reads the fragment, the address or storage fails', () => {
		const code = read('../../../../static/curtain.js');
		expect(code.match(/location\.pathname/g)).toHaveLength(1);
		const planted = [
			code.replace('location.pathname', 'location.hash'),
			code.replace('location.pathname', 'location.href'),
			code.replace('location.pathname', 'String(location)'),
			`${code}\nsessionStorage.getItem('mp.google-return');`,
			`${code}\nlocalStorage.setItem('x', '1');`,
			`${code}\nhistory.replaceState(null, '', '/');`,
			`${code}\nfetch('/x');`,
			`${code}\nnavigator.sendBeacon('/x');`,
			`${code}\ndocument.cookie;`
		];
		for (const copy of planted)
			expect(() => runCurtainJs(copy, '/auth/google', { mark: () => undefined }), copy).toThrow();
	});

	it('MA-435 AC3: the home-screen launch is the curtain’s navy, so it never flashes cream', () => {
		// MA-194's ledger check (review/MA-194/check.sh refusals, since MA-440) deletes the manifest and expects the web gate
		// to say so in these words; the same command proves the build step's own check on the clean gate's build (R3-f1)
		const path = fileURLToPath(new URL('../../../../static/manifest.webmanifest', import.meta.url));
		if (!existsSync(path)) throw new Error(`no manifest.webmanifest: ${path} is missing`);
		const manifest = JSON.parse(readFileSync(path, 'utf8')) as { background_color: string };
		expect(manifest.background_color).toBe('#13213A');
	});

	it('MA-435 AC4: the calm wait’s breath is a motion token, 2.4 s', () => {
		expect(read('../../styles/motion.css')).toMatch(/--mo-breath: 2400ms;/);
	});

	it('MA-435 AC5: the board’s timings', () => {
		expect({ DRAWN_MS, FAST_RATE, RING_CLOSE_MS, CREEP_AT, CREEP_MS, CREEP_TO }).toEqual({
			DRAWN_MS: 1020,
			FAST_RATE: 1.4,
			RING_CLOSE_MS: 240,
			CREEP_AT: 300,
			CREEP_MS: 3000,
			CREEP_TO: 17
		});
		expect({ GATHER_MS, WORDS_OUT_MS, RING_OUT_MS, ORBIT_OUT_MS, LANDED_AT, BRAND_IN_MS, SETTLE_MS }).toEqual({
			GATHER_MS: 620,
			WORDS_OUT_MS: 200,
			RING_OUT_MS: 150,
			ORBIT_OUT_MS: 260,
			LANDED_AT: 560,
			BRAND_IN_MS: 120,
			SETTLE_MS: 260
		});
		expect({ GATHER_FADE_AT, GATHER_FADE_MS, GATHER_CASCADE_MS }).toEqual({
			GATHER_FADE_AT: 600,
			GATHER_FADE_MS: 160,
			GATHER_CASCADE_MS: 955
		});
		expect({ PRESS_AT, WORDS_AT, SUB_AT, PAIR_AT, PAIR_MS, GO_AT, GO_MS }).toEqual({
			PRESS_AT: 60,
			WORDS_AT: 300,
			SUB_AT: 370,
			PAIR_AT: 380,
			PAIR_MS: 200,
			GO_AT: 560,
			GO_MS: 900
		});
		expect({ BACK_WORDS_AT, SLOW_AT, HOME_MS, PAIR_OUT_MS, CENTER_MS, HAND_RING_AT, STOP_MS, RELEASE_AT }).toEqual({
			BACK_WORDS_AT: 700,
			SLOW_AT: 4000,
			HOME_MS: 420,
			PAIR_OUT_MS: 200,
			CENTER_MS: 420,
			HAND_RING_AT: 120,
			STOP_MS: 150,
			RELEASE_AT: 240
		});
		expect({ HAND_CAP_MS, STAYED_MS }).toEqual({ HAND_CAP_MS: 35_000, STAYED_MS: 15_000 });
		expect(STAYED_MS).toBeLessThan(HAND_CAP_MS);
		expect(BACK_SUB).toBe('MyPaisa is checking Google’s answer.');
		expect(CHECKING_SUB).toBe('Google has said yes. MyPaisa is checking its answer.');
		expect(SLOW_SUB).toBe('Taking longer than usual. Google has said yes; MyPaisa carries on by itself.');
		expect(SLOW_UNSURE_SUB).toBe('Taking longer than usual. MyPaisa carries on by itself.');
	});
});

describe('MA-435 AC3: settled says whether the figures came in or the cap came first', () => {
	const cache = (fetching: number) => ({
		isFetching: () => fetching,
		getQueryCache: () => ({ subscribe: () => () => undefined })
	});
	const now = () => Promise.resolve();

	it('MA-435 AC3: true when the figures are in, false at the cap', async () => {
		expect(await settled(cache(0), 10_000, now)).toBe(true);
		expect(await settled(cache(1), 5, now)).toBe(false);
	});
});

describe('MA-436 AC1: a put-back gives the focus back to the Google button once the fade ends', () => {
	const paths: [string, (c: Curtain, t: ReturnType<typeof env>) => Promise<void>][] = [
		['a nonce that fails, or the Back button (release)', (c) => c.release()],
		[
			'the stay watch (stayed visible, or shown again)',
			async (c, t) => {
				c.gone();
				await flush();
				t.stays[0]?.back();
				await flush();
			}
		],
		[
			'the 35 s cap',
			async (_c, t) => {
				t.fire();
				await flush();
			}
		]
	];

	/** Google's button has the focus and is pressed; `inert` then blurs it to the body, as the browser does. */
	async function pressed(reduced = false) {
		const t = env({ hidden: true, reduced });
		const c = new Curtain(t.e);
		const button = t.focusTarget('google');
		t.focusOn(button);
		await c.away(() => undefined);
		expect(t.page.attrs.inert).toBe('');
		t.focusOn(t.body);
		return { t, c, button };
	}

	for (const [name, how] of paths)
		it(`MA-436 AC2: ${name}: focus ends on the button, after inert goes and after the fade`, async () => {
			const { t, c, button } = await pressed();
			await how(c, t);
			expect(c.down).toBe(false);
			expect(t.focus).toBe(button);
			expect(t.page.attrs.inert).toBeUndefined();
			// once, without scrolling, and only after the curtain's fade started (the fake fade ends at once)
			expect(button.focusedAt).toHaveLength(1);
			const fadeAt = t.events.lastIndexOf(`start curtain ${String(FADE_MS)}`);
			expect(fadeAt).toBeGreaterThan(-1);
			expect(t.events.indexOf('focus google true')).toBeGreaterThan(fadeAt);
		});

	it('MA-436 AC2: under Reduce Motion the cross-fade ends with the focus on the button too', async () => {
		const { t, c, button } = await pressed(true);
		await c.release();
		expect(t.focus).toBe(button);
		expect(button.focusedAt).toHaveLength(1);
	});

	it('MA-436 AC1: focus that has moved to something else on the page stays there', async () => {
		const { t, c, button } = await pressed();
		const other = t.focusTarget('passkey');
		t.focusOn(other);
		await c.release();
		expect(t.focus).toBe(other);
		expect(button.focusedAt).toEqual([]);
	});

	it('MA-436 AC1: a button that has left the page is not given the focus', async () => {
		const { t, c, button } = await pressed();
		button.isConnected = false;
		await c.release();
		expect(button.focusedAt).toEqual([]);
		expect(t.focus).toBe(t.body);
	});

	it('MA-436 AC1: a press with nothing focused (the body) gives nothing the focus after a put-back', async () => {
		const t = env({ hidden: true });
		const c = new Curtain(t.e);
		const button = t.focusTarget('google');
		await c.away(() => undefined);
		await c.release();
		expect(button.focusedAt).toEqual([]);
		expect(t.focus).toBe(t.body);
	});

	it('MA-436 AC1: a second put-back with no new press gives the old button nothing', async () => {
		const { t, c, button } = await pressed();
		await c.release();
		expect(button.focusedAt).toHaveLength(1);
		t.focusOn(t.body);
		await c.release(); // nothing is handing: does nothing
		expect(button.focusedAt).toHaveLength(1);
	});
});
