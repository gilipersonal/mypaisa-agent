/** A record's own island in 3D (MA-501): what it stands on, the thing itself, its pole or its coins, and how they move
 * with the dates. */
import type * as THREE from 'three';
import type { Bench } from '#lib/pictures/bench.ts';
import { TAU } from '#lib/world/shapes.ts';
import type { Stuff } from '#lib/world/types.ts';
import { mix } from '../../../through/sums.ts';
import type { Pose, SolidBody } from '../../../through/types.ts';
import { Lamps } from '../keys.ts';
import { COIN, falling, type Plan } from '../plan.ts';
import { island, plot, Rim, ring } from './ground.ts';
import { Standing, Yard } from './kit.ts';
import { sceneOf } from './scenes.ts';

type Move = (pose: Pose) => void;

/** The thing's own picture, and a cord of gold round it where the line is. */
function thing(yard: Yard): Move {
	const { plan, c } = yard;
	const place = yard.group(yard.still, [...plan.at], plan.yaw);
	const copies = [new Standing(yard, place), new Standing(yard, place)] as const;
	const walls = plan.tale.family === 'home' && ['house', 'villa', 'flat'].includes(plan.tale.what);
	const cord = walls
		? yard.build(place, { role: 'rest' }, (p) => {
				const [x, z0, z1] = [plan.measure.w / 2 + 0.02, -0.72, 0.78];
				const corners = [
					[-x, z1],
					[x, z1],
					[x, z0],
					[-x, z0]
				] as const;
				corners.forEach(([ax, az], i) => {
					const [bx, bz] = corners[(i + 1) % 4] ?? corners[0];
					p.bar([ax, 0, az], [bx, 0, bz], 0.026, { col: c.gold, glow: true, sides: 6 });
					p.ball(0.022, { at: [ax, 0, az], col: c.gold, glow: true });
				});
			})
		: null;
	return (pose) => {
		const shown = plan.copies(pose);
		place.scale.setScalar(plan.scale(pose));
		copies.forEach((copy, i) => {
			copy.show(shown[i], plan.at[1]);
		});
		if (!cord) return;
		const line = plan.line(pose);
		cord.visible = line > 0;
		cord.position.y = plan.measure.h * line;
	};
}

/** As high as the thing: plain wood with a notch for each date on record, and a sleeve for each side of the gold line. */
function pole(yard: Yard): Move {
	const { plan, c } = yard;
	if (!plan.pole) return () => undefined;
	const stand = yard.group(yard.still, [...plan.pole]);
	const pension = plan.tale.family === 'pension';
	const made = (role: 'whole' | 'own' | 'owed' | 'in' | 'grew', draw: (p: Bench) => void) =>
		yard.build(stand, { role }, draw);
	made('whole', (p) => {
		p.drum(0.3, 0.26, 0.1, { col: c.stone, sides: 12 });
	});
	const stem = made('whole', (p) => {
		p.drum(0.055, 0.055, 1, { col: c.wall });
	});
	const stripes = 14;
	const under = made(pension ? 'in' : 'owed', (p) => {
		for (let i = 0; i < stripes; i++)
			p.drum(0.115, 0.115, 1 / stripes, {
				at: [0, i / stripes, 0],
				col: i % 2 ? c.wash : pension ? c.lit : c.line,
				sides: 10
			});
	});
	const over = made(pension ? 'grew' : 'own', (p) => {
		p.drum(0.115, 0.115, 1, { col: pension ? yard.s.paint('c3') : c.tone, sides: 10 });
	});
	const cap = made('whole', (p) => {
		p.drum(0.16, 0.16, 0.05, { col: c.gold, sides: 12, glow: true });
		p.ball(0.1, { at: [0, 0.11, 0], col: c.gold, glow: true });
	});
	const line = made('whole', (p) => {
		p.drum(0.17, 0.17, 0.06, { at: [0, -0.03, 0], col: c.gold, sides: 12, glow: true });
	});
	const notches = plan.notches.map((y) => ({
		y,
		node: made('whole', (p) => {
			p.box(0.3, 0.05, 0.05, { at: [-0.19, y - 0.025, 0.02], col: c.ink });
		})
	}));
	return (pose) => {
		const [high, part] = [plan.high(pose), plan.line(pose)];
		const level = high * part;
		stem.scale.y = high;
		cap.position.y = high;
		for (const { y, node } of notches) node.visible = plan.notched(pose, y);
		under.visible = over.visible = line.visible = part > 0;
		if (part <= 0) return;
		line.position.y = over.position.y = level;
		under.scale.y = level;
		over.scale.y = Math.max(0.001, high - level);
	};
}

/** The sign of the money it is in, lying on top. */
const RUPEE = [
	[
		[-0.5, -0.78],
		[0.5, -0.78]
	],
	[
		[-0.5, -0.4],
		[0.5, -0.4]
	],
	[
		[-0.3, -0.78],
		[0.06, -0.72],
		[0.22, -0.4],
		[0.06, -0.08],
		[-0.45, 0]
	],
	[
		[-0.4, 0.02],
		[0.3, 0.8]
	]
] as const;
const POUND = [
	[
		[0.38, -0.55],
		[0.16, -0.76],
		[-0.12, -0.7],
		[-0.24, -0.44],
		[-0.14, 0.1],
		[-0.2, 0.5],
		[-0.42, 0.72]
	],
	[
		[-0.42, 0.72],
		[0.44, 0.72]
	],
	[
		[-0.42, 0.02],
		[0.22, 0.02]
	]
] as const;
function money(p: Bench, lines: readonly (readonly (readonly [number, number])[])[], col: THREE.Color): void {
	for (const line of lines)
		line.slice(1).forEach(([x, z], i) => {
			const [ax, az] = line[i] ?? [x, z];
			const long = Math.hypot(x - ax, z - az) + 0.07;
			const turn = -Math.atan2(z - az, x - ax);
			p.box(long, 0.03, 0.17, { at: [(ax + x) / 2, 0, (az + z) / 2], turn: [0, turn, 0], col });
		});
}

interface Coins {
	yard: Yard;
	heap: THREE.Group;
	sides: number;
}
/** One coin, one unit thick, to be pressed as thin as its amount. */
function coin({ yard, sides }: Coins, p: Bench, thick: number, col: THREE.Color, edge: THREE.Color): void {
	const { T } = yard.s;
	const e = Math.min(0.03, thick * 0.28) / thick;
	const outline = [
		[0.001, 0],
		[COIN - 0.03, 0],
		[COIN, e],
		[COIN, 1 - e],
		[COIN - 0.03, 1],
		[0.001, 1]
	] as const;
	const points = outline.map(([x, y]) => new T.Vector2(x, y));
	p.add(new T.LatheGeometry(points, sides), { col: edge, top: col });
}
/** The outline of a coin still to come. */
function ghost({ yard }: Coins, p: Bench): void {
	const { T, night } = yard.s;
	const ring = new T.TorusGeometry(COIN + 0.015, 0.011, 4, 24).rotateX(Math.PI / 2);
	p.add(ring, { col: night ? yard.c.gold : yard.c.roof });
}

const PUT_IN = 10;
/** What was put in, as ten pale coins; then one for each time interest came, as thick as its share of the whole. */
function coins(yard: Yard): Move {
	const { plan, c, s } = yard;
	const own = plan.heap;
	if (!own) return () => undefined;
	const many = own.comes.length > 24;
	const heap = yard.group(yard.still, [plan.heapAt[0], 0, plan.heapAt[2]]);
	const o: Coins = { yard, heap, sides: many ? 16 : 30 };
	const die = s.dice('coins');
	const [put = 1, ...thick] = plan.thick;
	const pale = c.pale.clone().lerp(c.wash, 0.35);
	const rim = c.lit.clone().lerp(c.tone, 0.2);
	const base = own.true
		? yard.build(heap, { role: 'in' }, (p) => {
				for (let i = 0; i < PUT_IN; i++) {
					const at = [(die() - 0.5) * 0.05, i / PUT_IN, (die() - 0.5) * 0.05] as const;
					coin(
						o,
						p.sub(at, die() * TAU, [1, 0.985 / PUT_IN, 1]),
						put / PUT_IN,
						pale,
						i % 2 ? rim : rim.clone().lerp(pale, 0.3)
					);
				}
			})
		: null;
	const gold = c.gold.clone().lerp(s.paint('cream'), 0.16);
	const deep = c.gold.clone().lerp(s.paint('c4'), s.night ? 0.3 : 0.42);
	const pieces = own.comes.map((stop, i) => {
		const dressed = { role: 'grew', own: plan.tale.stops[stop]?.id ?? 'grew' } as const;
		const edge = i % 2 ? deep : deep.clone().lerp(gold, 0.45);
		const loose = (die() - 0.5) * 0.04;
		const node = yard.build(heap, dressed, (p) => {
			coin(o, p.sub([loose, 0, -loose]), thick[i] ?? 0.1, gold, edge);
		});
		const outline = yard.build(heap, { role: 'due', own: dressed.own }, (p) => {
			ghost(o, p);
		});
		return { node, outline };
	});
	const lines = plan.tale.country === 'IN' ? RUPEE : POUND;
	const sign = (role: 'in' | 'grew', col: THREE.Color) =>
		yard.build(heap, { role }, (p) => {
			money(p.sub([0, 0, 0], 0, 0.42), lines, col);
		});
	const signs = [sign('in', rim.clone().lerp(c.line, 0.4)), sign('grew', deep)] as const;
	return (pose) => {
		const levels = plan.levels(pose);
		const bare = own.true && pose.hidden > 0.5;
		const [foot, first] = [plan.heapFoot, levels[0] ?? plan.heapFoot];
		const top = plan.heapTop(pose);
		if (base) {
			base.position.y = foot;
			base.scale.y = bare ? top - foot : Math.max(0.001, mix(first - foot, plan.heapHigh * 0.9, pose.hidden));
		}
		const next = pieces.findIndex((_, i) => plan.came(pose, i) < 0.9);
		pieces.forEach(({ node, outline }, i) => {
			const [from, to] = [levels[i] ?? foot, levels[i + 1] ?? foot];
			const came = plan.came(pose, i);
			const { seen, over } = falling(came);
			node.visible = seen && !bare;
			node.position.y = from + over;
			node.scale.y = Math.max(0.002, (to - from) * 0.97);
			// of many that only say they came, the next one's outline is enough
			outline.visible = came < 0.9 && !bare && (own.true ? pieces.length <= 24 || i === pieces.length - 1 : i === next);
			outline.position.y = to;
		});
		const some = !bare && top > first + 1e-4;
		signs.forEach((node, i) => {
			node.visible = (i === 1) === some && top > foot + 1e-4;
			node.position.y = top;
		});
	};
}

export function bodyOf(s: Stuff, plan: Plan): SolidBody {
	const yard = new Yard(s, plan);
	const lamps = new Lamps(plan.tale);
	island(yard);
	plot(yard);
	const turns = plan.tale.last > 0;
	const rim = turns ? new Rim(yard) : null;
	const grow = sceneOf(yard);
	const moves = [thing(yard), pole(yard), coins(yard)];
	return {
		still: yard.still,
		ground: yard.ground,
		...(turns ? { fixed: ring(yard) } : {}),
		move(pose) {
			lamps.set(pose);
			yard.wardrobe.light(lamps);
			rim?.move(pose);
			grow(plan.lengths.age(pose));
			for (const move of moves) move(pose);
		},
		free() {
			yard.wardrobe.free();
		}
	};
}
