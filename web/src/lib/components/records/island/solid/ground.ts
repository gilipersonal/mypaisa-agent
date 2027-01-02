/** What turns under a record and what it turns round (MA-501): the island, the plot that keeps still, the path of its
 * dates, a mark at each, and the gold ring where a date comes to rest. */
import type * as THREE from 'three';
import type { Bench } from '#lib/pictures/bench.ts';
import { isle } from '#lib/world/land.ts';
import { close, sew, solidOf, TAU, type Corner, type Triangle } from '#lib/world/shapes.ts';
import { HUB, R, RING } from '../../../through/size.ts';
import { clamp, mix, soft } from '../../../through/sums.ts';
import type { Pose } from '../../../through/types.ts';
import { pavingOf, type Slab } from '../path.ts';
import { FOOT, SINK } from '../plan.ts';
import { grownBy, LAMP } from '../signs.ts';
import { shows } from '../tale.ts';
import { wedge, type Colours, type Yard } from './kit.ts';
import { lamp, MARKS } from './marks.ts';

export function island({ s, plan, wardrobe, ground }: Yard): void {
	const { node } = isle(s, { tone: plan.tale.tone, r: R });
	node.scale.y = SINK;
	wardrobe.wear({ role: 'rest' })(node);
	ground.add(node);
}

/** Every triangle with its face up. */
const upward = ([a, b, c]: Triangle): Triangle =>
	(b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0 ? [a, c, b] : [a, b, c];

/** A low round table of turf with a kerb: what stands on it does not turn. */
export function plot(yard: Yard): void {
	const { s, c } = yard;
	const die = s.dice('plot');
	const ring = (count: number, r: number, loose: number): Corner[] =>
		Array.from({ length: count }, (_, i): Corner => {
			const a = ((i + die() * loose) / count) * TAU;
			return [Math.sin(a) * r, FOOT, Math.cos(a) * r];
		});
	const [edge, half, heart] = [ring(30, HUB - 0.06, 0), ring(15, 2.6, 0.5), ring(8, 1.4, 0.5)];
	const turf = [...sew(edge, half), ...sew(half, heart), ...close(heart, [0, FOOT, 0])].map(upward);
	yard.build(yard.still, { role: 'rest' }, (p) => {
		for (let k = 0; k < 3; k++) {
			const own = turf.filter((_, i) => (i * 7 + (i >> 2)) % 3 === k);
			const col = c.ground.clone().lerp(k === 1 ? c.lit : c.wash, k === 0 ? 0 : 0.14);
			p.add(solidOf(s.T, own), { col, rough: 0.012 });
		}
		const stones = 54;
		for (let i = 0; i < stones; i++) {
			const angles = [((i + 0.04) / stones) * TAU, ((i + 0.96) / stones) * TAU] as const;
			p.add(wedge(s, [HUB - 0.09, HUB + 0.05], angles, 0.13 + (i % 3) * 0.008), {
				col: c.wash.clone().lerp(c.stone, (i % 4) * 0.09),
				rough: 0.02
			});
		}
	});
}

/** Each date comes to rest in it. */
export function ring(yard: Yard): THREE.Group {
	const fixed = new yard.s.T.Group();
	yard.build(fixed, { role: 'rest' }, (p) => {
		const torus = new yard.s.T.TorusGeometry(0.475, 0.034, 5, 28).rotateX(Math.PI / 2);
		p.add(torus, { at: [0, FOOT, RING], col: yard.c.gold });
	});
	return fixed;
}

/** A colour of something still to come. */
function paled(c: Colours): Colours {
	return Object.fromEntries(Object.entries(c).map(([name, col]) => [name, col.clone().lerp(c.wash, 0.72)])) as Colours;
}

interface Part {
	node: THREE.Object3D;
	place: number;
}

/** The dates: a path of stones up to today, pegs after it, and a mark at each. */
export class Rim {
	readonly #yard: Yard;
	readonly #path: Part[];
	readonly #marks: (Part & { body: THREE.Group })[] = [];

	constructor(yard: Yard) {
		this.#yard = yard;
		this.#path = this.#lay(pavingOf(yard.plan.tale));
		const coming = paled(yard.c);
		const { signs } = yard.plan.tale;
		signs.forEach((sign, place) => {
			const colours = sign.ahead ? coming : yard.c;
			const angle = place * yard.plan.tale.step;
			const node = yard.group(yard.ground, [Math.sin(angle) * RING, 0.05, Math.cos(angle) * RING], angle);
			node.userData.place = place;
			const into = { role: 'rest', clear: sign.ahead } as const;
			yard.build(node, into, (p) => {
				p.drum(0.4, 0.37, 0.05, { col: colours.wash.clone().lerp(colours.lit, sign.ahead ? 0 : 0.1), sides: 14 });
			});
			const body = yard.group(node, [0, 0.05, 0]);
			yard.build(body, into, (p) => {
				MARKS[sign.shape](p, colours, sign);
			});
			if (place === yard.plan.tale.now)
				yard.build(body, { role: 'rest' }, (p) => {
					lamp(p.sub([0.4, -0.03, -0.12], 0, LAMP), yard.c);
				});
			this.#marks.push({ node, body, place });
		});
	}
	/** One node for each place, so that a long path is only drawn where it is round the front. */
	#lay(slabs: readonly Slab[]): Part[] {
		const { s, c, ground, plan } = this.#yard;
		const { step } = plan.tale;
		const cols = { stone: c.pale, sand: c.sand, out: c.line, peg: c.wash };
		const pour = (p: Bench, slab: Slab): void => {
			const angles = [slab.from * step, slab.to * step] as const;
			const col =
				slab.col === 'out' || slab.col === 'peg' ? cols[slab.col] : c.wash.clone().lerp(cols[slab.col], slab.much);
			p.add(wedge(s, slab.across, angles, slab.high), { col, clear: slab.col === 'peg' });
		};
		const byPlace = new Map<number, Slab[]>();
		for (const slab of slabs) {
			const place = Math.floor((slab.from + slab.to) / 2) + 0.5;
			byPlace.set(place, [...(byPlace.get(place) ?? []), slab]);
		}
		return [...byPlace].map(([place, own]) => ({
			place,
			node: this.#yard.build(ground, { role: 'rest' }, (p) => {
				for (const slab of own) pour(p, slab);
			})
		}));
	}
	move(pose: Pose): void {
		const { tale } = this.#yard.plan;
		for (const { node, place } of this.#path) node.visible = shows(tale, place, pose.pos);
		for (const { node, body, place } of this.#marks) {
			node.visible = shows(tale, place, pose.pos);
			const near = soft(clamp(1 - Math.abs(place - pose.pos), 0, 1));
			body.scale.setScalar(grownBy(tale.stops.length, near));
			node.position.y = mix(0.05, 0.1, near);
		}
	}
}
