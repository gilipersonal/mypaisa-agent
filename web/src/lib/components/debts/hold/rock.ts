/** The rock a loan is (MA-505): dark stone for what is still the lender's, green ground for what is paid off, and between
 * them a bright line at a true height. It is built twice and a level cuts both. What the lender has not paid out yet is an
 * outline of glass, and a rock nobody has measured is one rough stone with the one day it was read cut into it. */
import type * as THREE from 'three';
import { solidOf, TAU, type Corner, type Triangle } from '#lib/world/shapes.ts';
import type { PaintTone, Stuff } from '#lib/world/types.ts';
import { HUB, liftOf, R } from '../../through/size.ts';
import { mix } from '../../through/sums.ts';
import type { Pose } from '../../through/types.ts';
import { canvasPaper, carve, fontsIn, STONE } from './faces.ts';
import { placeIn, wedge, type Hues, type Wardrobe } from './kit.ts';
import { lineAt, PLAQUE, ROOF, shareAt, wideAt, type RockShape } from './measure.ts';
import { SAME_COURSES, type Held } from './places.ts';

const at = (turn: number, r: number, y: number): Corner => [Math.sin(turn) * r, y, Math.cos(turn) * r];

/** A triangle whose face is turned away from the rock's middle line. */
function outward(a: Corner, b: Corner, c: Corner): Triangle {
	const [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
	const [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
	const [nx, nz] = [uy * vz - uz * vy, ux * vy - uy * vx];
	return nx * a[0] + nz * a[2] < 0 ? [a, c, b] : [a, b, c];
}

/* ---------- the ground at the top ---------- */

/** Turf with a torn edge, and the plot what was bought stands on, which does not turn with the months. */
export function turf(s: Stuff, c: Hues, word: string): { turf: THREE.Group; plot: THREE.Group } {
	const { T } = s;
	const die = s.dice(`turf ${word}`);
	const count = 40;
	const rings: [inner: Corner[], rim: Corner[], lip: Corner[], under: Corner[]] = [[], [], [], []];
	for (let i = 0; i < count; i++) {
		const turn = (i / count) * TAU;
		const r = R * (0.965 + die() * 0.05);
		rings[0].push(at(turn, 3.5, 0.02));
		rings[1].push(at(turn, r, 0));
		rings[2].push(at(turn, r * 0.992, -0.26 - (i % 2 ? 0.3 : 0.1) * die()));
		rings[3].push(at(turn, 4.5, -0.3));
	}
	const band = (upper: readonly Corner[], lower: readonly Corner[]): THREE.BufferGeometry =>
		solidOf(
			T,
			upper.flatMap((a, i): Triangle[] => {
				const [b, d, e] = [lower[i], lower[(i + 1) % count], upper[(i + 1) % count]];
				return b && d && e
					? [
							[a, b, d],
							[a, d, e]
						]
					: [];
			})
		);
	const g = c.green;
	const ground = s
		.build()
		.add(band(rings[0], rings[1]), { col: c.ground, rough: 0.03 })
		.add(band(rings[1], rings[2]), { col: g.lit.clone().lerp(g.tone, 0.35), rough: 0.05 })
		.add(band(rings[2], rings[3]), { col: g.tile, rough: 0.04 });

	const plot = s.build();
	const kerb = 48;
	plot.add(new T.CylinderGeometry(HUB - 0.05, HUB - 0.05, 0.1, 40).translate(0, 0.05, 0), {
		col: c.ground.clone().lerp(g.lit, 0.35)
	});
	for (let i = 0; i < kerb; i++)
		plot.add(
			wedge(s, [HUB - 0.1, HUB + 0.06], [((i + 0.05) / kerb) * TAU, ((i + 0.95) / kerb) * TAU], 0.13 + (i % 3) * 0.008),
			{ col: c.wash.clone().lerp(c.stone, (i % 4) * 0.09), rough: 0.02 }
		);
	return { turf: ground.done('turf'), plot: plot.done('plot') };
}

/* ---------- a measured rock ---------- */

interface WallLook {
	/** How many courses the whole of it has, and how much of it there is. */
	courses: number;
	from: number;
	to: number;
	cols: readonly THREE.Color[];
	core: THREE.Color;
	/** What grows on ground that is one's own. */
	grown?: boolean;
	clear?: boolean;
}

/** Four corners of a stone's face, and the same a little further in: between them lies its worn edge. */
function stone(face: readonly Corner[], back: readonly Corner[], middle: Corner): Triangle[] {
	return face.flatMap((corner, i): Triangle[] => {
		const next = face[(i + 1) % face.length];
		const [e, f] = [back[i], back[(i + 1) % back.length]];
		if (!next || !e || !f) return [];
		return [outward(corner, next, middle), outward(e, f, next), outward(e, next, corner)];
	});
}

function wall(s: Stuff, c: Hues, rock: RockShape, word: string, o: WallLook): THREE.Group {
	const { T } = s;
	const die = s.dice(`rock ${word}`);
	const deep = rock.depth / o.courses;
	const [top, end] = [ROOF - rock.depth * o.from, ROOF - rock.depth * o.to];
	const heaps: Triangle[][] = o.cols.map(() => []);
	const count = Math.ceil((top - end) / deep - 0.001);
	for (let k = 0; k < count; k++) {
		const high = top - k * deep;
		const low = Math.max(end, high - deep);
		const stones = o.courses > 18 ? 11 : 13;
		const cuts = Array.from({ length: stones }, () => 0.7 + die() * 0.7);
		const all = cuts.reduce((sum, cut) => sum + cut, 0);
		const gap = Math.min(0.03, (high - low) * 0.12);
		const [wide, slim] = [wideAt(high, rock), wideAt(low, rock)];
		let a = die() * TAU;
		for (const cut of cuts) {
			const b = a + (cut / all) * TAU;
			const side = 0.05 / wide;
			const heap = heaps[Math.floor(die() * heaps.length)];
			const push = 0.04 + die() * 0.1;
			const middle = at(
				(a + b) / 2 + (die() - 0.5) * 0.1,
				(wide + slim) / 2 + 0.07 + push,
				mix(high, low, 0.35 + die() * 0.3)
			);
			heap?.push(
				...stone(
					[
						at(a + side, wide + push * 0.4, high - gap),
						at(b - side, wide + push * 0.4, high - gap),
						at(b - side, slim + push * 0.4, low + gap),
						at(a + side, slim + push * 0.4, low + gap)
					],
					[at(a, wide - 0.13, high), at(b, wide - 0.13, high), at(b, slim - 0.13, low), at(a, slim - 0.13, low)],
					middle
				)
			);
			a = b;
		}
	}
	const b = s.build();
	const core = [new T.Vector2(0.01, end)];
	for (let k = 12; k >= 0; k--) {
		const y = mix(top, end, k / 12);
		core.push(new T.Vector2(wideAt(y, rock) - 0.1, y));
	}
	if (!o.clear) b.add(new T.LatheGeometry(core, 26), { col: o.core });
	heaps.forEach((heap, i) => {
		const col = o.cols[i];
		if (heap.length && col) b.add(solidOf(T, heap), { col, rough: 0.035, clear: o.clear ?? false });
	});
	if (o.grown) ivy(s, c, b, die, rock, top - end);
	return b.done(word);
}

/** Ivy that hangs on the green ground, and small flowers in it. */
function ivy(
	s: Stuff,
	c: Hues,
	b: ReturnType<Stuff['build']>,
	die: () => number,
	rock: RockShape,
	depth: number
): void {
	const { T } = s;
	const g = c.green;
	const blooms = [s.paint('cream'), s.paint('gold'), s.paint('c1', 'lit')];
	const places = Math.round(84 * Math.min(1, depth / 2));
	for (let k = 0; k < places; k++) {
		const y = ROOF - 0.1 - Math.pow(die(), 0.9) * Math.max(0, depth - 0.3);
		const turn = die() * TAU;
		const r = wideAt(y, rock) + 0.1;
		const size = 0.16 + die() * 0.2;
		const leaf = (wide: number, tall: number, a: number, down: number, col: THREE.Color, top: THREE.Color): void => {
			b.add(new T.IcosahedronGeometry(wide, 0), {
				at: at(a, r, y - down),
				scale: [1, tall, 1],
				turn: [0, turn, 0],
				col,
				top,
				rough: 0.06
			});
		};
		leaf(size, 1.25 + die() * 0.7, turn, 0, k % 3 ? g.tone : g.tile, g.lit);
		if (k % 2) leaf(size * 0.66, 1.5, turn + 0.08, size * 1.2, g.tile, g.tone);
		const bloom = blooms[(k / 3) % 3];
		if (k % 3 === 0 && bloom)
			b.add(new T.IcosahedronGeometry(0.075 + die() * 0.03, 0), {
				at: at(turn - 0.05, r + size * 0.72, y + size * 0.5),
				col: bloom
			});
	}
}

/** The lender's stone, darker by day and by night than anything that stands on it. */
function darkOf(s: Stuff, tone: PaintTone): THREE.Color[] {
	const dark = s.paint('stone', 'dark');
	const ink = s.paint('ink');
	return s.night
		? [
				dark,
				dark.clone().lerp(s.paint('stone'), 0.16),
				dark.clone().lerp(s.paint(tone), 0.2),
				dark.clone().lerp(ink, 0.22)
			]
		: [dark, s.paint('stone', 'deep'), dark.clone().lerp(s.paint(tone, 'dark'), 0.5), dark.clone().lerp(ink, 0.3)];
}

export interface Rock {
	node: THREE.Group;
	move: (pose: Pose) => void;
}

/** Cut at the true height, and while amounts are hidden the same for every loan: the lender's until it is free. */
export function measured(s: Stuff, c: Hues, w: Wardrobe, o: { rock: RockShape; tone: PaintTone; held: Held }): Rock {
	const { T } = s;
	const { rock, held } = o;
	const node = new T.Group();
	const under = new T.Plane(new T.Vector3(0, -1, 0), 0);
	const over = new T.Plane(new T.Vector3(0, 1, 0), 0);
	const g = c.green;
	const greens = [
		g.tone.clone().lerp(g.lit, 0.3),
		g.tone.clone().lerp(c.sand, 0.28),
		g.lit.clone().lerp(g.pale, 0.2),
		g.tone.clone().lerp(g.tile, 0.3)
	];
	const darks = darkOf(s, o.tone);
	const pair = (courses: number, to: number) => {
		const dark = wall(s, c, rock, 'owed', { courses, from: 0, to, cols: darks, core: c.ink });
		const mine = wall(s, c, rock, 'own', { courses, from: 0, to, cols: greens, core: g.line, grown: true });
		node.add(w.dress(dark, 'owed', under), w.dress(mine, 'own', over));
		return { dark, mine };
	};
	type Pair = ReturnType<typeof pair>;
	// the number of courses says how much was borrowed: with amounts hidden every rock has the same. Each is built when
	// it is first seen, so a page opened with amounts hidden never builds the other
	const plain = held.courses === SAME_COURSES && held.there === 1;
	let [shown, same]: [Pair | null, Pair | null] = [null, null];
	const pairFor = (hidden: boolean): Pair => {
		if (hidden && !plain) return (same ??= pair(SAME_COURSES, 1));
		return (shown ??= pair(held.courses, held.there));
	};

	const level = w.dress(goldLine(s), 'owed');
	node.add(level);
	const glass = held.there < 1 ? w.dress(outline(s, c, rock, held), 'undrawn') : null;
	if (glass) node.add(glass);

	return {
		node,
		move(pose) {
			const hidden = pose.hidden > 0.5;
			const now = pairFor(hidden);
			const share = shareAt(held, pose) ?? 1;
			const y = lineAt(share, rock, hidden ? 1 : held.there);
			const lift = liftOf(pose.free);
			under.constant = y + lift;
			over.constant = -(y + lift);
			for (const both of [shown, same]) {
				if (!both) continue;
				both.dark.visible = both === now && share > 0.001;
				both.mine.visible = both === now && share < 0.999;
			}
			level.visible = !hidden && share > 0.002 && share < 0.998;
			level.position.y = y;
			const wide = wideAt(y, rock) + 0.2;
			level.scale.set(wide, 1, wide);
			if (glass) glass.visible = !hidden && pose.free < 0.5;
		}
	};
}

/** One unit wide, so that it is as wide as the rock wherever it stands. */
function goldLine(s: Stuff): THREE.Group {
	const b = s.build();
	const pieces = 44;
	for (let i = 0; i < pieces; i++)
		b.add(wedge(s, [0.94, 1], [((i + 0.02) / pieces) * TAU, ((i + 0.98) / pieces) * TAU], 0.11, -0.055), {
			col: s.paint('gold', s.night ? 'base' : 'lit'),
			top: s.paint('gold', 'pale'),
			glow: true
		});
	return b.done('line');
}

/** What is not drawn yet: the rest of the rock, as clear as glass, with its edges. */
function outline(s: Stuff, c: Hues, rock: RockShape, held: Held): THREE.Group {
	const { T } = s;
	const pale = s.night ? s.paint('ink').lerp(s.paint('stone'), 0.25) : s.paint('stone', 'pale');
	const node = wall(s, c, rock, 'undrawn', {
		courses: held.courses,
		from: held.there,
		to: 1,
		cols: [pale, pale.clone().lerp(c.wash, s.night ? 0.06 : 0.4)],
		core: pale,
		clear: true
	});
	const b = s.build();
	const edge = s.paint('stone', 'lit');
	const pieces = 30;
	for (const y of [held.there + 0.02, 0.995]) {
		const high = ROOF - rock.depth * y;
		const r = wideAt(high, rock) + 0.1;
		for (let i = 0; i < pieces; i += 2)
			b.add(wedge(s, [r - 0.07, r], [(i / pieces) * TAU, ((i + 1.1) / pieces) * TAU], 0.07, high - 0.035), {
				col: edge
			});
	}
	const posts = 9;
	for (let i = 0; i < posts; i++) {
		const turn = ((i + 0.5) / posts) * TAU;
		const [up, low] = [ROOF - rock.depth * held.there, ROOF - rock.depth];
		placeIn(s, b).bar(at(turn, wideAt(up, rock) + 0.06, up), at(turn, wideAt(low, rock) + 0.06, low), 0.055, {
			col: edge
		});
	}
	node.add(b.done('its edges'));
	node.traverse((one) => {
		if (one instanceof T.Mesh) one.castShadow = false;
	});
	return node;
}

/* ---------- a rock nobody has measured ---------- */

/** No courses and no line. `day` is the one day it was read, cut into a smooth place. */
export function rough(
	s: Stuff,
	c: Hues,
	w: Wardrobe,
	o: { rock: RockShape; tone: PaintTone; day: string | null }
): THREE.Group {
	const { T } = s;
	const { rock } = o;
	const die = s.dice('boulder');
	const [count, rows] = [15, 7];
	const cols = darkOf(s, o.tone).slice(0, 3);
	const rings = Array.from({ length: rows }, (_, k) => {
		const y = ROOF - (rock.depth * k) / (rows - 1);
		return Array.from({ length: count }, (_one, i) => {
			const turn = ((i + (k % 2) * 0.5 + (die() - 0.5) * 0.4) / count) * TAU;
			const r = (k === rows - 1 ? 1.5 : wideAt(y, rock)) * (0.93 + die() * 0.13);
			const rise = k === 0 ? 0.06 : (die() - 0.5) * (k < rows - 1 ? 0.3 : 0.6);
			return at(turn, r, y + rise);
		});
	});
	const heaps: Triangle[][] = cols.map(() => []);
	const into = (...t: [Corner | undefined, Corner | undefined, Corner | undefined]): void => {
		const [a, b, d] = t;
		if (a && b && d) heaps[Math.floor(die() * heaps.length)]?.push([a, b, d]);
	};
	rings.slice(1).forEach((lower, k) => {
		const upper = rings[k] ?? [];
		for (let i = 0; i < count; i++) {
			const j = (i + 1) % count;
			if (k % 2) {
				into(upper[i], lower[j], upper[j]);
				into(upper[i], lower[i], lower[j]);
			} else {
				into(upper[i], lower[i], upper[j]);
				into(upper[j], lower[i], lower[j]);
			}
		}
	});
	const last = rings.at(-1) ?? [];
	const tip: Corner = [0, ROOF - rock.depth - 0.35, 0];
	last.forEach((corner, i) => {
		into(corner, tip, last[(i + 1) % count]);
	});
	const b = s.build();
	heaps.forEach((heap, i) => {
		const col = cols[i];
		if (heap.length && col) b.add(solidOf(T, heap), { col, rough: 0.04 });
	});
	const node = new T.Group();
	node.add(w.dress(b.done('rock'), 'owed'));
	if (o.day) node.add(plaque(s, c, w, rock, o.day, cols[0] ?? c.ink));
	return node;
}

function plaque(s: Stuff, c: Hues, w: Wardrobe, rock: RockShape, day: string, dark: THREE.Color): THREE.Group {
	const { T } = s;
	const node = new T.Group();
	const out = wideAt(PLAQUE.y, rock) - 0.14;
	const lean = 0.2;
	const b = s.build();
	const p = placeIn(s, b).sub([0, PLAQUE.y, out + 0.1], [lean, 0, 0]);
	p.add(new T.BoxGeometry(3.5, 1.5, 0.3), {
		col: dark.clone().lerp(s.paint('stone', 'pale'), s.night ? 0.2 : 0.3)
	}).add(new T.BoxGeometry(3.16, 1.18, 0.34), { col: c.ink.clone().lerp(s.paint('stone', 'dark'), 0.35) });
	node.add(w.dress(b.done('plaque'), 'date'));
	node.rotation.y = PLAQUE.turn;
	const face = canvasPaper(STONE.w, STONE.h);
	if (!face) return node;
	const map = new T.CanvasTexture(face.canvas);
	map.colorSpace = T.SRGBColorSpace;
	map.anisotropy = 4;
	const print = (): void => {
		face.clear();
		carve(face.paper, day, s.night);
		map.needsUpdate = true;
	};
	print();
	fontsIn(print);
	const words = new T.Mesh(new T.PlaneGeometry(3.1, 1.158), new T.MeshBasicMaterial({ map, transparent: true }));
	words.position.set(0, PLAQUE.y - 0.036, out + 0.1 + 0.18);
	words.rotation.x = lean;
	words.userData.part = 'date';
	node.add(words);
	return node;
}
