/** What is owed, in the drawn world (MA-497): blocks of dressed stone. Those lent on an island hang from it on chains, the
 * largest from its root and the others from its shoulders, drawn to the island's own scale, so that land and stone compare;
 * the rest lie on the ground in front. */
import type { IsleKind, WorldStone } from '../types.ts';
import { face, under } from './ground.ts';
import { clamp } from './motion.ts';
import { mixed, type Pen, scatter, way } from './pen.ts';

/** A stone is this much wider than it is high. */
const SHAPE = 1.6;
/** While amounts are hidden every stone is this large, on the islands' scale. */
const EVEN = 0.03;

export interface Hung {
	stone: WorldStone;
	/** Where its chain is made fast, in units of the island. */
	x: number;
	y: number;
	w: number;
	h: number;
	links: number;
	/** The length of one link, and of the chain. */
	pitch: number;
	long: number;
	/** The largest hangs behind the island, from its root. */
	main: boolean;
}

export function sorted(stones: readonly WorldStone[], hidden: boolean): WorldStone[] {
	const real = stones.filter((s) => s.part > 0);
	return real.sort((a, b) => (hidden ? mixed(a.id) - mixed(b.id) : b.part - a.part));
}

const PLACES = [0, -68, 62, 92, -92, 34, -34];

/** Where an island's stones hang, seven at most; what is over that lies on the ground. `part` is the island's own. */
export function hang(kind: IsleKind, part: number, stones: readonly WorldStone[], hidden: boolean): Hung[] {
	const mine = sorted(
		stones.filter((s) => s.on === kind),
		hidden
	).slice(0, PLACES.length);
	const land = face(kind);
	const most = Math.max(1, ...mine.map((s) => s.links ?? 0));
	const pitch = mine.some((s) => s.links) ? clamp(52 / most, 4.4, 7.4) : 7.4;
	const hung: Hung[] = [];
	mine.forEach((stone, i) => {
		const area = hidden ? land * EVEN : (land * stone.part) / Math.max(part, 1e-4);
		const h = Math.sqrt(area / SHAPE);
		const w = h * SHAPE;
		let links = stone.links ? clamp(Math.round(stone.links), 1, 40) : i ? 3 + (i % 2) : 5;
		let x = PLACES[i] ?? 0;
		let y = under(kind, x) - 3;
		const touches = (): boolean =>
			hung.some(
				(o) =>
					Math.abs(o.x - x) < (o.w + w) / 2 + 9 &&
					Math.abs(o.y + o.long + o.h / 2 - (y + links * pitch + h / 2)) < (o.h + h) / 2 + 5
			);
		// one that would touch another moves out along the shoulder, and past its end hangs lower
		for (let k = 0; i > 0 && k < 90 && touches(); k++) {
			x += x < 0 ? -4 : 4;
			if (Math.abs(x) > 101) {
				x = clamp(x, -101, 101);
				links++;
			}
			y = under(kind, x) - 3;
		}
		hung.push({ stone, x, y, w, h, links, pitch, long: links * pitch, main: i === 0 });
	});
	return hung;
}

export interface Lying {
	stone: WorldStone;
	/** The root of its area and that by its shape: px come of them by the ring's scale. */
	w: number;
	h: number;
}

/** The stones that hang from nothing, the largest first. */
export function lying(stones: readonly WorldStone[], hung: ReadonlySet<string>, hidden: boolean): Lying[] {
	return sorted(
		stones.filter((s) => !hung.has(s.id)),
		hidden
	)
		.slice(0, 12)
		.map((stone) => {
			const h = Math.sqrt((hidden ? EVEN : stone.part) / SHAPE);
			return { stone, h, w: h * SHAPE };
		});
}

/** Where the nth of `count` lies: by turns to the left and right of what hangs in the middle, the largest nearest it, each
 * with room for its name. -1 to 1 of half the width. */
export function lieAt(nth: number, count: number, wide: number): number {
	const left = nth % 2 === 0;
	const mine = Math.max(1, left ? Math.ceil(count / 2) : Math.floor(count / 2));
	const middle = Math.min(wide * 0.17, 104);
	const room = wide / 2 - middle - 6;
	return (left ? -1 : 1) * (middle + (room * (Math.floor(nth / 2) + 0.5)) / mine);
}

/** A block w by h, its front's top edge at 0. */
export function block(p: Pen, w: number, h: number): void {
	const dx = Math.min(13, w * 0.13);
	const dy = dx * 0.5;
	const half = w / 2;
	const r = scatter(Math.round(w * 7) % 991);
	p.path('i0', way`M${half} 0l${dx} ${-dy}v${h}l${-dx} ${dy}Z`);
	p.path('i2', way`M${-half} 0l${dx} ${-dy}h${half * 2}l${-dx} ${dy}Z`);
	p.rect('i1', -half, 0, half * 2, h);
	if (w > 26) {
		p.path('ib', way`M${-half} 0h${w * 0.1}l${-w * 0.05} ${h / 2}l${w * 0.03} ${h / 2}H${-half}Z`);
		let chips = '';
		for (let i = 0; i < Math.min(40, Math.round((w * h) / 420)); i++)
			chips += way`M${r(6 - w / 2, w / 2 - 12)} ${r(6, h - 5)}l${r(4, 7)} ${r(-3, -1)}`;
		if (chips) p.path('l2', chips, 1.1);
	}
	if (w > 50) {
		const crack = (f: number): string => way`M${-w / 2 + w * f} 1l${r(-5, 5)} ${h * 0.2}l${r(-7, 7)} ${h * 0.13}`;
		p.path('l0', crack(0.24) + crack(0.68), 1.1);
	}
}

/** A chain of n links that ends at 0, every other one seen edge on; the edges lie behind. */
export function chain(p: Pen, n: number, pitch: number): void {
	const h = pitch * 1.52;
	const w = pitch * 1.02;
	for (let i = 1; i < n; i += 2) p.rect('edge', -w * 0.17, -(i + 0.5) * pitch - h / 2, w * 0.34, h, w * 0.17);
	for (let i = 0; i < n; i += 2) {
		const y = -(i + 0.5) * pitch;
		p.group({ 'stroke-width': w * 0.29 }, (link) => {
			link.rect('face', -w / 2, y - h / 2, w, h, w / 2);
		});
	}
}
