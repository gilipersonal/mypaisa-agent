/** The whole drawn picture (MA-497): sky, land, islands and stones as nodes, put in their places for one moment at a time.
 * It keeps no time of its own and knows nothing of hands; `flat.ts` does. */
import type { IsleKind, Spot, WorldIsle, WorldStone } from '../types.ts';
import { type Frame, frameOf, type Moment, onGlass, poseOf, type Room, stepOf, sunAt, UNIT } from './frame.ts';
import { DrawnIsle } from './isle.ts';
import { between, clamp } from './motion.ts';
import { drawn, onto, sheet, svg, way } from './pen.ts';
import { cloud, drift, dune, hills, SKY, stars, sun } from './sky.ts';
import { block, lieAt, type Lying, lying } from './stones.ts';

/** Everything that can move, at one moment. */
export interface Now extends Moment {
	room: Room;
	/** 0 today, 1 the last month. */
	hour: number;
	/** How far what hangs lags behind a turn, in degrees; and 1 while the stones are out of the question. */
	swing: number;
	dim: number;
	part: (kind: IsleKind) => number;
	lift: (kind: IsleKind) => number;
	/** A stone's side against what it was today; and 1 once it is gone. */
	left: (stone: string) => number;
	gone: (stone: string) => number;
}

interface Lain extends Lying {
	node: HTMLElement;
	ink: SVGElement;
	cast: HTMLElement;
	/** The scale its block is drawn for. */
	sharp: number;
	/** Where it is, in px. */
	x: number;
	y: number;
	wide: number;
	high: number;
	seen: boolean;
}

type SunAt = false | ((t: number) => { x: number; y: number }) | undefined;

const px = (x: number, y: number): string => way`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;

export class Scene {
	readonly view = sheet('wf');
	isles: DrawnIsle[] = [];
	w = 0;
	h = 0;

	private lain: Lain[] = [];
	private frame: Frame | null = null;
	private now: Now | null = null;
	private high = 0;
	private period = 720;
	private readonly dusk: HTMLElement;
	private readonly haze: HTMLElement;
	private readonly starry: HTMLElement;
	private readonly sun: HTMLElement;
	private readonly far: [HTMLElement, HTMLElement];
	private readonly dunes: [HTMLElement, HTMLElement];
	private readonly clouds: HTMLElement[];
	private readonly host: HTMLElement;
	private readonly sunWay: SunAt;
	private night = false;

	constructor(host: HTMLElement, sunWay: SunAt) {
		this.host = host;
		this.sunWay = sunWay;
		const { view } = this;
		view.setAttribute('aria-hidden', 'true');
		const add = (name: string, z: number): HTMLElement => {
			const node = sheet(name, view);
			node.style.zIndex = String(z);
			return node;
		};
		add('wf-fill wf-noon', 0);
		this.dusk = add('wf-fill wf-dusk', 0);
		this.starry = add('wf-fill', 1);
		this.sun = add('wf-sun', 3);
		this.far = [add('wf-far wf-far1', 4), add('wf-far wf-far2', 5)];
		this.dunes = [add('wf-dune', 6), add('wf-dune', 7)];
		this.haze = add('wf-fill wf-haze', 9);
		this.clouds = SKY.map((c) => {
			const node = add('wf-cloud', c.z);
			const root = svg('svg', { width: 1, height: 1 });
			onto(
				root,
				drawn((p) => {
					cloud(p, c);
				})
			);
			node.appendChild(root);
			return node;
		});
		if (sunWay === false) this.sun.style.display = 'none';
		host.insertBefore(view, host.firstChild);
	}

	/** The islands and the stones, made anew. */
	build(isles: readonly WorldIsle[], stones: readonly WorldStone[], hidden: boolean, today?: string): void {
		for (const isle of this.isles) {
			isle.node.remove();
			isle.cast.remove();
		}
		for (const s of this.lain) {
			s.node.remove();
			s.cast.remove();
		}
		this.isles = isles.map((isle, i) => {
			const made = new DrawnIsle(isle, stones, hidden, today);
			// no two islands ride at quite the same height
			made.bob = isles.length > 2 ? ([0, 0.16, -0.22, 0.12, -0.3][i % 5] ?? 0) : 0;
			made.cast.style.zIndex = '8';
			this.view.append(made.cast, made.node);
			return made;
		});
		const hung = new Set(this.isles.flatMap((isle) => isle.stones.map((s) => s.stone.id)));
		this.lain = lying(stones, hung, hidden).map((s) => {
			const cast = sheet('wf-cast', this.view);
			const node = sheet('wf-st wf-stone', this.view);
			cast.style.zIndex = '11';
			node.style.zIndex = '12';
			const root = svg('svg', { width: 1, height: 1 });
			const ink = svg('g');
			root.appendChild(ink);
			node.appendChild(root);
			return { ...s, node, ink, cast, sharp: 0, x: 0, y: 0, wide: 0, high: 0, seen: false };
		});
	}

	/** Night or day: the colours are the stylesheet's; the moon has its craters and the sky its stars. */
	light(night: boolean): void {
		this.night = night;
		this.view.classList.toggle('wf-night', night);
		const root = svg('svg', { width: 1, height: 1 });
		onto(
			root,
			drawn((p) => {
				sun(p, night);
			})
		);
		this.sun.replaceChildren(root);
		this.twinkle();
	}
	private twinkle(): void {
		const root = svg('svg', { width: this.w, height: this.h });
		if (this.night)
			onto(
				root,
				drawn((p) => {
					stars(p, this.w, this.h);
				})
			);
		this.starry.replaceChildren(root);
	}

	/** Reads the host's size and draws the land for it; false while nothing has changed or there is no room. */
	measure(): boolean {
		const { clientWidth: w, clientHeight: h } = this.host;
		if (!w || !h || (w === this.w && h === this.h)) return false;
		this.w = w;
		this.h = h;
		this.period = Math.max(720, w);
		this.high = Math.min(170, h * 0.24);
		this.far.forEach((node, i) => {
			const root = svg('svg', { width: this.period * 2, height: this.high + 40 });
			onto(
				root,
				drawn((p) => {
					hills(p, this.period, this.high * (i ? 0.56 : 1), i ? 19 : 7);
				})
			);
			node.replaceChildren(root);
		});
		this.dunes.forEach((node, i) => {
			const root = svg('svg', { width: w * 1.4, height: h });
			onto(
				root,
				drawn((p) => {
					dune(p, i ? 'land2' : 'land', w * 1.4, h, i ? -0.8 : 1);
				})
			);
			node.replaceChildren(root);
		});
		this.twinkle();
		return true;
	}

	/** The scale of the ring as it would be in this room: what a thing near is measured against. */
	frameIn(room: Room): Frame {
		return frameOf(this.isles, room);
	}

	/** Draws the islands' sheets for the size they are seen at. `rest`: only those that look soft. */
	sharpen(now: Now, rest: boolean): void {
		const f = this.frameIn(now.room);
		for (const isle of this.isles) {
			const ring = ((f.scale * isle.size) / UNIT) * (rest && now.zoom >= 0.5 ? 0.46 : 1);
			const want = clamp(rest ? Math.max(isle.pose.u / UNIT, ring) : ring, 0.08, 2.6);
			if (!rest || isle.blurred(want)) isle.redraw(want);
		}
	}

	draw(now: Now): void {
		const { room, hour, zoom, dive, lean } = now;
		const f = (this.frame = this.frameIn(room));
		this.now = now;
		this.dusk.style.opacity = (hour * 0.85).toFixed(3);
		this.haze.style.opacity = (hour * (this.night ? 0.1 : 0.13)).toFixed(3);
		this.drawSun(now, f);

		// what is far goes with the back of the ring, what is near with its front
		const orbit = now.turn * stepOf(this.isles.length);
		const ground = f.ground + zoom * room.h * 0.2 + dive * room.h * 0.18;
		SKY.forEach((c, i) => {
			const node = this.clouds[i];
			if (!node) return;
			const x = drift(c, this.w, orbit, lean * 1.6);
			const y = room.y * 0.5 + c.y * (f.ground - room.y * 0.5);
			const k = c.near > 0 ? 1 + (zoom + dive) * 0.5 : 1 + zoom * 0.12;
			node.style.transform = way`${px(f.cx + (x - f.cx) * k, f.cy + (y - f.cy) * k)} scale(${k.toFixed(3)})`;
		});
		this.far.forEach((node, i) => {
			const gone = (orbit * (i ? 105 : 70) + lean * (i ? 1.28 : 0.8)) % this.period;
			const y = i ? ground - this.high * 0.56 + 12 + zoom * 14 : ground - this.high + 8 + zoom * 6;
			node.style.transform = px(gone > 0 ? -gone : gone < 0 ? -gone - this.period : 0, y);
		});
		this.dunes[0].style.transform = px(-this.w * 0.2, ground - 8);
		this.dunes[1].style.transform = px(-this.w * 0.2, ground + (room.y + room.h - f.ground) * 0.42);

		this.isles.forEach((isle, i) => {
			const kind = isle.isle.id;
			const p = poseOf(isle, i, this.isles.length, now, f, now.part(kind), now.lift(kind));
			isle.place(p, hour);
			const wide = p.u * 1.06 * 0.82;
			const y = ground + 16 + (1 - p.back * 0.5) * (room.y + room.h - f.ground) * 0.4;
			isle.cast.style.transform = way`${px(p.x + (hour - 0.42) * 26, y)} scale(${wide.toFixed(3)},${(wide * 0.12).toFixed(3)})`;
			isle.cast.style.opacity = (p.fade * (1 - 0.6 * zoom) * (1 - p.back * 0.25) * 0.8).toFixed(3);
			for (const s of isle.stones) isle.placeStone(s, now.left(s.stone.id), now.gone(s.stone.id), now.swing, now.dim);
		});
		this.lain.forEach((s, i) => {
			this.lay(s, i, now, f);
		});
	}

	private drawSun(now: Now, f: Frame): void {
		const { room, hour, zoom, dive, lean } = now;
		if (this.sunWay === false) return;
		const over = this.sunWay ? this.sunWay(hour) : sunAt(hour, room);
		// close to, it stands large and low behind the island and lights its edge
		const x = between(over.x, f.cx + (hour * 0.32 - 0.16) * room.w - lean * 1.5, zoom);
		const y = between(over.y, room.y + room.h * (0.3 - 0.05 * dive), zoom);
		const small = clamp(room.h / 520, 0.72, 1.15);
		const s = between(small, clamp(Math.min(room.h / 190, room.w / 150), 1.5, 3.4), zoom);
		this.sun.style.transform = way`${px(x, y)} scale(${s.toFixed(3)})`;
		this.sun.style.setProperty('--rays', clamp((hour - 0.9) * 10, 0, 1).toFixed(2));
	}

	private lay(s: Lain, i: number, now: Now, f: Frame): void {
		const { room, zoom, dive } = now;
		const near = 1 + zoom * 0.5;
		const scale = f.scale * near;
		const left = now.left(s.stone.id);
		const gone = now.gone(s.stone.id);
		if (!s.sharp || Math.abs(scale / s.sharp - 1) > 0.1) {
			s.ink.replaceChildren();
			onto(
				s.ink,
				drawn((p) => {
					block(p, s.w * scale, s.h * scale);
				})
			);
			s.sharp = scale;
		}
		s.x = f.cx + lieAt(i, this.lain.length, room.w) * near;
		s.y = room.y + room.h - clamp(room.h * 0.075, 14, 40) + zoom * room.h * 0.26 + dive * 60;
		s.wide = s.w * scale * left;
		s.high = s.h * scale * left;
		const k = (left * scale) / s.sharp;
		const shown = (1 - now.dim * 0.86) * (1 - gone) * (1 - zoom);
		s.seen = shown > 0.4;
		s.node.style.transform = way`${px(s.x, s.y - s.high)} scale(${(k * (1 - gone)).toFixed(4)},${(k * (1 - gone * 0.9)).toFixed(4)})`;
		s.node.style.opacity = shown.toFixed(2);
		const wide = ((s.wide + 12) * 1.25) / 200;
		s.cast.style.transform = way`${px(s.x + (0.5 - now.hour) * 6, s.y + 1)} scale(${wide.toFixed(3)},${(Math.max(8, s.high * 0.3) / 200).toFixed(3)})`;
		s.cast.style.opacity = (shown * 0.9).toFixed(2);
	}

	/** Whether a nearer island stands before a point of this one. */
	private behind(isle: DrawnIsle, x: number, y: number): boolean {
		return this.isles.some(({ pose: o, top, root }, i) => {
			if (this.isles[i] === isle || o.z <= isle.pose.z || o.fade <= 0.05) return false;
			return Math.abs(x - o.x) < 88 * o.u && y > o.y - top * o.u * 0.8 && y < o.y + root * o.u * 0.5;
		});
	}

	private spot(x: number, y: number, foot: number, wide: number, seen: boolean, front: boolean): Spot {
		return {
			x,
			y,
			seen: seen && x > 4 && x < this.w - 4 && foot > 0 && y < this.h - 4,
			front,
			box: { l: x - wide / 2, t: y, r: x + wide / 2, b: foot },
			low: { x, y: foot },
			size: wide / 2
		};
	}

	/** Where a kind's, a thing's or a stone's place is. `front` is the island in front, `thing` what is dived to, `lit`
	 * whether a thing has not been put out. */
	at(id: string, o: { front: IsleKind | null; thing: string | null; lit: (id: string, kind: IsleKind) => boolean }) {
		const { frame, now } = this;
		if (!frame || !now) return null;
		for (const isle of this.isles) {
			const { pose: p } = isle;
			const kind = isle.isle.id;
			const mine = kind === o.front;
			if (kind === id) {
				const top = onGlass(p, 0, -isle.top);
				const root = onGlass(p, 0, isle.root);
				const seen = p.fade > 0.05 && (mine || !this.behind(isle, p.x, (top.y + root.y) / 2));
				return this.spot(top.x, top.y, root.y, 212 * p.u, seen, mine && Math.abs(p.from) < 0.5);
			}
			const t = isle.things.get(id);
			if (t) {
				const top = onGlass(p, t.x, t.y - t.h, t.z);
				const foot = onGlass(p, t.x, t.y, t.z);
				const seen = mine && Math.abs(p.from) < 0.5 && now.zoom > 0.4 && o.lit(id, kind);
				return this.spot(top.x, top.y, foot.y, t.w * p.u, seen, o.thing ? o.thing === id : mine);
			}
			const s = isle.stones.find((h) => h.stone.id === id);
			if (s) {
				const top = onGlass(p, s.x, s.y + s.reach, 7);
				const k = now.left(id) * p.u;
				const there = now.gone(id) < 0.5 && now.dim < 0.5 && now.dive < 0.5 && p.fade > 0.05;
				const seen = there && (mine || !this.behind(isle, top.x, top.y));
				return this.spot(top.x, top.y, top.y + s.h * k, s.w * k, seen, mine);
			}
		}
		const s = this.lain.find((l) => l.stone.id === id);
		return s ? this.spot(s.x, s.y - s.high, s.y, s.wide, s.seen, now.zoom < 0.5) : null;
	}

	/** The way the sun goes over this room. */
	arc(t: number, room: Room): { x: number; y: number } {
		return sunAt(t, room);
	}

	/** The stones' ids, for a press. */
	get stoneIds(): { id: string; on: IsleKind | null }[] {
		const hung = this.isles.flatMap((i) => i.stones.map((s) => ({ id: s.stone.id, on: i.isle.id })));
		return [...hung, ...this.lain.map((s) => ({ id: s.stone.id, on: null }))];
	}
}
