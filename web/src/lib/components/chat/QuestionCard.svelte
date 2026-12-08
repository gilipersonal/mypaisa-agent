<script lang="ts">
	// A guided flow's question, 1a (MA-39; Web v4 · Guided flows 1a): its step and Cancel, the question, its answers as
	// 44 px pills, a long list opened in place by More, the month opened in place by Pick a date. Answered, it folds to its
	// line, "Holding · Balanced ✓", and a tap on the line reopens it. Asked on an earlier day, it says until when it stays
	// open; left a day, it closes in place with Start again. Tapped offline, its answer folds with a clock and waits.
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import CirclePlus from '@lucide/svelte/icons/circle-plus';
	import Clock from '@lucide/svelte/icons/clock';
	import FileText from '@lucide/svelte/icons/file-text';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import Lock from '@lucide/svelte/icons/lock';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import RotateCcw from '@lucide/svelte/icons/rotate-ccw';
	import { monthDays, monthLabel, shiftMonth, type FlowAnswer, type QuestionCard } from '#lib/cards/flow.ts';
	import { timeOf } from '#lib/chat/days.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import { foldLabel } from './fold.ts';
	import '#lib/styles/flows.css';

	let {
		card,
		privacy = false,
		waiting,
		onTap
	}: {
		card: QuestionCard;
		privacy?: boolean;
		/** An answer tapped offline, waiting to be sent: `flow.<answer>`. */
		waiting?: string | undefined;
		onTap: (action: CardAction) => void;
	} = $props();

	const body = $derived(card.body);
	let more = $state(false);
	let picking = $state(false);
	let timing = $state(false);
	let time = $state('07:00');
	let month = $state('');
	const today = $derived(body.date?.today ?? '');
	const shown = $derived(month || today.slice(0, 7));
	const days = $derived(shown ? monthDays(shown, today) : []);
	const masked = $derived(privacy ? body.masked : undefined);
	const m = (text: string) => maskAmounts(text, privacy);
	const title = $derived(masked?.title ?? m(body.title));
	const text = $derived(masked?.text ?? (body.text ? m(body.text) : undefined));
	const label = (a: FlowAnswer) => masked?.answers?.[a.id] ?? m(a.label);

	/** "Asked yesterday at 20:41 · open until 20:41 today": only on a question asked on an earlier day (board 7). */
	const footer = $derived.by(() => {
		if (body.state !== 'open' || !body.asked_at || !body.expires_at) return '';
		const asked = new Date(body.asked_at);
		const now = new Date();
		if (asked.toDateString() === now.toDateString()) return '';
		return `Asked yesterday at ${timeOf(asked)} · open until ${timeOf(new Date(body.expires_at))} today`;
	});
	const waitingAnswer = $derived(
		waiting
			? (body.answers.find((a) => `flow.${a.id}` === waiting)?.label ?? waiting.replace(/^flow\.(t:|date:|amt:)?/, ''))
			: ''
	);

	function answer(a: FlowAnswer) {
		if (a.kind === 'more') more = !more;
		else if (a.kind === 'date') picking = !picking;
		else if (a.kind === 'time') timing = !timing;
		else onTap(`flow.${a.id}`);
	}
</script>

{#if waiting}
	<div class="cc gf-fold" role="group" aria-label="{body.label ?? body.title}: {waitingAnswer}, waiting">
		<div class="gf-fold-r">
			<span class="gf-fl">{body.label ?? body.title}</span><span class="gf-fv">{m(waitingAnswer)}</span>
			<Clock class="lc gf-wt" aria-hidden="true" />
		</div>
	</div>
	<span class="aimeta gf-meta"><Clock class="lc" aria-hidden="true" />Waiting · sends when you're back online</span>
{:else if body.state === 'folded' && body.fold}
	{#snippet foldRows(fold: NonNullable<typeof body.fold>)}
		{#if fold.head}<span class="gf-fold-o">{fold.head}</span>{/if}
		{#each fold.rows as row, i (row.label)}
			<span class="gf-fold-r">
				<span class="gf-fl">{row.label}</span><span class="gf-fv">{m(row.value)}</span>
				{#if fold.saving && i === fold.rows.length - 1}
					<!-- MA-35: saving, a spinner where the tick goes -->
					<LoaderCircle class="lc gf-spin" aria-hidden="true" />
				{:else}
					<Check class="lc" aria-hidden="true" />
				{/if}
			</span>
		{/each}
	{/snippet}
	{#if body.fold.fixed}
		<!-- MA-35 (R2-f10): a line that cannot reopen is no button and says no "Change" -->
		<div
			class="cc gf-fold"
			class:gf-dim={body.dim}
			class:gf-headed={body.fold.head}
			role="group"
			aria-label={foldLabel(body.fold, m)}
			data-fold={card.id}
		>
			{@render foldRows(body.fold)}
		</div>
	{:else}
		<button
			type="button"
			class="cc gf-fold"
			class:gf-dim={body.dim}
			class:gf-headed={body.fold.head}
			aria-label={foldLabel(body.fold, m)}
			data-fold={card.id}
			onclick={() => {
				onTap('flow.reopen');
			}}
		>
			{@render foldRows(body.fold)}
		</button>
	{/if}
	{#if body.fold.saving}
		<!-- MA-35: the next question is a skeleton until the answer is saved -->
		<div class="cc gf-skel" aria-hidden="true">
			<span class="skl skl-s"></span><span class="skl skl-l"></span>
			<span class="gf-skel-a"><span class="skl skl-p"></span><span class="skl skl-p"></span></span>
		</div>
	{/if}
{:else}
	<div
		class="cc gf-q"
		class:gf-shut={body.state === 'closed'}
		data-question={card.id}
		role="group"
		aria-label={body.state === 'closed' ? `${title}, closed` : title}
	>
		<div class="cc-h">
			<div class="gf-top">
				<span class="mp-over mp-ink2">{body.over}</span>
				{#if body.cancel && body.state === 'open'}
					<button
						type="button"
						class="gf-x"
						onclick={() => {
							onTap('flow.cancel');
						}}
					>
						Cancel
					</button>
				{/if}
			</div>
			<span class="mp-hl">{title}</span>
			{#if body.state === 'closed' && body.closed}
				<p class="gf-qtext">{body.closed.text}</p>
			{:else if text}
				<p class="gf-qtext">{text}</p>
			{/if}
		</div>
		{#if body.lock && body.state === 'open'}
			<div class="cc-b">
				<div class="gf-lk">
					<Lock class="lc" aria-hidden="true" />
					<!-- MA-34 (e1): "Only an admin confirms." first, in bold -->
					{#if body.lock_head}<span><b>{body.lock_head}</b> {body.lock}</span>{:else}<span>{body.lock}</span>{/if}
				</div>
			</div>
		{/if}
		{#if body.ring && body.note && body.state === 'open'}
			<!-- MA-35: an answer not saved: one line over the answers, the tapped one ringed -->
			<div class="gf-note gf-note-top" role="alert">
				<TriangleAlert class="lc" aria-hidden="true" /><span>{m(body.note)}</span>
			</div>
		{/if}
		{#if body.state === 'open' && body.answers.length > 0}
			<div class="gf-qa" role="group" aria-label="Answers">
				{#each body.answers as a (a.id)}
					{@const open = (a.kind === 'more' && more) || (a.kind === 'date' && picking) || (a.kind === 'time' && timing)}
					<button
						type="button"
						class="gf-ans"
						class:gf-alt={a.kind}
						class:gf-ring={body.ring === a.id}
						class:gf-open={open && a.kind !== 'more'}
						aria-expanded={a.kind && a.kind !== 'type' ? open : undefined}
						onclick={() => {
							answer(a);
						}}
					>
						{#if a.kind === 'more'}
							{#if more}<ChevronUp class="lc" aria-hidden="true" />{:else}<ChevronDown
									class="lc"
									aria-hidden="true"
								/>{/if}
						{:else if a.kind === 'type'}
							<Pencil class="lc" aria-hidden="true" />
						{:else if a.kind === 'date'}
							<CalendarIcon class="lc" aria-hidden="true" />
						{:else if a.kind === 'time'}
							<Clock class="lc" aria-hidden="true" />
						{:else if a.kind === 'file'}
							<FileText class="lc" aria-hidden="true" />
						{/if}
						{a.kind === 'more' && more ? (body.more?.less ?? 'Fewer') : label(a)}
					</button>
				{/each}
			</div>
			{#if more && body.more}
				<div class="gf-list">
					{#each body.more.items as item (item.id)}
						<button
							type="button"
							class="gf-row"
							class:gf-new={item.tile === '+'}
							onclick={() => {
								onTap(`flow.${item.id}`);
							}}
						>
							<span
								class="gf-tile"
								class:gf-inr={item.tile === '₹'}
								class:gf-plus={item.tile === '+'}
								aria-hidden="true"
							>
								{#if item.tile === '+'}<Plus class="lc" />{:else}{item.tile}{/if}
							</span>
							<span class="gf-rtx">
								<span class="gf-pn">{item.name}</span>
								<span class="gf-pm">{item.note}</span>
							</span>
							{#if item.tile !== '+'}<ChevronRight class="lc" aria-hidden="true" />{/if}
						</button>
					{/each}
				</div>
			{/if}
			{#if picking && body.date}
				<div class="gf-cal">
					<div class="gf-cal-h">
						<button
							type="button"
							class="iconbtn"
							aria-label={monthLabel(shiftMonth(shown, -1))}
							onclick={() => {
								month = shiftMonth(shown, -1);
							}}
						>
							<ChevronLeft class="lc" aria-hidden="true" />
						</button>
						<span>{monthLabel(shown)}</span>
						<button
							type="button"
							class="iconbtn"
							aria-label={monthLabel(shiftMonth(shown, 1))}
							disabled={shown >= today.slice(0, 7)}
							onclick={() => {
								month = shiftMonth(shown, 1);
							}}
						>
							<ChevronRight class="lc" aria-hidden="true" />
						</button>
					</div>
					<div class="gf-cal-g" role="group" aria-label={monthLabel(shown)}>
						{#each ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as wd, i (i)}<span class="gf-wd" aria-hidden="true">
								{wd}
							</span>{/each}
						{#each days as d, i (d?.iso ?? `blank${String(i)}`)}
							{#if d}
								<button
									type="button"
									class="gf-d"
									class:gf-today={d.today}
									disabled={d.off}
									aria-current={d.today ? 'date' : undefined}
									aria-label={d.iso}
									onclick={() => {
										onTap(`flow.date:${d.iso}`);
									}}
								>
									<span>{d.day}</span>
								</button>
							{:else}
								<span class="gf-d" aria-hidden="true"></span>
							{/if}
						{/each}
					</div>
					<div class="gf-cal-f"><span>Days after today can’t be picked.</span></div>
				</div>
			{/if}
			{#if timing}
				<div class="gf-time">
					<label class="gf-time-l">
						<span>Time</span>
						<input type="time" bind:value={time} />
					</label>
					<button
						type="button"
						class="mp-btn mp-btn-tinted mp-btn-small"
						onclick={() => {
							if (/^\d\d:\d\d$/.test(time)) onTap(`flow.t:${time}`);
						}}
					>
						Set {time}
					</button>
				</div>
			{/if}
		{/if}
		{#if body.note && !body.ring && body.state === 'open'}
			<div class="gf-note" role="note"><span>{m(body.note)}</span></div>
		{/if}
		{#if body.state === 'open' && body.action}
			<div class="cc-a">
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						onTap(`flow.${body.action?.id ?? ''}`);
					}}
				>
					{#if body.action.icon === 'plus'}<CirclePlus class="lc" aria-hidden="true" />{/if}{body.action.label}
				</button>
			</div>
		{/if}
		{#if body.state === 'closed'}
			<div class="cc-a">
				<button
					type="button"
					class="mp-btn mp-btn-tinted mp-btn-small"
					onclick={() => {
						onTap('flow.again');
					}}
				>
					<RotateCcw class="lc" aria-hidden="true" />Start again
				</button>
			</div>
			{#if body.closed}<div class="cc-f"><span>{body.closed.foot}</span></div>{/if}
		{:else if body.state === 'cancelled'}
			<div class="cc-f"><span>Cancelled · nothing was saved</span></div>
		{:else if footer}
			<div class="cc-f">
				<span class="flex items-center gap-2">
					<Clock class="lc gf-ink2" aria-hidden="true" /><span>{footer}</span>
				</span>
			</div>
		{/if}
	</div>
{/if}
