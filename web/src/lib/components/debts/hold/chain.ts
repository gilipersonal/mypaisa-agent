/** The chain a loan hangs on (MA-505): it goes down to whoever lent the money and carries no figure. On the last day it
 * lets go and falls, and lies on the grass from then on. */
import type * as THREE from 'three';
import { chain as links } from '#lib/world/land.ts';
import { PI } from '#lib/world/shapes.ts';
import type { Stuff } from '#lib/world/types.ts';
import type { Pose } from '../../through/types.ts';
import { coiled, coilLink, fallen, LINKS } from './falls.ts';
import type { Hues, Wardrobe } from './kit.ts';
import { CHAIN, COIL, ROOF, type RockShape } from './measure.ts';

export function chain(
	s: Stuff,
	c: Hues,
	w: Wardrobe,
	rock: RockShape
): { node: THREE.Group; move: (pose: Pose) => void } {
	const { T } = s;
	const node = new T.Group();
	const foot = ROOF - rock.depth;
	const clasp = s
		.build()
		.add(new T.CylinderGeometry(rock.foot * 0.5, rock.foot * 0.42, 0.16, 14), { at: [0, -0.06, 0], col: c.iron })
		.add(new T.TorusGeometry(0.24, 0.075, 6, 14), { at: [0, -0.34, 0], col: c.iron, soft: true });
	const hung = links(s, { links: CHAIN.links, pitch: CHAIN.pitch }).node;
	hung.position.y = -0.5;
	node.add(w.dress(clasp.done('clasp'), 'chain'), w.dress(hung, 'chain'));
	return {
		node,
		move({ free }) {
			const e = fallen(free);
			node.visible = e < 0.99;
			node.position.y = foot - e * e * CHAIN.fall;
			node.rotation.z = e * 0.3;
		}
	};
}

export function coil(s: Stuff, c: Hues, w: Wardrobe): { node: THREE.Group; move: (pose: Pose) => void } {
	const { T } = s;
	const heap = s.build();
	const link = new T.TorusGeometry(0.13, 0.045, 5, 9).scale(1.55, 1, 1);
	for (let i = 0; i < LINKS; i++) {
		const { at, turn } = coilLink(i);
		heap.add(link, { at, turn: [i % 2 ? PI / 2 : 0.5, turn, 0], col: c.iron, soft: true });
	}
	const node = w.dress(heap.done('coil'), 'coil');
	return {
		node,
		move({ free }) {
			const e = coiled(free);
			node.visible = e > 0.01;
			node.scale.setScalar(Math.max(0.01, e * 1.25));
			node.position.set(COIL[0], COIL[1] + (1 - e) * 1.2, COIL[2]);
		}
	};
}
