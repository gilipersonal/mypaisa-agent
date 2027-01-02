/** The raft the credit card stands on (MA-496): a sail of a card, tied to its post, with no land under it. */
import type * as THREE from 'three';
import type { Bench } from '#lib/pictures/bench.ts';
import type { Paints } from '#lib/pictures/paints.ts';
import { card } from '#lib/pictures/solid/debts-card.ts';
import { RAFT } from './debt-plots.ts';
import { PI } from './shapes.ts';
import type { Stuff } from './types.ts';

const SIDES = [-1, 1] as const;
interface Wood {
	wood: THREE.Color;
	wet: THREE.Color;
}
function deck(p: Bench, c: Paints, { s, die }: { s: Stuff; die: () => number }, { wood, wet }: Wood): void {
	const log = (r: number, long: number) => new s.T.CylinderGeometry(r, r, long, 8).rotateZ(PI / 2);
	RAFT.logs.forEach((z, i) => {
		const half = 2.55 + (die() - 0.5) * 0.4;
		const top = wood.clone().lerp(c.white, i % 2 ? 0.08 : 0.22);
		p.add(log(0.27, half * 2), { at: [(die() - 0.5) * 0.12, -0.27, z], col: wet, top });
		for (const side of SIDES) p.add(log(0.19, 0.03), { at: [side * (half + 0.03), -0.27, z], col: c.wall });
	});
	for (const x of RAFT.beams) {
		p.box(0.3, 0.13, 3.3, { at: [x, -0.02, 0], col: wood });
		for (const z of [-1.04, -0.52, 0, 0.52, 1.04]) p.box(0.36, 0.05, 0.12, { at: [x, 0.1, z], col: c.white });
	}
}
/** The post with its lantern, and the rope that holds the card to it. */
function post(p: Bench, c: Paints, { wood, wet }: Wood): void {
	const mast = p
		.sub([-2.28, -0.55, 0.72], [0.03, 0, 0.05])
		.drum(0.2, 0.18, 2.3, { col: wet, top: wood })
		.drum(0.15, 0.15, 0.26, { at: [0, 2.3, 0], col: c.gold.clone().lerp(c.white, 0.3), glow: true })
		.drum(0.27, 0.06, 0.2, { at: [0, 2.56, 0], col: c.coral });
	for (const y of [1.62, 1.74, 1.86]) mast.ring(0.2, 0.055, { at: [0, y, 0], turn: [PI / 2, 0, 0], col: c.white });
	RAFT.rope.slice(1).forEach((to, i) => {
		p.bar(RAFT.rope[i] ?? to, to, 0.07, { col: c.white });
	});
}

export function raft(p: Bench, c: Paints, o: { s: Stuff; die: () => number }): void {
	const { s } = o;
	const wood = s.night ? c.wall.clone().lerp(s.paint('c4'), 0.5) : s.paint('sand').lerp(s.paint('c4'), 0.36);
	const woods = { wood, wet: wood.clone().lerp(c.ink, s.night ? 0.25 : 0.35) };
	deck(p, c, o, woods);
	card(p.sub(...RAFT.card), c, o);
	for (const x of RAFT.feet) {
		p.box(0.3, 0.34, 0.6, { at: [x, 0.05, 0], col: wood });
		p.bar([x, 0.1, -0.95], [x, 1.5, -0.4], 0.1, { col: woods.wet });
	}
	post(p, c, woods);
}
