/** Opens the home being paid for (MA-504). Its sky is there at once, and three.js with the scene is fetched only then, when
 * the page has shown its figures. Where that comes within a blink the house goes up in 3D and nothing else was ever
 * seen; where it takes longer the flat one goes up meanwhile, and 3D takes over in the same place. A device without
 * WebGL 2 or with only a slow, software one, and a reader who saves data, keep the flat one, as does everyone when 3D
 * fails or its graphics are lost. Whoever holds the house never notices: it is one `House`, whoever draws it. */
import type { Three } from '../types.ts';
import { flatHouse } from './flat.ts';
import { groundCss } from './hours.ts';
import { keepHouse, type Painter } from './keeper.ts';
import type { solidHouse } from './scene.ts';
import type { House, HouseOptions } from './types.ts';

interface Real {
	three: Three;
	make: typeof solidHouse;
}
/** What the browser is asked for, so that a test can answer. */
export interface Means {
	/** Whether 3D is to be had, and wanted. */
	able: () => boolean;
	load: () => Promise<Real>;
	/** Answers how to call it off. */
	later: (f: () => void, ms: number) => () => void;
}

/** How long only the sky is seen while 3D is on its way. */
export const GRACE_MS = 420;
/** The flat house stands this long under the canvas that comes up over it. */
const UNDER_MS = 300;

/** Kept once it is here: the next time Home is opened it goes up in 3D at once. */
let real: Real | null = null;

async function load(): Promise<Real> {
	const [three, { solidHouse: make }] = await Promise.all([import('three'), import('./scene.ts')]);
	return { three, make };
}
function able(): boolean {
	const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
	if (saves || window.matchMedia('(prefers-reduced-data: reduce)').matches) return false;
	const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
	// a browser allows only so many at once: the one asked is given back
	gl?.getExtension('WEBGL_lose_context')?.loseContext();
	return gl !== null;
}
const BROWSER: Means = {
	able,
	load,
	later(f, ms) {
		const timer = setTimeout(f, ms);
		return () => {
			clearTimeout(timer);
		};
	}
};

export function openHouse(o: HouseOptions, means: Partial<Means> = {}): House {
	const { able: can, load: fetch, later } = { ...BROWSER, ...means };
	const { host, night } = o;
	const { house, stand } = keepHouse(o);
	let freed = false;
	/** The flat one has gone up. */
	let flat = false;
	let callOff: (() => void) | null = null;
	/** The flat house that 3D is coming up over. */
	let under: Painter | null = null;

	function clear(): void {
		callOff?.();
		callOff = null;
		under?.free();
		under = null;
	}
	function goFlat(): void {
		clear();
		if (freed) return;
		flat = true;
		stand(() => flatHouse({ host, night }))?.free();
		host.style.background = '';
	}
	function goReal({ three, make }: Real): void {
		clear();
		if (freed) return;
		const over = flat && !o.calm;
		const before = (flat ? host.firstChild?.nextSibling : host.firstChild) ?? null;
		try {
			under = stand(() => make(three, { host, night, before, fade: over, lost }));
			flat = false;
			if (under) callOff = later(clear, over ? UNDER_MS : 0);
			host.style.background = '';
		} catch (e) {
			lost(e);
		}
	}
	function lost(why: unknown): void {
		if (freed) return;
		console.warn('The house is drawn flat from here on.', why);
		if (!flat) goFlat();
	}

	if (!can()) goFlat();
	else if (real) goReal(real);
	else {
		host.style.background = groundCss(night);
		callOff = later(goFlat, GRACE_MS);
		fetch().then(
			(it) => {
				real = it;
				goReal(it);
			},
			(e: unknown) => {
				lost(e);
			}
		);
	}

	const shut = house.free.bind(house);
	house.free = () => {
		freed = true;
		clear();
		shut();
	};
	return house;
}
