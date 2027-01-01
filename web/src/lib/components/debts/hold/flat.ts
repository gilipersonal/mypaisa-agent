/** The held island without 3D (MA-505): the same rock, wheel, chain and things, from the same numbers through the same
 * camera, laid one over the other from the back to the front. */
import type { Shape } from '#lib/world/flat/pen.ts';
import type { FlatBody } from '../../through/types.ts';
import { frameOf, paintsOf } from './flat-pen.ts';
import { flatGround, flatRock } from './flat-rock.ts';
import { flatStand } from './flat-stand.ts';
import { flatChain, flatCoil, flatRing, flatSockets, flatWheel } from './flat-wheel.ts';
import type { Model } from './look.ts';

export function flatOf(m: Model, night: boolean): FlatBody {
	const c = paintsOf(m.tone, night);
	const chain = flatChain(c, m);
	const rock = flatRock(c, m, night);
	const ground = flatGround(c, m);
	const wheel = flatWheel(c, m);
	const stand = flatStand(c, m, night);
	const coil = flatCoil(c, m);
	const ring = flatRing(c, m);
	const sockets = flatSockets(c, m);
	return {
		draw(pose, put) {
			const f = frameOf(pose, put, m.held.dial.step);
			const rim = m.held.wheel || m.held.signs.length ? wheel(f) : [];
			const some = (near: (z: number) => boolean): Shape[] =>
				rim.filter((one) => near(one.near)).flatMap((one) => one.shapes);
			return [
				...chain(f),
				...rock(f),
				...ground(f),
				...some((z) => z < 0),
				...stand(f),
				...coil(f),
				...some((z) => z >= 0),
				...ring(f),
				...sockets(f)
			];
		}
	};
}
