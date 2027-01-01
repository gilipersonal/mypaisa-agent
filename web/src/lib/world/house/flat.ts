/** The home being paid for without 3D (MA-504): the same house on the same plan, looked at straight on, its far side going
 * away to the right. It stands in while 3D is on its way, and stays where there is none. */
import { svg } from '../flat/pen.ts';
import { clamp, mix } from '../ring.ts';
import { blend, css } from '../sky.ts';
import { f3, flatPen, OX, OY, set, type Attributes } from './flat-pen.ts';
import { flatPlot, flatRoof, flatStorey, type FlatRoof, type FlatStorey } from './flat-house.ts';
import {
	flatBricks,
	flatCrane,
	flatLand,
	flatStreet,
	flatTree,
	type FlatCrane,
	type FlatLand,
	type View
} from './flat-street.ts';
import { litAt } from './hours.ts';
import { clothAt } from './hues.ts';
import type { Moment, Painter } from './keeper.ts';
import { crumple, cutAt, glowOf, NONE, partAt, roomIn, TALL, type Glass, type Plan } from './plan.ts';

/** How far apart the scaffolding's lifts are, and how many there can be. */
const LIFT = 0.95;
const LIFTS = 15;
/** How many of these there have been: each names its own gradients. */
let pictures = 0;

const move = (x: number, y: number, more = ''): string => `translate(${f3(x)} ${f3(-y)})${more}`;
const stretch = (x: number, y: number): string => ` scale(${f3(x)} ${f3(y)})`;

interface FlatBand {
	front: SVGElement;
	side: SVGElement;
	seam: SVGElement;
}
interface Hung {
	cloth: SVGElement;
	pleats: SVGElement;
	bands: FlatBand[];
	poles: SVGElement[];
	lifts: SVGElement[];
	deck: SVGElement;
	rail: SVGElement;
}
interface Standing extends Hung {
	plan: Plan;
	picture: SVGElement;
	land: FlatLand;
	/** Everything in units. */
	house: SVGElement;
	path: SVGElement;
	storeys: FlatStorey[];
	roof: FlatRoof;
	crane: FlatCrane | null;
	fall: SVGElement;
	bricks: SVGElement;
}

export function flatHouse({ host, night }: { host: HTMLElement; night: boolean }): Painter {
	const pen = flatPen(night);
	const { c, put, rect, line } = pen;
	const id = `mp-house${String(++pictures)}`;
	let now: Standing | null = null;
	let view: View = { k: 1, x: 0, y: 0 };

	/* ---------- putting it up ---------- */

	function hang(into: Element, plan: Plan): Hung {
		const { xs, x1, w } = plan;
		const cloth = put(into, 'g');
		const under = put(cloth, 'g');
		const pleats = rect(cloth, xs, 0, w, 1, c.white, { fill: `url(#${id}-pleats)` });
		const bands = plan.cloths.map(({ tint }): FlatBand => {
			const dye = clothAt(tint, night);
			return {
				side: put(under, 'path', { fill: css(blend(dye, c.ink, 0.28)) }),
				front: rect(under, xs, 0, w, 0, dye),
				seam: rect(cloth, xs - 0.06, 0, w + 0.12, 0.06, c.plank)
			};
		});
		const spans = Math.max(2, Math.round(w / 0.85));
		const poles = Array.from({ length: spans + 1 }, (_, i) =>
			rect(cloth, xs + (w * i) / spans - 0.03, 0, 0.06, 0, c.pole)
		);
		const lifts = Array.from({ length: LIFTS }, (_, i) =>
			line(cloth, `M${f3(xs - 0.08)} ${f3(-(i + 1) * LIFT)}H${f3(x1 + 0.08)}`, c.pole, 0.05)
		);
		const deck = rect(cloth, xs - 0.1, 0, w + 0.2, 0.09, c.plank);
		const rail = line(cloth, 'M0 0', c.pole, 0.045);
		return { cloth, pleats, bands, poles, lifts, deck, rail };
	}

	function pleatsIn(defs: Element): void {
		const pattern = { id: `${id}-pleats`, width: 0.3, height: TALL, patternUnits: 'userSpaceOnUse' };
		const folds = put(defs, 'pattern', pattern);
		rect(folds, 0, -TALL, 0.08, TALL, c.white, { 'fill-opacity': night ? 0.13 : 0.4 });
		rect(folds, 0.17, -TALL, 0.1, TALL, c.ink, { 'fill-opacity': night ? 0.2 : 0.1 });
	}

	function build(plan: Plan): void {
		const style = 'position:absolute;inset:0;width:100%;height:100%;display:block';
		const picture = svg('svg', { 'aria-hidden': 'true', style });
		const defs = put(picture, 'defs');
		pleatsIn(defs);
		put(put(defs, 'clipPath', { id: `${id}-ground` }), 'rect', { x: -60, y: -60, width: 120, height: 59.7 });
		const land = flatLand(pen, picture, defs, id);

		const house = put(picture, 'g');
		const { x0, x1 } = plan;
		const pavement = `M${f3(x0 - 2.9)} .62L${f3(x0 - 1.9)} -.4H${f3(x1 + 3.6)}L${f3(x1 + 2.6)} .62Z`;
		const path = put(house, 'path', { d: pavement });
		flatTree(pen, house, x0 - 1.5, 0.1, 4.3);
		const behind = put(house, 'g', { 'clip-path': `url(#${id}-ground)` });
		const crane = plan.w || plan.empty ? flatCrane(pen, behind, plan) : null;
		const walls = put(house, 'g');
		const storeys = plan.storeys.map((storey) => flatStorey(pen, walls, plan, storey));
		const roof = plan.empty ? flatPlot(pen, walls, plan) : flatRoof(pen, walls, plan);
		const hung = hang(house, plan);
		const fall = put(house, 'path', { opacity: 0 });
		flatStreet(pen, house, plan);
		const bricks = flatBricks(pen, house, plan);
		flatTree(pen, house, x1 + 2.35, -0.42, 2.2);

		now?.picture.remove();
		host.insertBefore(picture, host.firstChild);
		now = { plan, picture, land, house, path, storeys, roof, crane, fall, bricks, ...hung };
	}

	function fit(glass: Glass): void {
		if (!now || !glass.w) return;
		const { plan, picture, land, house } = now;
		const room = roomIn(glass);
		const [left, right] = [plan.W / 2 + 0.8, plan.W / 2 + OX + 0.35];
		const [over, under] = [TALL + 3.05, 0.5];
		const k = Math.min(room.w / (left + right), room.h / (over + under));
		view = {
			k,
			x: glass.pad.left + room.w / 2 + ((left - right) / 2) * k,
			y: glass.pad.top + room.h / 2 + ((over - under) / 2) * k
		};
		set(picture, { viewBox: `0 0 ${f3(glass.w)} ${f3(glass.h)}` });
		set(house, { transform: `translate(${f3(view.x)} ${f3(view.y)}) scale(${f3(k)})` });
		land.fit(glass, view);
	}

	/* ---------- one moment ---------- */

	/** The storeys, one on the other. Answers how high they stand now. */
	function drawStoreys({ plan, storeys }: Standing, m: Moment): number {
		const lit = css(litAt(night, m.hour.lamp));
		let y = 0;
		storeys.forEach(({ node, panes, veil, side }, i) => {
			const storey = plan.storeys[i];
			if (!storey) return;
			const grown = m.arrival.storey(i);
			const kept = m.kept[i] ?? 1;
			set(node, { transform: move(0, y + (m.steps[i] ?? 0) * 0.12, stretch(1, grown)) });
			y += storey.h * grown;
			const cut = clamp(cutAt(plan, kept), plan.x0, plan.x1);
			set(veil, { x: cut, width: plan.x1 - cut, opacity: 0.82 * m.fade });
			set(side, { opacity: 0.86 * m.fade * clamp((1 - kept) / 0.02, 0, 1) });
			for (const { node: light, pane } of panes)
				set(light, { fill: lit, opacity: mix(glowOf(pane, m.full), 1, m.fade) * m.arrival.lit(pane) });
		});
		return y;
	}

	function drawRoof({ plan, roof }: Standing, m: Moment, y: number): void {
		const { node, pole, flag, pennants, washing } = roof;
		const up = m.flag > 0.01;
		set(node, { transform: move(0, y), opacity: m.arrival.roof });
		if (!pole || !flag || !pennants || !washing) return;
		const grow = stretch(1.7 * clamp(m.flag * 1.6, 0.001, 1), 1.7 * (0.4 + 0.6 * m.flag));
		set(flag, { transform: move(plan.pole + 0.02, mix(1.6, 2.94, m.flag), grow), opacity: up ? 1 : 0 });
		const hoist = clamp(m.flag, 0.001, 1.04);
		set(pennants, { transform: move(0, 0.5 * (1 - hoist), stretch(1, hoist)), opacity: up ? 1 : 0 });
		set(washing, { opacity: up ? 0 : 1 });
	}

	function drawCloth({ plan, cloth, pleats, bands, poles, lifts, deck, rail, bricks }: Standing, m: Moment): void {
		const { xs, x1, w, W } = plan;
		const { top } = m;
		const on = top > 0.001;
		const back = { x: (OX * w) / W, y: (OY * w) / W };
		m.stack.forEach((band, i) => {
			const nodes = bands[i];
			if (!nodes) return;
			const [y0, y1] = [band.y0 * m.arrival.cloth, band.y1 * m.arrival.cloth];
			const there = y1 - y0 > 1e-4;
			set(nodes.front, { y: -y1, height: Math.max(0, y1 - y0) });
			const side = `M${f3(x1)} ${f3(-y0)}l${f3(back.x)} ${f3(-back.y)}V${f3(-y1 - back.y)}L${f3(x1)} ${f3(-y1)}Z`;
			set(nodes.side, { d: there ? side : 'M0 0' });
			set(nodes.seam, { y: -y0 - 0.03, opacity: there && i > 0 && y1 - y0 > 0.1 ? 0.9 : 0 });
		});
		const over = on ? 0.52 * clamp(top / 0.5, 0, 1) : 0;
		const shown: Attributes = { opacity: on ? 1 : 0 };
		const [l, r] = [f3(xs - 0.08), f3(x1 + 0.08)];
		set(pleats, { y: -top, height: top });
		for (const pole of poles) set(pole, { y: -top - over, height: on ? top + over + 0.1 : 0 });
		lifts.forEach((lift, i) => {
			set(lift, { opacity: clamp((top - (i + 1) * LIFT) / 0.2, 0, 1) });
		});
		set(deck, { y: -top - 0.05, ...shown });
		const rails = [0.9, 0.5].map((at) => `M${l} ${f3(-top - over * at)}H${r}`).join('');
		set(rail, { d: rails, ...shown });
		set(bricks, { opacity: on ? 1 : 0 });
		set(cloth, { opacity: 1 - m.fade, transform: move(m.lean * 0.1, -m.lean * 0.04) });
	}

	function drawFall({ plan, fall }: Standing, { fall: falling }: Moment): void {
		if (!falling) {
			set(fall, { opacity: 0 });
			return;
		}
		const { xs, x1, w } = plan;
		const { t, y, h, tint } = falling;
		const across = (part: number): string => f3(xs + w * part);
		const top = `V${f3(-h)}Q${across(0.5)} ${f3(-h - 0.3)} ${f3(x1)} ${f3(-h)}`;
		set(fall, {
			d: `M${f3(xs)} 0${top}V0Q${across(0.75)} .25 ${across(0.5)} 0T${f3(xs)} 0Z`,
			fill: css(clothAt(tint, night)),
			opacity: t < 0.75 ? 1 : (1 - t) * 4,
			transform: move(t * 0.25, y * (1 - t * t), stretch(1, crumple(t, 0.6, 0.3)))
		});
	}

	function drawCrane({ plan, crane }: Standing, m: Moment): void {
		if (!crane) return;
		const gone = plan.empty ? 0 : m.away;
		set(crane.node, { transform: move(0, -(m.arrival.sunk + gone) * (TALL + 4)), opacity: gone >= 1 ? 0 : 1 });
		set(crane.jib, { transform: move(crane.x, 0, stretch(Math.cos(m.arrival.crane + m.crane * Math.PI * 2), 1)) });
	}

	function draw(m: Moment): void {
		if (!now) return;
		now.land.draw(m.hour, m.along);
		set(now.path, { fill: css(m.hour.path) });
		drawRoof(now, m, drawStoreys(now, m));
		drawCloth(now, m);
		drawFall(now, m);
		drawCrane(now, m);
	}

	return {
		real: false,
		build,
		fit,
		draw,
		see: (x, y) => ({ x: view.x + x * view.k, y: view.y - y * view.k }),
		under: ({ x, y }, m) =>
			now && partAt(now.plan, m.month, (x - view.x) / view.k, (view.y - y) / view.k, m.top > NONE && m.fade < 0.5),
		free() {
			now?.picture.remove();
			now = null;
		}
	};
}
