/** Who draws the islands, and when (MA-496). A page asks for a still one (`stillIsle`) or one that turns (`liveIsle`) and
 * gets a box of its size at once; what stands in it is drawn here. three.js is fetched after the page has shown its
 * figures, as `world/open.ts` does it: where it comes within a blink nothing else was ever seen, where it takes longer
 * the flat drawing stands in the same box meanwhile, and stays where there is no 3D or it was lost. Stills that look the
 * same are drawn once and shared. Nothing is drawn unless something changed, and when the last island has gone from the
 * page everything is given back. */
import type { DebtLook, LiveIsle } from '../parts.ts';
import { flatOf, flatSquare } from './flat.ts';
import './isle.css';
import { hookOf, topOf } from './lens.ts';
import { openSolid } from './solid.ts';
import type { Kit, Shot, Solid } from './solid.ts';

/** What the browser is asked for, so that a test can answer. */
export interface Means {
	/** Whether 3D is to be had, and wanted. */
	able: () => boolean;
	load: () => Promise<Kit>;
	open: (kit: Kit, lost: () => void) => Solid;
	/** Later, once the page has nothing better to do. Both answer how to call it off. */
	idle: (f: () => void) => () => void;
	later: (f: () => void, ms: number) => () => void;
	/** Before the next frame, once for all that is said in the same moment. */
	soon: (f: () => void) => void;
	now: () => number;
	/** Tells when the page turns light or dark; answers how to stop. */
	theme: (f: () => void) => () => void;
}

/** How long a box stays empty while 3D is on its way, before the flat one stands in. */
const GRACE_MS = 500;
/** How long the flat one stays under the canvas that comes up over it. */
const UNDER_MS = 260;
/** Building models gives the page back its turn after this long. */
const SLICE_MS = 9;
/** Everything is kept this long after the last island has gone, for whoever goes to a loan's page and comes back. */
const REST_MS = 8000;
/** The light a still one stands in: an hour after noon, so that it has a warm side and a cool one. */
const STILL_HOUR = 0.25;

export interface StillOptions extends DebtLook {
	size: number;
	/** The grey of a loan that is cleared. */
	still?: boolean;
	/** On a card that wears its kind's own colour. */
	pale?: boolean;
}

function toneClass({ tone, nth }: DebtLook): string[] {
	const shade = nth % 4;
	return [`di-${tone}`, ...(shade ? [`di-n${String(shade)}`] : [])];
}

const SVG = 'http://www.w3.org/2000/svg';
function flatNode(what: DebtLook['what'], tight: boolean): SVGSVGElement {
	const svg = document.createElementNS(SVG, 'svg');
	const [x, y, side] = flatSquare(tight);
	svg.setAttribute('viewBox', [x, y, side, side].map((n) => n.toFixed(2)).join(' '));
	for (const { paint, d, line, dash, at } of flatOf(what)) {
		const path = document.createElementNS(SVG, 'path');
		path.setAttribute('class', `${line ? 'l' : 'f'}-${paint}`);
		path.setAttribute('d', d);
		if (line) path.setAttribute('stroke-width', String(line));
		if (dash) path.setAttribute('stroke-dasharray', dash);
		if (at) path.setAttribute('transform', at);
		svg.append(path);
	}
	return svg;
}

export function darkAt(node: Element): boolean {
	const forced = node.closest('.t-dark, .t-light');
	return forced ? forced.classList.contains('t-dark') : window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** One island on the page: its box, what it was last told, and what stands in it. */
interface Isle {
	box: HTMLElement;
	shot: Shot;
	size: number;
	/** Drawn from the shared stills, and told by the page when it is night. */
	still: boolean;
	svg: SVGSVGElement | null;
	canvas: HTMLCanvasElement | null;
	asked: boolean;
	/** Its box was seen empty, or with the flat one in it: what comes now comes in softly. */
	waited: boolean;
	gone: boolean;
}

/** Draws for every island of the page. The page has one (`STUDIO`); a test makes its own. */
export class Studio {
	readonly #means: Means;
	readonly #isles = new Set<Isle>();
	/** `late` is `wait` once the flat ones have stood in. */
	#mode: 'shut' | 'wait' | 'late' | 'solid' | 'flat' = 'shut';
	#solid: Solid | null = null;
	/** Kept once it is here: the next page is in 3D at once. */
	#kit: Kit | null = null;
	readonly #kept = new Map<string, HTMLCanvasElement>();
	#queue: Isle[] = [];
	#working = false;
	/** What is still to come and must be called off when the studio shuts. */
	#off: (() => void)[] = [];
	#rest: (() => void) | null = null;

	constructor(means: Means) {
		this.#means = means;
	}

	/** True while the islands are drawn in 3D. */
	get real(): boolean {
		return this.#mode === 'solid';
	}
	/** How many islands are on the page, and how many pictures are kept for them. */
	get holds(): { isles: number; stills: number } {
		return { isles: this.#isles.size, stills: this.#kept.size };
	}

	still(box: HTMLElement, { size, still = false, pale = false, ...look }: StillOptions): () => void {
		const { what, tone, nth } = look;
		box.className = [
			'debt-isle',
			...toneClass(look),
			...(still ? ['di-still'] : []),
			...(pale ? ['di-pale'] : [])
		].join(' ');
		// on a card in a kind's own colour the shades are the day's, by night too
		if (pale) box.classList.add('t-light');
		const night = !pale && darkAt(box);
		const isle = this.#stand(box, size, true, { what, tone, nth, pale, night, turn: 0, hour: STILL_HOUR, tight: true });
		return () => {
			this.#leave(isle);
		};
	}

	live(look: DebtLook, { size, night }: { size: number; night: boolean }): LiveIsle {
		const { what, tone, nth } = look;
		const box = document.createElement('span');
		box.className = ['debt-isle', ...toneClass(look)].join(' ');
		box.setAttribute('aria-hidden', 'true');
		const isle = this.#stand(box, size, false, { what, tone, nth, pale: false, night, turn: 0, hour: 0, tight: false });
		const { shot } = isle;
		const ask = () => {
			this.#ask(isle);
		};
		return {
			node: box,
			hook: hookOf(what),
			top: topOf(what),
			turn: (angle) => {
				if (angle === shot.turn) return;
				shot.turn = angle;
				ask();
			},
			sun: (to) => {
				const hour = Math.min(1, Math.max(0, to));
				const much = Math.abs(hour - shot.hour);
				// a light that moved by less than this looks the same, but it must come to rest at noon and at the end
				if (!much || (much < 0.004 && hour > 0 && hour < 1)) return;
				shot.hour = hour;
				ask();
			},
			night: (on) => {
				if (on === shot.night) return;
				shot.night = on;
				ask();
			},
			size: (px) => {
				if (px === isle.size) return;
				this.#fit(isle, px);
				ask();
			},
			free: () => {
				this.#leave(isle);
				box.remove();
			}
		};
	}

	/* ---------- coming and going ---------- */

	#stand(box: HTMLElement, size: number, still: boolean, shot: Shot): Isle {
		const isle: Isle = { box, shot, size, still, svg: null, canvas: null, asked: false, waited: false, gone: false };
		this.#fit(isle, size);
		this.#isles.add(isle);
		this.#rest?.();
		this.#rest = null;
		if (this.#mode === 'shut') this.#begin();
		this.#ask(isle);
		return isle;
	}
	#fit(isle: Isle, px: number): void {
		isle.size = px;
		isle.box.style.width = isle.box.style.height = `${String(px)}px`;
	}
	#leave(isle: Isle): void {
		if (isle.gone) return;
		isle.gone = true;
		this.#isles.delete(isle);
		isle.svg?.remove();
		if (isle.canvas) {
			isle.canvas.remove();
			// a canvas keeps its picture in memory until it is swept, unless it is made small
			isle.canvas.width = isle.canvas.height = 0;
		}
		isle.svg = isle.canvas = null;
		if (this.#isles.size === 0)
			this.#rest = this.#means.later(() => {
				this.#shut();
			}, REST_MS);
	}

	#begin(): void {
		this.#off = [
			this.#means.theme(() => {
				this.#dusk();
			})
		];
		if (!this.#means.able()) {
			this.#mode = 'flat';
			return;
		}
		if (this.#kit) {
			this.#start(this.#kit);
			return;
		}
		this.#mode = 'wait';
		this.#off.push(
			this.#means.later(() => {
				if (this.#mode !== 'wait') return;
				this.#mode = 'late';
				this.#all();
			}, GRACE_MS),
			this.#means.idle(() => {
				this.#means.load().then(
					(kit) => {
						this.#kit = kit;
						if (this.#mode === 'wait' || this.#mode === 'late') this.#start(kit);
						this.#all();
					},
					(e: unknown) => {
						this.#giveWay('3D could not be fetched.', e);
					}
				);
			})
		);
	}
	#start(kit: Kit): void {
		try {
			this.#solid = this.#means.open(kit, () => {
				this.#giveWay('the graphics were lost.');
			});
			this.#mode = 'solid';
		} catch (e) {
			this.#giveWay('3D could not start.', e);
		}
	}
	/** From here on they are drawn flat, in the same boxes, until all of them have gone. */
	#giveWay(why: string, e?: unknown): void {
		if (this.#mode === 'flat' || this.#mode === 'shut') return;
		console.warn(`The islands of Debts are drawn flat: ${why}`, e ?? '');
		this.#mode = 'flat';
		this.#drop();
		this.#means.soon(() => {
			this.#all();
		});
	}
	#drop(): void {
		this.#solid?.free();
		this.#solid = null;
		this.#kept.clear();
		this.#queue = [];
	}
	#shut(): void {
		for (const off of this.#off) off();
		this.#off = [];
		this.#rest = null;
		this.#drop();
		this.#mode = 'shut';
	}

	/** The page has turned light or dark. One that turns is told by whoever holds it. */
	#dusk(): void {
		for (const isle of this.#isles) {
			if (!isle.still || isle.shot.pale) continue;
			const night = darkAt(isle.box);
			if (night === isle.shot.night) continue;
			isle.shot.night = night;
			this.#draw(isle);
		}
	}

	/* ---------- drawing ---------- */

	#all(): void {
		for (const isle of this.#isles) this.#draw(isle);
	}
	#ask(isle: Isle): void {
		if (isle.asked) return;
		isle.asked = true;
		this.#means.soon(() => {
			isle.asked = false;
			this.#draw(isle);
		});
	}
	#draw(isle: Isle): void {
		if (isle.gone) return;
		if (this.#mode === 'flat' || this.#mode === 'late') {
			this.#flat(isle);
			return;
		}
		if (!this.#solid) {
			isle.waited = true;
			return;
		}
		// a model that is not built yet waits its turn, so a page with ten of them never stands still
		if (this.#solid.has(isle.shot)) this.#paint(isle);
		else this.#wait(isle);
	}
	#wait(isle: Isle): void {
		isle.waited = true;
		if (this.#queue.includes(isle)) return;
		// one that turns is what the page is about: it comes before the small ones
		if (isle.still) this.#queue.push(isle);
		else this.#queue.unshift(isle);
		if (this.#working) return;
		this.#working = true;
		this.#means.later(() => {
			this.#work();
		}, 0);
	}
	#work(): void {
		const from = this.#means.now();
		do {
			const isle = this.#queue.shift();
			if (!isle) {
				this.#working = false;
				return;
			}
			if (!isle.gone) this.#paint(isle);
		} while (this.#means.now() - from < SLICE_MS);
		this.#means.later(() => {
			this.#work();
		}, 0);
	}

	#flat(isle: Isle): void {
		isle.canvas?.remove();
		isle.canvas = null;
		if (isle.svg) return;
		isle.svg = flatNode(isle.shot.what, isle.shot.tight);
		if (isle.waited) isle.svg.classList.add('di-come');
		isle.waited = true;
		isle.box.append(isle.svg);
	}
	#paint(isle: Isle): void {
		if (!this.#solid) return;
		const px = Math.max(1, Math.round(isle.size * Math.min(2, Math.max(1, window.devicePixelRatio || 1))));
		const canvas = isle.canvas ?? document.createElement('canvas');
		if (canvas.width !== px || canvas.height !== px) canvas.width = canvas.height = px;
		try {
			if (isle.still) this.#copy(canvas, isle.shot, this.#solid);
			else this.#solid.draw(canvas, isle.shot);
		} catch (e) {
			this.#giveWay('3D gave way.', e);
			return;
		}
		if (isle.canvas) return;
		isle.canvas = canvas;
		if (isle.waited) canvas.classList.add('di-come');
		isle.box.append(canvas);
		const { svg } = isle;
		isle.svg = null;
		if (svg)
			this.#means.later(() => {
				svg.remove();
			}, UNDER_MS);
	}
	/** The picture of this look at this size and in this light, drawn the first time it is wanted. */
	#copy(canvas: HTMLCanvasElement, shot: Shot, solid: Solid): void {
		const { what, tone, nth, pale, night } = shot;
		const name = [what, tone, nth, pale, night, canvas.width].join(' ');
		let kept = this.#kept.get(name);
		if (!kept) {
			kept = document.createElement('canvas');
			kept.width = kept.height = canvas.width;
			solid.draw(kept, shot);
			this.#kept.set(name, kept);
		}
		const pen = canvas.getContext('2d');
		if (!pen) throw new Error('This browser has no more canvases to give.');
		pen.globalCompositeOperation = 'copy';
		pen.drawImage(kept, 0, 0);
	}
}

/* ---------- the browser ---------- */

function able(): boolean {
	const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
	if (saves || window.matchMedia('(prefers-reduced-data: reduce)').matches) return false;
	const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
	// a browser allows only so many at once: the one asked is given back
	gl?.getExtension('WEBGL_lose_context')?.loseContext();
	return gl !== null;
}
async function load(): Promise<Kit> {
	const [three, { makeStuff: stuff }, { debtThing: thing }] = await Promise.all([
		import('three'),
		import('#lib/world/stuff.ts'),
		import('#lib/world/debts.ts')
	]);
	return { three, stuff, thing };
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
/** The app puts its theme on the root; the system's own counts where nothing is forced. */
function theme(f: () => void): () => void {
	const root = new MutationObserver(f);
	root.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
	const system = window.matchMedia('(prefers-color-scheme: dark)');
	system.addEventListener('change', f);
	return () => {
		root.disconnect();
		system.removeEventListener('change', f);
	};
}

export const BROWSER: Means = {
	able,
	load,
	open: openSolid,
	idle,
	later,
	soon: (f) => {
		queueMicrotask(f);
	},
	now: () => performance.now(),
	theme
};
const STUDIO = new Studio(BROWSER);

/** Puts a still island into `box` and keeps it there until it is told to go: for `Isle.svelte`. */
export const stillIsle = (box: HTMLElement, o: StillOptions): (() => void) => STUDIO.still(box, o);

/** One that turns, for the sky and a loan's own picture. Put its `node` where it belongs, and `free` it. */
export const liveIsle = (look: DebtLook, o: { size: number; night: boolean }): LiveIsle => STUDIO.live(look, o);
