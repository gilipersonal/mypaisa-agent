/** The empty places of a loan whose record does not say it all (MA-505): each is cut in the ground for what belongs in it,
 * a square one for the payment, a round one for the rate, two small ones for the gate at its end. A low light and a thing
 * of glass stand in it; picked, it fills. */
import type * as THREE from 'three';
import type { Bench } from '#lib/pictures/bench.ts';
import { PI, TAU } from '#lib/world/shapes.ts';
import type { Builder, Stuff } from '#lib/world/types.ts';
import { mix, soft } from '../../through/sums.ts';
import type { Pose } from '../../through/types.ts';
import { placeIn, wedge, type Hues, type Wardrobe } from './kit.ts';
import { SOCKET, SOCKET_AT } from './measure.ts';
import type { Gap } from './places.ts';

interface Hole {
	x: number;
	w: number;
	d: number;
}
const HOLES: Record<Gap, readonly Hole[]> = {
	payment: [{ x: 0, w: 0.78, d: 0.58 }],
	rate: [{ x: 0, w: 0.74, d: 0.74 }],
	ends: [
		{ x: -0.4, w: 0.34, d: 0.38 },
		{ x: 0.4, w: 0.34, d: 0.38 }
	]
};

function rims(s: Stuff, c: Hues, gap: Gap): Builder {
	const heap = s.build();
	const p = placeIn(s, heap);
	const rim = { col: c.wash.clone().lerp(c.stone, 0.2), top: c.wash };
	if (gap === 'rate') {
		p.drum(0.48, 0.48, 0.06, { col: c.ink, sides: 16 });
		for (let k = 0; k < 12; k++)
			heap.add(wedge(s, [0.44, 0.6], [((k + 0.05) / 12) * TAU, ((k + 0.95) / 12) * TAU], 0.15), rim);
		return heap;
	}
	for (const hole of HOLES[gap]) {
		const [w, d] = [hole.w + 0.07, hole.d + 0.07];
		for (const side of [-1, 1]) {
			p.box(0.11, 0.15, d + 0.22, { at: [hole.x + (side * w) / 2, 0, 0], ...rim });
			p.box(w, 0.15, 0.11, { at: [hole.x, 0, (side * d) / 2], ...rim });
		}
		p.box(w, 0.06, d, { at: [hole.x, 0, 0], col: c.ink });
	}
	return heap;
}

/** What would stand there. */
const GHOST: Record<Gap, (p: Bench, s: Stuff, c: Hues) => void> = {
	payment(p, s, { green }) {
		p.box(0.56, 0.52, 0.42, { at: [0, 0.1, 0], col: green.lit, top: green.pale, clear: true }).box(0.56, 0.38, 0.42, {
			at: [0, 0.63, 0],
			col: s.paint('gold', 'lit'),
			top: s.paint('gold', 'pale'),
			clear: true
		});
	},
	rate(p, _, c) {
		p.drum(0.08, 0.06, 0.62, { at: [0, 0.08, 0], col: c.lit, sides: 7, clear: true })
			.disc(0.46, 0.1, { at: [0, 1.06, 0], col: c.pale, sides: 18, clear: true })
			.disc(0.39, 0.13, { at: [0, 1.06, 0], col: c.wash, sides: 18, clear: true })
			.bar([-0.17, 0.85, 0.09], [0.17, 1.27, 0.09], 0.075, { col: c.tile, clear: true });
		for (const side of [-1, 1])
			p.disc(0.09, 0.06, { at: [side * 0.15, 1.06 - side * 0.13, 0.08], col: c.tile, sides: 10, clear: true });
	},
	ends(p, s, c) {
		for (const x of [-0.4, 0.4])
			p.box(0.19, 1, 0.19, { at: [x, 0.08, 0], col: c.pale, clear: true })
				.box(0.27, 0.07, 0.27, { at: [x, 1.08, 0], col: c.lit, clear: true })
				.ball(0.1, { at: [x, 1.24, 0], fine: 0, col: s.paint('gold', 'lit'), clear: true });
		for (const y of [0.28, 0.52, 0.76]) p.box(0.62, 0.07, 0.07, { at: [0, y, 0], col: c.wash, clear: true });
	}
};

/** A beam that fades on its way up. */
function beamOf(s: Stuff, hole: Hole, round: boolean, gold: THREE.Color): THREE.BufferGeometry {
	const { T } = s;
	const beam = round
		? new T.CylinderGeometry(hole.w * 0.72, hole.w / 2, 1.5, 20, 1, true)
		: new T.CylinderGeometry(hole.w * 0.98, hole.w * 0.68, 1.5, 4, 1, true)
				.rotateY(PI / 4)
				.scale(1, 1, hole.d / hole.w);
	const corners = beam.getAttribute('position');
	const colours: number[] = [];
	for (let i = 0; i < corners.count; i++) colours.push(gold.r, gold.g, gold.b, corners.getY(i) > 0 ? 0 : 0.95);
	beam.setAttribute('color', new T.Float32BufferAttribute(colours, 4));
	return beam.translate(0, 0.75, 0);
}

function socket(s: Stuff, c: Hues, w: Wardrobe, gap: Gap): { node: THREE.Group; move: (pose: Pose) => void } {
	const { T } = s;
	const node = new T.Group();
	const turn = SOCKET_AT[gap];
	node.position.set(Math.sin(turn) * SOCKET, 0, Math.cos(turn) * SOCKET);
	node.rotation.y = turn;
	node.add(w.dress(rims(s, c, gap).done(gap), gap));

	const gold = s.paint('gold', s.night ? 'pale' : 'lit');
	const pool = new T.MeshBasicMaterial({ color: gold, transparent: true });
	const light = new T.MeshBasicMaterial({
		vertexColors: true,
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide,
		blending: s.night ? T.AdditiveBlending : T.NormalBlending
	});
	const beams = HOLES[gap].map((hole) => {
		const round = gap === 'rate';
		const flat = new T.Mesh(round ? new T.CircleGeometry(hole.w / 2, 20) : new T.PlaneGeometry(hole.w, hole.d), pool);
		flat.rotation.x = -PI / 2;
		flat.position.set(hole.x, 0.075, 0);
		const beam = new T.Mesh(beamOf(s, hole, round, gold), light);
		beam.position.set(hole.x, 0.08, 0);
		flat.userData.part = beam.userData.part = gap;
		node.add(flat, beam);
		return beam;
	});

	const heap = s.build();
	GHOST[gap](placeIn(s, heap), s, c);
	const ghost = w.dress(heap.done('ghost'), gap);
	const glass = (s.skins[2] ?? pool).clone();
	ghost.traverse((one) => {
		if (!(one instanceof T.Mesh)) return;
		one.castShadow = false;
		one.renderOrder = 3;
		one.material = glass;
	});
	node.add(ghost);
	return {
		node,
		move(pose) {
			const lit = Math.max(0, pose.lit(gap));
			pool.opacity = mix(0.62, 1, lit);
			light.opacity = mix(0.3, 0.7, lit) * (s.night ? 0.8 : 1);
			for (const beam of beams) beam.scale.y = mix(0.62, 1, lit);
			glass.opacity = mix(0.5, 0.9, lit);
			ghost.scale.setScalar(mix(0.86, 1.06, soft(lit)));
		}
	};
}

export function sockets(
	s: Stuff,
	c: Hues,
	w: Wardrobe,
	gaps: readonly Gap[]
): { node: THREE.Group; move: (pose: Pose) => void } {
	const node = new s.T.Group();
	const all = gaps.map((gap) => socket(s, c, w, gap));
	node.add(...all.map((one) => one.node));
	return {
		node,
		move(pose) {
			for (const one of all) one.move(pose);
		}
	};
}
