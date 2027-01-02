/** The rock of the drawn island (MA-505): the same stones at the same heights as in 3D, each cut where the line goes
 * through it, and the ground on top. */
import { dice } from '#lib/world/stuff.ts';
import { TAU } from '#lib/world/shapes.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { HUB, R } from '../../through/size.ts';
import { clamp, mix } from '../../through/sums.ts';
import { carve, shapePaper, STONE } from './faces.ts';
import { faceOf, filled, group, lineOf, shaded, stroked, type Frame, type Paints, type Seen } from './flat-pen.ts';
import type { Model } from './look.ts';
import { lineAt, PLAQUE, PLOT, ROOF, shareAt, wideAt, type RockShape } from './measure.ts';
import type { HoldPart } from './parts.ts';
import { SAME_COURSES } from './places.ts';

interface Stone {
	course: number;
	from: number;
	to: number;
	/** Which of its three colours it has. */
	look: number;
	bulge: number;
}
const ACROSS = 11;
function stonesOf(courses: number): Stone[] {
	const die = dice(`flat rock ${courses.toFixed(3)}`);
	return Array.from({ length: Math.ceil(courses - 0.001) }, (_, course) => {
		const cuts = Array.from({ length: ACROSS }, () => 0.7 + die() * 0.6);
		const all = cuts.reduce((sum, cut) => sum + cut, 0);
		let a = die() * TAU;
		return cuts.map((cut): Stone => {
			const from = a;
			a += (cut / all) * TAU;
			return { course, from, to: a, look: Math.floor(die() * 2.99), bulge: 0.06 + die() * 0.07 };
		});
	}).flat();
}

/** In how many steps the light goes round it. */
const SHADES = [-0.22, -0.12, -0.02, 0.07, 0.15] as const;
/** What is on the far side is not drawn. */
const FRONT = 0.04;

const keyOf = (part: string, look: number, shade: number): string => [part, look, shade].join(' ');

/** All that is one colour is one shape: a rock of five hundred stones is thirty. */
class Heap {
	readonly #lines = new Map<string, string>();
	readonly #c: Paints;
	constructor(c: Paints) {
		this.#c = c;
		for (const part of ['own', 'owed'] as const)
			for (let look = 0; look < 3; look++) SHADES.forEach((_, shade) => this.#lines.set(keyOf(part, look, shade), ''));
	}
	add(part: 'own' | 'owed', look: number, light: number, d: string): void {
		const shade = SHADES.reduce((best, one, i) => {
			return Math.abs(one - light) < Math.abs((SHADES[best] ?? 0) - light) ? i : best;
		}, 0);
		const key = keyOf(part, look, shade);
		this.#lines.set(key, (this.#lines.get(key) ?? '') + d);
	}
	shapes(): Shape[] {
		return [...this.#lines].map(([key, d]) => {
			const [part, look, shade] = key.split(' ');
			const own = part === 'own' ? this.#c.own : this.#c.owed;
			const colour = own[Number(look)] ?? own[0];
			return filled(shaded(this.#c, colour, SHADES[Number(shade)] ?? 0), d, part as 'own' | 'owed');
		});
	}
}

/** A ring of the rock at a height, as its outline. */
function slice(f: Frame, rock: RockShape, y: number, out = 0): string {
	const r = wideAt(Math.min(ROOF, y), rock) + out;
	return faceOf(Array.from({ length: 24 }, (_, i) => f.round((i / 24) * TAU, r, y)));
}
/** The whole of it between two heights, so that no sky is seen between two stones. */
function body(f: Frame, rock: RockShape, from: number, to: number): string {
	if (from - to < 0.004) return '';
	const count = Math.max(1, Math.ceil(((from - to) / rock.depth) * 20));
	return Array.from({ length: count + 1 }, (_, i) => slice(f, rock, mix(to, from, i / count), -0.02)).join('');
}

interface Ivy {
	at: number;
	down: number;
	r: number;
	bloom: boolean;
}
function ivyOf(): Ivy[] {
	const die = dice('flat ivy');
	return Array.from({ length: 46 }, (_, i) => ({
		at: die() * TAU,
		down: die(),
		r: 0.16 + die() * 0.16,
		bloom: i % 3 === 0
	}));
}
function ivy(f: Frame, c: Paints, rock: RockShape, line: number, all: readonly Ivy[]): Shape[] {
	let [leaves, blooms] = ['', ''];
	const dot = ({ x, y }: { x: number; y: number }, rx: number, ry: number): string =>
		`M${(x - rx).toFixed(1)} ${y.toFixed(1)}a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(rx * 2).toFixed(1)} 0a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(-rx * 2).toFixed(1)} 0Z`;
	for (const one of all) {
		const y = ROOF - 0.1 - one.down * (rock.depth - 0.25);
		const facing = Math.cos(one.at + f.turn);
		if (y < line || facing < 0.1) continue;
		const at = f.round(one.at + f.turn, wideAt(y, rock) + 0.15, y);
		const r = one.r * at.k;
		leaves += dot(at, r * (0.4 + 0.6 * facing), r * 1.25);
		if (one.bloom) blooms += dot({ x: at.x, y: at.y - r * 0.4 }, r * 0.34, r * 0.34);
	}
	return [filled(c.own[1], leaves, 'own'), filled(c.line, blooms, 'own')];
}

/** The gold line, as far round as it is seen. */
function goldLine(f: Frame, c: Paints, rock: RockShape, y: number): Shape {
	const points = Array.from({ length: 27 }, (_, i) => f.round(((i - 13) / 13) * 1.52, wideAt(y, rock) + 0.18, y));
	return stroked(c.line, lineOf(points), Math.max(2.5, (points[13]?.k ?? 0) * 0.13), 'owed');
}

/** The glass of what is not paid out yet: its outline, and as much of it as the sky lets through. */
function glass(f: Frame, c: Paints, rock: RockShape, top: number): Shape[] {
	const foot = ROOF - rock.depth;
	const ring = (y: number): Seen[] =>
		Array.from({ length: 27 }, (_, i) => f.round(((i - 13) / 13) * 1.52, wideAt(y, rock) + 0.08, y));
	const posts = Array.from({ length: 9 }, (_, i) => ((i + 0.5) / 9) * TAU + f.turn)
		.filter((a) => Math.cos(a) > 0.05)
		.map((a) => lineOf([top, mix(top, foot, 0.5), foot].map((y) => f.round(a, wideAt(y, rock) + 0.08, y))));
	const k = f.on([0, top, 0]).k;
	return [
		filled(c.glass, body(f, rock, top, foot), 'undrawn', { opacity: 0.3 }),
		stroked(c.glass, [lineOf(ring(top - 0.04)), lineOf(ring(foot)), ...posts].join(''), k * 0.06, 'undrawn', {
			'stroke-dasharray': `${(k * 0.22).toFixed(1)} ${(k * 0.16).toFixed(1)}`
		})
	];
}

/** The one day it was read, cut into the stone. */
function plaque(f: Frame, c: Paints, rock: RockShape, words: Shape[]): Shape[] {
	const turn = PLAQUE.turn + f.turn;
	const facing = Math.cos(turn);
	if (facing < 0.15) return [];
	const at = f.round(turn, wideAt(PLAQUE.y, rock) + 0.2, PLAQUE.y);
	const [w, h] = [3.16 * at.k * facing, 1.2 * at.k];
	const edge = 0.15 * at.k;
	const block = (fill: string, more: number): Shape => ({
		tag: 'rect',
		at: {
			x: at.x - w / 2 - more,
			y: at.y - h / 2 - more,
			width: w + more * 2,
			height: h + more * 2,
			fill,
			'data-part': 'date'
		},
		kids: []
	});
	const [sx, sy] = [(w * 0.98) / STONE.w, (h * 0.96) / STONE.h];
	const transform = `translate(${(at.x - w * 0.49).toFixed(1)} ${(at.y - h * 0.48).toFixed(1)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)})`;
	return [block(shaded(c, c.owed[2], 0.22), edge), block(c.ink, 0), group(words, { transform }, 'date')];
}

/** How many courses a rock nobody has measured is drawn with: they say nothing, and no line goes through it. */
const ROUGH = 5;

export function flatRock(c: Paints, { held, build }: Model, night: boolean): (f: Frame) => Shape[] {
	const { rock } = build;
	const sets = new Map<number, Stone[]>();
	const leaves = ivyOf();
	const words = shapePaper();
	if (held.day) carve(words.paper, held.day, night);

	return (f) => {
		const hidden = f.pose.hidden > 0.5;
		const share = shareAt(held, f.pose) ?? 1;
		const there = hidden ? 1 : held.there;
		const courses = held.left ? (hidden ? SAME_COURSES : held.courses) : ROUGH;
		const stones = sets.get(courses) ?? stonesOf(courses);
		sets.set(courses, stones);
		const low = ROOF - rock.depth * there;
		const line = clamp(lineAt(share, rock, there), low, ROOF);
		const deep = rock.depth / courses;
		const gap = Math.min(0.03, deep * 0.14);
		const heap = new Heap(c);
		for (const stone of stones) {
			const [a, b] = [stone.from + f.turn, stone.to + f.turn];
			const middle = (a + b) / 2;
			if (Math.cos(middle) < FRONT) continue;
			const top = ROOF - stone.course * deep;
			const foot = Math.max(low, top - deep);
			const light = 0.2 * Math.sin(middle - 0.5) + (stone.bulge - 0.095);
			const cut = (part: 'own' | 'owed', from: number, to: number): void => {
				const [y0, y1] = [from === top ? top - gap : from, to === foot ? foot + gap : to];
				if (y0 - y1 < 0.004) return;
				const r = (y: number): number => wideAt(y, rock) + stone.bulge;
				heap.add(
					part,
					stone.look,
					light,
					faceOf([
						f.round(a + 0.012, r(y0), y0),
						f.round(b - 0.012, r(y0), y0),
						f.round(b - 0.012, r(y1), y1),
						f.round(a + 0.012, r(y1), y1)
					])
				);
			};
			cut('own', top, Math.max(foot, line));
			cut('owed', Math.min(top, line), foot);
		}
		const gold = held.left && !hidden && share > 0.002 && share < 0.998;
		return [
			...(there < 1 && f.pose.free < 0.5 ? glass(f, c, rock, low) : []),
			filled(c.ink, body(f, rock, line, low), 'owed'),
			filled(shaded(c, c.own[1], -0.3), body(f, rock, ROOF, line), 'own'),
			...heap.shapes(),
			...ivy(f, c, rock, line, leaves),
			...(gold ? [goldLine(f, c, rock, line)] : []),
			...(held.day ? plaque(f, c, rock, words.shapes) : [])
		];
	};
}

/** The turf with its torn edge, the path where there is one, and the plot. */
export function flatGround(c: Paints, { held }: Model): (f: Frame) => Shape[] {
	const die = dice('flat turf');
	const rim = Array.from({ length: 40 }, (_, i) => ({
		r: R * (0.965 + die() * 0.05),
		low: -0.26 - (i % 2 ? 0.3 : 0.1) * die()
	}));
	return (f) => {
		const at = (i: number): number => (i / rim.length) * TAU + f.turn;
		const edge = rim.map(({ r }, i) => f.round(at(i), r, 0));
		const torn = rim.flatMap(({ r, low }, i) => {
			if (Math.cos(at(i)) < -0.1) return [];
			const next = rim[(i + 1) % rim.length] ?? { r, low };
			return faceOf([
				f.round(at(i), r, 0),
				f.round(at(i + 1), next.r, 0),
				f.round(at(i + 1), next.r * 0.992, next.low),
				f.round(at(i), r * 0.992, low)
			]);
		});
		const circle = (r: number, y: number): string =>
			faceOf(Array.from({ length: 40 }, (_, i) => f.round((i / 40) * TAU, r, y)));
		const part = (own: HoldPart, fill: string, d: string, more?: Shape['at']): Shape => filled(fill, d, own, more);
		const fields = Array.from({ length: 12 }, (_, i) => ((i + 0.5) / 12) * TAU + f.turn).map((a) =>
			lineOf([f.round(a, HUB + 0.1, 0.05), f.round(a, 4.68, 0.05)])
		);
		const k = f.on([0, 0, R]).k;
		return [
			part('own', c.lip, torn.join('')),
			part('own', c.turf, faceOf(edge)),
			...(held.wheel
				? [
						filled(c.path, circle(4.68, 0.05) + circle(HUB + 0.1, 0.05), undefined, { 'fill-rule': 'evenodd' }),
						stroked(c.seam, fields.join('') + circle(4.25, 0.05), Math.max(0.8, k * 0.03))
					]
				: []),
			part('thing', c.stone, circle(HUB + 0.06, 0.06)),
			part('thing', c.plot, circle(HUB - 0.1, PLOT))
		];
	};
}
