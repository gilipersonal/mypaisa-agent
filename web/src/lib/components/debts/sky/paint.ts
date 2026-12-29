/** Draws the chains and the islands' shadows (MA-496), all on one canvas that lies behind every island, so that none can
 * pass in front of one. The chain in front is links with a lit and a shaded side; a neighbour's, seen from afar, is a
 * string of beads that fades on its way down and comes to be links as it comes to the front. */
import { mix, TAU } from '#lib/world/ring.ts';
import type { ChainInk, Ink } from './ink.ts';
import type { Bead, Link } from './chain.ts';

/** Where the light comes from: low, at the right. */
const LIGHT = { x: 0.78, y: -0.62 };

export type Pen = Pick<
	CanvasRenderingContext2D,
	| 'setTransform'
	| 'clearRect'
	| 'beginPath'
	| 'closePath'
	| 'moveTo'
	| 'lineTo'
	| 'arc'
	| 'roundRect'
	| 'stroke'
	| 'fill'
	| 'clip'
	| 'save'
	| 'restore'
	| 'createRadialGradient'
	| 'globalAlpha'
	| 'strokeStyle'
	| 'fillStyle'
	| 'lineWidth'
	| 'lineCap'
	| 'lineJoin'
	| 'scale'
	| 'translate'
	| 'rotate'
>;

const shadeAt = (ink: ChainInk, i: number): string => ink.step[Math.round(i)] ?? ink.pale;

export class ChainPen {
	readonly #cx: Pen;
	/** Pixels to a px. */
	readonly #q: number;

	constructor(cx: Pen, q: number) {
		this.#cx = cx;
		this.#q = q;
	}

	clear(w: number, h: number): void {
		this.#plain();
		this.#cx.clearRect(0, 0, w, h);
	}
	#plain(): void {
		this.#cx.setTransform(this.#q, 0, 0, this.#q, 0, 0);
	}

	/** Soft, on the paper alone: `land` is its top edge, `cell` px apart. */
	shadows(
		land: readonly number[],
		cell: number,
		all: readonly { x: number; y: number; w: number; h: number; much: number }[],
		ink: Ink
	): void {
		const cx = this.#cx;
		const foot = Math.max(...land);
		this.#plain();
		cx.save();
		cx.beginPath();
		cx.moveTo(-cell, foot);
		land.forEach((y, i) => {
			cx.lineTo(i * cell, y);
		});
		cx.lineTo(land.length * cell, foot);
		cx.closePath();
		cx.clip();
		for (const s of all) {
			cx.save();
			cx.globalAlpha = s.much;
			cx.translate(s.x, s.y);
			cx.scale(s.w / 2, s.h / 2);
			const soft = cx.createRadialGradient(0, 0, 0, 0, 0, 1);
			soft.addColorStop(0, ink.shade[0]);
			soft.addColorStop(0.35, ink.shade[1]);
			soft.addColorStop(1, ink.shade[2]);
			cx.fillStyle = soft;
			cx.beginPath();
			cx.arc(0, 0, 1, 0, TAU);
			cx.fill();
			cx.restore();
		}
		cx.restore();
		cx.globalAlpha = 1;
	}

	/** A chain seen from afar, over a light edge so that it is seen on the paper too. */
	beads(list: readonly Bead[], much: number, ink: ChainInk, night: boolean): void {
		const cx = this.#cx;
		this.#plain();
		const dots = (r: number, colour: string, alpha: number): void => {
			cx.fillStyle = colour;
			for (const bead of list) {
				cx.globalAlpha = much * bead.seen * alpha;
				cx.beginPath();
				cx.arc(bead.x, bead.y, r, 0, TAU);
				cx.fill();
			}
		};
		dots(2, night ? ink.deep : ink.pale, 0.6);
		dots(1.35, shadeAt(ink, night ? 6 : 3), 1);
		cx.globalAlpha = 1;
	}

	/** One half of a link's outline: the left of it, or the right. */
	#half(w: number, h: number, right: boolean): void {
		const cx = this.#cx;
		const r = w / 2;
		const k = h / 2 - r;
		cx.beginPath();
		if (right) {
			cx.moveTo(0, -h / 2);
			cx.arc(0, -k, r, -Math.PI / 2, 0);
			cx.lineTo(r, k);
			cx.arc(0, k, r, 0, Math.PI / 2);
		} else {
			cx.moveTo(0, h / 2);
			cx.arc(0, k, r, Math.PI / 2, Math.PI);
			cx.lineTo(-r, -k);
			cx.arc(0, -k, r, Math.PI, Math.PI * 1.5);
		}
	}
	/** Every link: one seen from the front, one from its edge. `whole` 1 is the front chain; near 0 it is thin. */
	links(list: readonly Link[], pitch: number, much: number, whole: number, ink: ChainInk): void {
		const cx = this.#cx;
		const w = pitch * 0.98;
		const h = pitch * 1.5;
		const thick = w * 0.27;
		const edge = mix(0.7, 2, whole);
		cx.lineJoin = 'round';
		for (const pass of [false, true])
			for (const l of list) {
				if (l.edge !== pass || l.seen <= 0.01) continue;
				const cos = Math.cos(l.turn);
				const sin = Math.sin(l.turn);
				// how much of the light its right side has: -1 to 1
				const lit = LIGHT.x * cos + LIGHT.y * sin;
				cx.setTransform(cos * this.#q, sin * this.#q, -sin * this.#q, cos * this.#q, l.x * this.#q, l.y * this.#q);
				cx.globalAlpha = much * l.seen;
				if (!l.edge) {
					cx.lineCap = 'butt';
					cx.strokeStyle = ink.deep;
					cx.lineWidth = thick + edge;
					cx.beginPath();
					cx.roundRect(-w / 2, -h / 2, w, h, w / 2);
					cx.stroke();
					cx.lineWidth = thick;
					cx.strokeStyle = shadeAt(ink, (1 - lit) * 4);
					this.#half(w, h, false);
					cx.stroke();
					cx.strokeStyle = shadeAt(ink, (1 + lit) * 4);
					this.#half(w, h, true);
					cx.stroke();
					continue;
				}
				const r = w * 0.17;
				const k = h / 2 - r;
				const bar = (x: number, y: number, colour: string, width: number): void => {
					cx.beginPath();
					cx.moveTo(x, -y);
					cx.lineTo(x, y);
					cx.strokeStyle = colour;
					cx.lineWidth = width;
					cx.stroke();
				};
				cx.lineCap = 'round';
				bar(0, k, ink.deep, r * 2 + edge);
				bar(0, k, shadeAt(ink, 3), r * 2);
				if (whole > 0.2) {
					cx.globalAlpha *= whole;
					bar((lit < 0 ? -1 : 1) * r * 0.42, k * 0.94, shadeAt(ink, (1 + Math.abs(lit)) * 4), r * 0.95);
				}
			}
		cx.lineCap = 'butt';
		cx.globalAlpha = 1;
	}

	/** The clasp under the rock: a ring with a gate that swings open (`open` 1) and shuts again once the chain has gone. */
	clasp(x: number, y: number, r: number, open: number, much: number, ink: ChainInk): void {
		const cx = this.#cx;
		const w = r * 0.42;
		const gate = 0.42 * Math.PI;
		const hinge = 1.06 * Math.PI;
		const stroke = (a: number, b: number, colour: string, width: number): void => {
			cx.beginPath();
			cx.arc(0, 0, r, a, b);
			cx.strokeStyle = colour;
			cx.lineWidth = width;
			cx.stroke();
		};
		cx.setTransform(this.#q, 0, 0, this.#q, x * this.#q, y * this.#q);
		cx.globalAlpha = much;
		cx.lineCap = 'round';
		stroke(hinge, gate + TAU, ink.deep, w + 2);
		stroke(hinge, gate + TAU, shadeAt(ink, 2), w);
		stroke(-0.42 * Math.PI, 0.2 * Math.PI, shadeAt(ink, 7), w);
		cx.save();
		cx.translate(r * Math.cos(hinge), r * Math.sin(hinge));
		cx.rotate(open * 1.25);
		cx.translate(-r * Math.cos(hinge), -r * Math.sin(hinge));
		stroke(gate + 0.06, hinge, ink.deep, w + 2);
		stroke(gate + 0.06, hinge, shadeAt(ink, 5), w);
		cx.restore();
		cx.lineCap = 'butt';
		cx.globalAlpha = 1;
	}
}
