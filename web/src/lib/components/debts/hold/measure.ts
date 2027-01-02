/** The sizes of a held island (MA-505) that the 3D one and the drawn one share, so that a height is as true in one as in
 * the other. In the world's units. */
import { clamp, mix } from '../../through/sums.ts';
import type { Held } from './places.ts';

/** Where the rock begins, under the turf. */
export const ROOF = -0.34;
/** The plot what was bought stands on, over the turf. */
export const PLOT = 0.1;
/** How high the largest payment stands, and how far over the path. */
export const POST = 0.52;
export const POST_FOOT = 0.05;
/** A sign stands beside the post of its month, a little further round and out. */
export const SIGN = { turn: 0.2, r: 4.5 } as const;
/** Further off than this many months its sign belongs to another turn of the wheel. */
export const NEAR_BY = 6;
/** Where an empty place is cut, and how far round each is. */
export const SOCKET = 4.14;
export const SOCKET_AT = { payment: -1.14, rate: -0.46, ends: 0.66 } as const;
/** How high the one day is carved, and how far round. */
export const PLAQUE = { y: -1.62, turn: 0.24 } as const;
/** How far under the rock the chain falls as it lets go, and its links. */
export const CHAIN = { fall: 11, links: 9, pitch: 0.46 } as const;
/** Where the chain lies once it is off. */
export const COIL = [-1.15, 0.12, 2.5] as const;
/** The card, and how far over the ground its foot is. */
export const CARD = { w: 7.3, h: 4.6, r: 0.36, foot: 0.52 } as const;

export interface RockShape {
	depth: number;
	/** How wide its foot is, as a radius. */
	foot: number;
}
/** How wide the rock is at a height, as a radius. */
export function wideAt(y: number, { depth, foot }: RockShape): number {
	const down = clamp((ROOF - y) / depth, 0, 1);
	return mix(4.66, foot, Math.pow(down, 1.35)) + 0.12 * Math.sin(down * Math.PI);
}
/** The height of the line for what is left, 1 being all of it: dark under it, green over it. */
export const lineAt = (left: number, { depth }: RockShape, there = 1): number =>
	ROOF - depth * there * (1 - clamp(left, 0, 1));

/** What stands on the plot: a home with its key, a car on its drive, a paper, or the card. */
export type Scene = 'home' | 'car' | 'letter' | 'card';
/** Every kind of island: its rock, and how high what stands on it goes. */
export interface Build {
	scene: Scene;
	rock: RockShape;
	top: number;
	/** From how high it is looked at, where that is not the engine's own. */
	up?: number;
}

const SCENE: Record<Held['what'], Scene> = {
	mortgage: 'home',
	home_loan: 'home',
	home_loan_building: 'home',
	car_loan: 'car',
	personal_loan: 'letter',
	bnpl: 'letter',
	other_loan: 'letter',
	credit_card: 'card'
};
const TOP: Record<Scene, number> = { home: 4.72, car: 4.1, letter: 4.5, card: 5.2 };

export function buildFor(held: Held): Build {
	const scene = held.card ? 'card' : SCENE[held.what];
	const top = TOP[scene];
	if (scene === 'card') return { scene, top, rock: { depth: 2.2, foot: 3.1 } };
	// what nobody has measured is a smaller, rougher stone
	if (!held.left) return { scene, top, rock: { depth: 2.55, foot: 2.5 }, up: 0.27 };
	return { scene, top, rock: { depth: 2.9, foot: 3.1 } };
}

/** What is left at a pose, as the rock shows it: the true share, or the one every loan has while amounts are hidden. */
export function shareAt(held: Held, pose: { pos: number; free: number; hidden: number }): number | null {
	if (!held.left) return null;
	return pose.hidden > 0.5 ? held.same(pose.pos, pose.free) : held.left(pose.pos);
}
