<script lang="ts">
	// A finished home (MA-489, 1a). The house stands on nothing and its eaves are its value, so all of it is one drawing on
	// one scale: what is owed is outlined from the ground up, what is owned is solid above it, and what it has gained since
	// it was bought is the green under the eaves. Behind it stands the same house at each value it had before, lower or
	// taller. Each owner has a part, with a door. With amounts hidden every house is one height, with no split.
	import { onDestroy, untrack } from 'svelte';
	import { Player, browserLeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
	import type { HomeDraw } from '#lib/wealth/picture.ts';
	import Money from '../Money.svelte';
	import type { DrawProps } from './draw.ts';
	import Cut from './home-cut.svelte';
	import {
		dayWords,
		factOf,
		partWord,
		saidShare,
		spokenFig,
		triedOf,
		whenSeen,
		within,
		type Opening
	} from './home-draw.ts';
	import { frontOf, roofOf, type Front, type FrontPlan, type Roof } from './home-front.ts';
	import { beforeOf, levelsOf, signsOf, sizeOf } from './home-levels.ts';
	import Hit from './Hit.svelte';

	let { draw, sheet, pic, masked }: DrawProps<HomeDraw> = $props();

	let width = $state(700);
	const small = $derived(width < 500);
	/** The country is in the line over the title: India's houses have a flat roof. */
	const flat = $derived(sheet.over.includes('India'));

	// amounts hidden: every value stands at one height, and nothing is told apart
	const shown = $derived<HomeDraw>(
		masked
			? {
					kind: 'home',
					owners: draw.owners,
					values: draw.values.map((v) => ({ ...v, y: 1, bought: false })),
					...(draw.due === undefined ? {} : { due: draw.due })
				}
			: draw
	);
	const whatIf = $derived(masked ? undefined : sheet.trail?.whatIf);
	const stop = $derived(masked ? undefined : pic.stop);

	const written = $derived(
		Math.max(0, ...draw.values.slice(0, -1).map((v) => (masked ? 5 : spokenFig(v.fig, false).length)))
	);
	const least = $derived(Math.max(small ? 62 : draw.values.length < 4 ? 112 : 84, written * 7.4 + 8));
	const room = $derived(Math.max(1, Math.min(small ? 2 : 4, Math.floor((width * 0.45) / least))));
	const past = $derived(beforeOf(shown.values, room));
	const peek = $derived(past.length > 0 ? least : 0);
	const left = $derived(Math.round(past.length * peek));
	const wide = $derived(width - left);

	const now = $derived(shown.values.at(-1));
	const size = $derived(
		sizeOf([...past.map((p) => p.value.y), now?.y ?? 0], whatIf, small ? 146 : 160, small ? 210 : 240)
	);
	const at = $derived(levelsOf(shown, whatIf, stop, size));
	const roofH = $derived(flat ? 28 : small ? 30 : 34);
	/** From the top of the box to the ground. */
	const ground = $derived(size.height + roofH + (flat ? 0 : 12));
	const paid = $derived(shown.values.slice(0, -1).find((v) => v.bought));
	const bought = $derived(paid !== undefined);
	const owes = $derived(at.owed > 0);

	const owners = $derived(shown.owners);
	const part = $derived(wide / Math.max(owners.length, 1));
	/** The place in the middle that the words and their presses have. */
	const mid = $derived(small ? 88 : Math.min(260, wide * 0.4));
	const longest = $derived(Math.max(0, ...owners.map((o) => o.name.length)) * 7.8);
	/** Two names, one of them so long that it would run under the words about the loan, which stand between them. */
	const covered = $derived(
		owners.length === 2 && at.owed * size.height >= 50 && (small ? 8 : 19) + longest > part - 44
	);
	/** The names stand at the foot of the house, each with its owner's whole part, and nothing else is down there. */
	const crowd = $derived(covered || (small && owners.length > 2 && !flat));
	const signs = $derived(signsOf(at, size, { roof: roofH, tags: small ? 40 : 43, lift: crowd ? 14 : small ? 6 : 4 }));

	const gain = $derived(factOf(sheet, 'gain')?.change);
	const tried = $derived({ own: triedOf(stop, 'own'), gain: triedOf(stop, 'gain') });
	const gained = $derived(
		tried.gain?.fig
			? { up: tried.gain.up !== false, fig: tried.gain.fig }
			: gain && { up: gain.way === 'up', fig: gain.fig }
	);
	const loan = $derived(factOf(sheet, 'loan'));
	/** What is owed on it is called what the figures round the picture call it. */
	const owing = $derived(loan?.label.startsWith('Loan') === true ? 'Loan' : 'Mortgage');

	const plan = $derived({ height: size.height, tall: size.tall, small, flat });
	/** Which side an owner's part is on: the last is the first turned round, so the two doors are at the two ends. */
	const place = (i: number) => {
		const n = owners.length;
		const turned = n > 1 && i === n - 1;
		const inside = n > 2 && i > 0 && !turned;
		// the words about a mortgage stand where a door in the middle would
		const centred = inside || (flat && !owes);
		const quiet: FrontPlan['quiet'] =
			n === 1
				? centred
					? [26, 62, false]
					: [44, 66, false]
				: n === 2
					? small
						? [35, 58, true]
						: [46, 94, true]
					: inside
						? [0, 72, false]
						: i === 0 && owes && !crowd
							? [64, 0, true]
							: undefined;
		return { turned, middle: centred, quiet, side: n < 2 ? 0 : i === 0 ? -1 : turned ? 1 : 0 };
	};
	const parts = $derived(
		owners.map((owner, i) => {
			const p = place(i);
			return {
				owner,
				...p,
				front: frontOf({
					...plan,
					width: part,
					door: crowd ? 'none' : p.middle ? 'middle' : 'side',
					bare: crowd,
					...(p.quiet ? { quiet: p.quiet } : {}),
					near: i === 1 && owners.length > 2 && owes ? 64 : 0
				}),
				roof: roofOf({ width: part, height: roofH, index: i, count: owners.length, small, flat })
			};
		})
	);
	/** How high a value stands, in pixels: today's house is `size.tall`. */
	const highOf = (y: number) => (now && now.y > 0 ? (y / now.y) * size.tall : size.tall);
	const olds = $derived(
		past.map((p, i) => {
			const high = highOf(p.value.y);
			return {
				...p,
				left: Math.round(i * peek),
				high,
				front: frontOf({ ...plan, width: wide, door: 'none', limit: high }),
				roof: roofOf({ width: wide, height: roofH, index: 0, count: 1, small, flat, plain: true })
			};
		})
	);

	// what is lit
	const one = $derived(owners.findIndex((_, i) => pic.is(`owner:${String(i)}`)));
	const each = $derived(pic.is('each'));
	const whole = $derived(
		pic.is('value') || pic.is(`value:${String(shown.values.length - 1)}`) || (pic.is('own') && !owes)
	);
	const lift = $derived(whole ? -6 : pic.is('own') ? -7 : pic.is('loan') && owes ? -9 : 0);
	const out = $derived(small ? 4 : 6);
	const isOld = (index: number, isBought: boolean | undefined) =>
		pic.is(`value:${String(index)}`) || (isBought === true && pic.is('bought'));

	const top = $derived(at.top * size.height);
	const base = $derived(at.owed * size.height);
	const middle = $derived(left + wide / 2);
	/** Where a press stops being on what is owed and is on what is owned: neither is too thin to touch. */
	const halfway = $derived(within(base, 44, Math.max(top - 44, 44)));
	/** With two owners the words stand where their parts meet, and have presses of their own. */
	const words = $derived(owes && owners.length === 2 ? mid / 2 : 0);
	const px = (n: number) => `${String(Math.round(n * 10) / 10)}px`;
	const zone = (from: number, w: number, low: number, high: number) =>
		`left:${px(from)};width:${px(w)};top:${px(ground - high)};height:${px(Math.max(high - low, 0))};z-index:5`;

	// it tells its story once: each value it had, and then it grows from what was paid to what it is today
	const player = new Player(browserLeavesEnv());
	onDestroy(() => {
		player.stop();
	});
	let box: HTMLElement | undefined = $state();
	const roofs: (HTMLElement | undefined)[] = $state([]);
	const owns: (Opening | undefined)[] = $state([]);
	const gains: (Opening | undefined)[] = $state([]);
	const shifts = $derived(owners.map((_, i) => i * 70));
	$effect(() => {
		// another record plays its own arrival
		if (!sheet.id || !box) return;
		const node = box;
		return whenSeen(player.env, node, () => {
			untrack(() => {
				play(node);
			});
		});
	});
	function play(node: HTMLElement) {
		player.stop();
		node.querySelectorAll<HTMLElement>('.hom-old').forEach((old, i) => {
			player.move(
				old,
				[
					{ transform: 'translateX(-14px)', opacity: 0 },
					{ transform: 'none', opacity: 1 }
				],
				300,
				{
					delay: i * 130
				}
			);
		});
		if (masked) return;
		const start = bought ? Math.min(at.paid, at.top) : at.owed;
		const wait = 60 + past.length * 110;
		shifts.forEach((shift, i) => {
			const delay = wait + shift;
			const slide = (level: number) => ({ transform: `translateY(${px(-level * size.height)})` });
			player.move(roofs[i], [slide(start), slide(at.top)], 640, { delay });
			if (bought) gains[i]?.open(player, { from: at.paid, to: at.paid }, 640, delay);
			else owns[i]?.open(player, { from: at.owed, to: at.owed }, 640, delay);
		});
		player.move(node.querySelector<HTMLElement>('.hom-gain'), [{ opacity: 0 }, { opacity: 1 }], 300, {
			delay: wait + 380
		});
	}
</script>

{#snippet art(front: Front, w: number, look: string, turned = false)}
	<svg
		class="hom-art {look}"
		class:turned
		width={w}
		height={size.height}
		viewBox="0 0 {w} {size.height}"
		aria-hidden="true"
	>
		{#each front.shapes as s, i (i)}<rect class={s.cls} x={s.x} y={s.y} width={s.w} height={s.h} />{/each}
		{#each front.strokes as s, i (i)}<path class={s.cls} d={s.d} />{/each}
	</svg>
{/snippet}

{#snippet roofArt(roof: Roof, w: number, look: string)}
	<svg
		class="hom-roof {look}"
		style:left={px(-roof.over)}
		width={w + roof.over * 2}
		height={roofH + roof.above}
		viewBox="{-roof.over} {-roof.above} {w + roof.over * 2} {roofH + roof.above}"
		aria-hidden="true"
	>
		{#each roof.paths as p, i (i)}<path class={p.cls} d={p.d} />{/each}
	</svg>
{/snippet}

<!-- An outline round what is lit, from one height to another. -->
{#snippet edge(on: boolean, from: number, to: number)}
	{#if on && to > from}
		<i class="hom-edge" style:bottom={px(from * size.height)} style:height={px((to - from) * size.height)}></i>
	{/if}
{/snippet}

<div
	class="hom"
	class:small
	data-draw={draw.kind}
	style:height={px(ground + 48)}
	bind:clientWidth={width}
	bind:this={box}
>
	{#each olds as o (o.index)}
		{@const on = isOld(o.index, draw.values[o.index]?.bought)}
		<div
			class="hom-old hom-part"
			data-part="value:{o.index}"
			style:left={px(o.left)}
			style:width={px(wide)}
			style:height={px(size.height)}
			style:top={px(ground - size.height)}
			style:--y={px(on ? -7 : 0)}
		>
			<Cut from={0} to={o.high / size.height} up>{@render art(o.front, wide, 'then')}</Cut>
			<div class="hom-top" style:transform="translateY({px(-o.high)})">{@render roofArt(o.roof, wide, 'then')}</div>
			{@render edge(on, 0, o.high / size.height)}
			<b class="hom-was" style:width={px(peek)} style:bottom={px(size.tall * (flat ? 0.335 : 0.45) - 9)}>
				<Money fig={o.value.fig} />
			</b>
		</div>
	{/each}

	<div
		class="hom-now hom-part"
		style:left={px(left)}
		style:width={px(wide)}
		style:height={px(size.height)}
		style:top={px(ground - size.height)}
		style:--y={px(whole ? -6 : 0)}
	>
		<i class="hom-back" style:transform="scaleY({at.top})"></i>
		{#each parts as p, i (i)}
			{@const mine = one === i}
			<div
				class="hom-half hom-part"
				data-part="owner:{i}"
				style:left={px(i * part)}
				style:width={px(part)}
				style:--x={px(mine || each ? p.side * out : 0)}
				style:--y={px(mine ? -5 : 0)}
			>
				{#if owes}
					<div class="hom-piece" data-part="loan">
						<Cut from={0} to={at.owed} up>{@render art(p.front, part, 'owed', p.turned)}</Cut>
						{@render edge(pic.is('loan'), 0, at.owed)}
					</div>
				{/if}
				<div class="hom-piece hom-part" data-part="own" style:--y={px(whole ? 0 : lift)}>
					<Cut bind:this={owns[i]} from={at.owed + (owes ? 2 / size.height : 0)} to={at.paid} up>
						{@render art(p.front, part, 'own', p.turned)}
					</Cut>
					<div class="hom-piece hom-part" data-part="gain" style:--y={px(pic.is('gain') && bought ? -7 : 0)}>
						{#if bought}
							<Cut bind:this={gains[i]} from={at.paid + 2 / size.height} to={at.top} up>
								{@render art(p.front, part, 'up', p.turned)}
							</Cut>
						{/if}
						<div class="hom-top" style:transform="translateY({px(-top)})" bind:this={roofs[i]}>
							{@render roofArt(p.roof, part, '')}
						</div>
						{@render edge(pic.is('gain') && bought, at.paid, at.top)}
					</div>
					{@render edge(pic.is('own') && owes, at.owed, at.top)}
				</div>
				{@render edge(mine || each, 0, at.top)}
				<span
					class="hom-who"
					class:mid={p.middle}
					class:end={p.turned && !p.middle}
					style:bottom={px(crowd ? 6 : size.tall * 0.25 + 7)}
				>
					{p.owner.name}
				</span>
			</div>
		{/each}
		{@render edge(whole, 0, at.top)}
	</div>

	{#if bought}
		<i
			class="hom-line hom-part"
			class:is-lit={pic.is('bought') || pic.is('gain') || past.some((o) => o.value.bought && isOld(o.index, true))}
			style:left={px(left)}
			style:width={px(wide)}
			style:top={px(ground - highOf(paid?.y ?? 0))}
			style:--y={px(lift)}
		></i>
	{/if}
	<i class="hom-ground" style:top={px(ground)}></i>

	{#if owes && bought}
		<i
			class="hom-both hom-part"
			class:off={stop !== undefined}
			style:left={px(middle - (small ? 65 : 84))}
			style:top={px(ground - top + 5)}
			style:height={px(Math.max(0, top - Math.max(base, size.tall * 0.25 + 30) - 11))}
			style:--y={px(lift)}
		></i>
	{/if}

	<!-- What each part is, written on it. -->
	<div
		class="hom-at"
		style:left={px(owners.length > 2 && !crowd ? left + part : middle)}
		style:top={px(ground)}
		style:transform="translateY({px(-signs.loan)})"
	>
		{#if owes}
			<div class="hom-sign" class:two={base >= 50} data-say="loan" style:--y={px(whole ? -6 : 0)}>
				{owing}
				<b>
					{#if stop && loan?.fig}<Money fig={loan.fig} />{:else}{saidShare(sheet, 'loan', draw.owed ?? 0)}{/if}
				</b>
			</div>
		{/if}
	</div>
	<div
		class="hom-at"
		style:left={px(middle)}
		style:top={px(ground)}
		style:transform="translateY({px(owes || bought ? -signs.own : -top * (flat ? 0.69 : 0.62))})"
	>
		<div class="hom-sign" class:two={!owes && !bought} data-say="own" style:--y={px(lift)}>
			{#if masked && draw.owed !== undefined && draw.owed > 0}
				Owned and owed <b>hidden</b>
			{:else if tried.own?.fig && tried.own.up === false}
				Owned <b>none of it</b>
			{:else if tried.own?.fig}
				Owned <b><Money fig={tried.own.fig} /></b>
			{:else if (owes || bought) && draw.owned !== undefined}
				Owned <b>{saidShare(sheet, 'own', draw.owned)}</b>
			{:else if now}
				Valued at <b><Money fig={stop?.say.fig ?? now.fig} /></b>
			{/if}
		</div>
	</div>
	{#if bought && gained}
		<div class="hom-at" style:left={px(middle)} style:top={px(ground)} style:transform="translateY({px(-signs.gain)})">
			<div
				class="hom-sign hom-gain {gained.up ? 'mp-up' : 'mp-dq'}"
				data-say="gain"
				style:--y={px(lift || (pic.is('gain') ? -7 : 0))}
			>
				<b>{gained.up ? '▲' : '▼'} <Money fig={gained.fig} /></b>
			</div>
		</div>
	{/if}

	<!-- The days along the ground. -->
	{#each olds as o (o.index)}
		<span class="hom-day" style:left={px(o.left)} style:top={px(ground + 7)}>
			{draw.values[o.index]?.bought ? 'Bought' : 'Valued'}<b>{dayWords(o.value.label, small || peek < 100)}</b>
		</span>
	{/each}
	{#if now}
		<span class="hom-day" style:left={px(left)} style:top={px(ground + 7)}>
			{draw.values.at(-1)?.bought ? 'Bought' : 'Valued'}<b>{dayWords(now.label)}</b>
		</span>
	{/if}
	{#if draw.due}
		<span class="hom-day end" style:top={px(ground + 7)}>Due again<b>{dayWords(draw.due)}</b></span>
	{/if}

	<!-- What may be pressed: each earlier house, each owner's part, and in the middle what is owned and what is owed. -->
	{#each olds as o (o.index)}
		<Hit
			{pic}
			key={draw.values[o.index]?.bought && sheet.picture?.says?.some((s) => s.key === 'bought')
				? 'bought'
				: `value:${String(o.index)}`}
			label="{draw.values[o.index]?.bought ? 'Bought' : 'Valued'} {o.value.label}, {spokenFig(o.value.fig, masked)}"
			style={zone(o.left, peek - 1, 0, o.high + 12)}
		/>
	{/each}
	{#if owners.length > 1}
		{#each owners as o, i (i)}
			<Hit
				{pic}
				key="owner:{i}"
				label="{o.name}’s {partWord(o.share)}, {spokenFig(o.fig, masked)}"
				style={zone(left + i * part + (i > 0 ? words : 0), part - words, 0, top + roofH)}
			/>
		{/each}
	{/if}
	{#if owes}
		<Hit
			{pic}
			key="own"
			label="Owned, {saidShare(sheet, 'own', draw.owned ?? 0)} of the value"
			style={zone(middle - mid / 2, mid, halfway, Math.max(top, halfway + 44))}
		/>
		<Hit
			{pic}
			key="loan"
			label="The {owing.toLowerCase()} on it, {saidShare(sheet, 'loan', draw.owed ?? 0)} of the value"
			style={zone(middle - mid / 2, mid, 0, halfway)}
		/>
	{:else if owners.length < 2 && now}
		<Hit
			{pic}
			key="value"
			label="Valued {now.label}, {spokenFig(now.fig, masked)}"
			style={zone(left, wide, 0, top + roofH)}
		/>
	{/if}
</div>
