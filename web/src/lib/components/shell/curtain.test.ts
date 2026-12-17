import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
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
	settled,
	tokenEase,
	type CurtainEnv,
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
	} = {}
) {
	let clock = 0;
	const log: Played[] = [];
	const said: { at: number; text: string }[] = [];
	const steps: { at: number; step: string }[] = [];
	function fake(who: string) {
		const node = {
			hidden: false,
			dataset: {} as Record<string, string>,
			attrs: {} as Record<string, string>,
			textContent: '',
			cancelled: 0,
			setAttribute(k: string, v: string) {
				this.attrs[k] = v;
			},
			removeAttribute(k: string) {
				Reflect.deleteProperty(this.attrs, k);
			},
			animate(frames: Keyframe[], o: KeyframeAnimationOptions) {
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
					finished: Promise.resolve(),
					cancel: () => {
						node.cancelled += 1;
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
	const e: CurtainEnv = {
		el: () => el as unknown as HTMLElement,
		line: () => line as unknown as HTMLElement,
		part: (name) => part(name) as unknown as Element,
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
		part,
		log,
		said,
		steps,
		classes,
		waits,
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

	it('is held at least 700 ms, then lifts in 560 ms on --mo-sheet (1c, unchanged) and lets the reveal play', async () => {
		const t = env();
		const c = new Curtain(t.e);
		t.tick(200);
		await c.lift();
		expect(t.waits).toEqual([MIN_MS - 200]);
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
		expect(t.waits).toEqual([]);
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
		expect(t.el.attrs['aria-busy']).toBe('true');
		expect(t.line.textContent).toBe('Signed out safely');
		expect(t.played().at(-1)?.ms).toBe(FALL_MS);
		expect(t.classes.has(CURTAINED)).toBe(true);
		t.tick(MIN_MS);
		await c.lift();
		expect(t.el.attrs['aria-busy']).toBeUndefined();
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
