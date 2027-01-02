/** The turning islands in three.js (MA-497): the canvas, the moments, and the whole contract of `World`. Where things
 * stand is `ring.ts`, how they are framed `camera.ts`, what they are `stage.ts`, how they move `moves.ts`, and the finger
 * `hand.ts`; here they meet. A frame is drawn only when something has moved: at rest, out of sight or in a hidden tab
 * nothing runs. Only `open.ts` imports this file, with three.js, once the page's figures are there. */
import type * as THREE from 'three';
import {
	betweenPoses,
	hopPose,
	islePose,
	LENS,
	focalOf,
	project,
	ringPose,
	thingPose,
	type Glass,
	type Pose,
	type Scenery
} from './camera.ts';
import { takeHand, type Turned } from './hand.ts';
import { Dials, even, fall, glide, out, Swing, Turn, type Ease } from './moves.ts';
import {
	angleAt,
	clamp,
	ends,
	geo,
	LAND,
	mix,
	nearest,
	placeOf,
	roomOf,
	shortWay,
	soft,
	standOf,
	type Round,
	type Stand
} from './ring.ts';
import { arcAt, groundCss } from './sky.ts';
import { makeStage, tagOf, type Built, type Moment, type Stage, type StageIsle, type StageStone } from './stage.ts';
import { crowned } from './tops.ts';
import type {
	Box,
	IsleKind,
	Level,
	MonthPose,
	Pick,
	Spot,
	Three,
	World,
	WorldEvents,
	WorldOptions,
	WorldPad
} from './types.ts';

type Ears = { [K in keyof WorldEvents]?: ((said: WorldEvents[K]) => void)[] };

/** What only `open.ts` says. */
export interface Opening {
	/** The canvas goes before this one: over the drawn world, under the page's own marks. */
	before: ChildNode | null;
	/** The graphics were lost, or drawing failed: another world has to take over. */
	lost: (why: unknown) => void;
	/** The islands, when they were built beforehand. */
	built?: Built | undefined;
}

/** What is drawn, for measuring. */
export interface Drawn {
	triangles: number;
	calls: number;
	frames: number;
}
export interface RealWorld extends World {
	readonly drawn: Readonly<Drawn>;
}

const NOWHERE: Box = { l: 0, t: 0, r: 0, b: 0 };
/** How long the canvas takes to come up over the drawn world. */
export const FADE_MS = 260;
/** The mouse has slowed enough to be asked what it is over. */
const OVER_MS = 40;

export function makeWorld(T: Three, o: WorldOptions, opening: Opening): RealWorld {
	const { host, isles, stones } = o;
	const count = isles.length;
	const round: Round = { n: count, closed: count > 2 };
	const index = new Map(isles.map((k, i) => [k.id, i]));
	const ears: Ears = {};
	const say = <K extends keyof WorldEvents>(event: K, said: WorldEvents[K]): void => {
		for (const f of [...(ears[event] ?? [])]) f(said);
	};
	const clock = (): number => performance.now();

	let { hidden, night } = o;
	let front = Math.max(0, o.front === undefined ? 0 : (index.get(o.front) ?? 0));
	/** The island whose things are being looked at, which stays while the camera leaves it. */
	let lead = front;
	let level: Level = o.level ?? 0;
	let thing: string | null = o.thing ?? null;
	let lit: ((record: string, kind: IsleKind) => boolean) | null = null;

	/* Everything that moves is a number here, but for the two that belong to the hand and its spring: which island is in
	   front, and which of its things. */
	const pad: WorldPad = { top: 0, right: 0, bottom: 0, left: 0, ...o.pad };
	const dials = new Dials({
		near: level ? 1 : 0,
		at: level === 2 ? 1 : 0,
		even: hidden ? 1 : 0,
		rise: 1,
		top: pad.top,
		right: pad.right,
		bottom: pad.bottom,
		left: pad.left
	});
	for (const k of isles) dials.set(`part:${k.id}`, 1);
	for (const s of stones) {
		dials.set(`left:${s.id}`, s.part);
		dials.set(`gone:${s.id}`, s.part > 0 ? 0 : 1);
	}
	const turn = new Turn();
	const step = new Turn();
	const swing = new Swing();
	turn.put(front);
	/** A flight from where the camera was, over everything between. */
	let leap: { pose: Pose; yaws: number[] } | null = null;

	const drawn: Drawn = { triangles: 0, calls: 0, frames: 0 };
	let stage: Stage | null = null;
	let ready = opening.built;
	let size = { w: host.clientWidth, h: host.clientHeight };
	/** The last frame's own numbers: what `at` answers from. */
	let shown: { pose: Pose; glass: Glass } | null = null;
	let frame = 0;
	let last = 0;
	let dirty = false;
	/** It has moved since it last came to rest. */
	let stirred = false;
	let inSight = true;
	let dead = false;

	/* ---------- the canvas ---------- */

	const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
	renderer.autoClear = false;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.PCFShadowMap;
	renderer.shadowMap.autoUpdate = false;
	renderer.info.autoReset = false;
	const canvas = renderer.domElement;
	canvas.setAttribute('aria-hidden', 'true');
	canvas.style.cssText = `position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity ${String(o.calm ? 0 : FADE_MS)}ms linear`;
	canvas.addEventListener('webglcontextlost', (e) => {
		e.preventDefault();
		fail('The graphics were lost.');
	});
	const eye = new T.PerspectiveCamera(LENS, 1, 1, 200);
	const flat = new T.OrthographicCamera(0, 1, 0, 1, -10, 10);

	function fail(why: unknown): void {
		if (!dead) opening.lost(why);
	}

	/* ---------- one moment ---------- */

	const glassNow = (): Glass => {
		const now = {
			top: dials.get('top'),
			right: dials.get('right'),
			bottom: dials.get('bottom'),
			left: dials.get('left')
		};
		return { ...size, pad: now, room: roomOf(size, now) };
	};

	/** Poses are worked out once for a glass: a turn reads two of them in every frame. */
	const poses = new Map<string, Pose>();
	let posesFor = '';
	function pose(name: string, make: () => Pose): Pose {
		const there = poses.get(name);
		if (there) return there;
		const made = make();
		poses.set(name, made);
		return made;
	}
	function sceneryNow(s: Stage): Scenery {
		const glass = glassNow();
		const key = [glass.w, glass.h, glass.room.w, glass.room.h, dials.get('even')].join();
		if (key !== posesFor) {
			posesFor = key;
			poses.clear();
		}
		return s.scenery(glass, dials.get('even'));
	}

	const orderOf = (i: number): string[] => stage?.isles[i]?.order ?? [];
	function thingAt(s: Stage, view: Scenery, i: number, n: number): Pose {
		return pose(`thing ${String(i)} ${String(n)}`, () => {
			const isle = s.isles[i];
			const it = isle?.things[isle.order[n] ?? ''];
			return it ? thingPose(it, view.lay, view.glass) : islePose(isle?.top ?? LAND, view.lay, view.glass);
		});
	}
	/** The two things the step lies between, and how far from one to the other. */
	function thingsNow(s: Stage, view: Scenery): [Pose, Pose, number] {
		const n = Math.max(1, orderOf(lead).length);
		const [a, b, f] = ends(step.x, n, n > 2);
		return [thingAt(s, view, lead, a), thingAt(s, view, lead, b), f];
	}

	/** The camera now, and where it would be before the ring, whatever the level: the sky and the stones on the ground are
	 * measured from there. */
	function lookNow(s: Stage, view: Scenery, place = turn.x): { pose: Pose; rest: Pose } {
		const near = dials.get('near');
		const at = dials.get('at');
		const [a, b, f] = ends(place, count, view.ring.closed);
		const ring = (i: number): Pose => pose(`ring ${String(i)}`, () => ringPose(i, view));
		const isle = (i: number): Pose =>
			pose(`isle ${String(i)}`, () => islePose(s.isles[i]?.top ?? LAND, view.lay, view.glass));
		const rest = betweenPoses(ring(a), ring(b), soft(f));
		let now = rest;
		if (near > 0) now = betweenPoses(rest, betweenPoses(isle(a), isle(b), soft(f)), near);
		if (at > 0) now = betweenPoses(now, hopPose(...thingsNow(s, view)), at);
		return { pose: leap ? betweenPoses(leap.pose, now, dials.get('leap')) : now, rest };
	}

	function standsNow(view: Scenery, place = turn.x): Stand[] {
		const now = { turn: angleAt(view.ring, place), near: dials.get('near'), even: dials.get('even') };
		return isles.map((k, i) => {
			const own = { r: view.radii[i] ?? 0, part: dials.get(`part:${k.id}`), lift: dials.get(`lift:${k.id}`) };
			return standOf(i, view.ring, view.lay, own, now);
		});
	}

	function momentNow(s: Stage): Moment {
		const view = sceneryNow(s);
		const { pose, rest } = lookNow(s, view);
		const { glass } = view;
		const near = dials.get('near');
		const at = dials.get('at');
		const hour = clamp(dials.get('hour'), 0, 1);
		const stands = standsNow(view);
		const yaws = stands.map((stand, i) => {
			let yaw = stand.yaw;
			if (i === lead && at > 0) {
				const [a, b, f] = thingsNow(s, view);
				yaw = mix(yaw, mix(a.yaw, b.yaw, f), at);
			}
			return leap ? mix(leap.yaws[i] ?? yaw, yaw, dials.get('leap')) : yaw;
		});
		const way = arcAt(hour, glass);
		// the page's own sun is where the page says; ours leans out of the way as we come nearer
		const sun =
			o.sun === false
				? null
				: o.sun
					? o.sun(hour)
					: { x: way.x + glass.room.w * 0.05 * near * (1 - 2 * hour), y: way.y - 20 * near };
		return {
			glass,
			lay: view.lay,
			ring: view.ring,
			turn: angleAt(view.ring, turn.x),
			pose,
			rest,
			stands,
			yaws,
			near,
			at,
			rise: dials.get('rise'),
			first: front,
			even: dials.get('even'),
			swing: swing.q,
			hour,
			sun,
			density: renderer.getPixelRatio(),
			left: (id) => dials.get(`left:${id}`),
			fallen: (id) => dials.get(`gone:${id}`),
			dim: dials.get('dim'),
			was: dials.get('was')
		};
	}

	/** What the shadows were last drawn for: they are drawn again only when the light or a thing in it has moved, not when
	 * the camera alone has. */
	let cast = '';
	function castNow(now: Moment, s: Stage): string {
		const { sun } = s.light;
		return [
			now.swing,
			...sun.position.toArray(),
			sun.shadow.camera.right,
			now.rise,
			...now.stands.flatMap((p, i) => [p.x, p.y, p.z, p.r, now.yaws[i] ?? 0]),
			...stones.flatMap((x) => [now.left(x.id), now.fallen(x.id)]),
			now.rest.x
		]
			.map((x) => x.toFixed(4))
			.join();
	}

	function draw(s: Stage): void {
		const now = momentNow(s);
		const { pose, glass } = now;
		shown = { pose, glass };
		s.set(now);
		eye.aspect = size.w / size.h;
		eye.near = Math.max(0.6, pose.far - 34);
		eye.far = pose.far + 80;
		eye.position.set(pose.x, pose.y + Math.sin(pose.up) * pose.far, pose.z + Math.cos(pose.up) * pose.far);
		eye.rotation.set(-pose.up, 0, 0);
		// the middle of the picture is the middle of what is left clear
		const { room } = glass;
		eye.setViewOffset(
			size.w,
			size.h,
			-(glass.pad.left + room.w / 2 - size.w / 2),
			-(glass.pad.top + room.h / 2 - size.h / 2),
			size.w,
			size.h
		);
		eye.updateMatrixWorld(true);
		flat.right = size.w;
		flat.bottom = size.h;
		flat.updateProjectionMatrix();
		const casts = castNow(now, s);
		renderer.shadowMap.needsUpdate = casts !== cast;
		cast = casts;
		renderer.info.reset();
		renderer.clear();
		renderer.render(s.sky.scene, flat);
		renderer.render(s.scene, eye);
		drawn.triangles = renderer.info.render.triangles;
		drawn.calls = renderer.info.render.calls;
		drawn.frames++;
		dirty = false;
		stirred = true;
		canvas.style.opacity = '1';
		say('frame', undefined);
	}

	/* ---------- time ---------- */

	const awake = (): boolean => !dead && stage !== null && inSight && !document.hidden && size.w > 0 && size.h > 0;
	function wake(): void {
		if (frame || !awake()) return;
		last ||= clock();
		frame = requestAnimationFrame(tick);
	}
	function touch(): void {
		dirty = true;
		wake();
	}
	function tick(): void {
		frame = 0;
		if (!stage || !awake()) return;
		const now = clock();
		const dt = clamp((now - last) / 1000, 0, 0.05);
		last = now;
		try {
			const moves = dials.tick(now);
			const turning = [turn, step].filter((x) => x.moving);
			const spinning = turning.map((x) => x.tick(now)).some(Boolean);
			hand.rest(now);
			const hung = swing.q;
			if (o.calm || dials.get('near') > 0.9) swing.still();
			const swinging = !o.calm && dials.get('near') <= 0.9 && swing.tick(turn.v, dt);
			if (moves.changed || turning.length || swing.q !== hung) dirty = true;
			face();
			// what was said may have ended this world
			if (!awake()) return;
			if (dirty) draw(stage);
			if (moves.live || spinning || swinging || hand.holds || dirty) wake();
			else {
				last = 0;
				if (stirred && !hand.rolls) {
					stirred = false;
					say('settle', undefined);
				}
			}
		} catch (e) {
			fail(e);
		}
	}

	/** Sends numbers on their way, at once under Reduce Motion or before anything is drawn. */
	function move(to: Record<string, number>, ms: number, ease: Ease = out, done?: () => void): void {
		const names = Object.keys(to);
		names.forEach((name, i) => {
			dials.move(name, to[name] ?? 0, {
				now: clock(),
				ms: o.calm || !stage ? 0 : ms,
				ease,
				...(done && i === names.length - 1 ? { done } : {})
			});
		});
		touch();
	}
	function spring(which: Turn, to: number, ms: number): void {
		which.spring(to, o.calm || !stage ? 0 : ms, clock());
		touch();
	}

	/** Who is in front has changed: said as soon as it is on its way there. */
	function face(): void {
		if (!count) return;
		const now = nearest(round, turn.goal);
		if (now !== front && level < 2) {
			front = now;
			thing = null;
			say('front', kindAt(front));
		}
		if (level !== 2) return;
		const order = orderOf(front);
		if (!order.length) return;
		const at = Math.round(step.goal);
		const n = order.length;
		const next = order[n > 2 ? ((at % n) + n) % n : clamp(at, 0, n - 1)];
		if (next !== undefined && next !== thing) {
			thing = next;
			say('thing', next);
		}
	}
	const kindAt = (i: number): IsleKind => isles[i]?.id ?? 'property';

	/* ---------- the hand ---------- */

	function turned(): Turned {
		return level === 2
			? { turn: step, many: orderOf(front).length, step: stepPx }
			: { turn, many: count, step: turnPx };
	}
	/** How far what is in front travels for one step of the ring, in px, from here. */
	function turnPx(): number {
		if (!stage) return 200;
		const s = stage;
		const view = sceneryNow(s);
		const i = nearest(view.ring, turn.x);
		const x = (place: number): number => {
			const stand = standsNow(view, place)[i];
			return stand ? project(stand, lookNow(s, view, place).pose, view.glass).x : 0;
		};
		return Math.max(90, Math.abs(x(turn.x + 0.03) - x(turn.x - 0.03)) / 0.06);
	}
	function stepPx(): number {
		if (!stage) return 200;
		const view = sceneryNow(stage);
		const [a, b] = thingsNow(stage, view);
		return clamp(
			(Math.abs(a.across - b.across) * focalOf(view.glass)) / geo(a.far, b.far, 0.5),
			120,
			view.glass.room.w * 0.8
		);
	}
	const hand = takeHand(host, {
		what: turned,
		awake: () => !dead && stage !== null && count > 0,
		spring,
		moved: touch,
		press(clientX, clientY) {
			const pick = pickFrom({ clientX, clientY });
			if (pick) say('pick', pick);
		},
		go: (by) => {
			world.go(by);
		},
		back() {
			if (!level) return false;
			world.near(level === 2 ? kindAt(front) : null);
			return true;
		}
	});

	/** A mouse at rest over something a press would go to says so. Looking through the whole scene takes longer than a frame
	 * can spare, so it is asked once the mouse has slowed, and never while anything turns. */
	let asks: ReturnType<typeof setTimeout> | undefined;
	function hover(e: PointerEvent): void {
		clearTimeout(asks);
		if (e.pointerType !== 'mouse' || e.buttons) return;
		if (e.target !== canvas && e.target !== host) {
			host.classList.remove('is-over');
			return;
		}
		asks = setTimeout(() => {
			if (!frame) host.classList.toggle('is-over', goes(pickFrom(e)));
		}, OVER_MS);
	}
	/** Whether a press there leads anywhere: the island already near, and the thing already near, do not. */
	const goes = (pick: Pick | null): boolean =>
		pick !== null &&
		(level === 0 ||
			pick.stone !== null ||
			pick.kind !== kindAt(front) ||
			(pick.record !== null && pick.record !== thing));

	/* ---------- where things are, and what is under a finger ---------- */

	interface Seen extends Spot {
		/** Which island it belongs to; null on the ground. */
		isle: number | null;
		/** How far off, and the height its middle is at. */
		far: number;
		middle: number;
		gone: boolean;
	}
	const spare = new T.Vector3();

	/** The box of something `r` to either side of `at`, from `foot` to `head`. */
	function seenOf(
		at: THREE.Vector3,
		o: { r: number; head: number; foot: number },
		rest: { isle: number | null; front: boolean; gone?: boolean }
	): Seen | null {
		if (!shown) return null;
		const { pose, glass } = shown;
		const c = project(at, pose, glass);
		const head = project({ x: at.x, y: at.y + o.head, z: at.z }, pose, glass).y;
		const foot = project({ x: at.x, y: at.y + o.foot, z: at.z }, pose, glass).y;
		const r = o.r * c.k;
		return {
			x: c.x,
			y: head,
			low: { x: c.x, y: foot },
			box: { l: c.x - r, t: head, r: c.x + r, b: foot },
			size: r,
			seen: true,
			front: rest.front,
			isle: rest.isle,
			far: c.d,
			middle: rest.isle !== null && o.foot < 0 && o.head > 0 ? c.y : (head + foot) / 2,
			gone: rest.gone ?? false
		};
	}
	function seenIsle(isle: StageIsle): Seen | null {
		const { k } = isle;
		isle.hold.getWorldPosition(spare);
		return seenOf(
			spare,
			{ r: LAND * k, head: isle.top * k, foot: isle.low * k },
			{ isle: isle.i, front: isle.i === front }
		);
	}
	function seenStone(s: StageStone): Seen | null {
		s.block.getWorldPosition(spare);
		const k = s.k * (s.on === null ? 1 : s.hold.scale.x);
		const high = s.h * k;
		const head = s.on === null ? high : 0;
		const size = { r: (s.w * k) / 2, head, foot: head - high };
		return seenOf(spare, size, { isle: s.on, front: s.on === null || s.on === front, gone: !s.hold.visible });
	}
	function seenThing(isle: StageIsle, id: string): Seen | null {
		const it = isle.things[id];
		if (!it) return null;
		const { k } = isle;
		spare.set(it.at[0] * k, it.at[1] * k, it.at[2] * k).applyMatrix4(isle.hold.matrixWorld);
		const is = level === 2 ? id === thing : isle.i === front;
		return seenOf(spare, { r: it.r * k, head: it.h * k, foot: 0 }, { isle: isle.i, front: is });
	}
	function find(id: string): Seen | null {
		if (!stage || !shown) return null;
		const kind = index.get(id as IsleKind);
		const isle = kind === undefined ? undefined : stage.isles[kind];
		if (isle) return seenIsle(isle);
		const owed = stage.stones.find((s) => s.id === id);
		if (owed) return seenStone(owed);
		// the island in front first: the same record is never on two, but the search is shorter
		for (let i = 0; i < count; i++) {
			const on = stage.isles[(front + i) % count];
			const seen = on && seenThing(on, id);
			if (seen) return seen;
		}
		return null;
	}

	function at(id: string): Spot {
		const it = size.w ? find(id) : null;
		if (!it) {
			const { pad: p, room } = glassNow();
			return {
				x: p.left + room.w / 2,
				y: p.top + room.h / 2,
				seen: false,
				front: false,
				box: NOWHERE,
				low: { x: 0, y: 0 },
				size: 0
			};
		}
		/* Seen: in the picture, and no nearer island stands before it. */
		let seen = !it.gone && it.x > 4 && it.x < size.w - 4 && it.y > -8 && it.y < size.h - 4;
		if (seen && it.isle !== null && !it.front)
			seen = !stage?.isles.some((isle) => {
				const k = isle.i === it.isle ? null : seenIsle(isle);
				return (
					k !== null &&
					k.far < it.far - 0.5 &&
					it.x > k.box.l + k.size * 0.25 &&
					it.x < k.box.r - k.size * 0.25 &&
					it.middle > k.box.t + 6 &&
					it.middle < k.box.b - k.size * 0.3
				);
			});
		const spot = { x: it.x, y: it.y, seen, front: it.front, box: it.box, low: it.low, size: it.size };
		const top = it.isle === null ? undefined : stage?.isles[it.isle]?.tops.get(id);
		return top ? crowned(spot, top) : spot;
	}

	const ray = new T.Raycaster();
	/** The same, from the window's px. */
	function pickFrom({ clientX, clientY }: { clientX: number; clientY: number }): Pick | null {
		const box = host.getBoundingClientRect();
		// a page that is being scaled is pressed in its own px
		const scale = box.width / size.w || 1;
		return pickAt((clientX - box.left) / scale, (clientY - box.top) / scale);
	}
	/** What is under the finger: the thing itself, or the nearest within a thumb's reach, since a thumb is wider than a
	 * sapling. */
	function pickAt(x: number, y: number): Pick | null {
		if (!stage || !shown) return null;
		const s = stage;
		const named = (kind: number | null, record: string | null, owed: string | null): Pick => ({
			kind: kind === null ? null : kindAt(kind),
			record,
			stone: owed
		});
		ray.setFromCamera(new T.Vector2((x / size.w) * 2 - 1, 1 - (y / size.h) * 2), eye);
		const holds = [...s.isles.map((i) => i.hold), ...s.stones.filter((q) => q.on === null).map((q) => q.hold)];
		const hit = ray.intersectObjects(
			holds.filter((h) => h.visible),
			true
		)[0];
		let got: Pick | null = null;
		if (hit) {
			const tag = tagOf(hit.object);
			const kind = tag.kind ?? null;
			got = tag.stone ? named(kind, null, tag.stone) : named(kind, kind === front ? (tag.record ?? null) : null, null);
		}
		if (got?.record || got?.stone) return got;

		const away = (seen: Seen | null): number => {
			if (!seen || seen.gone) return Infinity;
			const { l, t, r, b } = seen.box;
			return Math.hypot(Math.max(0, l - x, x - r), Math.max(0, t - y, y - b));
		};
		const closest = (list: readonly (readonly [Seen | null, Pick])[], within: number): Pick | null => {
			let best = within;
			let near: Pick | null = null;
			for (const [seen, pick] of list) {
				const far = away(seen);
				if (far >= best) continue;
				best = far;
				near = pick;
			}
			return near;
		};
		const isle = s.isles[front];
		if (level && isle && (!got || got.kind === isle.id)) {
			const things = isle.order.map((id) => [seenThing(isle, id), named(front, id, null)] as const);
			const near = closest(things, got ? 22 : 16);
			if (near) return near;
		}
		return (
			got ??
			closest(
				[
					...s.stones.map((q) => [seenStone(q), named(q.on, null, q.id)] as const),
					...s.isles.map((i) => [seenIsle(i), named(i.i, null, null)] as const)
				],
				26
			)
		);
	}

	/* ---------- the contract ---------- */

	function goTo(i: number, ms: number): void {
		spring(turn, placeOf(round, turn.to, i), ms);
	}
	/** A thing that is not next door is flown to from here, not walked to past all the others. */
	function fly(i: number): void {
		if (shown && stage && !o.calm) {
			leap = { pose: shown.pose, yaws: stage.isles.map((isle) => isle.hold.rotation.y) };
			dials.set('leap', 0);
			move({ leap: 1 }, 780, glide, () => {
				leap = null;
			});
		}
		step.put(i);
	}
	/** To one thing of the island in front; false when it has none by that name. */
	function toThing(id: string): boolean {
		const order = orderOf(front);
		const i = order.indexOf(id);
		// before anything stands there is nothing to look for: `build` sees to it
		if (!stage) return true;
		if (i < 0) return false;
		const n = order.length;
		const beside = dials.get('at') > 0.02;
		if (beside && lead === front) {
			const to = n > 2 ? shortWay(Math.round(step.to), i, n) : i;
			if (n > 2 && Math.abs(to - Math.round(step.to)) > 2) fly(i);
			else spring(step, to, 760);
			return true;
		}
		lead = front;
		if (beside) fly(i);
		else step.put(i);
		return true;
	}

	const world: RealWorld = {
		get front() {
			return count ? kindAt(front) : null;
		},
		get level() {
			return level;
		},
		get thing() {
			return thing;
		},
		get real() {
			return stage !== null;
		},
		drawn,
		go(to, how) {
			if (!count) return;
			if (typeof to === 'number') {
				const { turn: which, many } = turned();
				const next = Math.round(which.to) + to;
				if (many) spring(which, many > 2 ? next : ((next % many) + many) % many, how?.ms ?? 760);
			} else {
				const i = index.get(to);
				if (i === undefined) return;
				if (level === 2) {
					level = 1;
					thing = null;
					move({ at: 0 }, 640, glide);
					say('level', 1);
				}
				goTo(i, how?.ms ?? 800);
			}
			face();
		},
		near(to) {
			const kind = typeof to === 'string' ? to : to?.kind;
			const record = to && typeof to === 'object' ? to.record : null;
			const i = kind === undefined ? front : index.get(kind);
			if (i === undefined) return;
			const was = level;
			level = to ? (record === null ? 1 : 2) : 0;
			const far = i !== front;
			if (level < 2 || far) thing = null;
			if (far) {
				goTo(i, 860);
				front = i;
			}
			if (record !== null) {
				const there = toThing(record);
				thing = there ? record : null;
				if (!there) level = 1;
			}
			// all the way in or out at once takes a little longer than one level
			const ms = Math.abs(level - was) === 2 ? 900 : 780;
			move({ near: level ? 1 : 0 }, ms, glide);
			move({ at: level === 2 ? 1 : 0 }, ms, glide);
			if (far) say('front', kindAt(front));
			if (level !== was) say('level', level);
			if (thing !== null) say('thing', thing);
		},
		month(to: MonthPose, ms = 160) {
			move({ hour: clamp(to.at, 0, 1) }, ms);
			for (const k of isles) {
				const lift = to.lift?.[k.id];
				if (lift !== undefined) move({ [`lift:${k.id}`]: clamp(lift, 0, 1) }, ms);
			}
			for (const { id } of stones) {
				const given = to.stones[id];
				if (given === undefined) continue;
				const left = Math.max(0, given);
				const gone = left > 0 ? 0 : 1;
				move({ [`left:${id}`]: left }, ms);
				// it falls faster and faster; one brought back is there again gently
				if (dials.goal(`gone:${id}`) !== gone)
					move({ [`gone:${id}`]: gone }, ms && (gone ? 460 : 300), gone ? fall : out);
			}
		},
		part(parts, ms = 520) {
			move(Object.fromEntries(isles.map((k) => [`part:${k.id}`, parts ? clamp(parts[k.id] ?? 0, 0, 1) : 1])), ms);
		},
		light(keep) {
			lit = keep;
			if (!stage) return;
			const s = stage;
			dials.set('was', dials.get('dim'));
			dials.set('dim', 0);
			move({ dim: s.keep(keep) ? 1 : 0 }, 320);
			move({ was: 0 }, 320, out, () => {
				if (s === stage) s.kept();
				touch();
			});
		},
		hide(on) {
			if (on === hidden) return;
			hidden = on;
			dials.set('even', on ? 1 : 0);
			again();
		},
		night(on) {
			if (on === night) return;
			night = on;
			again();
		},
		pad(to, ms = 0) {
			Object.assign(pad, to);
			move({ ...pad }, ms, glide);
		},
		at,
		arc: (t) => arcAt(t, glassNow()),
		order: (kind) => [...orderOf(index.get(kind) ?? -1)],
		fit() {
			const next = { w: host.clientWidth, h: host.clientHeight };
			if (!next.w || !next.h || (next.w === size.w && next.h === size.h && shown)) return;
			size = next;
			renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
			renderer.setSize(size.w, size.h, false);
			// a resized canvas is empty until it is drawn: now, not in the next frame
			now();
		},
		free() {
			dead = true;
			cancelAnimationFrame(frame);
			hand.free();
			clearTimeout(asks);
			host.removeEventListener('pointermove', hover);
			host.classList.remove('is-over');
			sight.disconnect();
			document.removeEventListener('visibilitychange', back);
			stage?.free();
			stage = null;
			// a context already lost cannot be given back
			const there = !renderer.getContext().isContextLost();
			renderer.dispose();
			if (there) renderer.forceContextLoss();
			canvas.remove();
			host.style.background = '';
		},
		on(event, f) {
			const list: ((said: never) => void)[] = (ears[event] ??= []);
			list.push(f);
		}
	};

	/** Draws this moment before the browser paints. */
	function now(): void {
		cancelAnimationFrame(frame);
		frame = 0;
		dirty = true;
		last = clock();
		tick();
	}

	/* ---------- building it ---------- */

	function build(): void {
		stage?.free();
		stage = null;
		leap = null;
		cast = '';
		posesFor = '';
		host.style.background = groundCss(night, dials.get('hour'));
		// those built beforehand stand once, and only in the light and at the sizes they were built for
		const built = ready?.night === night && ready.hidden === hidden ? ready : undefined;
		ready = undefined;
		stage = makeStage(T, { isles, stones, hidden, night, today: o.today, disc: o.sun === undefined }, built);
		lead = front;
		if (level === 2) {
			const i = orderOf(front).indexOf(thing ?? '');
			if (i < 0) {
				level = 1;
				thing = null;
				dials.set('at', 0);
			} else step.put(i);
		}
		if (lit) dials.set('dim', stage.keep(lit) ? 1 : 0);
		dials.set('was', 0);
	}
	/** The models again, in another light or with nothing told by size: the same place, the same moment. */
	function again(): void {
		if (!stage) return;
		try {
			build();
			now();
		} catch (e) {
			fail(e);
		}
	}
	/** The ring comes round and the islands rise into it, the one in front first; or, near, we come in from the ring. */
	function arrive(): void {
		if (o.calm) return;
		if (level) {
			dials.set('near', 0);
			dials.set('at', 0);
			move({ near: 1, at: level === 2 ? 1 : 0 }, 900, glide);
			return;
		}
		dials.set('rise', 0);
		move({ rise: 1 }, 900, even);
		if (count > 2) {
			const to = Math.round(turn.to);
			turn.put(to - 0.55);
			spring(turn, to, 1150);
		}
	}

	const sight = new IntersectionObserver((seen) => {
		inSight = seen.at(-1)?.isIntersecting ?? true;
		if (!inSight) return;
		last = 0;
		wake();
	});
	const back = (): void => {
		if (!document.hidden) touch();
	};

	try {
		build();
	} catch (e) {
		dead = true;
		hand.free();
		renderer.dispose();
		throw e;
	}
	host.insertBefore(canvas, opening.before);
	sight.observe(host);
	document.addEventListener('visibilitychange', back);
	host.addEventListener('pointermove', hover);
	if (o.arrive !== false) arrive();
	size = { w: 0, h: 0 };
	world.fit();
	queueMicrotask(() => {
		if (dead) return;
		say('ready', undefined);
		// whoever began to listen after the first frame hears of one
		touch();
	});
	return world;
}
