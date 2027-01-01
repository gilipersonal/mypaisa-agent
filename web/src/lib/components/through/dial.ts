/** The dial (MA-501, MA-505): the place it is at, and everything that moves it. A step is a spring, a long way a glide, a
 * drag goes one to one with the finger and a flick carries it on; past its ends it gives a little. What stands still leans
 * against the turn, the chain lets go at its place, and the camera goes near a part and back. Its clock is handed in and it
 * touches neither a page nor three.js, so one dial serves whoever draws it, and a test turns it by hand. */
import {
	between,
	comingLook,
	nearLook,
	padded,
	restLook,
	seen,
	WHOLE,
	type Look,
	type Seen,
	type Size
} from './camera.ts';
import { glideRun, longWay, springRun, type Run } from './runs.ts';
import { liftOf, R, RING, spinOf } from './size.ts';
import { clamp, mix, out } from './sums.ts';
import type { Pose, Stop, Subject, Through, ThroughEvents, Vec3, WorldPad } from './types.ts';

const TAU = Math.PI * 2;
/** In ms. */
export const STEP_MS = 460;
export const GLIDE_MS = 880;
export const NEAR_MS = 420;
export const ARRIVE_MS = 900;
const RISE_MS = 560;
const CATCH_MS = 320;
const SHOW_MS = 300;
const SUN_MS = 760;
/** Further round than this is a long way: a glide. */
const LONG = TAU * 1.05;
/** The most it gives past an end, in radians, and the fastest a finger throws it, in radians a second. */
const GIVE = 0.4;
const FASTEST = 16;
/** Faster than this when it is let go, in radians a second, is a flick: it goes on by one at least. */
const FLICK = 0.7;
/** The last part of a drag that says how fast it was, in ms. */
const TRAIL_MS = 90;
/** A finger finds a mark on the rim, or a small part, from this far, in px. */
const MARK_PX = 30;
const SMALL_PX = 34;
/** Where the sun stands today, and how far a finger may take it. */
const NOON = 0.12;
const SUN: readonly [number, number] = [-0.3, 1];

/** What the dial needs of whoever holds it. */
export interface DialHost<P extends string> {
	/** Reduce Motion: read at each move. */
	calm: () => boolean;
	/** False while nothing is drawn (not laid out yet, out of sight): every move lands at once. */
	awake: () => boolean;
	/** Something has changed: a frame is wanted. */
	wake: () => void;
	say: <K extends keyof ThroughEvents<P>>(event: K, said: ThroughEvents<P>[K]) => void;
}

interface Tween {
	at: number;
	ms: number;
	go: (t: number) => void;
}
interface Held {
	/** Where the finger has it, before the ends give, and the place it was taken from. */
	raw: number;
	from: number;
	sun: number;
	gone: number;
	trail: [t: number, x: number][];
	v: number;
}
interface Flight {
	from: Look;
	at: number;
	ms: number;
}
interface Wait {
	what: 'dial' | 'camera' | 'all';
	done: () => void;
}

const settled = Promise.resolve();

export class Dial<P extends string = string> {
	/** The place it is at, and the one it is on its way to. */
	x: number;
	to: number;
	close: P | null = null;
	size: Size = { w: 0, h: 0 };
	readonly #s: Subject<P>;
	readonly #host: DialHost<P>;
	readonly #last: number;
	readonly #pose: Pose;
	#pad: WorldPad;
	#v = 0;
	#run: { way: Run; at: number } | null = null;
	#held: Held | null = null;
	#flight: Flight | null = null;
	#rest: Look | null = null;
	#tweens = new Map<string, Tween>();
	#lean = { x: 0, v: 0 };
	/** Whether it is, or is on its way to being, free. */
	#loose: boolean;
	#sun = 0;
	#lamps = new Map<string, number>();
	#others = 0;
	/** The place it was last said to rest at; null once it has left. */
	#said: number | null;
	#waits: Wait[] = [];
	#clock: number | null = null;

	constructor(
		subject: Subject<P>,
		host: DialHost<P>,
		o: { night: boolean; hidden: boolean; pad?: Partial<WorldPad> | undefined; place?: number | undefined }
	) {
		this.#s = subject;
		this.#host = host;
		this.#last = Math.max(0, subject.dial.last);
		this.x = this.to = this.#keep(o.place ?? subject.dial.now);
		this.#said = this.x;
		this.#pad = padded(WHOLE, o.pad ?? {});
		this.#loose = this.#letsGo(this.x);
		this.#pose = {
			pos: this.x,
			sway: 0,
			free: this.#loose ? 1 : 0,
			spin: 0,
			hidden: o.hidden ? 1 : 0,
			night: o.night,
			lit: (key) => this.#lamps.get(key) ?? this.#others,
			told: 1,
			come: 1
		};
	}

	/* ---------- what is drawn from it ---------- */

	get pose(): Pose {
		return this.#pose;
	}
	get live(): boolean {
		return (
			this.#run !== null ||
			// a finger that rests on it moves nothing
			(this.#held !== null && this.#held.v !== 0) ||
			this.#flight !== null ||
			this.#tweens.size > 0 ||
			this.#lean.x !== 0 ||
			this.#lean.v !== 0
		);
	}
	/** A finger has it. */
	get held(): boolean {
		return this.#held !== null;
	}
	/** How far the ground is turned, and what stands on it, in radians. */
	get turns(): { ground: number; still: number } {
		const { dial } = this.#s;
		const { spin, sway } = this.#pose;
		const ground = -this.x * dial.step + spin;
		return { ground, still: dial.whole ? ground : sway + spin };
	}
	get hour(): number {
		return clamp(this.#hourAt(this.x) + this.#sun, ...SUN);
	}
	/** One place alone: there is nothing to turn, and a finger moves the sun. */
	get single(): boolean {
		return this.#last === 0 && !this.#s.dial.whole;
	}

	#hourAt(place: number): number {
		if (this.#s.hour) return this.#s.hour(place);
		const { now } = this.#s.dial;
		if (this.single) return NOON;
		if (place <= now) return mix(SUN[0], NOON, now > 0 ? Math.max(0, place) / now : 1);
		return mix(NOON, 0.5, (place - now) / Math.max(1, this.#last - now));
	}

	/* ---------- the camera ---------- */

	#goal(): Look {
		const part = this.close === null ? null : this.#s.anchor(this.close, this.#pose);
		if (part) return nearLook(part, this.size, this.#pad);
		return (this.#rest ??= restLook(this.#s.bounds, this.size, this.#pad));
	}
	look(): Look {
		const to = this.#goal();
		const f = this.#flight;
		return f ? between(f.from, to, 1 - Math.pow(1 - f.at / f.ms, 3.2)) : to;
	}
	/** From one camera, for all of a drawing's points. */
	lens(): (v: Vec3) => Seen {
		const look = this.look();
		return (v) => seen(v, look);
	}
	sized(size: Size): void {
		this.size = size;
		this.#rest = null;
		this.#host.wake();
	}
	fit(pad: Partial<WorldPad>, ms = 0): void {
		const next = padded(this.#pad, pad);
		if (Object.entries(next).every(([side, px]) => this.#pad[side as keyof WorldPad] === px)) return;
		// on its way somewhere, it goes on to where that now is
		const from = ms > 0 && !this.#flight ? this.#leaving() : null;
		this.#pad = next;
		this.#rest = null;
		if (from) this.#flight = { from, at: 0, ms };
		this.#host.wake();
	}
	#leaving(): Look | null {
		return this.#moves ? this.look() : null;
	}
	near(part: P | null, ms = NEAR_MS): Promise<void> {
		if (part === this.close) return this.#wait('camera');
		const from = ms > 0 ? this.#leaving() : null;
		this.close = part;
		this.#flight = from ? { from, at: 0, ms } : null;
		this.#host.wake();
		return this.#wait('camera');
	}

	/* ---------- where things are ---------- */

	#angle(place: number): number {
		return (place - this.x) * this.#s.dial.step + this.#pose.spin;
	}
	/** A mark is seen on the near half of the rim. Where the dial goes round more than once, only this time round counts. */
	#inFront(place: number): boolean {
		const angle = this.#angle(place);
		if (this.#last * this.#s.dial.step > TAU && Math.abs(angle - this.#pose.spin) > Math.PI / 2) return false;
		return Math.cos(angle - this.look().side) > NOON;
	}
	#mark(place: number, high: number): Vec3 {
		const angle = this.#angle(place);
		return [Math.sin(angle) * RING, high + liftOf(this.#pose.free), Math.cos(angle) * RING];
	}
	at(part: P | number): ReturnType<Through<P>['at']> {
		if (!this.size.w || !this.size.h) return { x: 0, y: 0, front: false };
		if (typeof part === 'number') {
			const { x, y } = this.lens()(this.#mark(part, this.#tall(part) + 0.2));
			return { x, y, front: this.#inFront(part) };
		}
		const anchor = this.#s.anchor(part, this.#pose);
		if (!anchor) return { x: 0, y: 0, front: false };
		const { x, y } = this.lens()(anchor.tip);
		return { x, y, front: anchor.front !== false };
	}
	#tall(place: number): number {
		return this.#s.stops.find((s) => s.at === place)?.tall ?? 1;
	}
	foot(): ReturnType<Through<P>['foot']> {
		if (!this.size.w || !this.size.h) return { x: 0, y: 0, r: 0 };
		const { x, y, k } = this.lens()([0, 0, 0]);
		return { x, y, r: R * k };
	}
	/** What a finger means that is on nothing large: the nearest of the marks on the rim and the small parts. The mark in
	 * front is left out: a press there is a press on what it stands before. */
	nearest(x: number, y: number): { place: number } | { part: P } | null {
		const mark = this.#markAt(x, y);
		const small = this.#smallAt(x, y);
		if (small && (!mark || small.away < mark.away)) return { part: small.part };
		return mark && { place: mark.place };
	}
	#markAt(x: number, y: number): { place: number; away: number } | null {
		if (this.single) return null;
		const put = this.lens();
		let best: { place: number; away: number } | null = null;
		for (const { at, tall = 1 } of this.#s.stops) {
			if (at === Math.round(this.to) || !this.#inFront(at)) continue;
			const [foot, top] = [put(this.#mark(at, 0)), put(this.#mark(at, tall))];
			const away = Math.hypot(foot.x - x, y - clamp(y, top.y, foot.y));
			if (away < (best?.away ?? MARK_PX)) best = { place: at, away };
		}
		return best;
	}
	#smallAt(x: number, y: number): { part: P; away: number } | null {
		let best: { part: P; away: number } | null = null;
		for (const part of this.#s.small ?? []) {
			const at = this.at(part);
			const away = Math.hypot(at.x - x, at.y - y);
			if (at.front && away < (best?.away ?? SMALL_PX)) best = { part, away };
		}
		return best;
	}

	/* ---------- from place to place ---------- */

	#keep(place: number): number {
		if (!Number.isFinite(place)) return this.#s.dial.now;
		return this.#s.dial.whole ? place : clamp(place, 0, this.#last);
	}
	get #moves(): boolean {
		return this.#host.awake() && !this.#host.calm();
	}
	#put(x: number): void {
		if (x === this.x) return;
		this.x = this.#pose.pos = x;
		this.#said = null;
		this.#chain();
		this.#host.say('move', this.#keep(x));
	}
	#arrived(): void {
		this.#run = null;
		this.#v = 0;
		if (this.#said === this.x) return;
		this.#said = this.x;
		this.#host.say('stop', this.x);
	}
	go(place: number, ms?: number): Promise<void> {
		const to = this.#keep(place);
		this.#held = null;
		this.to = to;
		if (ms === 0 || !this.#moves) {
			this.#jump(to);
			return settled;
		}
		if (Math.abs(to - this.x) < 1e-4 && Math.abs(this.#v) < 0.01) {
			this.#put(to);
			this.#arrived();
			this.#host.wake();
			return settled;
		}
		const { step } = this.#s.dial;
		const long = Math.abs(to - this.x) * step > LONG;
		this.#run = {
			at: 0,
			way: long
				? glideRun({ from: this.x, to, ms: Math.min(GLIDE_MS, Math.max(ms ?? 760, 200)), ease: longWay })
				: springRun({ from: this.x, to, v: this.#v, ms: Math.max(ms ?? STEP_MS, 80), step })
		};
		this.#host.wake();
		return this.#wait('dial');
	}
	#jump(to: number): void {
		this.#put(to);
		this.#arrived();
		this.#landChain();
		this.#host.wake();
	}
	track(place: number): void {
		this.#run = null;
		this.#held = null;
		this.#v = 0;
		this.to = this.#keep(place);
		this.#put(this.to);
		if (!this.#moves) this.#landChain();
		this.#host.wake();
	}

	/** It turns up to where it opens, coming from nearer by. */
	arrive(ms = ARRIVE_MS): Promise<void> {
		const end = this.to;
		if (!this.#moves || ms <= 0) {
			this.#jump(end);
			return settled;
		}
		const { dial } = this.#s;
		const long = Math.min(ms, ARRIVE_MS);
		const back = dial.whole ? 1 : dial.rest === 'stops' ? 2.2 : 14;
		const from = this.#keep(end - back);
		const rest = this.#goal();
		this.#flight = { from: comingLook(rest, this.size, this.#pad), at: 0, ms: long };
		if (from !== end) {
			this.#put(from);
			this.#landChain();
			this.#run = { at: 0, way: glideRun({ from, to: end, ms: long, ease: out }) };
		}
		this.#pose.come = 0;
		this.#tween('come', long, (t) => {
			this.#pose.come = t;
		});
		return this.#wait('all');
	}

	/* ---------- the chain ---------- */

	#letsGo(place: number): boolean {
		const { rise } = this.#s.dial;
		return rise !== undefined && rise !== null && place >= rise - 0.5;
	}
	/** At the last payment the chain lets go and it comes up, turning once; going back, it is caught again. A glide that ends
	 * there has it come up as it gets there, not after. */
	#chain(): void {
		const run = this.#run;
		const going = run !== null && this.#letsGo(run.way.to) && run.at > 0.45 * GLIDE_MS;
		const want = this.#letsGo(this.x) || going;
		if (want === this.#loose) return;
		this.#loose = want;
		const was = this.#pose.free;
		this.#tween('free', want ? RISE_MS : CATCH_MS, (t) => {
			this.#free(mix(was, want ? 1 : 0, t));
		});
	}
	#free(to: number): void {
		this.#pose.free = to;
		// it turns once as it comes free; caught again it only sinks, or it would seem to be freed twice
		this.#pose.spin = this.#loose ? spinOf(to) : 0;
	}
	#landChain(): void {
		this.#tweens.delete('free');
		this.#loose = this.#letsGo(this.x);
		this.#free(this.#loose ? 1 : 0);
	}

	/* ---------- what the page tells it ---------- */

	#tween(name: string, ms: number, go: (t: number) => void): void {
		if (ms > 0 && this.#moves) this.#tweens.set(name, { at: 0, ms, go });
		else {
			this.#tweens.delete(name);
			go(1);
		}
		this.#host.wake();
	}
	hide(on: boolean): void {
		const [was, to] = [this.#pose.hidden, on ? 1 : 0];
		this.#tween('hidden', was === to ? 0 : SHOW_MS, (t) => {
			this.#pose.hidden = mix(was, to, out(t));
		});
	}
	night(on: boolean): void {
		this.#pose.night = on;
		this.#host.wake();
	}
	redraw(ms = SHOW_MS): void {
		// what it must hold may have changed with it: it is looked at anew from where the camera is
		const from = ms > 0 && !this.#flight ? this.#leaving() : null;
		this.#rest = null;
		if (from) this.#flight = { from, at: 0, ms };
		this.#pose.told = 0;
		this.#tween('told', ms, (t) => {
			this.#pose.told = out(t);
		});
	}
	light(parts: readonly P[] | null): void {
		const to = new Set<string>(parts ?? []);
		const keys = new Set([...this.#lamps.keys(), ...to]);
		const was = new Map([...keys].map((key) => [key, this.#pose.lit(key)]));
		const [others, rest] = [this.#others, to.size ? -1 : 0];
		if (others === rest && [...keys].every((key) => was.get(key) === (to.has(key) ? 1 : rest))) return;
		this.#tween('lit', SHOW_MS, (t) => {
			const e = out(t);
			this.#others = mix(others, rest, e);
			this.#lamps = new Map([...keys].map((key) => [key, mix(was.get(key) ?? others, to.has(key) ? 1 : rest, e)]));
		});
	}

	/* ---------- the finger ---------- */

	/** How many px the front of the rim goes for one place. */
	#reach(): number {
		const { step, whole } = this.#s.dial;
		const look = restLook(this.#s.bounds, this.size, this.#pad);
		return Math.max(1, RING * seen([0, 0, RING], look).k * step * (whole ? 0.62 : 1));
	}
	grab(): void {
		this.#held = { raw: this.x, from: this.to, sun: this.#sun, gone: 0, trail: [], v: 0 };
		this.#run = null;
		this.#tweens.delete('sun');
		this.#host.say('grab', undefined);
		this.#host.wake();
	}
	/** The finger is `px` to the right of where it took hold. */
	pull(px: number, now: number): void {
		const held = this.#held;
		if (!held) return;
		if (this.single) {
			held.gone = px;
			this.#sun = clamp(held.sun + (px / Math.max(200, this.size.w)) * 1.6, SUN[0] - 0.05 - NOON, SUN[1] - NOON);
			this.#host.wake();
			return;
		}
		held.raw -= (px - held.gone) / this.#reach();
		held.gone = px;
		this.to = this.#give(held.raw);
		held.trail.push([now, this.to]);
		while (held.trail.length > 2 && now - (held.trail[0]?.[0] ?? now) > TRAIL_MS) held.trail.shift();
		held.v = this.#speed(held, now);
		this.#put(this.to);
		this.#host.wake();
	}
	#speed({ trail }: Held, now: number): number {
		const [first, last] = [trail[0], trail.at(-1)];
		if (!first || !last || now - last[0] > TRAIL_MS || last[0] - first[0] < 8) return 0;
		const most = FASTEST / this.#s.dial.step;
		return clamp(((last[1] - first[1]) / (last[0] - first[0])) * 1000, -most, most);
	}
	/** Past an end it gives less and less. */
	#give(raw: number): number {
		const inside = this.#keep(raw);
		const over = raw - inside;
		return over ? inside + over / (1 + (Math.abs(over) * this.#s.dial.step) / GIVE) : raw;
	}
	/** Lets go of it: it settles, or is carried on. `still`: taken away by the page, so there is no throw. */
	drop(now: number, still = false): void {
		const held = this.#held;
		if (!held) return;
		this.#held = null;
		if (this.single) {
			const was = this.#sun;
			this.#tween('sun', SUN_MS, (t) => {
				this.#sun = mix(was, 0, out(t));
			});
			return;
		}
		const v = still ? 0 : this.#speed(held, now);
		this.#v = v;
		void this.go(this.#landing(v, held.from), this.#s.dial.rest === 'stops' && !this.#s.dial.whole ? STEP_MS : 560);
	}
	#landing(v: number, from: number): number {
		const { dial } = this.#s;
		const flick = Math.abs(v) * dial.step > FLICK ? Math.sign(v) : 0;
		if (dial.whole) return Math.round(this.x + flick * 0.5);
		if (dial.rest === 'stops') return this.#stopFrom(this.x + clamp(v * 0.14, -4, 4), from, flick);
		// a small push is the next month or so, a hard one a year or two
		const on = clamp(v * 0.24 + Math.sign(v) * Math.max(0, Math.abs(v) - 9) * 0.5, -24, 24);
		const to = Math.round(this.x + on);
		return to === Math.round(from) ? to + flick : to;
	}
	#stopFrom(place: number, from: number, flick: number): number {
		const { stops } = this.#s;
		const nearest = (x: number): Stop | undefined =>
			stops.reduce<Stop | undefined>((b, s) => (b && Math.abs(b.at - x) <= Math.abs(s.at - x) ? b : s), undefined);
		const to = nearest(place);
		if (!to) return Math.round(place);
		if (!flick || to.at !== nearest(from)?.at) return to.at;
		return stops[stops.indexOf(to) + flick]?.at ?? to.at;
	}

	/* ---------- time ---------- */

	#wait(what: Wait['what']): Promise<void> {
		if (this.#there(what)) return settled;
		return new Promise((done) => {
			this.#waits.push({ what, done });
		});
	}
	#there(what: Wait['what']): boolean {
		const dial = this.#run === null && !this.#held;
		const camera = this.#flight === null;
		return what === 'dial' ? dial : what === 'camera' ? camera : dial && camera && !this.#tweens.has('come');
	}
	#tellWaits(all = false): void {
		const done = this.#waits.filter((w) => all || this.#there(w.what));
		this.#waits = this.#waits.filter((w) => !done.includes(w));
		for (const w of done) w.done();
	}

	/** Lets time go by up to `now`. A frame that came very late counts as a short one: nothing ever jumps. */
	tick(now: number): void {
		const ms = clamp(now - (this.#clock ?? now), 0, 50);
		this.#clock = now;
		const run = this.#run;
		if (run) {
			run.at += ms;
			const { x, v, done } = run.way.at(run.at);
			this.#v = v;
			this.#put(x);
			// whoever heard of the move may have sent it elsewhere
			if (done && this.#run === run) this.#arrived();
		}
		if (this.#flight) {
			this.#flight.at += ms;
			if (this.#flight.at >= this.#flight.ms) this.#flight = null;
		}
		for (const [name, tween] of [...this.#tweens]) {
			tween.at = Math.min(tween.ms, tween.at + ms);
			tween.go(tween.at / tween.ms);
			if (tween.at >= tween.ms && this.#tweens.get(name) === tween) this.#tweens.delete(name);
		}
		if (this.#held && now - (this.#held.trail.at(-1)?.[0] ?? now) > TRAIL_MS) this.#held.v = 0;
		this.#swing(ms);
		this.#tellWaits();
		if (!this.live) this.#clock = null;
	}
	/** What stands still leans a little against the turn, and comes back. */
	#swing(ms: number): void {
		const lean = this.#lean;
		const v = (this.#held ? this.#held.v : this.#v) * this.#s.dial.step;
		const calm = this.#host.calm() || this.single || this.#s.dial.whole;
		const goal = calm ? 0 : clamp(-v * 0.05, -0.25, 0.25);
		for (let left = ms; left > 0; left -= 16) {
			const dt = Math.min(16, left) / 1000;
			lean.v += ((goal - lean.x) * 190 - lean.v * 24) * dt;
			lean.x += lean.v * dt;
		}
		if (calm || (!goal && !this.#run && Math.abs(lean.x) < 4e-4 && Math.abs(lean.v) < 4e-3)) lean.x = lean.v = 0;
		this.#pose.sway = lean.x;
	}

	/** Everything there at once: nobody is looking, or the setting has just been changed. */
	land(): void {
		this.#flight = null;
		const run = this.#run;
		if (run) {
			this.#put(run.way.to);
			this.#arrived();
		}
		for (const tween of [...this.#tweens.values()]) tween.go(1);
		this.#tweens.clear();
		if (!this.#held) this.#landChain();
		this.#lean = { x: 0, v: 0 };
		this.#pose.sway = 0;
		this.#clock = null;
		this.#tellWaits(true);
	}
}
