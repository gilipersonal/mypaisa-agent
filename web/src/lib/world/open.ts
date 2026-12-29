/** Opens the picture of the islands (MA-497). The sky is there at once, and three.js, the models and the 3D world are
 * fetched only then, when the page has shown its figures. Where they come within a blink the islands rise in 3D and
 * nothing else was ever seen; where they take longer the drawn world comes up meanwhile, and the 3D one takes over in the
 * same place, once it is still. A device with no WebGL or only a slow, software one, and a reader who saves data, keep the
 * drawn one, as does everyone when anything in 3D fails or the graphics are lost. Whoever holds the world never notices:
 * what comes back is one `World`, and it answers for whichever is drawn. */
import { drawnWorld } from './flat/flat.ts';
import { groundCss } from './sky.ts';
import type { MonthPose, IsleKind, Three, World, WorldEvents, WorldOptions, WorldPad } from './types.ts';
import type { buildIsles, Built } from './stage.ts';
import type { makeWorld } from './world.ts';

type Ears = { [K in keyof WorldEvents]?: ((said: WorldEvents[K]) => void)[] };
const EVENTS = ['front', 'thing', 'pick', 'level', 'settle', 'frame', 'ready'] as const;

interface Real {
	three: Three;
	make: typeof makeWorld;
	/** Builds the islands one by one. */
	build: typeof buildIsles;
}

/** What the browser is asked for, so that a test can answer. */
export interface Means {
	drawn: (o: WorldOptions) => World;
	/** Whether 3D is to be had, and wanted. */
	able: () => boolean;
	load: () => Promise<Real>;
	/** Later, once the page has nothing better to do. Answers how to call it off. */
	idle: (f: () => void) => () => void;
	later: (f: () => void, ms: number) => void;
}

/** How long only the sky is seen while 3D is on its way: long enough for a laptop or a phone that has it stored, short
 * enough that nobody waits for a picture. */
const GRACE_MS = 600;
/** The drawn world stands this long under the canvas that comes up over it. */
const UNDER_MS = 320;
/** A drawn world that never comes to rest (someone keeps turning it) is taken over after this long all the same. */
const PATIENCE_MS = 2500;

/** Kept once it is here: the next page opens in 3D at once, with its arrival. */
let real: Real | null = null;

async function load(): Promise<Real> {
	const [three, { makeWorld: make }, { buildIsles: build }] = await Promise.all([
		import('three'),
		import('./world.ts'),
		import('./stage.ts')
	]);
	return { three, make, build };
}

function able(): boolean {
	const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
	if (saves || window.matchMedia('(prefers-reduced-data: reduce)').matches) return false;
	const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
	// a browser allows only so many at once: the one asked is given back
	gl?.getExtension('WEBGL_lose_context')?.loseContext();
	return gl !== null;
}

function idle(f: () => void): () => void {
	// Safari has no idle callback, whatever the DOM types say
	if (typeof window.requestIdleCallback !== 'function') {
		const timer = setTimeout(f, 50);
		return () => {
			clearTimeout(timer);
		};
	}
	const wait = window.requestIdleCallback(f, { timeout: 300 });
	return () => {
		window.cancelIdleCallback(wait);
	};
}

const BROWSER: Means = {
	drawn: drawnWorld,
	able,
	load,
	idle,
	later: (f, ms) => {
		setTimeout(f, ms);
	}
};

export function openWorld(o: WorldOptions, means: Means = BROWSER): World {
	const { host } = o;
	const ears: Ears = {};
	/** What it was last told, so that another world can stand exactly where this one did. */
	const told: {
		month: MonthPose | null;
		parts: Partial<Record<IsleKind, number>> | null;
		keep: ((record: string, kind: IsleKind) => boolean) | null;
		hidden: boolean;
		night: boolean;
		pad: Partial<WorldPad>;
	} = { month: null, parts: null, keep: null, hidden: o.hidden, night: o.night, pad: { ...o.pad } };
	let freed = false;
	let moving = false;
	let callOff: (() => void) | null = null;
	let onRest: (() => void) | null = null;

	const say = <K extends keyof WorldEvents>(event: K, said: WorldEvents[K]): void => {
		for (const f of [...(ears[event] ?? [])]) f(said);
	};
	/** Passes on what `it` says for as long as it is the one that is seen. */
	function hear(it: World): World {
		for (const event of EVENTS)
			it.on(event, (said) => {
				if (it !== inner || freed) return;
				if (event === 'frame') moving = true;
				say(event, said);
				if (event !== 'settle') return;
				moving = false;
				const f = onRest;
				onRest = null;
				f?.();
			});
		return it;
	}
	/** This world's own options, as things stand now. */
	function here(arrive: boolean): WorldOptions {
		return {
			...o,
			// read each time: a change of the setting is followed
			get calm() {
				return o.calm;
			},
			hidden: told.hidden,
			night: told.night,
			pad: told.pad,
			arrive
		};
	}
	function there(from: World): WorldOptions {
		return Object.assign(here(false), {
			...(from.front ? { front: from.front } : {}),
			level: from.level,
			...(from.thing === null ? {} : { thing: from.thing })
		});
	}
	function tell(it: World): void {
		if (told.month) it.month(told.month, 0);
		if (told.parts) it.part(told.parts, 0);
		if (told.keep) it.light(told.keep);
	}

	/** In 3D, over whatever is there; null when it cannot be. */
	function start(it: Real, options: WorldOptions, before: ChildNode | null, built?: Built): World | null {
		const its: { world: World | null; failed: boolean } = { world: null, failed: false };
		try {
			const made = (its.world = it.make(it.three, options, {
				before,
				built,
				lost(why) {
					console.warn('The islands are drawn flat from here on.', why);
					its.failed = true;
					// lost while it was being made, it is not the one that is seen yet
					if (its.world && its.world === inner) fallBack(its.world);
				}
			}));
			if (!its.failed) return made;
			made.free();
		} catch (e) {
			console.warn('The islands are drawn flat: 3D could not start.', e);
		}
		return null;
	}
	function fallBack(from: World): void {
		if (freed) return;
		const options = there(from);
		from.free();
		inner = hear(means.drawn(options));
		tell(inner);
	}

	/** One island at a time, the page free to move and be pressed between two; then all of it. */
	function build(it: Real): void {
		const steps = it.build(it.three, { isles: o.isles, night: told.night, hidden: told.hidden });
		const next = (): void => {
			if (freed) return;
			try {
				const step = steps.next();
				if (step.done)
					whenStill(() => {
						takeOver(it, step.value);
					});
				else means.later(next, 0);
			} catch (e) {
				console.warn('The islands are drawn flat: 3D could not be built.', e);
				unveil();
			}
		};
		next();
	}
	function takeOver(it: Real, built: Built): void {
		if (freed) return;
		const drawn = inner;
		// nobody has seen the drawn one yet: the islands arrive in 3D
		const unseen = veiled;
		const options = Object.assign(there(drawn), { arrive: unseen && o.arrive !== false });
		const made = start(it, options, view?.nextSibling ?? null, built);
		if (!made) {
			unveil();
			return;
		}
		inner = hear(made);
		moving = false;
		tell(made);
		means.later(
			() => {
				drawn.free();
			},
			o.calm || unseen ? 0 : UNDER_MS
		);
	}
	/** Not in the middle of a move: the two are the same only where they stand. */
	function whenStill(f: () => void): void {
		if (!moving || veiled) {
			f();
			return;
		}
		let done = false;
		const once = (): void => {
			if (done) return;
			done = true;
			onRest = null;
			f();
		};
		onRest = once;
		means.later(once, PATIENCE_MS);
	}

	const wanted = means.able();
	const direct = wanted && real ? start(real, here(o.arrive !== false), host.firstChild) : null;
	let inner: World = direct ?? means.drawn(here(o.arrive !== false));
	hear(inner);
	/** What the drawn world put into the host: the canvas goes over it and under the page's own marks. */
	const view = direct ? null : (host.firstChild as HTMLElement | null);
	let veiled = false;
	function unveil(): void {
		if (!veiled) return;
		veiled = false;
		if (view) view.style.opacity = '';
	}
	if (wanted && !real && view) {
		veiled = true;
		view.style.opacity = '0';
		if (!o.calm) view.style.transition = 'opacity 260ms linear';
		host.style.background = groundCss(o.night, 0);
		means.later(unveil, GRACE_MS);
	}
	if (wanted && !real)
		callOff = means.idle(() => {
			means.load().then(
				(it) => {
					real = it;
					build(it);
				},
				(e: unknown) => {
					console.warn('The islands are drawn flat: 3D could not be fetched.', e);
					unveil();
				}
			);
		});

	return {
		get front() {
			return inner.front;
		},
		get level() {
			return inner.level;
		},
		get thing() {
			return inner.thing;
		},
		get real() {
			return inner.real;
		},
		go: (to, how) => {
			inner.go(to, how);
		},
		near: (to) => {
			inner.near(to);
		},
		month(to, ms) {
			told.month = {
				...to,
				stones: { ...told.month?.stones, ...to.stones },
				lift: { ...told.month?.lift, ...to.lift }
			};
			inner.month(to, ms);
		},
		part(parts, ms) {
			told.parts = parts;
			inner.part(parts, ms);
		},
		light(keep) {
			told.keep = keep;
			inner.light(keep);
		},
		hide(on) {
			told.hidden = on;
			inner.hide(on);
		},
		night(on) {
			told.night = on;
			inner.night(on);
		},
		pad(to, ms) {
			told.pad = { ...told.pad, ...to };
			inner.pad(to, ms);
		},
		at: (id) => inner.at(id),
		arc: (t) => inner.arc(t),
		order: (kind) => inner.order(kind),
		fit: () => {
			inner.fit();
		},
		free() {
			freed = true;
			callOff?.();
			inner.free();
		},
		on(event, f) {
			const list: ((said: never) => void)[] = (ears[event] ??= []);
			list.push(f);
		}
	};
}
