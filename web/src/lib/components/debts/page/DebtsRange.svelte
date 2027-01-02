<script lang="ts">
	// Debts as the range and the islands (MA-496, option 1d, picked 29 Dec 2026; docs/design/reviews/MA-496/1d/debts.*): what
	// is owed is a range of paper mountains walked down to the day the last loan ends, each loan a sheet of it, and over it
	// each loan's island on a chain to the month it ends. One hand for both (`Walk`): the walker goes to the end of the loan
	// that is brought to the front, and passing an end lets its island go. A press on the one in front comes near, where it
	// stands alone as its own mountain; from there its page is one press on. On a phone the picture is the page and a sheet
	// stands on it; on a wide page the sheet is a card in the picture, and every loan, what is coming up, whose they are and
	// the card stand below. Every figure is the document's; while amounts are hidden the parts are given a copy without them.
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { tick, untrack } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Info from '@lucide/svelte/icons/info';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { CARD_FROM, type Height } from '#lib/components/sheets/drag.ts';
	import { debtsSource } from '#lib/components/search/debts.ts';
	import { Finder as Question } from '#lib/components/search/finder.svelte.ts';
	import Finder from '#lib/components/search/Finder.svelte';
	import type { FindType } from '#lib/components/search/types.ts';
	import Over from '#lib/components/sheets/Over.svelte';
	import Stand from '#lib/components/sheets/Stand.svelte';
	import { PageWidth } from '#lib/components/shell/page-width.svelte.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import '#lib/styles/isles.css';
	import '#lib/styles/debts-page.css';
	import '#lib/styles/debts-tint.css';
	import { TestIDs } from '#lib/test-ids.ts';
	import { hidePage } from '../hide.ts';
	import Isle from '../isle/Isle.svelte';
	import type { MonthNo, RidgeView, SkyIsle } from '../parts.ts';
	import Ridge from '../ridge/Ridge.svelte';
	import Sky from '../sky/Sky.svelte';
	import { saidOf } from '../card/credit.ts';
	import CardPaper from './CardPaper.svelte';
	import Cards from './Cards.svelte';
	import Coming from './Coming.svelte';
	import DebtsList from './DebtsList.svelte';
	import Every from './Every.svelte';
	import FrontBody from './FrontBody.svelte';
	import FrontHead from './FrontHead.svelte';
	import HowTo from './HowTo.svelte';
	import Labels from './Labels.svelte';
	import { chainBoxes, isleBox, type Box } from './labels.ts';
	import { membersOf, owes } from './members.ts';
	import { fullName, namesOf, sayMonth, type Loan } from './months.ts';
	import Person from './Person.svelte';
	import Row from './Row.svelte';
	import { heard, spoken, told } from './say.ts';
	import Shares from './Shares.svelte';
	import TogetherBody from './TogetherBody.svelte';
	import TogetherHead from './TogetherHead.svelte';
	import { tint } from '../bits/tint.ts';
	import Total from './Total.svelte';
	import { Walk, type RangePage } from './walk.svelte.ts';
	import Whose from './Whose.svelte';

	let {
		page,
		id,
		kind,
		onview
	}: {
		page: RangePage;
		/** The debt whose own page is open, while this waits behind it. */
		id?: string | undefined;
		/** The kind the address names: its list is open over the page. */
		kind?: string | undefined;
		/** The household seen as another member's. */
		onview: (view: string) => void;
	} = $props();

	const uid = $props.id();
	const privacy = usePrivacy();
	const width = new PageWidth();
	const main = () => document.getElementById('main');
	$effect(() => width.follow(main()));
	const phone = $derived(width.width < CARD_FROM);

	const drawn = $derived(privacy.on ? hidePage(page.drawn) : page.drawn);
	const walk = new Walk(
		() => ({ ...page, drawn }),
		() => privacy.on
	);
	const front = $derived(walk.front);
	/** What the search brought to the front together, until one of them is gone near to. */
	const some = $derived(walk.near ? undefined : walk.together);
	/** The one card. Of several, the page's summary is about one alone, so each has a line of its own (`Cards`). */
	const card = $derived(walk.cards.length === 1 ? walk.cards[0] : undefined);
	/** One loan has nothing to be picked from, and no other to go to. */
	const several = $derived(walk.loans.length > 1);
	const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	/** Does it when what it is asked after changes; what it reads on the way is no reason to do it again. */
	function whenever(changes: () => unknown, act: () => void) {
		$effect(() => {
			changes();
			untrack(act);
		});
	}
	whenever(
		() => page,
		() => {
			walk.settle();
		}
	);
	// the debt whose page is opened is the one found in front on the way back; the search leaves the page as it was
	whenever(
		() => id,
		() => {
			if (question.follows(id) && walk.find(id)) walk.reading.picked = id;
		}
	);

	/* ---------- the picture's own room ---------- */

	let stage: HTMLElement | undefined = $state();
	let pic: HTMLElement | undefined = $state();
	let top: HTMLElement | undefined = $state();
	let side: HTMLElement | undefined = $state();
	let controls: HTMLElement | undefined = $state();
	let size = $state.raw({ w: 0, h: 0, top: 0, full: 0, side: 0, view: 0, at: 0 });
	let height = $state<Height>('low');
	/** How much of the foot of the screen the sheet covers when it is low. */
	let low = $state(190);
	const tuck = $derived(phone && height !== 'low');

	function measure() {
		const page = main();
		if (!stage || !top || !page || stage.offsetHeight === 0) return;
		const facts = top.querySelector<HTMLElement>('.dr-three');
		size = {
			w: stage.clientWidth,
			h: stage.clientHeight,
			top: top.offsetHeight,
			// on a phone the facts fold away while the sheet is up; the picture keeps the size it had with them
			full: facts?.offsetHeight || size.full === 0 ? top.offsetHeight : size.full,
			side: phone ? 0 : (side?.offsetWidth ?? 0),
			view: Math.min(page.clientHeight, window.innerHeight),
			at: Math.round(stage.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop)
		};
	}
	$effect(() => {
		const parts = [main(), stage, top, side];
		const seen = new ResizeObserver(measure);
		for (const part of parts) if (part) seen.observe(part);
		return () => {
			seen.disconnect();
		};
	});
	whenever(() => [phone, id], measure);

	/** Where the way back stands on a wide page: under what is owed, which takes two lines where the page is narrower. */
	const under = $derived(phone ? undefined : `${String(Math.max(108, size.top + 4))}px`);
	const tall = $derived(
		phone ? Math.round(Math.max(300, Math.min(540, size.view - low + 26 - size.at - size.full))) : size.h
	);
	const bend = $derived(walk.years(phone ? 0.58 : 0.55));
	const land = $derived(
		phone
			? { top: Math.round(tall * 0.43), right: 0, bottom: 34, left: 0 }
			: {
					top: Math.max(size.top + 112, Math.round(tall * 0.455)),
					right: size.side + 28,
					// the dock's room; with no loan to pick the ground is a strip, and the raft stands up out of the sea
					bottom: several || (card && !front) ? 106 : 62,
					left: 0
				}
	);
	const air = $derived(
		phone
			? { top: 8, right: 0, bottom: Math.round(tall * 0.42), left: 0 }
			: { top: size.top + 6, right: size.side + 28, bottom: Math.round(tall * 0.45), left: 20 }
	);

	// a sheet that comes up takes the page's heading out of sight, so the picture keeps its room; it comes back with it
	whenever(
		() => [tuck, phone],
		() => {
			const page = main();
			if (!phone || !page || size.at === 0 || id !== undefined) return;
			const to = tuck ? size.at : 0;
			if (Math.abs(page.scrollTop - to) > 1) page.scrollTo({ top: to, behavior: calm() ? 'instant' : 'smooth' });
		}
	);

	let view = $state.raw<RidgeView | null>(null);
	let times = $state(1);
	/** What else stands on the picture, for a label to keep clear of. */
	function taken(): Box[] {
		const at = pic?.getBoundingClientRect();
		if (!at || !pic) return [];
		const over = [...pic.querySelectorAll('.debt-sky-plate'), ...(controls?.querySelectorAll('.dr-go,.dr-pill') ?? [])];
		const boxes = over.map((node) => {
			const r = node.getBoundingClientRect();
			return { l: r.left - at.left, r: r.right - at.left, t: r.top - at.top, b: r.bottom - at.top };
		});
		if (phone) return boxes;
		return [
			...boxes,
			{ l: size.w - land.right + 14, r: size.w, t: 0, b: size.h },
			{ l: 0, r: size.w, t: 0, b: size.top }
		];
	}

	/** The islands there are to see and the chain of the one in front, which a label that stands still keeps clear of too. */
	function hung(): Box[] {
		const at = pic?.getBoundingClientRect();
		if (!at || !pic) return [];
		const seen = [...pic.querySelectorAll<HTMLElement>('.debt-sky-one')].flatMap((node) => {
			const r = node.lastElementChild?.getBoundingClientRect();
			if (!r?.width || Number(node.style.opacity) < 0.2 || node.style.visibility === 'hidden') return [];
			const middle = { x: r.left + r.width / 2 - at.left, y: r.top + r.height / 2 - at.top };
			return [{ middle, square: r.width, depth: Number(node.style.zIndex) }];
		});
		const first = seen.toSorted((a, b) => b.depth - a.depth)[0];
		const foot = front && !walk.free(front) && front.ends !== null ? view?.foot(front.id) : undefined;
		return [
			...seen.map(({ middle, square }) => isleBox(middle, square)),
			...(first && foot ? chainBoxes(foot, { x: first.middle.x, y: first.middle.y + first.square * 0.42 }) : [])
		];
	}

	/* ---------- the islands' words ---------- */

	const tag = (loan: Loan): string => {
		if (walk.near && loan.id === front?.id) return 'Open its page';
		if (loan.ends === null) return loan.end.recorded ? `end date ${loan.end.recorded}` : 'no end date';
		if (walk.free(loan)) return `free since ${loan.end.label ?? sayMonth(loan.ends)}`;
		return `until ${loan.end.label ?? sayMonth(loan.ends)}`;
	};
	const isles: SkyIsle[] = $derived(
		walk.shown.map((l) => ({ ...l.look, id: l.id, name: l.short, say: tag(l), end: l.ends }))
	);

	/* ---------- going ---------- */

	let away: HTMLButtonElement | undefined = $state();
	let onward: HTMLButtonElement | undefined = $state();
	let backward: HTMLButtonElement | undefined = $state();
	/** The way on, or where there is no other loan the walker himself. */
	const ahead = () => onward ?? pic?.querySelector<HTMLElement>('[role="slider"]') ?? undefined;

	/** The keyboard's place is never left on a button that has gone. */
	async function kept(to: () => HTMLElement | undefined) {
		const had = document.activeElement;
		await tick();
		// on a phone a way that leads nowhere is gone from the picture, though it is still in the page
		const gone = phone && had?.getAttribute('aria-disabled') === 'true';
		if (had?.isConnected && had !== document.body && !gone) return;
		to()?.focus({ preventScroll: true });
	}
	function open(to: string) {
		void goto(resolve('/debts/[id]', { id: to }));
	}
	/** Near to a loan; near to it already, its own page. */
	function near(to: string) {
		if (walk.near && to === front?.id) {
			open(to);
			return;
		}
		over = undefined;
		walk.comeNear(to);
		void kept(() => away);
		if (phone) {
			if (height === 'full') height = 'low';
		} else main()?.scrollTo({ top: 0, behavior: calm() ? 'instant' : 'smooth' });
	}
	function back() {
		if (walk.near) walk.away();
		else walk.apart();
		void kept(() => away ?? ahead());
	}
	function step(by: 1 | -1) {
		walk.step(by);
		void kept(() => (by === 1 ? backward : onward));
	}
	function picked(to: string) {
		if (to !== front?.id) walk.take(to);
		else if (walk.near) back();
		else near(to);
	}
	/** A flag or a sheet of the paper: its loan comes to the front, and a second press comes near. */
	function pressed(to: string) {
		if (walk.near) return;
		if (to === front?.id && walk.month === front.ends) near(to);
		else walk.take(to);
	}
	// a press on the picture leaves the keyboard on the page itself, and Escape steps back from there too
	function bare(e: KeyboardEvent) {
		if (e.target === document.body && id === undefined && over === undefined) key(e);
	}
	/** Escape steps back once: from a loan to the range, from some of them to every one, then from a month to today. */
	function key(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented || (phone && height !== 'low' && !walk.near)) return;
		if (walk.near || some) back();
		else if (walk.n > 0) {
			walk.home();
			void kept(ahead);
		} else return;
		e.preventDefault();
		e.stopPropagation();
	}

	/* ---------- one place to look (MA-502) ---------- */

	const source = $derived(debtsSource(walk.page, { hidden: privacy.on }));
	const question = new Question(
		() => source,
		() => privacy.on
	);
	/** A kind of debt: its islands alone, and each of it in the card, a card and one that is paid off with them. */
	function soughtType(type: FindType, ids: readonly string[]) {
		walk.gather({ what: type.id, name: type.name, each: type.each, ids });
		if (phone) {
			height = 'half';
			return;
		}
		main()?.scrollTo({ top: 0, behavior: calm() ? 'instant' : 'smooth' });
		void tick().then(() => side?.querySelector<HTMLElement>('.dr-hd .nm')?.focus({ preventScroll: true }));
	}

	const after = $derived(walk.beside(1));
	const before = $derived(walk.beside(-1));
	const onTo = $derived.by(() => {
		if (!after || after === 'today') return '';
		if (walk.near) return `The next loan: ${after.short}`;
		const stop = walk.stops.find((s) => s.who.some((l) => l.id === after.id));
		if (!stop) return `Next: ${after.short}`;
		return `${stop.t === walk.next?.t ? 'Next free: ' : 'To the end of '}${namesOf(stop.who)}, ${sayMonth(stop.t)}`;
	});
	const backTo = $derived.by(() => {
		if (before === undefined) return '';
		if (before !== 'today') return `Back to ${before.short}`;
		return walk.n > 0 ? 'Back to today' : `Back to ${walk.shown[0]?.short ?? 'the first'}`;
	});

	/** From a loan to what it was one of, or to every one. */
	const wayBack = $derived(walk.near ? (walk.together?.name ?? 'Every loan') : 'Every debt');

	/* ---------- said aloud ---------- */

	let status = $state('');
	/** The hand has the walker: it says the month once it is let go, and an end as it is passed. */
	let held = $state(false);
	let was = 0;
	whenever(
		() => walk.month,
		() => {
			const { month } = walk;
			const passed = walk.stops.findLast((s) => was < s.t && s.t <= month);
			const forward = month > was && was > 0;
			was = month;
			if (forward && passed) status = heard(walk, passed.t, privacy.on);
			else if (!held) status = month === walk.today ? '' : told(walk, month, privacy.on);
		}
	);
	whenever(
		() => walk.near && front?.id,
		() => {
			if (walk.near && front) status = `${fullName(front)}, ${spoken(front.now, privacy.on)}, on its own.`;
		}
	);

	whenever(
		() => some,
		() => {
			if (some) status = `${some.name}, ${String(some.ids.length)} of ${String(walk.page.drawn.debts.length)} debts.`;
		}
	);

	/* ---------- over the page ---------- */

	type Sheet = 'list' | 'cards' | 'card' | 'read' | 'shares' | 'person';
	let over = $state<Sheet | undefined>();
	/** What it shows stays until it has gone from the page. */
	let shown = $state<Sheet>('read');
	let whose = $state('');
	$effect(() => {
		if (over) shown = over;
	});
	whenever(
		() => [kind, id],
		() => {
			if (id !== undefined) over = undefined;
			else if (kind !== undefined) over = 'list';
			else if (over === 'list') over = undefined;
		}
	);
	function allCards() {
		over = 'cards';
	}
	function shut() {
		over = undefined;
		if (kind !== undefined && id === undefined) void goto(resolve('/debts'), { replace: true, reset: false });
	}
	const members = $derived(membersOf(walk.page, walk));
	const member = $derived(members.find((m) => m.row.label === whose));
	const listed = $derived(kind === undefined ? undefined : page.groups.find((g) => g.id === kind));
	/** What the cards come to: the api says it of its own list of them. */
	const cardsOwe = $derived(page.groups.find((g) => g.rows.some((r) => r.id === walk.cards[0]?.id))?.total);
	const title = $derived(
		{
			list: listed?.name ?? `${String(page.groups.reduce((n, g) => n + g.rows.length, 0))} debts`,
			cards: `${String(walk.cards.length)} cards`,
			card: page.summary.card?.title ?? card?.title ?? 'The card',
			read: 'How to read this',
			shares: 'How the shares are worked out',
			person: member
				? `${whose} owes ${owes(member) || privacy.on ? spoken(member.row.owes, privacy.on) : 'nothing'}`
				: whose
		}[shown]
	);
	const sub = $derived(
		{
			list: listed
				? `${spoken(listed.total, privacy.on)} owed`
				: `${spoken(page.summary.hero.total, privacy.on)} owed${page.summary.hero.alt && !privacy.on ? ` · ${spoken(page.summary.hero.alt, false)}` : ''}`,
			cards: cardsOwe ? `${spoken(cardsOwe, privacy.on)} owed` : undefined,
			card: card ? card.who : undefined,
			read: 'The range is a true graph',
			shares: 'A joint loan counts by each one’s share',
			person: undefined
		}[shown]
	);
</script>

<svelte:window onresize={measure} onkeydown={bare} />

{#snippet every()}
	<Every
		{walk}
		{phone}
		onnear={near}
		onlist={() => {
			over = 'list';
		}}
	/>
{/snippet}
{#snippet whoseOf()}
	<Whose
		{walk}
		{phone}
		onmember={(label: string) => {
			whose = label;
			over = 'person';
		}}
		onshares={() => {
			over = 'shares';
		}}
	/>
{/snippet}
{#snippet harbour()}
	{#if card}
		<CardPaper {card} facts={page.summary.card} paper {phone} />
	{:else if walk.cards.length > 0}
		<Cards cards={walk.cards} as="paper" {phone} onall={allCards} />
	{/if}
{/snippet}

{#snippet finder()}
	{#if source.records.length > 0}
		<Finder finder={question} {source} {phone} onrecord={open} ontype={soughtType} />
	{/if}
{/snippet}
{#if !phone}{@render finder()}{/if}

<section
	class="dr-stage"
	class:phone
	class:near={walk.near}
	class:tuck
	aria-labelledby="{uid}-t"
	data-testid={TestIDs.debtsDrawing}
	style:height={phone && size.view > 0 ? `${String(Math.max(520, size.view))}px` : undefined}
	style:--th="{size.top}px"
	style:--right="{phone ? 0 : size.side + 28}px"
	style:--tall="{tall}px"
	bind:this={stage}
	onkeydowncapture={key}
>
	<div class="dr-tot" bind:this={top}><Total {walk} id="{uid}-t" /></div>

	<div class="dr-pic" bind:this={pic}>
		{#if size.w > 0 && tall > 0}
			<Ridge
				t={walk.loans.length > 0 ? walk.t : [walk.today, walk.today + 36]}
				sheets={walk.sheets}
				now={walk.today}
				bind:at={
					() => walk.at,
					(to: MonthNo) => {
						walk.walked(to);
					}
				}
				near={bend}
				marks={walk.marks}
				end={walk.last?.t}
				lifted={walk.lifted}
				folded={walk.folded}
				hidden={privacy.on}
				walker={walk.loans.length > 0}
				pad={land}
				label="Walk through the months to debt-free"
				valuetext={(m: number) => told(walk, Math.round(m), privacy.on)}
				onhold={(on: boolean) => {
					held = on;
				}}
				onsettle={(m: number) => {
					status = heard(walk, m, privacy.on);
				}}
				onmark={pressed}
				onsheet={pressed}
				onframe={(at: RidgeView, by: number) => {
					view = at;
					times = by;
				}}
			/>
			{#if front}
				<Sky
					{isles}
					bind:front={
						() => front.id,
						(to: string) => {
							walk.take(to);
						}
					}
					near={walk.near ? front.id : null}
					now={walk.today}
					at={walk.at}
					{view}
					hidden={privacy.on}
					pad={air}
					plate
					onpress={near}
				/>
				{#if view}
					<Labels {walk} {view} {times} {phone} side={land.right} bend={bend?.t} avoid={taken} {hung} />
				{/if}
			{/if}
		{/if}
		{#if walk.cards[0]}
			<button
				type="button"
				class="dr-raft"
				aria-haspopup="dialog"
				data-testid={TestIDs.debtsCard}
				onclick={() => {
					over = card ? 'card' : 'cards';
				}}
			>
				<span class="dr-fleet" style:--dr-raft="{phone ? 58 : 116}px">
					{#each walk.cards.slice(1, 3) as { id }, i (id)}<i class="fan" class:two={i > 0}></i>{/each}
					<Isle what="credit_card" tone={walk.cards[0].tone} nth={0} size={phone ? 58 : 116} />
				</span>
				<span class="tx" class:sr-only={phone}>
					{#if card}
						<b>{page.summary.card?.title ?? card.title}</b>
						<span>
							{saidOf(card.now).credit ? 'In credit' : (page.summary.card?.lead.replace('.', '') ?? 'a card')}
						</span>
					{:else}
						<b>{String(walk.cards.length)} cards</b><span>on a raft of their own</span>
					{/if}
				</span>
			</button>
		{/if}
	</div>

	{#snippet turnBack()}
		<button
			type="button"
			class="dr-go l"
			aria-label={backTo || 'Back a loan'}
			aria-disabled={backTo === '' ? 'true' : undefined}
			data-testid={TestIDs.isleTurnBack}
			bind:this={backward}
			onclick={() => {
				if (backTo) step(-1);
			}}
		>
			<ChevronLeft class="lc" aria-hidden="true" />
		</button>
	{/snippet}
	{#snippet turnOn()}
		<button
			type="button"
			class="dr-go r"
			aria-label={onTo || 'The next loan'}
			aria-disabled={onTo === '' ? 'true' : undefined}
			data-testid={TestIDs.debtsNext}
			bind:this={onward}
			onclick={() => {
				if (onTo) step(1);
			}}
		>
			<ChevronRight class="lc" aria-hidden="true" />
		</button>
	{/snippet}

	<div class="dr-ctl" bind:this={controls}>
		{#if walk.near || some}
			<button
				type="button"
				class="dr-pill"
				style:top={under}
				data-testid={TestIDs.isleBack}
				bind:this={away}
				onclick={back}
			>
				<ChevronLeft class="lc" aria-hidden="true" /><span>{wayBack}</span>
			</button>
		{/if}
		{#if phone && several}{@render turnBack()}{@render turnOn()}{/if}
		{#if !walk.near && walk.n > 0}
			<button
				type="button"
				class="dr-pill now"
				onclick={() => {
					walk.home();
					void kept(ahead);
				}}
			>
				<RotateCcw class="lc" aria-hidden="true" /><span>Today</span>
			</button>
		{/if}
		<button
			type="button"
			class="dr-go i"
			style:top={walk.near ? under : undefined}
			aria-label="How to read this picture"
			aria-haspopup="dialog"
			data-testid={TestIDs.isleSum}
			onclick={() => {
				over = 'read';
			}}
		>
			<Info class="lc" aria-hidden="true" />
		</button>
	</div>

	{#if !phone && several}
		<div class="dr-dock">
			{@render turnBack()}
			<Row {walk} size={46} panel="{uid}-card" onpick={picked} />
			{@render turnOn()}
		</div>
	{/if}

	<div class="dr-side" id="{uid}-card" bind:this={side}>
		<Stand
			bind:height
			half={0.53}
			label={some?.name ?? (front ? 'The loan in front' : 'What is owed')}
			tone={front ? front.look.tone : 'stone'}
			class="dr-sheet {tint(front?.look ?? { tone: 'owed', nth: 0 })}"
			onheight={(px: number) => {
				if (height === 'low' && px > 0) low = px;
			}}
			{...front && { onswipe: step }}
		>
			{#snippet head()}
				<!-- svelte-ignore a11y_no_static_element_interactions (Escape, from anything in it) -->
				<div class="dr {tint(front?.look ?? { tone: 'owed', nth: 0 })}" onkeydown={key}>
					{#if phone}{@render finder()}{/if}
					{#if some}<TogetherHead {walk} {some} {phone} />{:else if front}
						<FrontHead
							{walk}
							loan={front}
							{phone}
							head={page.summary.chart?.switches
								.flatMap((s) => (s.id === 'loan' ? s.parts : []))
								.find((p) => p.id === front.id)?.head ?? front.title}
						/>
					{:else}
						<div class="dr-hd" class:phone>
							<h3 class="nm">No loan is owed</h3>
							<span class="no">Calm water</span>
						</div>
					{/if}
				</div>
			{/snippet}
			{#snippet body()}
				<!-- svelte-ignore a11y_no_static_element_interactions (the same) -->
				<div class="dr dr-bd {tint(front?.look ?? { tone: 'owed', nth: 0 })}" class:phone onkeydown={key}>
					{#if some}
						{#key some}<div class="dr-in"><TogetherBody {walk} {some} /></div>{/key}
					{:else if front}
						{#key front.id}<div class="dr-in"><FrontBody {walk} loan={front} /></div>{/key}
					{:else if card && !phone}
						<CardPaper {card} facts={page.summary.card} />
					{:else if walk.cards.length > 1}
						{#if phone}{@render harbour()}{:else}<Cards cards={walk.cards} as="few" onall={allCards} />{/if}
					{:else if !card}
						<p class="dr-say">A loan or a card you add starts the range.</p>
					{/if}
					{#if phone}
						{#if several}
							<div class="dr-row-of"><Row {walk} size={56} panel="{uid}-card" onpick={picked} /></div>
						{/if}
						{@render every()}
						<Coming {walk} {phone} />
						{@render whoseOf()}
						{#if front !== undefined || card !== undefined}{@render harbour()}{/if}
					{/if}
				</div>
			{/snippet}
		</Stand>
	</div>
</section>
<p class="sr-only" role="status">{status}</p>

{#if !phone}
	<div class="dr dr-under">
		{#if several}{@render every()}{/if}
		<!-- one loan's tile is a paper among the others, with what is coming up under it -->
		<div class="dr-trio" class:short={front !== undefined && !several}>
			{#if several || front === undefined}<Coming {walk} {phone} />{:else}
				<div class="dr-single">
					{@render every()}
					<Coming {walk} {phone} />
				</div>
			{/if}
			{@render whoseOf()}
			{#if front}{@render harbour()}{/if}
		</div>
	</div>
{/if}

<Over
	bind:open={
		() => over !== undefined,
		(to) => {
			if (!to) shut();
		}
	}
	{title}
	{sub}
	class="dr-over"
>
	<div class="dr dr-pop" class:phone>
		{#if shown === 'list'}
			<DebtsList {walk} kind={listed ? kind : undefined} />
		{:else if shown === 'cards'}
			<Cards cards={walk.cards} as="all" />
		{:else if shown === 'card' && card}
			<CardPaper {card} facts={page.summary.card} />
		{:else if shown === 'read'}
			<HowTo {walk} bend={bend?.t} />
		{:else if shown === 'shares'}
			<Shares summary={page.summary} />
		{:else if shown === 'person' && member}
			<Person
				{walk}
				{member}
				onview={(to: string) => {
					over = undefined;
					onview(to);
				}}
			/>
		{/if}
	</div>
</Over>
