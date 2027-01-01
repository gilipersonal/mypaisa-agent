/** Opens the turning island (MA-501, MA-505). The figures come first: three.js is fetched only then, by the one dynamic
 * import. Where it comes within a blink the island is in 3D and nothing else was ever seen; where it takes longer the drawn
 * one stands there meanwhile and the 3D one comes up over it, in the same place even in the middle of a turn, since both
 * are drawn from one dial. A device with no WebGL or only a slow one, and a reader who saves data, keep the drawn one, as
 * does everyone when anything in 3D fails or the graphics are lost. Whoever holds it never notices. */
import type { Three } from '#lib/world/types.ts';
import { ARRIVE_MS, Dial, NEAR_MS } from './dial.ts';
import { Ears } from './ears.ts';
import { takeFinger } from './finger.ts';
import { openFlat } from './flat.ts';
import { startLoop } from './loop.ts';
import type { Painter, Point } from './painter.ts';
import { FADE_MS, type openSolid, type SolidOptions } from './solid.ts';
import type { Subject, Through, ThroughOptions } from './types.ts';

export interface Kit {
	three: Three;
	open: typeof openSolid;
	stuff: SolidOptions<string>['stuff'];
}
/** What the browser is asked for, so that a test can answer. */
export interface Means {
	/** Whether 3D is to be had, and wanted. */
	able: () => boolean;
	load: () => Promise<Kit>;
	/** Later, once the page has nothing better to do. Both answer how to call it off. */
	idle: (f: () => void) => () => void;
	later: (f: () => void, ms: number) => () => void;
}

/** How long nothing is seen while 3D is on its way, before the drawn one stands in. */
export const GRACE_MS = 420;
/** The drawn one stays this long under the canvas that comes up over it. */
const UNDER_MS = FADE_MS + 60;

/** Kept once it is here: the next page opens in 3D at once. */
let kept: Kit | null = null;
/** Asked once: a browser allows only so many at a time. */
let graphics: boolean | null = null;

function hasGraphics(): boolean {
	const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
	gl?.getExtension('WEBGL_lose_context')?.loseContext();
	return gl !== null;
}
function able(): boolean {
	const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
	if (saves || window.matchMedia('(prefers-reduced-data: reduce)').matches) return false;
	return (graphics ??= hasGraphics());
}
async function load(): Promise<Kit> {
	const [three, { openSolid: open }, { makeStuff: stuff }] = await Promise.all([
		import('three'),
		import('./solid.ts'),
		import('#lib/world/stuff.ts')
	]);
	return { three, open, stuff };
}
function later(f: () => void, ms: number): () => void {
	const timer = setTimeout(f, ms);
	return () => {
		clearTimeout(timer);
	};
}
function idle(f: () => void): () => void {
	// Safari has no idle callback, whatever the DOM types say
	if (typeof window.requestIdleCallback !== 'function') return later(f, 50);
	const wait = window.requestIdleCallback(f, { timeout: 300 });
	return () => {
		window.cancelIdleCallback(wait);
	};
}
const BROWSER: Means = { able, load, idle, later };

export function openThrough<P extends string>(
	subject: Subject<P>,
	o: ThroughOptions,
	means: Means = BROWSER
): Through<P> {
	const { host } = o;
	const ears = new Ears<P>();
	let freed = false;
	let { night } = o;
	/** Who draws, and the drawn one while the 3D one comes up over it. */
	let painter: Painter;
	let under: Painter | null = null;
	/** Nothing is seen yet: 3D may still come in time. */
	let veiled = false;
	let arriving: { ms: number; done: () => void } | null = null;
	const off = new Set<() => void>();

	const dial = new Dial<P>(
		subject,
		{
			calm: () => o.calm,
			awake: () => loop.awake,
			wake: () => {
				loop.wake();
			},
			say: (event, said) => {
				if (!freed) ears.say(event, said);
			}
		},
		o
	);
	const loop = startLoop({
		host,
		frame,
		sized(size) {
			dial.sized(size);
			painter.sized(size);
			under?.sized(size);
		},
		asleep() {
			dial.land();
		}
	});

	function frame(now: number, gap: number): boolean {
		dial.tick(now);
		// what it said may have freed it
		if (freed) return false;
		const moment = { pose: dial.pose, look: dial.look(), size: dial.size, turns: dial.turns, hour: dial.hour, gap };
		try {
			under?.draw(moment);
			painter.draw(moment);
		} catch (e) {
			if (painter.kind === 'flat') throw e;
			giveWay(e);
			painter.draw(moment);
		}
		ears.say('frame', undefined);
		return dial.live;
	}

	/* ---------- who draws ---------- */

	function paper(): Painter {
		const made = openFlat({ subject, night });
		made.sized(dial.size);
		host.insertBefore(made.node, host.firstChild);
		return made;
	}
	function solid(kit: Kit): Painter | null {
		try {
			const made = kit.open(kit.three, {
				subject,
				night,
				calm: () => o.calm,
				stuff: kit.stuff,
				lost: (why) => {
					if (made === painter) giveWay(why);
				}
			});
			made.sized(dial.size);
			return made;
		} catch (e) {
			console.warn('The island is drawn flat: 3D could not start.', e);
			return null;
		}
	}
	/** From here on it is drawn flat, where it stands. */
	function giveWay(why: unknown): void {
		if (freed || painter.kind === 'flat') return;
		console.warn('The island is drawn flat from here on.', why);
		painter.free();
		painter = under ?? paper();
		under = null;
		changed();
	}
	function changed(): void {
		queueMicrotask(() => {
			if (!freed) ears.say('kind', painter.kind);
		});
		loop.wake();
	}
	/** Something is there to be seen: it arrives now, if it was told to. */
	function unveil(): void {
		if (!veiled) return;
		veiled = false;
		painter.node.classList.remove('thr-wait');
		const wait = arriving;
		arriving = null;
		if (wait) void dial.arrive(wait.ms).then(wait.done);
		changed();
	}
	function soon(f: () => void, ms: number): void {
		const stop = means.later(() => {
			off.delete(stop);
			f();
		}, ms);
		off.add(stop);
	}
	function takeOver(kit: Kit): void {
		if (freed) return;
		const made = solid(kit);
		if (!made) {
			unveil();
			return;
		}
		const was = painter;
		const unseen = veiled;
		painter = made;
		was.node.after(made.node);
		if (unseen || o.calm) was.free();
		else {
			under = was;
			made.node.classList.add('thr-come');
			soon(() => {
				under?.free();
				under = null;
			}, UNDER_MS);
		}
		if (unseen) unveil();
		else changed();
	}

	const wanted = means.able();
	const ready = wanted && kept ? solid(kept) : null;
	if (ready) host.insertBefore(ready.node, host.firstChild);
	painter = ready ?? paper();
	if (wanted && !kept) {
		veiled = true;
		painter.node.classList.add('thr-wait');
		soon(unveil, GRACE_MS);
		off.add(
			means.idle(() => {
				means.load().then(
					(kit) => {
						kept = kit;
						takeOver(kit);
					},
					(e: unknown) => {
						console.warn('The island is drawn flat: 3D could not be fetched.', e);
						if (!freed) unveil();
					}
				);
			})
		);
	}

	/* ---------- a press ---------- */

	function first<X>(chain: readonly unknown[], of: (node: unknown) => X | null): X | null {
		for (const node of chain) {
			const answer = of(node);
			if (answer !== null) return answer;
		}
		return null;
	}
	function press(at: Point): void {
		const near = dial.nearest(at.x, at.y);
		if (near && 'place' in near) {
			void dial.go(near.place);
			return;
		}
		if (near) {
			ears.say('part', near.part);
			return;
		}
		const chain = painter.under(at);
		const place = first(chain, (node) => subject.placeOf?.(node, dial.pose) ?? null);
		if (place !== null && Math.abs(place - dial.to) >= 0.5) void dial.go(place);
		else ears.say('part', first(chain, subject.partOf));
	}
	const finger = takeFinger(host, { dial, press, now: () => performance.now() });
	loop.now();
	if (!veiled) changed();

	return {
		get here() {
			return dial.x;
		},
		get to() {
			return dial.to;
		},
		get close() {
			return dial.close;
		},
		get flat() {
			return painter.kind === 'flat';
		},
		get hour() {
			return dial.hour;
		},
		go: (place, ms) => dial.go(place, ms),
		track(place) {
			dial.track(place);
		},
		near: (part, ms = NEAR_MS) => dial.near(part, ms),
		fit(pad, ms) {
			dial.fit(pad, ms);
		},
		at: (part) => dial.at(part),
		foot: () => dial.foot(),
		light(parts) {
			dial.light(parts);
		},
		hide(on) {
			dial.hide(on);
		},
		night(on) {
			if (on === night) return;
			night = on;
			dial.night(on);
			under?.night(on);
			try {
				painter.night(on);
			} catch (e) {
				giveWay(e);
			}
		},
		redraw(ms) {
			dial.redraw(ms);
		},
		arrive(ms = ARRIVE_MS) {
			if (!veiled || o.calm) return dial.arrive(ms);
			arriving?.done();
			return new Promise((done) => {
				arriving = { ms, done };
			});
		},
		on: (event, f) => ears.on(event, f),
		free() {
			if (freed) return;
			freed = true;
			for (const stop of off) stop();
			off.clear();
			finger();
			loop.free();
			dial.land();
			arriving?.done();
			arriving = null;
			under?.free();
			painter.free();
			ears.clear();
		}
	};
}
