<script lang="ts" module>
	/** Flat, as a book is shut: what it opens from on its first sight. */
	const SHUT = 0.5;
	const FLOOR = 0.004;
	const now = (): number => performance.now();
</script>

<script lang="ts">
	// The paper range (MA-496, 1d): what is owed as a mass of cut paper whose top edge is the data, and a walker who goes along
	// it, month by month, to the sea. Where things stand is `lay.ts`, how they are cut `cut.ts`, how they fold and lift
	// `pose.ts`, the hand `walk.ts`: this places them, and moves them by transform and opacity alone. It draws only while
	// something moves. Nothing in it is a word: a page writes what it wants over it, from the view `onframe` gives.
	//
	// It fills the box it is put in, which must be positioned, and listens on that box, because the islands lie over it.
	import { untrack } from 'svelte';
	import '#lib/styles/debts-ridge.css';
	import { clamp, mix } from '#lib/world/ring.ts';
	import { Dials, even } from '#lib/world/moves.ts';
	import type { MonthNo, RidgeView } from '../parts.ts';
	import { alike } from './alike.ts';
	import { ghostOf, groundOf } from './air.ts';
	import { cutOwn, cutSheet, ticksIn } from './cut.ts';
	import { indexOf, layOut, stackOf, type Laid, type LayInput } from './lay.ts';
	import Mark from './Mark.svelte';
	import { dye } from './paper.ts';
	import { BACK, fall, glideOut, inOut, Pose, rise, swellOf } from './pose.ts';
	import Prints from './Prints.svelte';
	import type { RangeProps } from './props.ts';
	import Scenery from './Scenery.svelte';
	import Sheet from './Sheet.svelte';
	import { takeWalk, type Point } from './walk.ts';
	import Walker from './Walker.svelte';

	let {
		t,
		sheets,
		now: today,
		at = $bindable(),
		near,
		ghost,
		marks = [],
		end,
		lifted = null,
		folded,
		hidden,
		walker = true,
		pad,
		roof,
		arrive = true,
		label,
		valuetext,
		onsettle,
		onhold,
		onmark,
		onsheet,
		onframe
	}: RangeProps = $props();

	const uid = $props.id();
	let stage = $state<HTMLElement>();
	let width = $state(0);
	let height = $state(0);

	/* ---------- what it is cut from: once for a size and a set of figures, whoever hands them over again ---------- */

	let kept: LayInput | null = null;
	const given = $derived.by(() => {
		const next: LayInput = { width, height, t, sheets, now: today, near, ghost, marks, hidden, walker, pad, roof };
		return (kept = kept && alike(kept, next) ? kept : next);
	});
	const lay = $derived(given.width && given.height ? layOut(given) : null);
	const pose = $derived(lay && new Pose(lay));
	const cuts = $derived(lay?.sheets.map((_, j) => cutSheet(lay, j)) ?? []);
	const ground = $derived(lay && groundOf(lay));
	const behind = $derived(lay && ghostOf(lay));
	const flags = $derived.by(() => {
		const nth = new Map(sheets.map((s) => [s.id, s.nth]));
		const up = stackOf(marks, (id) => nth.get(id) ?? 0);
		return marks.map((mark, i) => ({ mark, nth: nth.get(mark.id) ?? 0, up: up[i] ?? null }));
	});
	/** One that says nothing cannot be pressed. A row of such notches is one path, however many there are. */
	const standing = $derived(flags.filter(({ mark }) => mark.kind !== 'notch' || mark.say));
	const nicks = $derived(flags.filter(({ mark }) => mark.kind === 'notch' && !mark.say).map((f) => f.mark));

	/** The mountains that are out of the range, or on their way: the one lifted last, and one that is going back. */
	let outs = $state<string[]>([]);
	const owns = $derived.by(() => {
		if (!lay || !pose) return [];
		return outs.flatMap((id) => {
			const j = lay.sheets.findIndex((s) => s.id === id);
			const s = lay.sheets[j];
			if (!s) return [];
			const own = pose.own(s);
			return [{ id, j, s, cut: cutOwn(lay, s, own), ticks: ticksIn(lay, own) }];
		});
	});

	/* ---------- what moves ---------- */

	const dials = new Dials();
	/** Where the walker stands. */
	let pos = 0;
	/** On the way: from a month to a month. */
	let way: { from: MonthNo; to: MonthNo } | null = null;
	/** The finger, and how far the walker was from it when it came down: they catch up, and are then where it is. */
	let hand: { x: number; lag: number; at: number } | null = null;
	/** What a page last asked for, or was last told: a value equal to it asks for nothing. */
	let told: { at: MonthNo; lifted: string | null } | null = null;
	let raf = 0;
	let dirty = true;
	let view: RidgeView | null = null;
	let daily = -1;

	let scenery = $state<{ light(day: number): void }>();
	let figure = $state<{ step(x: number, slope: number, walks: boolean): void }>();
	let man = $state<HTMLElement>();
	let glow = $state<HTMLElement>();
	let rest = $state<HTMLElement>();
	let plain = $state<SVGElement>();
	let fold = $state<SVGElement>();
	let dashes = $state<SVGElement>();
	let notches = $state<SVGElement>();
	const papers = $state<Record<string, HTMLElement | undefined>>({});
	const lifts = $state<Record<string, HTMLElement | undefined>>({});
	const ticks = $state<Record<string, SVGElement | undefined>>({});
	const posts = $state<Record<string, HTMLElement | undefined>>({});

	const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	function wake(): void {
		if (!raf) raf = requestAnimationFrame(tick);
	}
	function tick(time: number): void {
		raf = 0;
		follow(time);
		const { live } = dials.tick(time);
		if (way && pose) {
			const p = dials.get('walk');
			const { from, to } = way;
			pos = p >= 1 ? to : pose.month(mix(pose.x(from), pose.x(to), inOut(p)), pose.limit(lifted));
			if (p >= 1) way = null;
			lieDown();
		}
		paint();
		if (live || (hand && hand.lag !== 0)) wake();
	}

	/** Takes the dials' word for how each sheet stands. */
	function stand(p: Pose): void {
		p.lay.sheets.forEach((s, j) => {
			const q = p.stances[j];
			if (!q) return;
			const a = Math.max(FLOOR, dials.get(`a ${s.id}`));
			const lift = dials.get(`lift ${s.id}`);
			const swell = s.id === lifted ? swellOf(dials.get('out')) : 1;
			if (q.a === a && q.lift === lift && q.swell === swell) return;
			p.stances[j] = { a, lift, swell };
			dirty = true;
		});
	}

	/* ---------- the walk ---------- */

	const whole = (): MonthNo => Math.floor(pos + 1e-6);
	function tell(month: MonthNo): void {
		if (month === at) return;
		if (told) told.at = month;
		at = month;
	}
	/** Off to a month. They walk; with Reduce Motion they are there. */
	function go(to: MonthNo, ms?: number): void {
		if (!pose) return;
		const goal = clamp(Math.round(to), pose.lay.first, pose.limit(lifted));
		if (goal === pos && !way) return;
		const far = Math.abs(pose.x(goal) - pose.x(pos));
		way = { from: pos, to: goal };
		dials.set('walk', 0);
		dials.move('walk', 1, { now: now(), ms: calm() ? 0 : (ms ?? clamp(360 + far * 0.9, 380, 900)), ease: even });
		wake();
	}

	const passed = (s: Laid): boolean => s.end !== null && whole() >= s.end;
	/** One that is lifted stands to its own scale, cleared or not: a page says how many times taller it is. */
	const lies = (s: Laid): boolean => s.id !== lifted && (folded ? folded.includes(s.id) : passed(s));
	/** A sheet lies down when the walker has passed the month its loan ends, and stands up again when they are back before
	 * it. With `folded` it is the page that says which, and the walker who says when. */
	function lieDown(): void {
		if (!pose || opening) return;
		for (const s of pose.lay.sheets) {
			const should = lies(s);
			if (way && folded && s.id !== lifted && should !== passed(s)) continue;
			const to = should ? s.flat : 1;
			if (dials.goal(`a ${s.id}`) === to) continue;
			dials.move(`a ${s.id}`, to, {
				now: now(),
				ms: calm() ? 0 : should ? 620 : 460,
				ease: should ? fall : rise
			});
			wake();
		}
	}

	function follow(time: number): void {
		if (!hand || !pose) return;
		const dt = clamp(time - hand.at, 0, 64);
		hand.at = time;
		hand.lag *= Math.pow(0.978, dt);
		if (Math.abs(hand.lag) < 0.4) hand.lag = 0;
		pos = pose.month(hand.x + hand.lag, pose.limit(lifted));
		tell(whole());
		lieDown();
	}

	/** The mark nearest to a finger, among those that can be pressed and are there. */
	function markAt(p: Point): string | null {
		if (!pose || !onmark) return null;
		const up = pose.lifting;
		let best: string | null = null;
		let near = 22;
		for (const { mark } of standing) {
			if (!mark.say || (up && mark.id !== up.s.id && pose.lay.sheets.some((s) => s.id === mark.id))) continue;
			const f = pose.foot(mark);
			const dy = p.y > f.y ? p.y - f.y : Math.max(0, f.y - 46 - p.y);
			const far = Math.hypot(f.x + 6 - p.x, dy);
			if (far < near) {
				near = far;
				best = mark.id;
			}
		}
		return best;
	}
	const spot = (e: { clientX: number; clientY: number }): Point => {
		const b = stage?.getBoundingClientRect();
		return b
			? { x: ((e.clientX - b.left) * width) / (b.width || 1), y: ((e.clientY - b.top) * height) / (b.height || 1) }
			: { x: 0, y: 0 };
	};
	function pressMark(e: MouseEvent, id: string): void {
		// a finger means the nearest one, where several stand close; a key means the one that has the ring
		onmark?.((e.detail ? markAt(spot(e)) : null) ?? id);
	}

	$effect(() => {
		// the box the page put it in, over the three that carry its paints
		const picture = stage;
		const host = picture?.closest('.rz-top')?.parentElement;
		if (!picture || !host || !walker) return;
		const walk = takeWalk(host, {
			spot,
			ours(p) {
				if (!pose) return false;
				const size = pose.lay.man;
				const mine = Math.abs(p.x - pose.x(pos)) < 26 && Math.abs(p.y - pose.y(pos) + 28 * size) < 40 * size;
				return mine || p.y > pose.y(pose.month(p.x)) - 26 || markAt(p) !== null;
			},
			hold(p) {
				if (!pose) return;
				way = null;
				dials.set('walk', 1);
				hand = { x: p.x, lag: calm() ? 0 : pose.x(pos) - p.x, at: now() };
				picture.classList.add('is-held');
				onhold?.(true);
			},
			move(p) {
				if (hand) hand.x = p.x;
				wake();
			},
			drop() {
				if (!hand || !pose) return;
				pos = pose.month(hand.x, pose.limit(lifted));
				hand = null;
				picture.classList.remove('is-held');
				settle(pos, 180);
				onhold?.(false);
			},
			press(p) {
				const id = markAt(p);
				if (id !== null) {
					onmark?.(id);
					return;
				}
				const sheet = pose?.hit(p.x, p.y, lifted) ?? null;
				if (sheet !== null && onsheet) onsheet(sheet);
				else if (pose) settle(pose.month(p.x, pose.limit(lifted)));
			}
		});
		return () => {
			walk.free();
		};
	});

	/** By the hand or a key: the month they settle on is said at once, and they walk to it. */
	function settle(to: MonthNo, ms?: number): void {
		if (!pose) return;
		const month = clamp(Math.round(to), pose.lay.first, pose.limit(lifted));
		go(month, ms);
		tell(month);
		onsettle?.(month);
	}
	const KEYS: Partial<Record<string, number>> = {
		ArrowRight: 1,
		ArrowUp: 1,
		ArrowLeft: -1,
		ArrowDown: -1,
		PageUp: 12,
		PageDown: -12
	};
	function key(e: KeyboardEvent): void {
		if (!lay || !pose || e.altKey || e.ctrlKey || e.metaKey) return;
		const by = KEYS[e.key];
		const to =
			by !== undefined
				? at + by
				: e.key === 'Home'
					? lay.first
					: e.key === 'End'
						? pose.limit(lifted)
						: e.key === 'Escape' && at !== today
							? today
							: null;
		if (to === null) return;
		e.preventDefault();
		e.stopPropagation();
		settle(to, by === undefined ? 700 : 120);
	}

	/* ---------- nearer: a loan's sheet comes out of the range and grows to its own mountain; the rest stand back ---------- */

	function lift(id: string | null, ms: number): void {
		if (!pose) return;
		const s = pose.lay.sheets.find((q) => q.id === id);
		if (s && !outs.includes(s.id)) outs = [...outs, s.id];
		dials.set('out', 0);
		dials.move('out', 1, { now: now(), ms, ease: even });
		for (const q of pose.lay.sheets) {
			const to = q === s ? 1 : 0;
			dials.move(`lift ${q.id}`, to, {
				now: now(),
				ms,
				ease: glideOut,
				...(to ? {} : { done: () => (outs = outs.includes(q.id) ? outs.filter((o) => o !== q.id) : outs) })
			});
		}
		lieDown();
		wake();
	}

	/* ---------- one frame: everything put where it belongs ---------- */

	const px = (q: number): string => `${q.toFixed(1)}px`;
	const put = (node: HTMLElement | undefined, x: number, y: number): void => {
		if (node) node.style.transform = `translate3d(${px(x)},${px(y)},0)`;
	};
	function paint(): void {
		const p = pose;
		if (!p || !stage) return;
		stand(p);
		const { lay: l } = p;
		const x = p.x(pos);
		const y = p.y(pos);
		const from = p.x(today);
		const day = clamp((x - from) / (p.x(end ?? l.final) - from || 1), 0, 1);
		if (Math.abs(day - daily) > 0.0005 || (day !== daily && (day === 0 || day === 1))) {
			daily = day;
			scenery?.light(day);
			for (const node of stage.querySelectorAll<SVGElement>('.rz-warm')) node.style.opacity = day.toFixed(3);
			man?.style.setProperty('--day', day.toFixed(2));
		}
		if (dirty) {
			dirty = false;
			arrange(p);
			view = lookOf(p);
		}
		if (man) {
			const on = p.x(Math.min(p.limit(lifted), pos + 0.6)) - x;
			const slope = on > 0.5 ? (p.y(Math.min(p.limit(lifted), pos + 0.6)) - y) / on : 0;
			const walks = !calm() && (way !== null || hand !== null);
			figure?.step(x, slope, walks);
			man.classList.toggle('goes', walks);
			put(man, x, y);
			put(glow, x + 18 * l.man, y - 4 * l.man);
		}
		for (const { mark } of standing) posts[mark.id]?.classList.toggle('past', whole() >= mark.t);
		const up = p.lifting;
		if (view) onframe?.(view, up && lifted !== null && !hidden ? up.own.times : 1, { x, y, month: pos });
	}

	/** Sheets, marks and the ground: only when one of them has another place. */
	function arrange(p: Pose): void {
		const up = p.lifting;
		const e = up?.q.lift ?? 0;
		p.lay.sheets.forEach((s, j) => {
			const node = papers[s.id];
			const out = (p.stances[j]?.lift ?? 0) > 0;
			if (node) {
				node.style.transform = p.inRange(j);
				node.style.visibility = out ? 'hidden' : '';
			}
			const own = lifts[s.id];
			if (own) {
				own.style.transform = p.asOwn(j);
				own.style.visibility = out ? '' : 'hidden';
			}
			const its = ticks[s.id];
			if (its) its.style.opacity = (p.stances[j]?.lift ?? 0).toFixed(2);
		});
		if (rest) {
			rest.style.opacity = (1 - 0.68 * e).toFixed(2);
			rest.style.transform = e
				? `translate3d(0,${px(p.lay.ground * BACK * e)},0) scale(1,${(1 - BACK * e).toFixed(4)})`
				: '';
		}
		for (const node of [plain, fold, dashes]) if (node) node.style.opacity = (1 - e).toFixed(2);
		for (const { mark } of standing) {
			const node = posts[mark.id];
			if (!node) continue;
			const f = p.foot(mark);
			const stays = !up || mark.id === up.s.id || !p.lay.sheets.some((s) => s.id === mark.id);
			put(node, f.x, f.y);
			node.style.opacity = stays ? '' : (1 - e).toFixed(2);
			node.style.visibility = stays || e < 0.95 ? '' : 'hidden';
		}
		// cut into the edge, they go down with it when it is folded
		notches?.setAttribute(
			'd',
			nicks
				.map((m) => {
					const { y } = p.foot(m);
					const deep = clamp((p.lay.ground - y) / 12, 0, 1) * (p.lay.big ? 6 : 4.5);
					return `M${p.x(m.t).toFixed(1)} ${(y - 0.5).toFixed(1)}v${deep.toFixed(1)}`;
				})
				.join('')
		);
	}

	/** What others stand their own things by. Another object only when places have changed, so nobody works for nothing. */
	function lookOf(p: Pose): RidgeView {
		return {
			width: p.lay.width,
			height: p.lay.height,
			ground: p.lay.ground,
			x: (m) => p.x(m),
			y: (m) => p.y(m),
			foot(id) {
				const mark = marks.find((m) => m.id === id);
				if (mark) return p.foot(mark);
				const s = p.lay.sheets.find((q) => q.id === id);
				return s ? p.foot({ id, t: s.end ?? p.lay.final }) : null;
			}
		};
	}

	/* ---------- the page speaks ---------- */

	/** Once, when it is first seen: a pop-up book opens. The mountain stands up off the page, the loans unfold on its back
	 * one after another with the walker riding on top, and the flags go up. */
	let opening = $state(false);
	function open(): void {
		if (!pose) return;
		const all = pose.lay.sheets;
		const each = all.length > 9 ? 360 / (all.length - 1) : 42;
		all.forEach((s, j) => {
			dials.move(`a ${s.id}`, lies(s) ? s.flat : 1, {
				now: now(),
				ms: j ? 340 : 560,
				ease: rise,
				wait: j ? 150 + j * each : 0
			});
		});
		// the flags are the last to go up
		dials.set('open', 0);
		dials.move('open', 1, {
			now: now(),
			ms: 1200,
			done: () => {
				opening = false;
				lieDown();
			}
		});
		wake();
	}

	// another size, other figures: everything has another place, and stands there at once
	$effect(() => {
		const p = pose;
		if (!p) return;
		return untrack(() => {
			const first = told === null;
			if (first) pos = at;
			pos = clamp(pos, p.lay.first, p.lay.final);
			const going = way?.to;
			way = null;
			told ??= { at, lifted: null };
			for (const s of p.lay.sheets) {
				dials.set(`a ${s.id}`, lies(s) ? s.flat : 1);
				dials.set(`lift ${s.id}`, s.id === lifted ? 1 : 0);
			}
			dials.set('out', 1);
			outs = p.lay.sheets.some((s) => s.id === lifted) && lifted !== null ? [lifted] : [];
			told.lifted = lifted;
			dirty = true;
			daily = -1;
			opening = false;
			if (first && arrive && !calm() && stage && lifted === null) return shut(p, stage);
			wake();
			// a phone's sheet goes down and the picture grows under their feet: they walk on from where they are
			if (going !== undefined) go(going);
			return undefined;
		});
	});
	function shut(p: Pose, node: HTMLElement): () => void {
		opening = true;
		for (const s of p.lay.sheets) dials.set(`a ${s.id}`, Math.min(dials.get(`a ${s.id}`), s.flat * SHUT));
		wake();
		const eye = new IntersectionObserver(
			(seen) => {
				if (!seen.some((q) => q.isIntersecting)) return;
				eye.disconnect();
				open();
			},
			{ threshold: 0.2 }
		);
		eye.observe(node);
		return () => {
			eye.disconnect();
		};
	}

	$effect(() => {
		const to = at;
		if (pose && told && !hand && to !== told.at) {
			told.at = to;
			untrack(() => {
				go(to);
			});
		}
	});
	$effect(() => {
		const id = lifted;
		if (pose && told && id !== told.lifted) {
			told.lifted = id;
			untrack(() => {
				lift(id, calm() ? 0 : 640);
			});
		}
	});
	$effect(() => {
		if (pose && folded)
			untrack(() => {
				lieDown();
			});
	});
	// a mountain that has just been cut stands where the last frame left it
	$effect(() => {
		if (owns.length || standing.length) {
			dirty = true;
			untrack(wake);
		}
	});
	$effect(() => () => {
		cancelAnimationFrame(raf);
		raf = 0;
	});
</script>

<div class="rz-top">
	<div class="rz-eve t-dark">
		<div class="rz-day t-light">
			<div
				class="rz"
				class:still={!walker}
				class:arrives={opening}
				bind:this={stage}
				bind:clientWidth={width}
				bind:clientHeight={height}
			>
				{#if lay}
					{@const W = lay.width}
					{@const H = lay.height}
					<svg class="rz-l" width="0" height="0" aria-hidden="true">
						<filter
							id="{uid}-cast"
							filterUnits="userSpaceOnUse"
							x="-160"
							y="0"
							width={W + 320}
							height={H}
							color-interpolation-filters="sRGB"
						>
							<feGaussianBlur stdDeviation="4" />
						</filter>
						<filter
							id="{uid}-fold"
							filterUnits="userSpaceOnUse"
							x="-160"
							y="0"
							width={W + 320}
							height={H}
							color-interpolation-filters="sRGB"
						>
							<feGaussianBlur stdDeviation="5" />
						</filter>
						<Prints id="{uid}-print" />
						{#if ground}<clipPath id="{uid}-land"><path d={ground.body} /></clipPath>{/if}
					</svg>
					<Scenery {lay} {uid} bind:this={scenery} />
					{#if behind}
						<svg class="rz-l rz-ghost" width={W} height={H} aria-hidden="true" bind:this={dashes}>
							<path d={behind.body} class="rz-ghost-fill" style={dye(lay.sheets[0]?.tone, 0)} />
							<path d={behind.line} class="rz-ghost-line" />
						</svg>
					{/if}
					<div class="rz-rest" style="height:{H}px" bind:this={rest}>
						{#each lay.sheets as s, j (s.id)}
							{@const cut = cuts[j]}
							{#if cut}
								<div
									class="rz-sheet"
									class:land={cut.inside !== null}
									style="left:{cut.box.x}px;top:{cut.box.y}px;width:{cut.box.width}px;height:{cut.box
										.height}px;transform-origin:{-cut.box.x}px {-cut.box.y}px;{dye(s.tone, s.nth)}"
									data-sheet={s.id}
									bind:this={papers[s.id]}
								>
									<Sheet id="{uid}-s{j}" {cut} nth={s.nth} ground={lay.ground} shared={uid} on={j > 0} />
								</div>
							{/if}
						{/each}
					</div>
					{#each owns as o (o.id)}
						<div
							class="rz-own"
							style="left:{o.cut.box.x}px;width:{o.cut.box.width}px;height:{o.cut.box.height}px;transform-origin:{-o.cut
								.box.x}px 0;{dye(o.s.tone, o.s.nth)}"
							bind:this={lifts[o.id]}
						>
							<Sheet id="{uid}-o{o.j}" cut={o.cut} nth={o.s.nth} ground={lay.ground} shared={uid} on={false} />
						</div>
					{/each}
					{#if ground}
						<svg class="rz-l" width={W} height={H} aria-hidden="true">
							<path d={ground.body} class="rz-ground-shade" transform="translate(9 0)" />
							<path d={ground.body} class="rz-ground-shade" transform="translate(5 0)" />
							<path d={ground.body} class="rz-ground-a" />
							{#if lay.near}
								{@const bend = lay.x(lay.near.t)}
								<g clip-path="url(#{uid}-land)" bind:this={fold}>
									<rect x={bend} y={lay.ground} width={W} height={H - lay.ground} class="rz-ground-b" />
									<path d="M{bend} {lay.ground}V{H}" class="rz-bend" />
								</g>
							{/if}
							<path d={ground.dune} class="rz-dune" clip-path="url(#{uid}-land)" />
							<path d={ground.edge} class="rz-ground-edge" />
							<path d={ticksIn(lay)} class="rz-ticks" bind:this={plain} />
							{#each owns as o (o.id)}
								<path d={o.ticks} class="rz-ticks" style="opacity:0" bind:this={ticks[o.id]} />
							{/each}
						</svg>
					{/if}
					{#if nicks.length}
						<svg class="rz-l rz-notches" width={W} height={H} aria-hidden="true">
							<path bind:this={notches} />
						</svg>
					{/if}
				{/if}
				{#if walker}
					{@const size = lay?.man ?? 0.66}
					<div class="rz-glow" class:big={lay?.big} bind:this={glow}></div>
					<div
						class="rz-man"
						role="slider"
						tabindex="0"
						aria-label={label}
						aria-orientation="horizontal"
						aria-valuemin={0}
						aria-valuemax={Math.max(0, t.length - 1)}
						aria-valuenow={Math.round(indexOf(t, at))}
						aria-valuetext={valuetext(at)}
						style="left:{-42 * size}px;top:{-74 * size}px;width:{84 * size}px;height:{84 * size}px"
						onkeydown={key}
						bind:this={man}
					>
						<Walker {size} bind:this={figure} />
					</div>
				{/if}
				{#each standing as f, i (f.mark.id)}
					<div class="rz-post" style="--i:{Math.min(i, 9)}" bind:this={posts[f.mark.id]}>
						<Mark
							mark={f.mark}
							nth={f.nth}
							up={f.up}
							big={lay?.big ?? false}
							press={onmark && f.mark.say
								? (e: MouseEvent) => {
										pressMark(e, f.mark.id);
									}
								: undefined}
						/>
					</div>
				{/each}
			</div>
		</div>
	</div>
</div>
