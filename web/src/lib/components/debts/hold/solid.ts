/** The held island in 3D (MA-505): the rock, the wheel and what was bought, put into the engine's groups. */
import type { Stuff } from '#lib/world/types.ts';
import type { Pose, SolidBody } from '../../through/types.ts';
import { chain, coil } from './chain.ts';
import { huesOf, Wardrobe } from './kit.ts';
import type { Model } from './look.ts';
import { measured, rough, turf } from './rock.ts';
import { sockets } from './sockets.ts';
import { stand } from './stand.ts';
import { signs, wheel } from './wheel.ts';

/** What hangs in no group of its own is moved with the rest. */
type Mover = (pose: Pose) => void;

export function solidOf(s: Stuff, m: Model): SolidBody {
	const { T } = s;
	const { held, build } = m;
	const c = huesOf(s, m.tone);
	const w = new Wardrobe(s);
	const [still, ground, fixed] = [new T.Group(), new T.Group(), new T.Group()];
	const movers: Mover[] = [];
	const put = (into: typeof still, one: { node: typeof still; move: Mover }): void => {
		into.add(one.node);
		movers.push(one.move);
	};

	const top = turf(s, c, held.what);
	ground.add(w.dress(top.turf, 'own'));
	still.add(w.dress(top.plot, 'thing'));
	const { rock } = build;
	if (held.left) put(ground, measured(s, c, w, { rock, tone: m.rock, held }));
	else ground.add(rough(s, c, w, { rock, tone: m.rock, day: held.day }));
	if (held.wheel) {
		const round = wheel(s, c, w, held);
		put(ground, round);
		fixed.add(round.ring);
	}
	if (held.signs.length) put(ground, signs(s, c, w, held));
	// where the ground stays at its one day the empty places turn with it by hand; else they wait in front
	if (held.gaps.length) put(held.dial.whole ? ground : fixed, sockets(s, c, w, held.gaps));
	if (held.chained) put(fixed, chain(s, c, w, rock));
	if (held.coil) put(still, coil(s, c, w));
	const thing = stand({ s, c, w, m });
	put(still, thing);

	return {
		still,
		ground,
		fixed,
		move(pose) {
			for (const move of movers) move(pose);
			w.light(pose);
		},
		free() {
			thing.free?.();
			w.free();
		}
	};
}
