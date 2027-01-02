/** What the home being paid for does (MA-504), whoever draws it: the months, the arrival, a part of it, the finger, and
 * the whole contract of `House`. A painter, in 3D (`scene.ts`) or flat (`flat.ts`), only draws one moment and says where
 * things are, so the two behave as one and can change places at any time. A frame is drawn only when something has
 * moved: at rest, out of sight or in a hidden tab nothing runs. */
import { Dials, even as steady, glide, out, type Ease } from '../moves.ts';
import { clamp } from '../ring.ts';
import { css } from '../sky.ts';
import { makeGrip } from './grip.ts';
import { hourAt, type HouseHour } from './hours.ts';
import {
	arrivalAt,
	aspectOf,
	CLOTH,
	faceOf,
	land,
	monthAt,
	MS,
	NONE,
	planOf,
	SIDE,
	stackAt,
	TALL,
	topAt,
	widthFor,
	type Arrival,
	type Band,
	type Cloth,
	type Glass,
	type Plan
} from './plan.ts';
import type { House, HouseEvents, HouseOptions, KindId, Spot } from './types.ts';

/** One moment of it: all a painter has to know. */
export interface Moment {
	month: number;
	/** How far along the months, 0 today to 1 when all is paid, and its light. */
	along: number;
	hour: HouseHour;
	/** How far into the arrival; 1 when it is over. */
	rise: number;
	arrival: Arrival;
	stack: readonly Band[];
	/** How high the cloth stands at this month, and now, on its way up. */
	full: number;
	top: number;
	/** Of each storey, the part that is theirs, and how far it has stepped forward. */
	kept: readonly number[];
	steps: readonly number[];
	/** How far what is not theirs has gone pale. */
	fade: number;
	/** The cloth's own step forward. */
	lean: number;
	/** The flag, 0 rolled up to 1 flying; the crane's turns; and how far the crane has gone. */
	flag: number;
	crane: number;
	away: number;
	/** How far a finger has turned it, in radians. */
	yaw: number;
	/** A cloth on its way down: how far, 0 to 1, from how high, and its size and shade. */
	fall: { t: number; y: number; h: number; tint: number } | null;
	/** How many ms after it was asked for this frame came. */
	late: number;
}

export interface Point {
	x: number;
	y: number;
}
export interface Painter {
	/** In 3D, which a finger can turn. */
	readonly real: boolean;
	/** Puts the house up, in place of the one before. */
	build: (plan: Plan) => void;
	/** Places it in the room there is. */
	fit: (glass: Glass) => void;
	draw: (now: Moment) => void;
	/** Where a place of the house is, in px of the host: `x`, `y` on the front and `z` before it, in units. */
	see: (x: number, y: number, z: number, now: Moment) => Point;
	/** What is under a point of the host. */
	under: (at: Point, now: Moment) => string | null;
	free: () => void;
}

export interface Keeper {
	house: House;
	/** Another painter takes over, and the one before is handed back, still standing. Throws when it cannot. */
	stand: (make: () => Painter) => Painter | null;
}

/** How far a finger turns it, and how much it gives past that. */
const TURN = 0.52;
const GIVE = 0.12;
/** Less than this, in px, is a press. */
const SLOP = 8;
/** A change of width worth putting the house up again for: when the picture's own size changes, and when only the room
 * the page leaves it does, which a phone's sheet does all the time. */
const WIDER = { size: 0.02, room: 0.45 };
const SIDES = ['top', 'right', 'bottom', 'left'] as const;
/** What keeps its own presses. */
const STILL = 'button, a, input, summary, label, [role=slider], [data-still]';

const NOWHERE: Spot = {
	x: 0,
	y: 0,
	seen: false,
	front: false,
	box: { l: 0, t: 0, r: 0, b: 0 },
	low: { x: 0, y: 0 },
	size: 0
};
function spotOf(l: number, t: number, r: number, b: number): Spot {
	const x = (l + r) / 2;
	const seen = r - l > 0.5 && b - t > 0.5;
	return { x, y: (t + b) / 2, seen, front: true, box: { l, t, r, b }, low: { x, y: b }, size: r - l };
}

export function keepHouse(o: HouseOptions): Keeper {
	const { host, data, night } = o;
	const ears: { [K in keyof HouseEvents]?: Set<(said: HouseEvents[K]) => void> } = {};
	const say = <K extends keyof HouseEvents>(event: K, said: HouseEvents[K]): void => {
		for (const f of [...(ears[event] ?? [])]) f(said);
	};
	const clock = (): number => performance.now();

	let { even } = o;
	let glass: Glass = {
		w: host.clientWidth,
		h: host.clientHeight,
		pad: { top: 0, right: 0, bottom: 0, left: 0, ...o.pad }
	};
	let plan = planOf(data, even, aspectOf(glass));
	let painter: Painter | null = null;
	let sky = css(hourAt(night, 0).sky[0]);
	let ready = false;
	let dead = false;
	/** It was asked to arrive before there was anything to draw it with. */
	let wanted = false;
	let inSight = true;
	/** Whose part is shown, and what was paid off at the last frame: null right after it was put up. */
	let theirs: Partial<Record<KindId, number>> | null = null;
	let paid: Set<string> | null = null;
	let falling: { y: number; h: number; tint: number } | null = null;

	const dials = new Dials({ rise: 1, ...glass.pad });

	/* ---------- one moment ---------- */

	function nowIs(late = 0): Moment {
		const month = dials.get('month');
		const along = clamp(month / Math.max(1, plan.clear), 0, 1);
		const rise = dials.get('rise');
		const arrival = arrivalAt(rise, plan);
		const stack = stackAt(plan, month);
		const full = stack.at(-1)?.y1 ?? 0;
		const t = dials.get('drop');
		return {
			month,
			along,
			hour: hourAt(night, along),
			rise,
			arrival,
			stack,
			full,
			top: full * arrival.cloth,
			kept: plan.storeys.map(({ i }) => 1 - dials.get(`gone:${String(i)}`)),
			steps: plan.storeys.map(({ i }) => dials.get(`step:${String(i)}`)),
			fade: dials.get('fade'),
			lean: dials.get('lean'),
			flag: dials.get('flag'),
			crane: dials.get('crane'),
			away: dials.get('away'),
			yaw: dials.get('yaw'),
			fall: falling && t < 1 ? { t, ...falling } : null,
			late
		};
	}

	/** A loan has just ended: its cloth comes down and the crane goes round once. */
	function letGo(cloth: Cloth): void {
		const band = stackAt(plan, Math.max(0, cloth.end - 1)).find((b) => b.cloth === cloth);
		if (!band) return;
		falling = { y: band.y0, h: clamp(band.y1 - band.y0, 0.45, 1.5), tint: cloth.tint };
		dials.set('drop', 0);
		send('drop', 1, MS.fall, steady);
		if (dials.get('crane') < 0.6) {
			dials.set('crane', dials.get('crane') + 1);
			send('crane', 0, MS.crane, glide);
		}
	}
	/** What the month asks for. When the last loan ends the crane goes and the flag goes up. */
	function follow(): void {
		const month = dials.get('month');
		const was = paid;
		paid = new Set(plan.cloths.filter(({ end }) => month >= end - 0.001).map(({ id }) => id));
		if (was && !o.calm && dials.get('rise') >= 1)
			for (const cloth of plan.cloths) if (paid.has(cloth.id) && !was.has(cloth.id)) letGo(cloth);
		const free = topAt(plan, month) <= NONE;
		const to = free ? 1 : 0;
		if (!was) {
			dials.set('flag', to);
			dials.set('away', to);
		} else if (dials.goal('flag') !== to) {
			send('flag', to, free ? 760 : 240, free ? land : out, free ? 160 : 0);
			send('away', to, 680, glide, free ? 60 : 0);
		}
	}

	/* ---------- frames ---------- */

	let frame = 0;
	let asked = 0;
	let dirty = false;
	const awake = (): boolean => !dead && painter !== null && inSight && !document.hidden;

	function wake(): void {
		if (frame || !awake()) return;
		asked = clock();
		frame = requestAnimationFrame(() => {
			frame = 0;
			if (!awake()) return;
			const t = clock();
			const { live, changed } = dials.tick(t);
			if (changed || dirty) render(t - asked);
			if (live) wake();
		});
	}
	function touch(): void {
		dirty = true;
		wake();
	}
	/** Draws it now, when waiting for a frame would show a blank. */
	function drawNow(): void {
		dials.tick(clock());
		if (!dead) render(0);
		wake();
	}
	function render(late: number): void {
		if (!painter || !glass.w) return;
		follow();
		dirty = false;
		const pad = { ...glass.pad };
		for (const side of SIDES) pad[side] = dials.get(side);
		if (SIDES.some((side) => pad[side] !== glass.pad[side])) {
			glass = { ...glass, pad };
			painter.fit(glass);
		}
		const now = nowIs(late);
		painter.draw(now);
		grip.put(edgeOf(now));
		const top = css(now.hour.sky[0]);
		if (top !== sky) {
			sky = top;
			say('sky', sky);
		}
		say('frame', undefined);
	}
	/** Where the cloth's top edge is, when it can be pulled. */
	function edgeOf(now: Moment): { x: number; w: number; y: number } | null {
		if (!painter || !plan.w || now.top <= NONE || now.rise < 1 || now.fade >= 0.5) return null;
		const a = painter.see(plan.xs, now.top, CLOTH, now);
		const b = painter.see(plan.x1 + SIDE, now.top, CLOTH, now);
		return { x: a.x, w: b.x - a.x, y: Math.min(a.y, b.y) };
	}

	function send(name: string, to: number, ms: number, ease: Ease = out, wait = 0, done?: () => void): void {
		const still = o.calm || !painter;
		dials.move(name, to, { now: clock(), ms: still ? 0 : ms, ease, wait, ...(done ? { done } : {}) });
		touch();
	}

	/* ---------- putting it up ---------- */

	function putUp(): void {
		plan = planOf(data, even, aspectOf(glass));
		paid = null;
		falling = null;
		painter?.build(plan);
		sharePart(0);
	}
	const narrower = (by: number): boolean => Math.abs(widthFor(aspectOf(glass)) - plan.W) > by;

	function sharePart(ms: number): void {
		for (const { i, id } of plan.storeys) {
			const own = theirs ? clamp(theirs[id] ?? 0, 0, 1) : 1;
			send(`gone:${String(i)}`, 1 - (even ? Math.ceil(own) : own), ms);
		}
		send('fade', theirs ? 1 : 0, ms);
	}

	function fit(): void {
		const [w, h] = [host.clientWidth, host.clientHeight];
		if (!w || !h) return;
		glass = { ...glass, w, h };
		if (narrower(WIDER.size)) putUp();
		painter?.fit(glass);
		drawNow();
	}

	/* ---------- a finger on it ---------- */

	function inHost(e: MouseEvent): Point {
		const box = host.getBoundingClientRect();
		const k = glass.w / (box.width || 1);
		return { x: (e.clientX - box.left) * k, y: (e.clientY - box.top) * k };
	}
	const isStill = (target: EventTarget | null): boolean =>
		target !== host && target instanceof Element && target.closest(STILL) !== null;

	function press(e: MouseEvent): void {
		const name = painter?.under(inHost(e), nowIs());
		if (!name) return;
		nudge(name);
		say('press', name);
	}
	function pull(y: number): void {
		if (!painter) return;
		const now = nowIs();
		const x = (plan.xs + plan.x1) / 2;
		const foot = painter.see(x, 0, CLOTH, now).y;
		const unit = foot - painter.see(x, 1, CLOTH, now).y;
		const from = Math.round(now.month);
		const to = monthAt(plan, Math.max(0, (foot - y) / (unit || 1)), from);
		if (to === from) return;
		send('month', to, 0);
		say('month', to);
	}
	const grip = makeGrip(host, { pull, press });

	let held: { id: number; x: number; y: number; yaw: number; turns: boolean } | null = null;
	/** The finger has gone up where it came down. What it opens waits for the click, the last thing a tap sends: opened
	 * sooner, a sheet would get that click on the dark round it, and close. */
	let tapped = false;
	function down(e: PointerEvent): void {
		tapped = false;
		if (e.button || !painter || isStill(e.target)) return;
		held = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: dials.get('yaw'), turns: false };
	}
	function over(e: PointerEvent): void {
		if (e.pointerType !== 'mouse' || !painter || isStill(e.target)) return;
		host.style.cursor = painter.under(inHost(e), nowIs()) ? 'pointer' : painter.real ? 'grab' : '';
	}
	function move(e: PointerEvent): void {
		if (!held) {
			over(e);
			return;
		}
		if (e.pointerId !== held.id) return;
		if (e.pointerType === 'mouse' && e.buttons === 0) {
			// it was let go outside the picture, which says nothing here until the pointer is its own
			putDown();
			over(e);
			return;
		}
		if (!painter?.real) return;
		const [dx, dy] = [e.clientX - held.x, e.clientY - held.y];
		if (!held.turns) {
			if (Math.abs(dx) < SLOP || Math.abs(dy) > Math.abs(dx)) return;
			held = { ...held, turns: true, x: e.clientX };
			try {
				host.setPointerCapture(e.pointerId);
			} catch {
				// a made-up pointer, in a test
			}
			host.style.cursor = 'grabbing';
			return;
		}
		const yaw = held.yaw - (dx / Math.max(300, glass.w * 0.6)) * 1.15;
		const past = Math.abs(yaw) - TURN;
		send('yaw', past > 0 ? Math.sign(yaw) * (TURN + GIVE * (1 - Math.exp(-past * 3))) : yaw, 0);
	}
	/** Turned further than it goes, it comes back to the most it does. */
	function putDown(): void {
		const turns = held?.turns;
		held = null;
		host.style.cursor = '';
		const yaw = dials.get('yaw');
		if (turns && Math.abs(yaw) > TURN) send('yaw', Math.sign(yaw) * TURN, 320);
	}
	function up(e: PointerEvent): void {
		if (e.pointerId !== held?.id) return;
		const { x, y, turns } = held;
		putDown();
		if (!turns) tapped = e.type !== 'pointercancel' && Math.hypot(e.clientX - x, e.clientY - y) <= SLOP;
	}
	function click(e: MouseEvent): void {
		if (tapped) press(e);
		tapped = false;
	}

	function nudge(name: string): void {
		const storey = plan.storeys.find(({ id }) => id === name);
		if (o.calm || (!storey && name === 'end')) return;
		const dial = storey ? `step:${String(storey.i)}` : 'lean';
		send(dial, 1, 110, out, 0, () => {
			send(dial, 0, 280);
		});
	}

	/* ---------- the page round it ---------- */

	const resized = new ResizeObserver(() => {
		if (host.clientWidth !== glass.w || host.clientHeight !== glass.h) fit();
	});
	const seen = new IntersectionObserver((entries) => {
		inSight = entries.at(-1)?.isIntersecting ?? true;
		if (inSight) touch();
	});
	const shown = (): void => {
		if (!document.hidden) touch();
	};
	const hands = [
		['pointerdown', down],
		['pointermove', move],
		['pointerup', up],
		['pointercancel', up]
	] as const;
	for (const [event, f] of hands) host.addEventListener(event, f);
	host.addEventListener('click', click);
	if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
	host.style.touchAction = 'pan-y';
	resized.observe(host);
	seen.observe(host);
	document.addEventListener('visibilitychange', shown);

	function at(name: string): Spot {
		if (!painter || !glass.w) return NOWHERE;
		const now = nowIs();
		const see = (x: number, y: number, z: number): Point => (painter ? painter.see(x, y, z, now) : NOWHERE);
		if (name === 'end') {
			if (plan.empty) return NOWHERE;
			const { x, y } = see(plan.pole + 0.6, TALL + 2.8, -1.9);
			return spotOf(x - 22, y - 22, x + 22, y + 22);
		}
		const face = faceOf(plan, now.month, name);
		if (!face) return NOWHERE;
		const z = face.cloth ? CLOTH : 0;
		const [a, b] = [see(face.x0, face.y1, z), see(face.x1, face.y1, z)];
		const [c, d] = [see(face.x0, face.y0, z), see(face.x1, face.y0, z)];
		return spotOf(Math.min(a.x, c.x), (a.y + b.y) / 2, Math.max(b.x, d.x), (c.y + d.y) / 2);
	}

	const house: House = {
		get real() {
			return painter?.real ?? false;
		},
		get sky() {
			return sky;
		},
		month(to, ms = 0) {
			send('month', clamp(to, 0, plan.months - 1), ms);
		},
		part(of, ms = MS.part) {
			theirs = of;
			sharePart(ms);
		},
		hide(on) {
			if (on === even) return;
			even = on;
			putUp();
			drawNow();
		},
		pad(to, ms = 0) {
			const moves = ms > 0 && painter !== null && !o.calm;
			for (const side of SIDES) {
				const px = to[side];
				if (px !== undefined) send(side, px, ms);
			}
			if (moves) return;
			const pad = { ...glass.pad, ...to };
			glass = { ...glass, pad };
			if (narrower(WIDER.room)) putUp();
			painter?.fit(glass);
		},
		fit,
		arrive() {
			if (o.calm) return;
			if (!painter) {
				wanted = true;
				return;
			}
			dials.set('rise', 0);
			send('rise', 1, MS.arrive, steady);
		},
		at,
		nudge,
		on(event, f) {
			// one set for each event, which TypeScript cannot follow through a name
			const own = (ears[event] ??= new Set<never>() as never) as Set<typeof f>;
			own.add(f);
			if (event === 'ready' && ready) (f as (said: undefined) => void)(undefined);
			return () => {
				own.delete(f);
			};
		},
		free() {
			if (dead) return;
			dead = true;
			cancelAnimationFrame(frame);
			resized.disconnect();
			seen.disconnect();
			document.removeEventListener('visibilitychange', shown);
			for (const [event, f] of hands) host.removeEventListener(event, f);
			host.removeEventListener('click', click);
			host.style.cursor = '';
			grip.free();
			painter?.free();
			painter = null;
		}
	};

	return {
		house,
		stand(make) {
			const made = make();
			const before = painter;
			try {
				made.build(plan);
				made.fit(glass);
				painter = made;
				if (wanted) house.arrive();
				wanted = false;
				drawNow();
			} catch (e) {
				painter = before;
				made.free();
				throw e;
			}
			if (!ready) {
				ready = true;
				say('ready', undefined);
			}
			return before;
		}
	};
}
