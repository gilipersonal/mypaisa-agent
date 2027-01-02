/** The parts of a held island, and where each is (MA-505): what the camera goes near to, and where a label's line ends. Pure. */
import { clamp, mix } from '../../through/sums.ts';
import { liftOf, RING } from '../../through/size.ts';
import type { Anchor, Pose, Vec3 } from '../../through/types.ts';
import { coiled, fallen } from './falls.ts';
import type { Model } from './look.ts';
import { COIL, lineAt, PLAQUE, ROOF, shareAt, SOCKET, SOCKET_AT, wideAt } from './measure.ts';
import { HOLD_PARTS, type HoldPart } from './parts.ts';
import type { Gap } from './places.ts';

/** How far round to the right a label for the rock points. */
const SIDE = 1.05;

export const isPart = (word: unknown): word is HoldPart => HOLD_PARTS.some((part) => part === word);

/** Where a part is at a pose; null where there is none of it, so that nothing points at it. */
export function anchorOf({ held, build }: Model, part: HoldPart, pose: Pose): Anchor | null {
	const { rock } = build;
	const up = liftOf(pose.free);
	const foot = ROOF - rock.depth;
	const share = shareAt(held, pose) ?? 1;
	const there = pose.hidden > 0.5 ? 1 : held.there;
	const line = lineAt(share, rock, there);
	const low = ROOF - rock.depth * there;
	const on = (y: number, turn = 0): Vec3 => {
		const r = wideAt(y, rock);
		return [Math.sin(turn) * r, y + up, Math.cos(turn) * r];
	};
	const band = (from: number, to: number, r: number, high: number): Anchor => ({
		at: on(mix(from, to, 0.5)),
		tip: on(mix(from, to, 0.5), SIDE),
		r,
		up: high
	});
	const gap = (id: Gap): Anchor | null => {
		if (!held.gaps.includes(id)) return null;
		const own = SOCKET_AT[id];
		const turned = held.dial.whole ? own - pose.pos * held.dial.step : own;
		return {
			at: [Math.sin(own) * 4, 0.42, Math.cos(own) * 4],
			tip: [Math.sin(turned) * SOCKET, 0.12, Math.cos(turned) * SOCKET],
			r: 1.62,
			up: 0.34,
			yaw: own * 0.9,
			front: Math.cos(turned) > 0.2
		};
	};
	switch (part) {
		case 'owed':
			return share > 0 ? band(line, low, 3.3, 0.1) : null;
		case 'own':
			return share < 1 ? band(ROOF, line, 3.1, 0.16) : null;
		case 'undrawn':
			return there < 1 && pose.free < 0.5 ? band(low, foot, 3.1, 0.1) : null;
		case 'pay':
			// a payment always stands at the front of the wheel, so the camera keeps its place while the wheel turns to one
			return held.wheel ? { at: [0, 0.34 + up, RING], tip: [0, 0.9 + up, RING], r: 1.3, up: 0.3 } : null;
		case 'ring':
			return held.wheel ? { at: [0, 0.3 + up, RING], tip: [-4.5, 0.35 + up, 1.1], r: 2 } : null;
		case 'thing':
			return { at: [0, build.top * 0.44 + up, 0], tip: [0, build.top + up, 0], r: 3.4, up: 0.2 };
		case 'turn':
			return held.dial.whole ? { at: [0, 1 + up, 0], tip: [-4.2, -0.75 + up, 1.2], r: 3 } : null;
		case 'key':
			return build.scene === 'home' ? { at: [2.8, 1.6 + up, 0.95], tip: [3, 1.4 + up, 1.1], r: 1.9, up: 0.18 } : null;
		case 'coil':
			return held.coil && coiled(pose.free) > 0.5
				? { at: [-1, 0.3 + up, 2.75], tip: [COIL[0] - 0.6, 0.3 + up, 2.85], r: 2 }
				: null;
		case 'chain':
			return held.chained && fallen(pose.free) < 0.5
				? { at: [0, foot - 0.5, 0], tip: [0.3, foot - 0.42, 0], r: 2.4, up: 0.05 }
				: null;
		case 'date': {
			if (!held.day) return null;
			const turn = PLAQUE.turn - clamp(pose.pos, -1, 1) * held.dial.step;
			return { at: on(PLAQUE.y, PLAQUE.turn), tip: on(PLAQUE.y, turn + 0.2), r: 2.3, up: 0.08, yaw: PLAQUE.turn };
		}
		case 'payment':
		case 'rate':
		case 'ends':
			return gap(part);
	}
}
