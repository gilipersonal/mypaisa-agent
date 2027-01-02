/** The row of islands over the paper range, alive (MA-496): it keeps the row and the hand that turns it, the chains, the
 * letting go and the light, and draws when something moves and at no other time. Islands and the plate move by transform and
 * opacity; an island itself is drawn again only while it turns or the light on it changes. `Sky.svelte` makes one and
 * tells it what the page says; it says back only what a hand did here. */
import { takeHand } from '#lib/world/hand.ts';
import { Dials, even, glide, Swing, Turn } from '#lib/world/moves.ts';
import { clamp, mix, soft, TAU } from '#lib/world/ring.ts';
import type { DebtLook, LiveIsle, MonthNo, RidgeView, SkyIsle } from '../parts.ts';
import { beadsOf, FREE_MS, hang, letGo, lengthOf, linksOf, tailOf } from './chain.ts';
import { CELL, higher, over, survey, type Ground } from './ground.ts';
import { asker, inkOf, type Ink } from './ink.ts';
import { ChainPen, type Pen } from './paint.ts';
import { plateAt } from './plate.ts';
import {
	give,
	HOOK,
	layRow,
	part,
	poseOf,
	squareOf,
	stepOf,
	TOP,
	WIDE,
	type Foot,
	type Pad,
	type Pose,
	type Row,
	type RowRoom
} from './row.ts';

export interface SkyOptions {
	/** The whole picture; its children: the canvas, what a hand can take hold of, and an element colours are asked of. */
	box: HTMLElement;
	canvas: HTMLCanvasElement;
	reach: HTMLElement;
	probe: HTMLElement;
	isles: readonly SkyIsle[];
	front: string;
	/** Today, and the month walked to. */
	now: MonthNo;
	at: MonthNo;
	pad: Pad;
	near: boolean;
	night: boolean;
	/** Reduce Motion, asked each time. */
	calm: () => boolean;
	live: (look: DebtLook, o: { size: number; night: boolean }) => LiveIsle;
	/** A hand brought this one to the front. */
	onfront: (id: string) => void;
	/** The one in front was pressed. */
	onpress: (id: string) => void;
}

export interface OpenSky {
	go: (id: string) => void;
	near: (on: boolean) => void;
	walk: (at: MonthNo) => void;
	/** The range under it, as it stands now. */
	under: (view: RidgeView | null) => void;
	/** The range is another one: what the islands keep clear of is read anew. */
	anew: () => void;
	pad: (to: Pad) => void;
	night: (on: boolean) => void;
	plate: (node: HTMLElement | null) => void;
	fit: (w: number, h: number) => void;
	/** Whether it can be seen at all. */
	sight: (on: boolean) => void;
	free: () => void;
}

interface One {
	isle: SkyIsle;
	node: HTMLElement;
	lamp: HTMLElement;
	live: LiveIsle | null;
	/** What was last told to it, so that it is asked for nothing twice. */
	turned: number | null;
	hour: number | null;
	shown: boolean;
	depth: number;
	foot: Foot | null;
	pose: Pose | null;
}

const GO_MS = 780;
const NEAR_MS = 520;
/** How far the sky is the hand's: it leaves the ridge, the walker and the flags to the range. */
const EDGE = 26;
const WALKER = { half: 28, tall: 82 };
const FLAG = { half: 24, tall: 58 };

/** The links are drawn at 9.4 px on an island 180 wide. */
const pitchOf = (row: Row): number => 9.4 * clamp(row.wide / 170, 0.78, 1.16);

export function openSky(o: SkyOptions): OpenSky {
	const { box, canvas, reach } = o;
	const clock = (): number => performance.now();
	const n = o.isles.length;
	const order = new Map(o.isles.map((isle, i) => [isle.id, i]));
	const last = o.isles.reduce((m, isle) => Math.max(m, isle.end ?? m), o.now + 1);
	const freeName = (id: string): string => `free ${id}`;
	const ended = (isle: SkyIsle, at: MonthNo): boolean => isle.end !== null && at >= isle.end - 0.001;

	let front = order.get(o.front) ?? 0;
	let at = o.at;
	let night = o.night;
	let view: RidgeView | null = null;
	let w = 0;
	let h = 0;
	let square = 0;
	let ground: Ground = { land: [], roof: [] };
	/** What the paper and the flags were before any sheet folded: the islands stay where they hung. It is of one size of the
	 * range, and read anew for another. */
	let still: { roof: readonly number[]; feet: (number | null)[]; size: string } | null = null;
	let pen: ChainPen | null = null;
	let ink: Ink | null = null;
	let plate: HTMLElement | null = null;
	let plated = { w: 0, h: 0 };
	let beside: 'left' | 'right' = 'right';
	let frame = 0;
	let was = 0;
	let dirty = false;
	/** The row as it was last drawn, and whether the walker has gone on since: only the plate minds where they are. */
	let laid: Row | null = null;
	let gone = false;
	let dead = false;
	let seen = true;
	let arrived = false;

	const turn = new Turn();
	turn.put(front);
	const swing = new Swing();
	const dials = new Dials({ near: o.near ? 1 : 0, here: 1, beside: 1, down: 0, ...o.pad });
	for (const isle of o.isles) dials.set(freeName(isle.id), ended(isle, at) ? 1 : 0);

	const all: One[] = o.isles.map((isle) => {
		const node = document.createElement('div');
		node.className = 'debt-sky-one';
		// by which the search finds where its picture is to land (MA-502)
		node.setAttribute('data-isle', isle.id);
		const lamp = document.createElement('i');
		lamp.className = 'debt-sky-lamp';
		node.append(lamp);
		return { isle, node, lamp, live: null, turned: null, hour: null, shown: false, depth: 0, foot: null, pose: null };
	});

	/* ---------- where things are ---------- */

	const padNow = (): Pad => ({
		top: dials.get('top'),
		right: dials.get('right'),
		bottom: dials.get('bottom'),
		left: dials.get('left')
	});

	function room(): RowRoom {
		const e = dials.get('near');
		const feet = all.map(({ foot }, i): Foot | null => {
			if (!foot) return null;
			const y = still?.feet[i] ?? foot.y;
			return { x: foot.x, y: mix(Math.min(y, foot.y), foot.y, e) };
		});
		const { roof } = ground;
		return { w, h, pad: padNow(), feet, roof: (x) => over(roof, x) };
	}

	/** Reads the range again: the paper's edge, and where each flag stands. */
	function look(): void {
		const wide = square * WIDE || 150;
		const read = survey({ view, from: o.now, w, h, wide });
		for (const one of all) {
			const { end, id } = one.isle;
			if (end === null || !view) {
				one.foot = null;
				continue;
			}
			const foot = view.foot(id) ?? { x: view.x(end), y: view.y(end) };
			// while one is lifted the range has no place for the others' flags: they stay where they were
			if (Number.isFinite(foot.x) && Number.isFinite(foot.y)) one.foot = foot;
			else one.foot ??= { x: w * 0.8, y: h * 0.8 };
		}
		const size = view ? `${String(view.width)} ${String(view.height)} ${String(wide)}` : '';
		if (still?.size !== size)
			still = view ? { roof: read.roof, feet: all.map(({ foot }) => foot?.y ?? null), size } : null;
		ground = still ? { land: read.land, roof: higher(read.roof, still.roof) } : read;
	}

	/** How large the live ones are drawn: they are scaled from there, so it is a little over the largest. */
	function resize(): void {
		const wish = Math.round(Math.min(squareOf(room()) * 1.18, 340));
		if (Math.abs(wish - square) <= square * 0.08) return;
		square = wish;
		for (const one of all) {
			one.live?.size(square);
			seat(one);
		}
	}
	function seat({ live, lamp, node }: One): void {
		node.style.setProperty('--size', `${String(square)}px`);
		if (live) live.node.style.left = live.node.style.top = `${String(-square / 2)}px`;
		lamp.style.opacity ||= '0';
	}
	function make(one: One): LiveIsle {
		if (one.live) return one.live;
		const { what, tone, nth, where, form, repaid } = one.isle;
		one.live = o.live({ what, tone, nth, where, form, repaid }, { size: square, night });
		one.live.node.setAttribute('aria-hidden', 'true');
		one.node.append(one.live.node);
		box.insertBefore(one.node, reach);
		seat(one);
		return one.live;
	}

	/* ---------- drawing ---------- */

	const hourNow = (): number => Math.round(clamp((at - o.now) / (last - o.now), 0, 1) * 14) / 14;

	function place(one: One, row: Row, space: RowRoom, i: number): void {
		const f = dials.get(freeName(one.isle.id));
		const now = { at: give(turn.x, n), near: dials.get('near'), here: dials.get('here') };
		const p = (one.pose = poseOf(row, space, i, f, now));
		const shown = p.seen > 0.02;
		if (shown !== one.shown) {
			one.shown = shown;
			one.node.style.visibility = shown ? '' : 'hidden';
		}
		if (!shown) return;
		const live = make(one);
		const { style } = one.node;
		style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,0) scale(${(p.square / square).toFixed(4)})`;
		style.opacity = p.seen.toFixed(3);
		const depth = 40 - Math.round(p.a * 4);
		if (depth !== one.depth) style.zIndex = String((one.depth = depth));
		// it looks towards the front one a little, and turns once as it is let go
		const angle = clamp(p.d, -1.4, 1.4) * 0.52 + glide(part(f, 0.1, 1)) * TAU;
		if (one.turned === null || Math.abs(angle - one.turned) > 0.01) live.turn((one.turned = angle));
		one.lamp.style.opacity = soft(part(f, 0.45, 1)).toFixed(3);
	}

	function chainOf(one: One, row: Row, p: Pose, to: ChainPen, inks: Ink): void {
		const own = inks.of(one.isle.tone);
		const f = dials.get(freeName(one.isle.id));
		const ms = f * FREE_MS;
		const pitch = pitchOf(row);
		const near = soft(1 - p.a);
		/** 1 is the chain in front, whole; 0 a string of beads. */
		const whole = soft(part(near, 0.3, 0.86));
		const thin = (1 - part(near, 0.5, 0.95)) * (1 - dials.get('near')) * (1 - part(f, 0, 0.12));
		const hook = (one.live?.hook.y ?? 0.5 + HOOK) - 0.5;
		const { foot } = one;
		if (foot && ms < 820) {
			const top = { x: p.x, y: p.rest + hook * p.square + pitch * 0.5 * near };
			const strand = hang({ x: foot.x, y: foot.y - pitch * 0.2 }, top, swing.q * mix(0.6, 1, near));
			if (thin > 0.01) to.beads(beadsOf(strand, tailOf(lengthOf(strand), p.a)), p.seen * thin, own, night);
			if (whole > 0.01) {
				const links = letGo(linksOf(strand, pitch), ms, pitch, (x) => over(ground.land, x));
				to.links(links, pitch, p.seen * whole, whole, own);
			}
		}
		if (p.a < 1 && foot) {
			const open = soft(part(f, 0, 0.09)) * (1 - soft(part(f, 0.32, 0.5)));
			to.clasp(p.x, p.y + hook * p.square + pitch * 0.3, pitch * 0.6, open, p.seen * whole, own);
		}
	}

	/** The words of the front one go to its other side in a slide, or at once while nobody sees them. */
	function placePlate(row: Row): void {
		const one = all[clamp(Math.round(give(turn.x, n)), 0, n - 1)];
		const own = one?.pose;
		if (!plate || !own) return;
		const much = clamp((0.44 - own.a) / 0.26, 0, 1) * Math.min(1, own.seen * 1.2);
		const { left, right, side } = plateAt(
			{
				w,
				h,
				pad: row.pad,
				size: plated,
				own,
				foot: one.foot,
				free: dials.get(freeName(one.isle.id)),
				others: all.flatMap((o) => (o !== one && o.pose && o.shown ? [o.pose] : [])),
				flags: all.flatMap((o) => (o !== one && o.foot ? [o.foot] : [])),
				walker: view && Number.isFinite(view.x(at)) ? { x: view.x(at), y: view.y(at) } : null
			},
			beside
		);
		if (side !== beside) {
			beside = side;
			move('beside', side === 'left' ? 0 : 1, much < 0.05 ? 0 : 420);
		}
		const down = (side === 'left' ? left : right).down ? 1 : 0;
		if (dials.goal('down') !== down) move('down', down, much < 0.05 ? 0 : 420);
		const g = dials.get('beside');
		const d = dials.get('down');
		const y = mix(mix(left.y, left.low, d), mix(right.y, right.low, d), g);
		plate.style.transform = `translate3d(${mix(left.x, right.x, g).toFixed(1)}px,${y.toFixed(1)}px,0)`;
		plate.style.opacity = much.toFixed(3);
		// never `visibility`: the keyboard would lose its place on it at every turn
		plate.style.pointerEvents = much < 0.3 ? 'none' : '';
		plate.dataset.side = g < 0.5 ? 'left' : 'right';
	}

	function draw(): void {
		dirty = false;
		if (!w || !h || !n || !view || dead) return;
		const space = room();
		const row = layRow(space);
		all.forEach((one, i) => {
			place(one, row, space, i);
		});
		if (pen && ink) {
			pen.clear(w, h);
			const there = all.filter((one) => one.pose && one.shown).sort((a, b) => (b.pose?.a ?? 0) - (a.pose?.a ?? 0));
			const shadows = there.flatMap(({ pose: p }) => {
				if (!p) return [];
				const wide = p.half * mix(1.9, 2.3, p.lift);
				const x = p.x - p.half * 0.18;
				return [
					{
						x,
						y: over(ground.land, x) + 5 + wide * 0.06,
						w: wide,
						h: wide * 0.27,
						much: p.seen * mix(0.34, 0.2, p.lift)
					}
				];
			});
			pen.shadows(ground.land, CELL, shadows, ink);
			for (const one of there) if (one.pose) chainOf(one, row, one.pose, pen, ink);
		}
		laid = row;
		gone = false;
		placePlate(row);
	}

	/** The light goes over with the walk, one island a frame, the nearest to the front first. */
	function warm(): boolean {
		const hour = hourNow();
		const cold = all.filter((one) => one.live && one.shown && one.hour !== hour);
		const first = cold.sort((a, b) => (a.pose?.a ?? 0) - (b.pose?.a ?? 0))[0];
		first?.live?.sun((first.hour = hour));
		return cold.length > 1;
	}

	/** Which part of the picture a finger can take hold of: the sky, down to the paper and round what stands on it, and the
	 * front island wherever it is. */
	function takeable(): void {
		if (!w) return;
		const walker = view ? { x: view.x(at), y: view.y(at) } : null;
		const own = all[front]?.pose;
		const points: string[] = [];
		for (let x = 0; x <= w + CELL; x += CELL * 2) {
			let y = over(ground.land, x) - EDGE;
			for (const { foot } of all) if (foot && Math.abs(foot.x - x) < FLAG.half) y = Math.min(y, foot.y - FLAG.tall);
			if (own && Math.abs(own.x - x) < own.half * 0.9) y = Math.max(y, own.y + HOOK * own.square * 0.6);
			if (walker && Math.abs(walker.x - x) < WALKER.half) y = Math.min(y, walker.y - WALKER.tall);
			points.push(`${String(x)}px ${String(Math.max(0, Math.round(y)))}px`);
		}
		reach.style.clipPath = `polygon(0 0, ${points.join(', ')}, 100% 0)`;
	}

	/* ---------- time ---------- */

	function wake(): void {
		if (frame || dead || !seen) return;
		was ||= clock();
		frame = requestAnimationFrame(tick);
	}
	function touch(): void {
		dirty = true;
		wake();
	}
	function tick(): void {
		frame = 0;
		if (dead || !seen) return;
		const now = clock();
		const dt = clamp((now - was) / 1000, 0, 0.05);
		was = now;
		const moves = dials.tick(now);
		const turning = turn.moving;
		const spins = turn.tick(now);
		hand.rest(now);
		const hung = swing.q;
		if (o.calm()) swing.still();
		const swings = !o.calm() && swing.tick(turn.v, dt);
		if (moves.changed || turning || swing.q !== hung) dirty = true;
		face();
		if (dirty) draw();
		else if (gone && laid) {
			gone = false;
			placePlate(laid);
		}
		const warms = warm();
		if (moves.live || spins || swings || warms || hand.holds || dirty) wake();
		else {
			was = 0;
			takeable();
		}
	}
	function move(name: string, to: number, ms: number, ease = glide): void {
		dials.move(name, to, { now: clock(), ms: o.calm() || !w ? 0 : ms, ease });
		touch();
	}
	function spring(to: number, ms: number): void {
		turn.spring(clamp(to, 0, Math.max(0, n - 1)), o.calm() || !w ? 0 : ms, clock());
		touch();
	}

	/** Another one is in front, or is on its way there: said at once, for it is the hand that did it. */
	function face(): void {
		const now = clamp(Math.round(turn.goal), 0, Math.max(0, n - 1));
		if (now === front) return;
		front = now;
		const one = o.isles[front];
		if (one) o.onfront(one.id);
	}
	/** The first time there is a range to hang over: they come up from below, the row still turning to its place. */
	function arrive(): void {
		if (arrived || !w || !view) return;
		arrived = true;
		if (o.calm()) return;
		dials.set('here', 0);
		move('here', 1, 760, even);
		turn.x = front + (front ? -0.55 : 0.55);
		spring(front, 1150);
	}
	/** Sends `i` to the front. Of a very long way only the last steps are shown. */
	function send(i: number): void {
		if (Math.abs(i - turn.x) > 9 && w && !o.calm()) {
			turn.x = i + (i > turn.x ? -4 : 4);
			turn.v = 0;
			dials.set('here', 0.3);
			move('here', 1, 420, even);
		}
		spring(i, GO_MS);
	}

	const hand = takeHand(box, {
		// it is told of three at least, which have no ends; this row keeps its own two (`give`, `spring`)
		what: () => ({
			turn,
			many: Math.max(3, n),
			step: () => (w ? stepOf(layRow(room()), room(), turn.x, dials.get('near')) : 200)
		}),
		awake: () => !dead && n > 0 && w > 0,
		spring: (_, to, ms) => {
			spring(to, ms);
		},
		moved: touch,
		press(x, y) {
			const i = underOf(x, y);
			if (i === null) return;
			const one = o.isles[i];
			if (i === front && one) o.onpress(one.id);
			else {
				send(i);
				face();
			}
		},
		go(by) {
			// at an end it gives a little
			if (front + by < 0 || front + by > n - 1) turn.v = by * 1.6;
			send(clamp(front + by, 0, n - 1));
			face();
		},
		back: () => false
	});

	/** Which island is there, in the window's px: the nearest to the front of those it hits. */
	function underOf(clientX: number, clientY: number): number | null {
		const b = box.getBoundingClientRect();
		const k = b.width / w || 1;
		const x = (clientX - b.left) / k;
		const y = (clientY - b.top) / k;
		let got: number | null = null;
		let least = Infinity;
		all.forEach(({ pose: p }, i) => {
			if (!p || p.seen < 0.3 || p.a >= least) return;
			if (Math.abs(x - p.x) > Math.max(24, p.half)) return;
			if (y < p.y - TOP * p.square - 4 || y > p.y + HOOK * p.square + 6) return;
			got = i;
			least = p.a;
		});
		return got;
	}
	function hover(e: PointerEvent): void {
		if (e.pointerType !== 'mouse' || e.buttons) return;
		box.classList.toggle('is-over', e.target === reach && underOf(e.clientX, e.clientY) !== null);
	}
	reach.addEventListener('pointermove', hover);

	function colours(): void {
		ink = inkOf(asker(o.probe), night);
	}
	colours();

	return {
		go(id) {
			const i = order.get(id);
			if (i === undefined || i === front) return;
			front = i;
			send(i);
		},
		near(on) {
			move('near', on ? 1 : 0, NEAR_MS);
		},
		walk(to) {
			gone ||= to !== at;
			at = to;
			for (const isle of o.isles) {
				const name = freeName(isle.id);
				const goal = ended(isle, to) ? 1 : 0;
				if (dials.goal(name) !== goal) move(name, goal, FREE_MS * Math.abs(goal - dials.get(name)), even);
			}
			wake();
		},
		under(to) {
			view = to;
			if (!w) return;
			look();
			resize();
			arrive();
			// in the same frame as the range, so that no chain ever leaves its flag
			if (seen) draw();
			wake();
		},
		anew() {
			still = null;
			if (w) {
				look();
				touch();
			}
		},
		pad(to) {
			for (const [name, px] of Object.entries(to)) if (dials.goal(name) !== px) move(name, px as number, 320);
		},
		night(on) {
			if (on === night) return;
			night = on;
			colours();
			for (const one of all) one.live?.night(on);
			touch();
		},
		plate(node) {
			plate = node;
			plated = { w: node?.offsetWidth ?? 0, h: node?.offsetHeight ?? 0 };
			touch();
		},
		fit(to, tall) {
			if (!to || !tall) return;
			[w, h] = [to, tall];
			const q = Math.min(2, window.devicePixelRatio || 1);
			canvas.width = Math.round(w * q);
			canvas.height = Math.round(h * q);
			const cx = canvas.getContext('2d') as Pen | null;
			pen = cx ? new ChainPen(cx, q) : null;
			if (plate) plated = { w: plate.offsetWidth, h: plate.offsetHeight };
			still = null;
			look();
			resize();
			look();
			arrive();
			draw();
			takeable();
			wake();
		},
		sight(on) {
			seen = on;
			was = 0;
			if (on) touch();
		},
		free() {
			dead = true;
			cancelAnimationFrame(frame);
			hand.free();
			reach.removeEventListener('pointermove', hover);
			for (const one of all) {
				one.live?.free();
				one.node.remove();
			}
		}
	};
}
