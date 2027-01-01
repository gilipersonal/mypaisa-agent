/** The drawn island under a record, its plot, its path of dates and a mark at each (MA-501). */
import { TAU } from '#lib/world/shapes.ts';
import { dice } from '#lib/world/stuff.ts';
import { HUB, R, RING } from '../../../through/size.ts';
import { clamp, mix, soft } from '../../../through/sums.ts';
import type { Pose, Vec3 } from '../../../through/types.ts';
import { PATH, pavingOf, type Slab } from '../path.ts';
import { FOOT, SINK, type Plan } from '../plan.ts';
import { grownBy, LAMP } from '../signs.ts';
import { shows } from '../tale.ts';
import { CUTS, lampOf } from './marks.ts';
import { blend, on, round, type Hex, type Paper } from './paper.ts';

/** What lies on what: the ground's layers are never mixed with what stands on them. */
export const LAYER = { isle: -90, plot: -80, floor: -70, shade: -69 } as const;

/** How many sides the island has. */
const SIDES = 26;
const TIP = -R * 1.14 * SINK;
/** Lighter patches on the turf: where, and how long. */
const PATCHES = [0.9, 2.6, 4.3, 5.5] as const;

interface Edge {
	angle: number;
	top: number;
	middle: readonly [r: number, y: number];
	low: readonly [r: number, y: number];
}
function edgesOf(word: string): Edge[] {
	const die = dice(word);
	return Array.from({ length: SIDES }, (_, i) => {
		const top = R * (0.99 + die() * 0.1);
		return {
			angle: (i / SIDES) * TAU,
			top,
			middle: [top * (0.88 + die() * 0.08), -0.62 - die() * 0.32],
			low: [R * (0.5 + die() * 0.16), TIP * (0.56 + die() * 0.14)]
		};
	});
}

/** A part of a ring, flat on the ground. */
function strip(angles: readonly [number, number], [a, b]: readonly [number, number], y: number): Vec3[] {
	const pieces = Math.max(1, Math.ceil((angles[1] - angles[0]) / 0.16));
	const way = Array.from({ length: pieces + 1 }, (_, i) => mix(...angles, i / pieces));
	return [...way.map((angle) => on(angle, b, y)), ...way.reverse().map((angle) => on(angle, a, y))];
}

export class Ground {
	readonly #p: Paper;
	readonly #plan: Plan;
	readonly #edges: readonly Edge[];
	readonly #slabs: readonly Slab[];

	constructor(p: Paper, plan: Plan) {
		this.#p = p;
		this.#plan = plan;
		this.#edges = edgesOf(`isle ${plan.tale.tone}`);
		this.#slabs = pavingOf(plan.tale);
	}
	draw(pose: Pose): void {
		this.#isle(-pose.pos * this.#plan.tale.step);
		this.#plot();
		if (this.#plan.tale.last === 0) return;
		this.#p.thing(LAYER.isle + 1, () => {
			this.#way(pose.pos);
		});
		this.#ring();
		this.#marks(pose.pos);
	}
	#isle(turn: number): void {
		const p = this.#p;
		const { c } = p;
		const rings = this.#edges.map(({ angle, top, middle, low }, i) => ({
			top: on(angle + turn, top),
			lip: on(angle + turn, top * 0.99, -0.26 - (i % 3 === 0 ? 0.24 : 0)),
			middle: on(angle + turn, ...middle),
			low: on(angle + turn, ...low)
		}));
		const sides = rings.flatMap((a, i) => {
			const b = rings[(i + 1) % SIDES];
			return b ? [{ a, b, i }] : [];
		});
		p.thing(LAYER.isle, () => {
			// behind the sides, so that no sky shows where one of them looks away
			p.face(
				rings.map(({ middle }) => middle),
				c.roof,
				{ both: true }
			);
			p.face(
				rings.map(({ lip }) => lip),
				c.roof,
				{ both: true }
			);
			for (const { a, b } of sides) p.face([a.low, b.low, b.middle, a.middle], c.roof, { both: true });
			for (const { a, b, i } of sides) {
				p.face([a.low, [0.2, TIP, 0], b.low], c.line);
				p.face([a.low, b.low, b.middle, a.middle], i % 3 ? c.roof : c.tone);
			}
			for (const { a, b, i } of sides) {
				p.face([a.middle, b.middle, b.lip, a.lip], i % 2 ? blend(c.tone, c.roof, 0.6) : c.tone);
				p.face([a.lip, b.lip, b.top, a.top], c.lit);
			}
			p.face(
				rings.map(({ top }) => top),
				c.ground
			);
			for (const at of PATCHES) {
				const a = at + turn;
				p.face([on(a, 4.5, 0.004), on(a + 0.3, R * 0.98, 0.004), on(a + 0.62, 4.55, 0.004)], c.wash, {
					alpha: 0.6,
					both: true
				});
			}
		});
	}
	#plot(): void {
		const p = this.#p;
		const { c } = p;
		p.thing(LAYER.plot, () => {
			const col = blend(c.wash, c.stone, 0.14);
			p.drum({ r: HUB + 0.03, from: 0, to: 0.13, sides: 40, col, top: blend(c.wash, c.stone, 0.05) });
			p.face(round(HUB - 0.1, 0.132, 40), blend(c.ground, c.wash, 0.14));
			p.face(round(2.7, 0.133, 13, 0.4, [0.2, -0.3]), c.ground, { alpha: 0.7 });
		});
	}
	#way(pos: number): void {
		const p = this.#p;
		const { c } = p;
		const { tale } = this.#plan;
		const { step, lead, now } = tale;
		const cols: Record<Slab['col'], Hex> = { stone: c.pale, sand: c.sand, out: c.line, peg: c.wash };
		const angle = (place: number): number => (place - pos) * step;
		const back = Math.max(-lead, pos - Math.PI / step);
		const ahead = Math.min(now, pos + Math.PI / step);
		const edge = [PATH[0] - 0.03, PATH[1] + 0.03] as const;
		if (ahead > back) p.face(strip([angle(back), angle(ahead)], edge, 0.04), blend(c.pale, c.lit, 0.7));
		for (const { from, to, across, col, much } of this.#slabs) {
			if (!shows(tale, (from + to) / 2, pos)) continue;
			const whole = col === 'out' || col === 'peg';
			const say = col === 'peg' ? { alpha: 0.8 } : {};
			p.face(strip([angle(from), angle(to)], across, 0.05), whole ? cols[col] : blend(c.wash, cols[col], much), say);
		}
	}
	/** Each date comes to rest in it. */
	#ring(): void {
		const p = this.#p;
		p.thing(p.see([0, 0, RING]).d - 0.5, () => {
			p.lines([round(0.475, FOOT, 28, 0, [0, RING])], p.c.gold, 0.066, { shut: true });
		});
	}
	#marks(pos: number): void {
		const p = this.#p;
		const { tale } = this.#plan;
		tale.signs.forEach((sign, place) => {
			if (!shows(tale, place, pos)) return;
			const angle = (place - pos) * tale.step;
			const at = on(angle, RING, 0.06);
			const size = grownBy(tale.stops.length, soft(clamp(1 - Math.abs(place - pos), 0, 1)));
			const wide = Math.max(0.42, Math.abs(Math.cos(angle)));
			const ahead = sign.ahead ? { alpha: 0.5 } : {};
			p.thing(
				p.see(at).d + 0.02,
				() => {
					const stone = sign.ahead ? p.c.wash : blend(p.c.wash, p.c.lit, 0.12);
					p.face(round(0.4, 0.09, 14, 0, [at[0], at[2]]), stone, sign.ahead ? { alpha: 0.7 } : {});
					const name = `${sign.shape} ${String(sign.count)} ${String(sign.took)}`;
					p.stamp(name, [at[0], 0.1, at[2]], size, (cut) => CUTS[sign.shape](cut, p.c, sign), { wide, ...ahead });
					if (place !== tale.now) return;
					const beside = on(angle + (0.4 * size) / RING, RING - 0.12, 0.08);
					p.stamp('lamp', beside, size * LAMP, (cut) => lampOf(cut, p.c));
				},
				{ 'data-place': place }
			);
		});
	}
}
