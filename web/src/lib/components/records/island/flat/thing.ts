/** The record's own flat picture, standing on its foot on the drawn island (MA-501): drawn once for each look, then only
 * moved, sized, and cut off where the gold line is. And its pole, or its coins. */
import { flatOf } from '#lib/pictures/flat/pictures.ts';
import { PicPen } from '#lib/pictures/pen.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { clamp } from '../../../through/sums.ts';
import type { Pose } from '../../../through/types.ts';
import { measureOf } from '../measures.ts';
import { COIN, falling, type Copy, type Plan } from '../plan.ts';
import { LAYER } from './ground.ts';
import { blend, round, type Cut, type Hex, type Paper } from './paper.ts';
import { doorOf, vaultOf } from './safe.ts';
import { FLOOR } from './scenes.ts';

let serial = 0;
const ROOM = 130;

/** A coin over a bank's door: a round, a smaller one in it, and its sign. */
function coinAt(shapes: readonly Shape[]): number {
	return shapes.findIndex(({ tag, at }, i) => {
		const inner = shapes[i + 1];
		return (
			tag === 'ellipse' &&
			at.cx === 0 &&
			at.cy === -81 &&
			inner?.tag === 'ellipse' &&
			Math.abs(Number(inner.at.rx) / Number(at.rx) - 0.84) < 0.01 &&
			shapes[i + 2]?.tag === 'path'
		);
	});
}
/** It comes down from over the roof, and hops once. */
export function dropped(come: number): number {
	const fall = clamp(come / 0.62, 0, 1);
	const hop = come > 0.62 ? Math.sin(((come - 0.62) / 0.38) * Math.PI) * 4 : 0;
	return -(1 - fall * fall) * 62 - hop;
}

/** Its colours gone a part of the way into another: stepped back, and still nothing seen through it. */
export function faded(shapes: Shape[], into: Hex, much: number): Shape[] {
	if (!much) return shapes;
	const one = (at: Shape['at'], name: 'fill' | 'stroke'): Shape['at'] => {
		const col = name === 'fill' ? at.fill : at.stroke;
		return typeof col === 'string' && col.startsWith('#') ? { [name]: blend(col as Hex, into, 0.55 * much) } : {};
	};
	return shapes.map(({ tag, at, kids }) => ({
		tag,
		at: { ...at, ...one(at, 'fill'), ...one(at, 'stroke') },
		kids: faded(kids, into, much)
	}));
}

export class Thing {
	readonly #p: Paper;
	readonly #plan: Plan;
	readonly #cut = `isle-cut${String(++serial)}`;
	readonly #drawn = new Map<string, Shape[]>();
	readonly #walls: boolean;

	constructor(p: Paper, plan: Plan) {
		this.#p = p;
		this.#plan = plan;
		this.#walls = plan.tale.family === 'home' && plan.tale.what !== 'plot';
	}
	/** The same list again for the same look, so that the page has nothing to do. */
	#picture({ what, look: { t: _, ...look } }: Copy, dim: number): Shape[] {
		const word = `${what} ${Object.values(look).join()} ${String(dim)}`;
		const there = this.#drawn.get(word);
		if (there) return there;
		const made = faded(flatOf(what, { night: this.#p.night, small: false, ...look }), this.#p.c.far, dim);
		// a dial gone through from end to end leaves some hundreds behind it
		if (this.#drawn.size > 60) this.#drawn.clear();
		this.#drawn.set(word, made);
		return made;
	}
	draw(pose: Pose): void {
		const { plan, p } = { plan: this.#plan, p: this.#p };
		const foot = p.still(plan.at);
		const at = p.see(foot);
		const wide = (plan.measure.w * plan.scale(pose)) / 2;
		p.thing(LAYER.shade, () => {
			p.shadow([foot[0], FLOOR + 0.005, foot[2]], wide, 0.9);
		});
		p.thing(at.d, () => {
			plan.copies(pose).forEach((copy, i) => {
				this.#stand(copy, pose, `${this.#cut}-${String(i)}`);
			});
			const line = this.#walls ? plan.line(pose) : 0;
			if (!line) return;
			const y = at.y - plan.high(pose) * line * at.k;
			const half = wide * at.k * 1.04;
			const d = `M${(at.x - half).toFixed(1)} ${y.toFixed(1)}H${(at.x + half).toFixed(1)}`;
			const thick = Math.max(2.5, 0.07 * at.k).toFixed(1);
			const stroke = p.shade(p.c.gold, { glow: true });
			p.lay({
				tag: 'path',
				at: { d, fill: 'none', stroke, 'stroke-width': thick, 'stroke-linecap': 'round' },
				kids: []
			});
		});
	}
	#stand(copy: Copy, pose: Pose, id: string): void {
		const [plan, p] = [this.#plan, this.#p];
		const { x, y, k } = p.see(p.still(plan.at));
		const measure = measureOf(copy.what, plan.tale.country);
		const px = (k * plan.scale(pose) * measure.h) / measure.flat;
		const dim = Math.round(p.dim({ role: copy.role }) * 20) / 20;
		const transform = `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${px.toFixed(4)})`;
		const at: Shape['at'] = {
			transform,
			'data-part': copy.role,
			...(dim ? { opacity: (1 - 0.3 * dim).toFixed(2) } : {})
		};
		const kids = this.#arriving(copy, pose, dim);
		if (copy.from === null && copy.to === null) {
			p.lay({ tag: 'g', at, kids });
			return;
		}
		const own = (height: number): number => (height * k) / px;
		const [low, high] = [copy.from === null ? -20 : own(copy.from), copy.to === null ? ROOM : own(copy.to)];
		const box = { x: -80, width: 160, y: -high, height: Math.max(0, high - low) };
		p.lay(
			{ tag: 'clipPath', at: { id }, kids: [{ tag: 'rect', at: box, kids: [] }] },
			{ tag: 'g', at: { ...at, 'clip-path': `url(#${id})` }, kids }
		);
	}
	/** What a flat picture has no moment of its own for: the coin that comes down, and the door that opens. */
	#arriving(copy: Copy, pose: Pose, dim: number): Shape[] {
		const shapes = this.#picture(copy, dim);
		const { come = 1 } = pose;
		const coin = copy.what === 'savings_account' && come < 1 ? coinAt(shapes) : -1;
		if (coin >= 0) {
			const transform = `translate(0 ${dropped(come).toFixed(2)})`;
			const kids = shapes.slice(coin, coin + 3);
			return [...shapes.slice(0, coin), { tag: 'g', at: { transform }, kids }, ...shapes.slice(coin + 3)];
		}
		const open = copy.what === 'fixed_deposit' ? this.#plan.lengths.open(pose) : 0;
		if (open < 0.002) return shapes;
		const { tone } = this.#plan.tale;
		const pen = (): PicPen => new PicPen({ tone, night: this.#p.night, small: false });
		return [...shapes, ...faded([...vaultOf(pen()), doorOf(pen(), open)], this.#p.c.far, dim)];
	}
}

/** As high as the thing, with a notch for each date on record and a sleeve for each side of the gold line. */
export function pole(p: Paper, plan: Plan, pose: Pose): void {
	if (!plan.pole) return;
	const { c } = p;
	const foot = p.still(plan.pole);
	const [high, line] = [plan.high(pose), plan.line(pose)];
	const level = high * line;
	const pension = plan.tale.family === 'pension';
	// what stands on it changes with every frame, so each piece is put down by its own measures
	const piece = (
		name: string,
		size: readonly [number, number],
		y: number,
		say: object,
		make: (cut: Cut) => Shape[]
	) => {
		p.stamp(`pole ${name}`, [foot[0], foot[1] + y, foot[2]], 1, make, { wide: size[0], tall: size[1], ...say });
	};
	p.thing(p.see(foot).d, () => {
		const whole = { role: 'whole' } as const;
		piece('foot', [1, 1], 0, whole, ({ box }) => [box(c.stone, -0.3, 0, 0.6, 0.1)]);
		piece('wood', [1, high], 0, whole, ({ box }) => [box(c.wall, -0.055, 0, 0.11, 1)]);
		if (level) {
			piece('under', [1, level], 0, { role: pension ? 'in' : 'owed' }, ({ box }) =>
				Array.from({ length: 14 }, (_, i) =>
					box(i % 2 ? c.wash : pension ? c.lit : c.line, -0.115, i / 14, 0.23, 1 / 14 + 0.002)
				)
			);
			piece('over', [1, high - level], level, { role: pension ? 'grew' : 'own' }, ({ box }) => [
				box(pension ? c.grew : c.tone, -0.115, 0, 0.23, 1)
			]);
			piece('line', [1, 1], level, whole, ({ glow }) => [glow.box(c.gold, -0.17, -0.03, 0.34, 0.06)]);
		}
		for (const notch of plan.notches)
			if (plan.notched(pose, notch))
				piece('notch', [1, 1], notch, whole, ({ box }) => [box(c.ink, -0.34, -0.025, 0.3, 0.05)]);
		piece('cap', [1, 1], high, whole, ({ glow }) => [
			glow.box(c.gold, -0.16, 0, 0.32, 0.05),
			glow.dot(c.gold, 0, 0.11, 0.1)
		]);
	});
}

const PUT_IN = 10;
/** What was put in, as pale coins; then one for each time interest came, as thick as its share of the whole. */
export function coins(p: Paper, plan: Plan, pose: Pose): void {
	const { heap } = plan;
	if (!heap) return;
	const { c } = p;
	const [x, , z] = p.still([plan.heapAt[0], 0, plan.heapAt[2]]);
	const at = [x, z] as const;
	const many = heap.comes.length > 24;
	const sides = many ? 10 : 18;
	const levels = plan.levels(pose);
	const [foot, first] = [plan.heapFoot, levels[0] ?? plan.heapFoot];
	const rim = blend(c.lit, c.tone, 0.3);
	const coin = (from: number, to: number, col: Hex, top: Hex, say: Parameters<Paper['drum']>[1]): void => {
		p.drum({ r: COIN, from, to: Math.max(from + 0.004, to), sides, at, col, top }, say);
	};
	p.thing(LAYER.shade, () => {
		p.shadow([x, FLOOR + 0.005, z], 0.8, 1.5);
	});
	p.thing(p.see([x, 0, z]).d, () => {
		p.drum({ r: 0.96, from: FLOOR, to: FLOOR + 0.07, sides: 24, at, col: c.stone, top: c.stone });
		p.drum({ r: 0.87, from: FLOOR + 0.07, to: foot, sides: 24, at, col: c.line, top: c.line });
		if (heap.true && pose.hidden > 0.5) {
			coin(foot, plan.heapTop(pose), c.pale, c.wash, { role: 'in' });
			return;
		}
		if (heap.true)
			for (let i = 0; i < PUT_IN; i++) {
				const one = (first - foot) / PUT_IN;
				const col = i % 2 ? blend(c.pale, rim, 0.4) : c.pale;
				coin(foot + i * one, foot + (i + 1) * one - 0.012, col, c.wash, { role: 'in' });
			}
		const next = heap.comes.findIndex((_, i) => plan.came(pose, i) < 0.9);
		heap.comes.forEach((stop, i) => {
			const [from, to] = [levels[i] ?? foot, levels[i + 1] ?? foot];
			const own = plan.tale.stops[stop]?.id ?? 'grew';
			const came = plan.came(pose, i);
			const { seen, over } = falling(came);
			const outlined = heap.true ? !many || i === heap.comes.length - 1 : i === next;
			if (came < 0.9 && outlined) {
				const line = round(COIN, to, 24, 0, at);
				p.lines([line], p.night ? c.gold : c.roof, 0.03, { shut: true, role: 'due', own });
			}
			const col = i % 2 ? c.bronze : blend(c.bronze, c.gold, 0.5);
			if (seen) coin(from + over, to + over - Math.min(0.006, (to - from) * 0.1), col, c.gold, { role: 'grew', own });
		});
	});
}
