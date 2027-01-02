/** One island of the drawn world made into a page's nodes (MA-497): a few sheets of paper, one behind another. Seen from
 * the front everything is just where it was drawn; when the island turns, the whole of it swings in perspective and its
 * sheets slide past each other, the near ones with the turn and the far ones against it. */
import type { WorldIsle, WorldStone } from '../types.ts';
import { EYE, type Pose, type Solid, UNIT } from './frame.ts';
import { crumbs, face, lawn, rock, roots } from './ground.ts';
import { layout, type Layout, RISE, roundOf, type Step, type Stood } from './layout.ts';
import { drawn, onto, type Pen, sheet, svg, way } from './pen.ts';
import { pictureOf } from './picture.ts';
import { block, chain, hang, type Hung } from './stones.ts';

/** One sheet: its node, what is drawn on it, and how far in front of the island's middle it stands, in px at UNIT. */
interface Plane {
	node: HTMLElement;
	ink: SVGElement;
	z: number;
}

/** The least scale a thing is drawn at: under this nobody would see that one stands there. */
const LEAST = 0.04;

/** A thing in its place, with what is needed to light it and to say where it is. */
export interface There extends Stood {
	z: number;
	/** How far its highest point is from its middle: where a plate's pole ends. */
	peak: number;
	node: SVGElement;
}

/** A stone on its chain, with the nodes that move: the whole, the chain and the block. */
export interface Hanging extends Hung {
	node: HTMLElement;
	chain: HTMLElement;
	block: HTMLElement;
	inks: SVGElement[];
	/** How long its chain is now, in units. */
	reach: number;
}

/** An SVG with no size of its own, its drawing scaled as `redraw` says. */
function paper(parent: Element, draw: (p: Pen) => void): SVGElement {
	const root = svg('svg', { width: 1, height: 1 });
	const ink = svg('g');
	onto(ink, drawn(draw));
	root.appendChild(ink);
	parent.appendChild(root);
	return ink;
}

const shadow = (p: Pen, t: Stood): void => {
	const w = t.w * 0.52;
	p.oval('sh', t.x, t.y + 0.5, w, Math.max(1.6, Math.min(7, w * 0.17)));
};

function terrace(p: Pen, step: Step, i: number): void {
	const { y, half, next } = step;
	const ry = roundOf(half);
	if (i) {
		const foot = y + RISE * 0.86;
		const round = (at: number): string =>
			way`C${-half} ${at + ry * 0.9} ${-half * 0.6} ${at + ry} 0 ${at + ry}S${half} ${at + ry * 0.9} ${half} ${at}`;
		const under = way`C${half} ${foot + ry * 0.9} ${half * 0.6} ${foot + ry} 0 ${foot + ry}S${-half} ${foot + ry * 0.9} ${-half} ${foot}`;
		p.path(i % 2 ? 'i1' : 'ib', way`M${-half} ${y}${round(y)}V${foot}${under}Z`);
		p.oval('i3', 0, y, half, ry);
		const rim = y + ry * 0.34;
		p.path('l2', way`M${-half * 0.93} ${rim}Q0 ${y + ry * 1.5} ${half * 0.93} ${rim}`, 1);
	}
	for (const t of step.stood) shadow(p, t);
	if (next) p.oval('sh', 0, y - RISE * 0.02 + 1, next * 1.03, ry * 0.86);
}

export class DrawnIsle implements Solid {
	readonly isle: WorldIsle;
	readonly node = sheet('wf-isle');
	/** Its shadow on the ground, which lies apart from it. */
	readonly cast = sheet('wf-cast');
	readonly things = new Map<string, There>();
	readonly stones: Hanging[] = [];
	readonly layout: Layout;
	readonly size: number;
	readonly top: number;
	readonly root: number;
	readonly bottom: number;
	readonly wide: number;
	bob = 0;
	pose: Pose = { x: 0, y: 0, u: 0, yaw: 0, fade: 0, back: 0, from: 0, z: 0 };

	private readonly turner: HTMLElement;
	private readonly planes: Plane[] = [];
	private readonly evening: Plane;
	private shade: Plane | null = null;
	private ahead: { plane: Plane; id: string } | null = null;
	/** The scale its sheets are drawn for, so that close to nothing is soft; 0 until they first are. */
	private sharp = 0;
	private yaw = NaN;
	private hour = NaN;

	constructor(isle: WorldIsle, stones: readonly WorldStone[], hidden: boolean, today?: string) {
		const kind = isle.id;
		this.isle = isle;
		this.node.classList.add('wf-k', `wf-${isle.tone}`);
		this.turner = sheet('wf-turn', this.node);
		this.layout = layout(kind, isle.things, hidden, today);
		const { all, rows, steps, top, root, wide } = this.layout;
		this.size = Math.sqrt((hidden ? 1 : Math.max(0, isle.part)) / face(kind));
		[this.top, this.root, this.wide] = [top, root, wide];

		this.plane(0, (p) => {
			rock(p, kind, 'left');
		});
		this.evening = this.plane(0, (p) => {
			rock(p, kind, 'right');
		});
		this.evening.node.classList.add('wf-hour');
		this.plane(0, (p) => {
			roots(p, kind);
			lawn(p, kind);
		});
		if (kind !== 'deposits')
			this.shade = this.plane(0, (p) => {
				for (const t of all) shadow(p, t);
			});
		steps.forEach((step, i) => {
			this.plane(16 - i * 7, (p) => {
				terrace(p, step, i);
			});
		});
		for (const { z, stood } of rows) if (stood.length) this.stand(z, stood);
		this.plane(34, (p) => {
			crumbs(p, kind);
		});

		for (const h of hang(kind, isle.part, stones, hidden)) this.hangOne(h);
		this.bottom = Math.max(root * 0.92, ...this.stones.map((s) => s.y + s.long + s.h * (s.main ? 0.9 : 0.5)));
	}

	private plane(z: number, draw: (p: Pen) => void): Plane {
		const node = sheet('wf-pl', this.turner);
		const plane = { node, ink: paper(node, draw), z: z * UNIT };
		this.planes.push(plane);
		return plane;
	}
	/** Their places on one sheet; `light` draws them there. */
	private stand(z: number, stood: readonly Stood[]): void {
		const { ink } = this.plane(z, () => undefined);
		for (const t of stood) {
			const s = Math.max(LEAST, t.s);
			const at = way`translate(${t.x} ${t.y}) scale(${s.toFixed(3)})`;
			const node = svg('g', { class: 'wf-thing', transform: at });
			ink.appendChild(node);
			const { x0, x1, w } = t.front;
			const { h, peak } = t.high;
			this.things.set(t.thing.id, { ...t, s, w: w * s, h: h * s, z, node, peak: (peak - (x0 + x1) / 2) * s });
		}
	}
	/** Draws its things by day or by night. */
	light(night: boolean): void {
		for (const t of this.things.values()) {
			t.node.replaceChildren();
			onto(t.node, [pictureOf(t, night)]);
		}
		const ahead = this.ahead?.id;
		this.stepOut(null);
		if (ahead !== undefined) this.stepOut(ahead);
	}
	private hangOne(h: Hung): void {
		const node = sheet('wf-st wf-stone');
		const links = sheet('wf-chain', node);
		const stone = sheet('wf-block', node);
		const inks = [
			paper(links, (p) => {
				chain(p, h.links, h.pitch);
			}),
			paper(stone, (p) => {
				block(p, h.w, h.h);
			})
		];
		// the largest goes behind the rock, its chain coming out from under the root
		if (h.main) this.turner.insertBefore(node, this.turner.firstChild);
		else this.turner.appendChild(node);
		this.stones.push({ ...h, node, chain: links, block: stone, inks, reach: h.long });
	}

	/** Draws the sheets again for the size they are now seen at; nothing while that is about what they were drawn for. */
	redraw(scale: number): void {
		if (this.sharp && Math.abs(scale / this.sharp - 1) < 0.12) return;
		this.sharp = scale;
		const by = way`scale(${(UNIT * scale).toFixed(3)})`;
		for (const { ink } of this.planes) ink.setAttribute('transform', by);
		for (const s of this.stones) for (const ink of s.inks) ink.setAttribute('transform', by);
		this.yaw = NaN;
	}
	/** Whether it is seen so much larger or smaller than it was drawn for that it should be drawn again. */
	blurred(scale: number): boolean {
		return !this.sharp || scale / this.sharp > 1.14 || scale / this.sharp < 0.55;
	}

	/** Puts it where `pose` says, at an hour of the day. */
	place(pose: Pose, hour: number): void {
		this.pose = pose;
		const { style } = this.node;
		style.transform = way`translate(${pose.x.toFixed(2)}px,${pose.y.toFixed(2)}px) scale(${(pose.u / UNIT).toFixed(5)})`;
		style.opacity = pose.fade > 0.995 ? '1' : pose.fade.toFixed(3);
		style.zIndex = String(pose.z);
		style.visibility = pose.fade < 0.01 ? 'hidden' : '';
		const yaw = Math.round(pose.yaw * 100) / 100;
		if (yaw === this.yaw && hour === this.hour) return;
		const t = (yaw * Math.PI) / 180;
		this.turner.style.transform = yaw
			? way`perspective(${EYE}px) rotateY(${yaw}deg) scaleX(${(1 / Math.cos(t)).toFixed(4)})`
			: '';
		if (hour !== this.hour) {
			this.evening.node.style.opacity = hour.toFixed(3);
			this.evening.node.style.display = hour < 0.004 ? 'none' : '';
		}
		this.yaw = yaw;
		this.hour = hour;
		for (const plane of this.planes) {
			const x = plane.z * Math.sin(t) + (plane === this.shade ? (0.42 - hour) * 15 : 0);
			plane.node.style.transform = way`translateX(${x.toFixed(2)}px) scale(${(1 / (this.sharp || 1)).toFixed(5)})`;
		}
	}

	/** One stone as it is now: `left` its side against its first, `gone` 0 on its chain to 1 fallen away, `swing` in degrees. */
	placeStone(s: Hanging, left: number, gone: number, swing: number, dim: number): void {
		const slack = 1 - 0.12 * (1 - left);
		const chainNow = s.long * (1 - gone * 0.8) * slack;
		const q = 1 / (this.sharp || 1);
		const x = s.x * UNIT + 14 * Math.sin((this.yaw * Math.PI) / 180);
		s.reach = s.long * slack;
		s.node.style.transform = way`translate(${x.toFixed(1)}px,${(s.y * UNIT).toFixed(1)}px) rotate(${(swing * (s.main ? 1 : 0.7)).toFixed(2)}deg)`;
		s.node.style.opacity = (1 - dim * 0.86).toFixed(2);
		s.node.style.visibility = gone > 0.99 ? 'hidden' : '';
		s.chain.style.transform = way`translateY(${(chainNow * UNIT).toFixed(1)}px) scale(${q.toFixed(5)},${((chainNow / s.long) * q).toFixed(5)})`;
		s.chain.style.opacity = (1 - gone).toFixed(2);
		s.block.style.transform = way`translateY(${((s.reach + gone * gone * 190) * UNIT).toFixed(1)}px) rotate(${(gone * (s.x < 0 ? -9 : 7)).toFixed(1)}deg) scale(${(Math.max(0.001, left) * q).toFixed(5)})`;
		s.block.style.opacity = Math.min(1, (1 - gone) * 2.4).toFixed(2);
	}

	/** The thing looked at steps out before what stood in its way: a copy of it on the nearest sheet. */
	stepOut(id: string | null): void {
		const thing = id == null ? undefined : this.things.get(id);
		if (this.ahead?.id === thing?.thing.id) return;
		if (this.ahead) {
			this.planes.splice(this.planes.indexOf(this.ahead.plane), 1);
			this.ahead.plane.node.remove();
			this.ahead = null;
		}
		if (!thing) return;
		const plane = this.plane(thing.z, () => undefined);
		plane.node.classList.add('wf-step');
		const copy = thing.node.cloneNode(true) as SVGElement;
		copy.setAttribute('class', 'wf-thing wf-on');
		plane.ink.appendChild(copy);
		plane.ink.setAttribute('transform', way`scale(${(UNIT * this.sharp).toFixed(3)})`);
		this.ahead = { plane, id: thing.thing.id };
		this.yaw = NaN;
	}

	/** Its things as the finger meets them, left to right. */
	order(): string[] {
		return [...this.things.values()].sort((a, b) => a.x - b.x).map((t) => t.thing.id);
	}
}
