<script lang="ts">
	// Home (MA-208; board Web v4 · Dashboard, 1a Net worth first, with MA-358's head, Web v4 · Header controls b 1a): the
	// household's whole wealth: what moved it this month straight under the hero, and this month's cash flow under the
	// chart cards (MA-95), for the household or one member, in the member's currency, with every amount hidden on
	// Hide amounts. Whose view, the currency, the appearance and Hide amounts are the head's four pills, held by the shell
	// so they carry from page to page. It reads the overview through its query, which the stream's records.changed
	// refetches, so a change confirmed in the chat moves every card with no reload. Nothing is created here: an empty
	// household is shown how to begin in the chat. An admin corrects a valuation check-in's figure and a record's value
	// in Largest assets in place, the one way every page does (MA-201, f1); saved offline, it waits in this browser. While
	// its figures are read it shows its own cards' shapes, then reveals in one cascade (MA-390 1c).
	import { createMutation, createQuery, keepPreviousData, useQueryClient } from '@tanstack/svelte-query';
	import { tick } from 'svelte';
	import { correctRecordMutation, overviewQuery, wealthKeys } from '#lib/api/queries.ts';
	import { useCorrections } from '#lib/components/correct/queue.svelte.ts';
	import { recordKey, recordName, SaveId, type RecordCorrecting } from '#lib/components/correct/record-correcting.ts';
	import { useHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { PAGE_ASKS } from '#lib/components/header/ask.ts';
	import HeaderControls from '#lib/components/header/HeaderControls.svelte';
	import PauseBanner from '#lib/components/shell/PauseBanner.svelte';
	import { useShell } from '#lib/components/shell/actions.ts';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { useWealth } from '#lib/components/wealth/context.ts';
	import WealthCardView from '#lib/components/wealth/WealthCardView.svelte';
	import { refusalWords } from '#lib/wealth/correct-outbox.ts';
	import { changeOf, keptLine, type KeptLine } from '#lib/wealth/edit.ts';
	import type { RecordEdit } from '#lib/wealth/records.ts';
	import Hero from './Hero.svelte';
	import HomeShapes from './HomeShapes.svelte';

	const source = useWealth();
	const shell = useShell();
	const choice = useHeaderChoice();
	const privacy = usePrivacy();

	const overview = createQuery(() => ({
		...overviewQuery(source, choice.view, choice.currency),
		placeholderData: keepPreviousData
	}));

	// A view this household does not know (a member kept from another sign-in) is answered for the household: the pill
	// follows what the page shows.
	$effect(() => {
		const read = overview.data;
		if (read && !overview.isPlaceholderData && read.view !== choice.view) choice.setView(read.view);
	});

	// A document the api masked for a viewer (MA-388 AC4) is drawn in privacy mode, whatever the switch says, while it
	// is on the page.
	$effect(() => {
		if (overview.data?.masked) return privacy.hold();
	});

	// The pill names whose view it is, so the line under the title keeps only the day: "Mon 26 Oct". It never says the
	// figures are illustrative (the owner, 11 Dec 2026, MA-388 D2).
	const sub = $derived.by(() => {
		const read = overview.data;
		if (!read) return '\u00a0'; // the line keeps its height while the figures are read
		const who = read.views.find((v) => v.id === read.view)?.label;
		return who && read.head.startsWith(`${who} · `) ? read.head.slice(who.length + 3) : read.head;
	});

	function start(id: string) {
		if (id === 'statement') shell.attachFile();
		else shell.openChat();
	}

	const queries = useQueryClient();
	const corrections = useCorrections();
	const correct = createMutation(() => ({
		...correctRecordMutation(source),
		// Kept or refused, every wealth page reads again (as records.changed does): a refusal because the record moved
		// shows the new figure as Before.
		onSettled: () => queries.invalidateQueries({ queryKey: wealthKeys.all })
	}));
	/** The figure open in place, by its place on the page; and the one saved last, whose row keeps its saved line. */
	let editing = $state<string | undefined>();
	let saved = $state<string | undefined>();
	/** Its line, from the api's answer (MA-459). */
	let line = $state.raw<KeptLine | undefined>();
	const saveId = new SaveId();

	async function focusBack(place: string) {
		await tick();
		document.getElementById(`home-fig-${place}`)?.focus();
	}

	function cancel() {
		const was = editing;
		editing = undefined;
		saveId.done();
		correct.reset();
		if (was) void focusBack(was);
	}

	async function save(place: string, edit: RecordEdit, value: string) {
		const change = { recordId: edit.recordId, field: edit.field, value, seen: edit.current };
		const correction = { ...change, id: saveId.for(change) };
		// read before the Save: once it is kept the figure has moved
		const said = changeOf(edit, recordName(edit), value);
		if (!corrections.online) {
			corrections.queue(recordKey(edit), { to: 'record', correction }, said.words, 'the value', said.title);
		} else {
			try {
				line = keptLine(said, await correct.mutateAsync(correction));
			} catch {
				return; // the field stays open and says why
			}
			corrections.taken(recordKey(edit));
		}
		saveId.done();
		editing = undefined;
		saved = place;
		void focusBack(place);
	}

	const fix: RecordCorrecting = {
		editing: (place) => editing === place,
		open: (place) => {
			correct.reset();
			saveId.done();
			saved = undefined;
			line = undefined;
			editing = place;
		},
		save: (place, edit, value) => void save(place, edit, value),
		cancel,
		get saved() {
			return saved;
		},
		get line() {
			return line;
		},
		get error() {
			return correct.error ? refusalWords(correct.error, correct.variables.field) : undefined;
		},
		get busy() {
			return correct.isPending;
		}
	};
</script>

<div class="mp-pagepad">
	<header class="mp-pagehead">
		<div>
			<h1 id="page-title" class="mp-large">Home</h1>
			<p class="mp-foot mp-ink2">{sub}</p>
		</div>
		<HeaderControls views={overview.data?.views} rate={overview.data?.hero.rate} ask={PAGE_ASKS.home} />
	</header>
	<!-- MA-35: the household is paused: the banner under the head, until it is resumed -->
	<PauseBanner />

	{#if overview.data}
		<!-- MA-390 1c: the page reveals in one cascade, its cards rising 45 ms apart (loading.css) -->
		<div class="mp-reveal contents">
			<Hero hero={overview.data.hero} />
			{#each overview.data.rows as row, r (r)}
				<div class="mp-cols" class:one={row.layout === 'one'}>
					{#each row.columns as column, c (c)}
						<div class="mp-col">
							{#each column as card (card.id)}
								<WealthCardView {card} onStart={start} c={fix} />
							{/each}
						</div>
					{/each}
				</div>
			{/each}
			<p class="mp-foot mp-ink2">{overview.data.foot}</p>
		</div>
	{:else if overview.isError}
		<div class="mp-card cpad" role="alert">
			<h2 class="mp-hl">Home could not be read</h2>
			<p class="mp-foot mp-ink2 pp">Nothing is lost: the records are as they were. Try again in a moment.</p>
			<button type="button" class="mp-btn mp-btn-tinted mp-btn-small self-start" onclick={() => overview.refetch()}>
				Try again
			</button>
		</div>
	{:else}
		<HomeShapes />
		<p class="sr-only" aria-live="polite">Reading the household's figures…</p>
	{/if}
</div>
