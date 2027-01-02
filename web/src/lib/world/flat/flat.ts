/** The turning islands drawn on paper (MA-497): the whole contract of `World` without WebGL. It is what everyone sees for
 * the first moment, and all that is seen on a device with no 3D, on a data saver and in a test: the same ring, the same
 * things on each island, the same places and events as the 3D one, so labels sit right in both. This file holds where
 * everything is going and when; `scene.ts` draws one moment of it. At rest nothing runs. */
import '#lib/styles/isles-flat.css';
import '#lib/styles/isles-flat-things.css';
import type {
	IsleKind,
	Level,
	MonthPose,
	Pick,
	Spot,
	World,
	WorldEvents,
	WorldOptions,
	WorldPad,
	WorldStone
} from '../types.ts';
import { hold } from './finger.ts';
import { gap, nearScale, stepOf } from './frame.ts';
import { clamp, Dials, DROP, FLY, OUT, Spring } from './motion.ts';
import { type Now, Scene } from './scene.ts';

type Ears = { [K in keyof WorldEvents]?: ((said: WorldEvents[K]) => void)[] };

/** The least room the picture composes itself in, however much is laid over it. */
const LEAST = 80;

export function drawnWorld(o: WorldOptions): World {
	const { host, isles, stones } = o;
	const count = isles.length;
	const kinds = isles.map((k) => k.id);
	const goesRound = count > 2;

	const ears: Ears = {};
	const dials = new Dials();
	const scene = new Scene(host, o.sun);
	const pad: WorldPad = { top: 0, right: 0, bottom: 0, left: 0, ...o.pad };
	let { hidden, night } = o;
	let front: IsleKind | null = null;
	let level: Level = 0;
	let thing: string | null = null;
	let keep: ((record: string, kind: IsleKind) => boolean) | null = null;
	/** What each month and part was last asked for, so that amounts shown again are the true ones. */
	const asked = { left: new Map<string, number>(), part: new Map<IsleKind, number>() };

	/** Which island is in front, in steps round the ring: the hand's and the spring's own number. */
	let turn = 0;
	let spring: Spring | null = null;
	/** Its speed, for what hangs. */
	let speed = 0;
	let held: { turn: number; fx: number } | null = null;
	let lean = 0;

	let frame = 0;
	let last = 0;
	let moved = false;
	let inSight = true;
	let ready = false;
	let dead = false;

	const say = <K extends keyof WorldEvents>(event: K, said: WorldEvents[K]): void => {
		for (const f of [...(ears[event] ?? [])]) f(said);
	};
	const indexAt = (t: number): number =>
		goesRound ? ((Math.round(t) % count) + count) % count : clamp(Math.round(t), 0, count - 1);
	const isleOf = (kind: IsleKind | null) => scene.isles.find((i) => i.isle.id === kind);

	/* ---------- one moment ---------- */

	function roomNow(): { x: number; y: number; w: number; h: number } {
		const w = Math.max(LEAST, scene.w - pad.left - pad.right);
		// under a sheet at its full height the picture keeps a size and runs on beneath it
		const h = Math.max(LEAST, scene.h - pad.top - pad.bottom, Math.min(scene.h - pad.top, w * 0.36));
		return { x: pad.left, y: pad.top, w, h };
	}
	const part = (kind: IsleKind): number => dials.get(`part:${kind}`, 1);
	const lift = (kind: IsleKind): number => dials.get(`lift:${kind}`);
	const left = (id: string): number => dials.get(`left:${id}`, 1);
	const gone = (id: string): number => dials.get(`gone:${id}`);
	function now(): Now {
		return {
			turn,
			zoom: dials.get('zoom'),
			dive: dials.get('dive'),
			rise: dials.get('rise', 1),
			lean: dials.get('lean'),
			fx: dials.get('fx'),
			fy: dials.get('fy'),
			fz: dials.get('fz'),
			fu: dials.get('fu'),
			calm: o.calm,
			room: { x: dials.get('x'), y: dials.get('y'), w: dials.get('w', 1), h: dials.get('h', 1) },
			hour: dials.get('hour'),
			swing: dials.get('swing'),
			dim: dials.get('dim'),
			part,
			lift,
			left,
			gone
		};
	}

	/* ---------- the clock: it runs only while something moves ---------- */

	function wake(): void {
		moved = true;
		if (!frame && inSight && !dead) frame = requestAnimationFrame(tick);
	}
	/** Goes `to` a value in `ms`; at once under Reduce Motion. */
	function move(name: string, to: number, ms: number, ease = OUT): void {
		dials.move(name, to, o.calm ? 0 : ms, ease);
		wake();
	}
	/** Follows a value a little more each frame; true until it is there. */
	function follow(name: string, to: number, by: number, near: number): boolean {
		const at = dials.get(name);
		const there = o.calm || Math.abs(to - at) < near;
		dials.set(name, there ? to : at + (to - at) * Math.min(1, by));
		return !there;
	}
	function tick(at: number): void {
		frame = 0;
		if (dead) return;
		const ms = last ? Math.min(40, at - last) : 16;
		last = at;
		let busy = dials.step(ms);
		if (spring) {
			turn = spring.step(turn, ms);
			speed = spring.v;
			if (turn === spring.to && Math.abs(speed) < 0.01) spring = null;
			else busy = true;
		} else speed *= held ? 0.8 : 0;
		// what hangs lags behind a turn, and comes to rest after it
		busy = follow('swing', o.calm ? 0 : clamp(speed * 3.2, -7, 7), ms / 110, 0.03) || busy;
		busy = follow('lean', lean, ms / 130, 0.02) || busy;
		faceFront();
		if (busy || held) {
			paint();
			// what listens to a frame may have woken or freed the world
			if (!frame) wake();
			return;
		}
		scene.draw(now());
		scene.sharpen(now(), true);
		paint();
		if (moved) {
			moved = false;
			last = 0;
			say('settle', undefined);
		}
	}
	function paint(): void {
		if (!scene.w) return;
		scene.draw(now());
		say('frame', undefined);
	}

	/** Who is in front: where the ring is going, or while a finger holds it, what is nearest. A thing looked at keeps its
	 * own island. */
	function faceFront(): void {
		if (!count || level === 2) return;
		const id = kinds[indexAt(spring?.to ?? turn)] ?? null;
		if (!id || id === front) return;
		front = id;
		say('front', id);
	}
	function goTo(to: number, ms: number, v = 0): void {
		const aim = goesRound ? to : clamp(to, 0, count - 1);
		if (o.calm || ms <= 0) {
			turn = aim;
			spring = null;
		} else spring = new Spring(aim, v, ms);
		wake();
		faceFront();
	}
	/** The nearest turn at which that island is in front. */
	function turnTo(kind: IsleKind): number {
		const from = spring?.to ?? turn;
		return Math.round(from + gap(kinds.indexOf(kind), from, count));
	}

	/* ---------- near and away ---------- */

	function setLevel(to: Level): void {
		if (level === to) return;
		level = to;
		say('level', to);
	}
	/** Shows which thing is looked at: it steps out, the others go quiet. */
	function mark(id: string | null): void {
		thing = id;
		scene.view.classList.toggle('wf-one', id != null);
		for (const isle of scene.isles) isle.stepOut(isle.isle.id === front ? id : null);
	}
	function dive(id: string, ms: number): void {
		const isle = isleOf(front);
		const t = isle?.things.get(id);
		if (!isle || !t) return;
		const { room } = now();
		const full = nearScale(isle, scene.frameIn(room));
		const u = clamp(Math.min((room.h * 0.5) / t.h, (room.w * 0.62) / t.w), full * 1.22, full * 2.7);
		const there = dials.get('dive') > 0.01;
		const changed = thing !== id;
		mark(id);
		dials.set('fz', t.z);
		for (const [name, to] of [
			['fx', t.x],
			['fy', t.y - t.h * 0.5],
			['fu', Math.log(u)]
		] as const)
			// prettier-ignore
			move(name, to, there ? ms : 0);
		move('dive', 1, ms, FLY);
		move('zoom', 1, ms, FLY);
		if (changed) say('thing', id);
	}
	function out(ms: number): void {
		mark(null);
		move('dive', 0, ms, FLY);
	}
	const shown = (kind: IsleKind | null): string[] =>
		isleOf(kind)
			?.order()
			.filter((id) => !keep || !kind || keep(id, kind)) ?? [];

	function go(to: IsleKind | 1 | -1, x: { ms?: number } = {}): void {
		if (!count) return;
		if (typeof to === 'number') {
			if (level === 2 && thing) {
				const list = shown(front);
				const at = list.indexOf(thing);
				const next = list[(at < 0 ? 0 : at + to + list.length) % list.length];
				if (next) dive(next, x.ms ?? 560);
			} else {
				const from = Math.round(spring?.to ?? turn);
				goTo(goesRound ? from + to : (from + to + count) % count, x.ms ?? 660, spring?.v);
			}
			return;
		}
		if (!kinds.includes(to)) return;
		if (level === 2) {
			out(x.ms ?? 520);
			setLevel(1);
		}
		goTo(turnTo(to), x.ms ?? 660, spring?.v);
	}
	function near(to: null | IsleKind | { kind: IsleKind; record: string }, ms = 760): void {
		if (!to) {
			out(ms);
			move('zoom', 0, ms, FLY);
			setLevel(0);
			return;
		}
		const kind = typeof to === 'string' ? to : to.kind;
		const record = typeof to === 'string' ? null : to.record;
		if (!kinds.includes(kind)) return;
		if (kind !== front) {
			mark(null);
			if (record) move('dive', 0, 0);
			level = level === 2 ? 1 : level;
			goTo(turnTo(kind), ms * 0.8);
		}
		if (record && isleOf(kind)?.things.has(record)) {
			const from = level;
			level = 2;
			dive(record, ms);
			if (from !== 2) say('level', 2);
		} else {
			out(ms);
			move('zoom', 1, ms, FLY);
			setLevel(1);
		}
	}

	/* ---------- what the figures say ---------- */

	const byId = new Map<string, WorldStone>(stones.map((s) => [s.id, s]));
	function shrink(id: string, to: number, ms: number): void {
		const stone = byId.get(id);
		if (!stone?.part) return;
		asked.left.set(id, to);
		const name = `gone:${id}`;
		const was = dials.aim(name);
		if (to > 0) {
			move(`left:${id}`, hidden ? 1 : Math.sqrt(to / stone.part), ms);
			if (was) move(name, 0, ms && 220);
		} else if (!was) move(name, 1, ms && 420, stone.on ? DROP : OUT);
	}
	function month(to: MonthPose, ms = 160): void {
		move('hour', clamp(to.at, 0, 1), ms);
		for (const kind of kinds) if (to.lift?.[kind] != null) move(`lift:${kind}`, clamp(to.lift[kind], 0, 1), ms);
		for (const [id, share] of Object.entries(to.stones)) shrink(id, share, ms);
	}
	function share(parts: Partial<Record<IsleKind, number>> | null, ms = 460): void {
		for (const kind of kinds) {
			const to = parts ? clamp(parts[kind] ?? 0, 0, 1) : 1;
			asked.part.set(kind, to);
			move(`part:${kind}`, hidden && to ? 1 : to, ms);
		}
		move('dim', parts ? 1 : 0, ms);
	}
	/** By day or by night: the sky is the stylesheet's, and each thing's picture has its own colours. */
	function lightUp(): void {
		scene.light(night);
		for (const isle of scene.isles) isle.light(night);
	}
	function light(): void {
		for (const isle of scene.isles)
			for (const [id, { node }] of isle.things)
				node.classList.toggle('wf-out', keep != null && !keep(id, isle.isle.id));
	}
	function build(): void {
		scene.build(isles, stones, hidden, o.today);
		lightUp();
		for (const s of stones) dials.set(`left:${s.id}`, dials.get(`left:${s.id}`, 1));
		for (const kind of kinds) {
			dials.set(`part:${kind}`, part(kind));
			dials.set(`lift:${kind}`, lift(kind));
		}
		light();
	}
	function settleRoom(ms: number): void {
		for (const [name, to] of Object.entries(roomNow())) move(name, to, ms);
	}

	/* ---------- the hand ---------- */

	/** Where a thing is, is its highest point: a plate's pole ends there, and not in the air beside it. */
	function at(id: string): Spot | null {
		const s = scene.at(id, { front, thing: level === 2 ? thing : null, lit: (r, k) => !keep || keep(r, k) });
		const isle = scene.isles.find((i) => i.things.has(id));
		const peak = isle?.things.get(id)?.peak ?? 0;
		return s && isle ? { ...s, x: s.x + peak * isle.pose.u } : s;
	}

	/** The nearest of these that a finger there is on, each answering at least 22 px round its middle. */
	function reached(x: number, y: number, picks: readonly Pick[]): Pick | null {
		let best: Pick | null = null;
		let least = Infinity;
		for (const pick of picks) {
			const s = at(pick.stone ?? pick.record ?? pick.kind ?? '');
			if (!s?.seen) continue;
			const dx = Math.abs(x - (s.box.l + s.box.r) / 2) / Math.max(s.size, 22);
			const dy = Math.abs(y - (s.box.t + s.box.b) / 2) / Math.max((s.box.b - s.box.t) / 2, 22);
			const far = Math.hypot(dx, dy);
			if (dx <= 1 && dy <= 1 && far < least) {
				least = far;
				best = pick;
			}
		}
		return best;
	}
	/** What is under a point: a stone, or near an island a thing of it; else an island, those in front first. */
	function under(x: number, y: number): Pick | null {
		const small: Pick[] = level
			? (isleOf(front)?.order() ?? []).map((record) => ({ kind: front, record, stone: null }))
			: scene.stoneIds.map(({ id, on }) => ({ kind: on, record: null, stone: id }));
		const near = reached(x, y, small);
		if (near) return near;
		for (const { isle } of [...scene.isles].sort((a, b) => a.pose.back - b.pose.back)) {
			const pick = reached(x, y, [{ kind: isle.id, record: null, stone: null }]);
			if (pick) return pick;
		}
		return null;
	}
	/** Px the island in front travels for one step round the ring. */
	const stride = (): number => {
		const f = scene.frameIn(now().room);
		return Math.max(60, (f.rx0 + (f.rx1 - f.rx0) * dials.get('zoom')) * stepOf(count));
	};
	/** Past the last of one or two it gives a little. */
	const give = (t: number): number =>
		goesRound ? t : t < 0 ? t * 0.3 : t > count - 1 ? count - 1 + (t - count + 1) * 0.3 : t;

	const letGo = hold(host, {
		wide: () => scene.w,
		grab() {
			spring = null;
			dials.set('fx', dials.get('fx'));
			held = { turn, fx: dials.get('fx') };
			lean = 0;
			wake();
		},
		pull(dx) {
			if (!held) return;
			if (level === 2) dials.set('fx', held.fx - dx / Math.exp(dials.get('fu')));
			else {
				const to = give(held.turn - dx / stride());
				speed = speed * 0.6 + (to - turn) * 24;
				turn = to;
			}
			wake();
		},
		drop(dx, v) {
			const from = held?.turn ?? turn;
			held = null;
			if (level === 2 && thing) {
				const far = Math.abs(dx) > now().room.w * 0.18 || Math.abs(v) > 320;
				if (far && shown(front).length > 1) go(dx < 0 ? 1 : -1);
				else dive(thing, 360);
				return;
			}
			const throwing = -v / stride();
			let to = Math.round(turn + clamp(throwing * 0.2, -1.4, 1.4));
			// a flick always goes at least one on
			if (Math.abs(throwing) > 0.7 && to === Math.round(from)) to += Math.sign(throwing);
			goTo(to, 700, clamp(throwing, -7, 7));
		},
		press(x, y) {
			const pick = under(x, y);
			if (pick) say('pick', pick);
		},
		over(x, y) {
			const to = o.calm ? 0 : clamp((x / (scene.w || 1) - 0.5) * 9, -4.5, 4.5);
			if (Math.abs(to - lean) > 0.05) {
				lean = to;
				wake();
			}
			return under(x, y) != null;
		},
		leave() {
			if (!lean) return;
			lean = 0;
			wake();
		},
		turn(by) {
			go(by);
		},
		back() {
			if (!level) return false;
			near(level === 2 ? front : null);
			return true;
		}
	});

	/* ---------- it opens ---------- */

	scene.view.classList.toggle('wf-calm', o.calm);
	build();
	scene.measure();
	settleRoom(0);
	turn = Math.max(0, kinds.indexOf(o.front ?? kinds[0] ?? 'property'));
	front = kinds[turn] ?? null;
	if (o.level && front) {
		const record = o.level === 2 && o.thing ? o.thing : null;
		near(record ? { kind: front, record } : front, 0);
	}
	scene.sharpen(now(), false);
	if (o.arrive !== false && !o.calm && count) {
		// the ring comes round and the islands rise into it, the one in front first
		dials.set('rise', 0);
		move('rise', 1, 950);
		if (goesRound && !dials.aim('zoom')) {
			const to = turn;
			turn -= 0.45;
			goTo(to, 1000);
		}
	}
	paint();
	wake();

	const watching = new IntersectionObserver(
		(seen) => {
			inSight = seen[seen.length - 1]?.isIntersecting ?? true;
			if (inSight && moved) wake();
		},
		{ rootMargin: '60px' }
	);
	watching.observe(host);
	const opening = setTimeout(() => {
		ready = true;
		say('ready', undefined);
	}, 0);

	return {
		get front() {
			return front;
		},
		get level() {
			return level;
		},
		get thing() {
			return thing;
		},
		real: false,
		go,
		near(to) {
			near(to);
		},
		month,
		part: share,
		light(to) {
			keep = to;
			light();
		},
		hide(on) {
			if (on === hidden) return;
			hidden = on;
			const looked = thing;
			mark(null);
			build();
			for (const [id, to] of asked.left) if (to > 0) shrink(id, to, 0);
			for (const [kind, to] of asked.part) dials.set(`part:${kind}`, on && to ? 1 : to);
			scene.sharpen(now(), false);
			if (level === 2 && looked) dive(looked, 0);
			wake();
		},
		night(on) {
			if (on === night) return;
			night = on;
			lightUp();
			wake();
		},
		pad(to, ms = 340) {
			Object.assign(pad, to);
			settleRoom(ms);
		},
		at,
		arc: (t) => scene.arc(clamp(t, 0, 1), now().room),
		order: (kind) => isleOf(kind)?.order() ?? [],
		fit() {
			if (dead || !scene.measure()) return;
			settleRoom(0);
			scene.sharpen(now(), false);
			if (level === 2 && thing) dive(thing, 0);
			wake();
		},
		free() {
			dead = true;
			cancelAnimationFrame(frame);
			clearTimeout(opening);
			watching.disconnect();
			letGo();
			scene.view.remove();
			for (const event of Object.keys(ears) as (keyof WorldEvents)[]) Reflect.deleteProperty(ears, event);
		},
		on(event, f) {
			const list: ((said: never) => void)[] = (ears[event] ??= []);
			list.push(f);
			// said once already: whoever comes late is told at once
			if (event === 'ready' && ready) (f as (said: undefined) => void)(undefined);
		}
	};
}
