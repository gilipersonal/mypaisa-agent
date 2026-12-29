<script lang="ts">
	// A loan that repays, as one mountain of paper (MA-496, 1d): from before its first payment to its last month, the walked
	// part paler with a notch for each payment, its first plan a dashed ridge, a flag where it was overpaid and a lamp where
	// its rate ends. Its thing floats over the far low end, held to its last month by a chain that lets go there. The
	// walker's month is read in the sheet: what is left, what was paid and what of it was interest. "Look inside" cuts the
	// mountain open on the same scale. A loan whose past is not on record starts today.
	import { onMount, untrack } from 'svelte';
	import Layers from '@lucide/svelte/icons/layers';
	import Money from '#lib/components/records/Money.svelte';
	import Words from '#lib/components/records/Words.svelte';
	import RecChip from '#lib/components/records/RecChip.svelte';
	import Plates from '#lib/components/isles/Plates.svelte';
	import type { Plate } from '#lib/components/isles/plate.ts';
	import { calm } from '#lib/components/sheets/hands.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import type { Box, Spot } from '#lib/world/types.ts';
	import { goneBy } from '../bits/ends.ts';
	import Head from '../bits/Head.svelte';
	import Split from '../bits/Split.svelte';
	import Steps from '../bits/Steps.svelte';
	import { topOf } from '../isle/lens.ts';
	import type { MonthNo, RidgeMark, RidgeView } from '../parts.ts';
	import Ridge from '../ridge/Ridge.svelte';
	import Sky from '../sky/Sky.svelte';
	import Cut from './Cut.svelte';
	import { nearOf, yearsOf } from './ground.ts';
	import type { PictureProps } from './picture.ts';
	import { linesOf, sayingsOf, wayOf } from './walk.ts';

	let {
		sheet,
		drawn,
		look,
		reading,
		hidden,
		wide,
		width,
		height,
		side,
		foot,
		at: tall,
		frame,
		onsheet,
		onstands
	}: PictureProps<LoanDraw> = $props();

	/** The one sheet of the range, and the island over it. */
	const LOAN = 'loan';
	/** What holds it, which no label lies on. */
	const CHAIN = 'chain';

	const way = $derived(wayOf(sheet, drawn, hidden));
	const says = $derived(sayingsOf(sheet, drawn, way));
	/** How many lines its longest sentence takes beside the picture. */
	const lines = $derived(linesOf(way.t.map((t) => says(t).line)));

	/* ---------- where the walker stands ---------- */

	const within = (t: MonthNo) => Math.max(way.first, Math.min(way.last, t));
	/** The month they are sent to, or the hand has them at; and the one they are passing, whose figures are read. */
	let walker = $state<MonthNo>(untrack(() => within(way.now + reading.at)));
	let passing = $state<MonthNo>(untrack(() => walker));
	const month = $derived(Math.round(walker));
	const shown = $derived(within(passing));
	const said = $derived(says(shown));
	let held = $state(false);

	// the arrival: down the ridge from the first month to today, once, when the picture has its size
	let arriving = $state(false);
	onMount(() => {
		if (calm() || reading.at !== 0 || way.now === way.first) return;
		arriving = true;
		walker = passing = way.first;
	});
	$effect(() => {
		if (!arriving || !view || !height) return;
		const later = setTimeout(() => {
			arriving = false;
			walker = way.now;
		}, 260);
		return () => {
			clearTimeout(later);
		};
	});
	// new data: the same loan from today, where its way no longer has that month
	$effect.pre(() => {
		if (walker !== within(walker)) walker = passing = way.now;
	});
	$effect(() => {
		if (!arriving) reading.at = month - way.now;
	});
	$effect(() => {
		onstands(held || shown !== month ? [] : (said.stop?.rings ?? []));
	});

	const last = $derived(shown === way.last);
	const prev = $derived(way.stops.findLast((s) => s.t < month));
	const next = $derived(way.stops.find((s) => s.t > month));

	const figure = (fig: Fig) => maskedMoney(fig.amount, fig.currency, hidden, { whole: true });
	function spoken(m: MonthNo): string {
		const q = says(m);
		const parts = q.paid?.parts.map((p) => `${figure(p.fig)} ${p.say}`).join(', ') ?? '';
		return hidden
			? `${q.name}. Amounts are hidden.`
			: `${q.name}. ${figure(q.fig)} ${q.note}.${q.paid ? ` ${q.paid.label}: ${figure(q.paid.total)}${parts && `, ${parts}`}.` : ''}`;
	}
	function go(to: MonthNo) {
		if (tall === 'full') onsheet('half');
		walker = to;
		frame.say(spoken(to));
	}

	/* ---------- the range ---------- */

	const end = $derived(drawn.end.label ?? '');
	const marks = $derived.by((): RidgeMark[] => {
		const out: RidgeMark[] = way.paid.map((t) => ({ id: `n${String(t)}`, t, kind: 'notch', say: '' }));
		for (const s of way.stops) {
			if (!s.event) continue;
			if (s.id !== 'start')
				out.push({ id: s.id, t: s.t, kind: s.id === 'fixed' ? 'lamp' : 'flag', tone: drawn.tone, say: s.event.title });
		}
		out.push({ id: LOAN, t: way.last, kind: 'end', tone: drawn.tone, say: `The last payment, ${end}` });
		return out;
	});
	const pad = $derived({ top: wide ? 70 : 64, right: side, bottom: foot, left: 0 });
	const near = $derived(nearOf(way));
	/** What it says under its name until its last month. */
	const gone = $derived(goneBy(drawn.end));
	const until = $derived(
		gone ? `taken as cleared in ${end}` : drawn.on === undefined ? `ends ${end}` : `yours in ${end}`
	);
	const isles = $derived([
		{
			...look,
			id: LOAN,
			name: drawn.on ?? sheet.title,
			say: last && !gone ? (drawn.on === undefined ? 'It is yours' : 'All yours') : until,
			end: way.last
		}
	]);

	let view = $state.raw<RidgeView | null>(null);
	/** Where the walker is drawn. */
	let man = { x: 0, y: 0 };
	let scene = $state<HTMLElement>();
	let plates = $state<{ frame: () => void; place: () => void } | undefined>();
	const tone = $derived(drawn.tone === 'owed' ? 'stone' : drawn.tone);
	const years = $derived(view ? yearsOf(way, view) : []);

	/* ---------- the labels over it ---------- */

	const yours = $derived(
		gone ? (drawn.on ?? sheet.title) : drawn.on === undefined ? 'It is yours' : `${drawn.on} is yours`
	);
	const labels = $derived.by((): Plate[] => {
		if (open) return [];
		const home: Plate = {
			id: LOAN,
			name: last ? yours : (drawn.on ?? sheet.title),
			note: last && !gone ? end : until,
			tone,
			small: true,
			like: 'over',
			up: 5,
			say: last ? `${yours}. Back to today` : `${sheet.title}, its last payment ${end}. Walk there`,
			go: () => {
				go(last ? way.now : way.last);
			}
		};
		if (last) return [home];
		const out: Plate[] = [
			{
				id: 'walker',
				name: said.name,
				...(!hidden && { fig: said.fig }),
				tone,
				small: true,
				like: 'over',
				up: 6,
				say: `${spoken(shown)} Back to today`,
				go: () => {
					go(way.now);
				}
			},
			home
		];
		for (const s of way.stops) {
			if (!s.event || s.id === 'start' || s.t === shown) continue;
			const name = s.event.title.split(' · ')[0] ?? s.event.title;
			out.push({
				id: s.id,
				name: s.event.fig && !hidden ? `${figure(s.event.fig)} ${name.toLowerCase()}` : name,
				note: says(s.t).name,
				tone,
				small: true,
				like: 'under',
				say: `${s.event.title}. Walk there`,
				go: () => {
					go(s.t);
				}
			});
		}
		return out;
	});
	/** Where what a label names is; the island's own place is asked of the page, for the sky keeps it. */
	function spot(id: string): Spot | null {
		if (!view || !scene) return null;
		const near = (x: number, y: number, box: Box): Spot => ({
			x,
			y,
			seen: true,
			front: true,
			box,
			low: { x, y: box.b },
			size: 14
		});
		if (id === LOAN) {
			const isle = scene.querySelector('.debt-sky-one > :not(.debt-sky-lamp)');
			if (!isle) return null;
			const b = boxOf(isle, scene.getBoundingClientRect());
			const [w, h] = [b.r - b.l, b.b - b.t];
			// the thing on its island fills the middle of its square, up to its own roof, which the label keeps clear of
			return near((b.l + b.r) / 2, (b.t + b.b) / 2, {
				l: b.l + w * 0.1,
				r: b.r - w * 0.06,
				t: b.t + h * (0.5 - topOf(look.what)),
				b: b.b - h * 0.14
			});
		}
		if (id === CHAIN) {
			const isle = scene.querySelector('.debt-sky-one > :not(.debt-sky-lamp)');
			if (!isle) return null;
			const b = boxOf(isle, scene.getBoundingClientRect());
			const [top, foot] = [(b.l + b.r) / 2, view.x(way.last)];
			const box = { l: Math.min(top, foot) - 8, r: Math.max(top, foot) + 8, t: b.b - 20, b: view.ground };
			return box.b > box.t ? near(foot, view.ground, box) : null;
		}
		if (id === 'walker')
			return near(man.x, man.y, { l: man.x - 12, r: man.x + 12, t: man.y - (wide ? 58 : 44), b: man.y });
		const s = way.stops.find((one) => one.id === id);
		if (!s) return null;
		const [x, y] = [view.x(s.t), view.y(s.t)];
		return near(x, y, { l: x - 7, r: x + 7, t: y - 34, b: y + 8 });
	}
	const boxOf = (node: Element, all: DOMRect): Box => {
		const b = node.getBoundingClientRect();
		return { l: b.left - all.left, r: b.right - all.left, t: b.top - all.top, b: b.bottom - all.top };
	};
	/** What lies on the picture already: the way back, or "Look inside". */
	function keep(): Box[] {
		if (!scene) return [];
		const all = scene.getBoundingClientRect();
		const over = scene.parentElement?.querySelectorAll('.dl-back, .dl-look.over') ?? [];
		return [...over].map((n) => boxOf(n, all)).filter((b) => b.r > b.l && b.b > b.t);
	}
	// the sky moves its island in its own time: the label goes with it
	$effect(() => {
		const sky = scene?.querySelector('.debt-sky');
		if (!sky) return;
		const seen = new MutationObserver(() => {
			plates?.frame();
		});
		seen.observe(sky, { attributes: true, attributeFilter: ['style'], childList: true, subtree: true });
		return () => {
			seen.disconnect();
		};
	});
	const room = (): Box => ({ l: 6, t: 8, r: width - side - 6, b: (view?.ground ?? height) - 2 });

	/* ---------- look inside ---------- */

	let open = $state(false);
	let button = $state<HTMLButtonElement>();
	/** There is something inside: the loan and its interest. With none there is only what is seen already. */
	const cuts = $derived(!hidden && way.months.some((m) => m?.cut && m.cut.interest + m.cut.interestLeft > 0));
	$effect.pre(() => {
		if (!cuts) open = false;
	});
	const inside = $derived([...(said.paid?.parts ?? []), ...(said.still?.parts ?? [])]);
	function toggle() {
		open = !open;
		if (open && tall === 'full') onsheet('half');
		if (open) frame.say(spoken(month));
	}
	function key(e: KeyboardEvent) {
		if (e.key !== 'Escape' || !open || e.defaultPrevented) return;
		// what lies over the page closes first; the chat's own sheet is always in the page, inert until it is opened
		if ([...document.querySelectorAll('dialog[open], [role="dialog"]')].some((d) => !d.closest('[inert]'))) return;
		e.preventDefault();
		open = false;
		button?.focus({ preventScroll: true });
	}

	const whose = $derived(sheet.over.split(' · ').slice(1).join(' · '));
	const reads = $derived([
		'Height is what is left.',
		...(way.past ? ['Each notch is a payment.'] : []),
		...(way.plan ? [`The dashes are the first plan, to ${way.plan.end}.`] : [])
	]);
</script>

<svelte:window onkeydown={key} />

{#snippet lookInside(over: boolean)}
	{#if cuts}
		<button
			bind:this={button}
			type="button"
			class="dl-btn dl-look field"
			class:over
			aria-expanded={open}
			data-testid={TestIDs.debtInside}
			onclick={toggle}
		>
			<Layers class="lc" aria-hidden="true" />{open ? 'Close it up' : 'Look inside'}
		</button>
	{/if}
{/snippet}

{#snippet head()}
	{#snippet chips()}
		{#each sheet.chips as chip (chip.text)}{#if chip.tone === 'add'}<RecChip {chip} />{/if}{/each}
	{/snippet}
	<Head
		over={whose}
		name={sheet.title}
		fig={said.fig}
		alt={shown === way.now ? sheet.alt : undefined}
		note={said.note}
		sub={said.sub}
		{wide}
		{chips}
	/>
{/snippet}

{#snippet body()}
	<section class="dl-read" aria-label="The month the walker is in">
		<Steps
			title={said.name}
			prev={prev &&
				(() => {
					go(prev.t);
				})}
			next={next &&
				(() => {
					go(next.t);
				})}
			home={shown === way.now
				? undefined
				: () => {
						go(way.now);
					}}
		/>
		{#if said.paid}<Split {...said.paid} bar={!hidden} />{/if}
		{#if open && said.still}<div class="dl-still"><Split {...said.still} bar={false} /></div>{/if}
		{#if !open || !wide}
			<p class="dl-line" style:--dl-lines={lines}>
				{#each said.line as b, i (i)}{#if b.fig}<span class="nowrap"><Money fig={b.fig} /></span>{:else if b.strong}<b>
							{b.text}
						</b>{:else}<Words text={b.text ?? ''} />{/if}{/each}
			</p>
		{/if}
		<div class="dl-acts">
			{#if wide}{@render lookInside(false)}{/if}
			{@render frame.update()}
		</div>
		{#if !wide}<p class="dl-lab">
				{hidden ? 'Heights are not drawn to the figures while amounts are hidden.' : reads.join(' ')}
			</p>{/if}
	</section>
{/snippet}

<div class="dl-scene dl-way" class:looking={open} class:yours={last} bind:this={scene}>
	<Ridge
		t={way.t}
		sheets={[{ id: LOAN, tone: drawn.tone, nth: look.nth, v: way.v }]}
		now={way.now}
		bind:at={walker}
		{near}
		ghost={way.plan && { t: way.plan.t, v: way.plan.v, say: `The first plan, to ${way.plan.end}` }}
		{marks}
		end={way.last}
		{hidden}
		{pad}
		label="Walk through {sheet.title}, month by month"
		valuetext={spoken}
		onhold={(now: boolean) => {
			held = now;
		}}
		onframe={(now: RidgeView, _times: number, at: { x: number; y: number; month: number }) => {
			view = now;
			man = at;
			// on their way the figures go with them
			if (!arriving) passing = Math.round(at.month);
			plates?.frame();
		}}
	/>
	{#if view}
		<div class="dl-ground" aria-hidden="true" style:top="{view.ground}px">
			{#each years as y (y.year)}<span class="yr" style:left="{y.x}px">{y.year}</span>{/each}
			{#if wide}
				<span class="ky">
					{hidden
						? 'Heights are not drawn to the figures'
						: `Height: what is left${way.past ? ' · Notch: a payment' : ''}`}
				</span>
				{#if way.plan !== undefined || near !== undefined}
					<span class="ky" style:left="{view.x(way.now) + 12}px">
						{[...(way.plan ? ['Dashes: the first plan'] : []), ...(near ? ['Years drawn closer'] : [])].join(' · ')}
					</span>
				{/if}
			{/if}
		</div>
	{/if}
	<Sky
		{isles}
		front={LOAN}
		at={shown}
		now={way.now}
		{view}
		{hidden}
		{pad}
		onpress={() => {
			go(last ? way.now : way.last);
		}}
	/>
	{#if open && view}
		<Cut {way} {view} at={shown} parts={inside} {wide} room={width - side} />
	{/if}
	<Plates bind:this={plates} items={labels} at={spot} {room} {keep} off={[LOAN, CHAIN]} hide={open} />
	{#if !wide}{@render lookInside(true)}{/if}
</div>
{@render frame.stand({ label: `${sheet.title}, month by month`, head, body })}
