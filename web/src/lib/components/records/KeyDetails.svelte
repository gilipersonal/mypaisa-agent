<script lang="ts">
	// A record's key details (MA-452, board Web v4 · Key details: Light 1440, Phone 390 Dark, Not applicable,
	// Correcting, Privacy on): label and value rows, always in the api's order; a row the record has none of reads Not
	// applicable in secondary ink. The account number is shown in full, in tabular figures set in fours, with Copy beside
	// it; Read from opens the kept file in MA-148's viewer. An admin's pencil opens the one editor in the row's place
	// (the sheet draws it, `editor`); a member who is not one sees no pencil. Under Hide amounts a private row's value
	// is the system's dots, and its Copy and pencil go with it; the other rows stay, since none of them is money. From
	// 560 px of sheet the label sits beside its value; under it, over it, with Copy and the pencil at the right.
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Copy from '@lucide/svelte/icons/copy';
	import Eye from '@lucide/svelte/icons/eye';
	import FileText from '@lucide/svelte/icons/file-text';
	import Info from '@lucide/svelte/icons/info';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { MASK } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { KeyDetail, RecordEdit } from '#lib/wealth/records.ts';
	import SourceMark from './SourceMark.svelte';
	import {
		copies,
		detailsAside,
		detailsFoot,
		hiddenRow,
		HIDDEN_NOTE,
		opensFrom,
		pencilOf,
		type CopyState
	} from './key-details.svelte.ts';

	let {
		uid,
		index,
		title,
		aside,
		rows,
		foot,
		editing,
		copy,
		onEdit,
		onOpenFile,
		editor,
		after
	}: {
		/** The sheet's id prefix: a pencil is `<uid>-e-<field>`, so the sheet puts the focus back on it. */
		uid: string;
		index: number;
		title: string;
		aside: string;
		rows: readonly KeyDetail[];
		foot?: string | undefined;
		/** The field open in the editor, if one is. */
		editing: string | undefined;
		copy: CopyState;
		onEdit: (field: string) => void;
		onOpenFile: (documentId: string, row: KeyDetail, trigger: HTMLElement) => void;
		/** The one editor, drawn in the row's place. */
		editor: Snippet<[RecordEdit, KeyDetail]>;
		/** What follows the rows: a correction waiting to be sent, the saved line. */
		after?: Snippet;
	} = $props();

	const privacy = usePrivacy();
	const said = $derived(detailsAside(aside, rows, editing, privacy.on));
	const under = $derived(detailsFoot(foot, rows, privacy.on));
</script>

<section class="sec" aria-labelledby="{uid}-s{index}" data-testid={TestIDs.keyDetails}>
	<div class="ctl">
		<h3 id="{uid}-s{index}" class="mp-hl m-0">{title}</h3>
		<span class="mp-foot mp-ink2">{said}</span>
	</div>
	<div class="kd">
		{#each rows as r (r.id)}
			{@const hidden = hiddenRow(r, privacy.on)}
			{@const edit = pencilOf(r, privacy.on)}
			{#if edit && editing === edit.field}
				<div class="kd-r ed">{@render editor(edit, r)}</div>
			{:else if opensFrom(r)}
				{@const id = r.documentId}
				<button
					type="button"
					class="kd-r kd-go"
					aria-haspopup="dialog"
					data-testid={TestIDs.keyDetailReadFrom}
					onclick={(e) => {
						onOpenFile(id, r, e.currentTarget);
					}}
				>
					<span class="mp-sub mp-ink2 kd-l">{r.label}</span>
					<span class="kd-v">
						<span class="kd-src"><FileText class="lc" aria-hidden="true" /><span>{r.value}</span></span>
						{#if r.note}<span class="mp-foot mp-ink2">{r.note}</span>{/if}
					</span>
					<span class="kd-a"><ChevronRight class="lc kd-chev" aria-hidden="true" /></span>
				</button>
			{:else}
				<div class="kd-r">
					<span class="mp-sub mp-ink2 kd-l">{r.label}</span>
					<div class="kd-v">
						{#if hidden}
							<span class="mp-hl kd-num"><span role="img" aria-label="hidden">{MASK}</span></span>
							<span class="mp-foot mp-ink2">{HIDDEN_NOTE}</span>
						{:else}
							{#if r.blank}
								<span class="mp-sub mp-ink2">{r.value}</span>
							{:else if r.private}
								<span class="mp-hl kd-num">{r.value}</span>
							{:else}
								<span class="mp-sub mp-w6">{r.value}</span>
							{/if}
							{#if r.note}<span class="mp-foot mp-ink2">{r.note}</span>{/if}
						{/if}
					</div>
					{#if copies(r, privacy.on) || (edit ?? r.source)}
						<div class="kd-a">
							{#if r.source}<SourceMark source={r.source} day={r.label} small />{/if}
							{#if copies(r, privacy.on)}
								<button
									type="button"
									class="kd-copy"
									class:done={copy.phase === 'copied'}
									aria-label={copy.phase === 'copied'
										? `${r.label} copied`
										: copy.phase === 'failed'
											? `${r.label} not copied; copy it again`
											: `Copy the ${r.label.toLowerCase()}`}
									data-testid={TestIDs.keyDetailCopy}
									onclick={() => void copy.copy(r.value)}
								>
									{#if copy.phase === 'copied'}
										<Check class="lc" aria-hidden="true" />Copied
									{:else if copy.phase === 'failed'}
										<Copy class="lc" aria-hidden="true" />Not copied
									{:else}
										<Copy class="lc" aria-hidden="true" />Copy
									{/if}
								</button>
							{/if}
							{#if edit}
								{@const field = edit.field}
								<button
									id="{uid}-e-{field}"
									type="button"
									class="kd-pen"
									aria-label="Correct {r.label}"
									aria-expanded={false}
									data-testid={TestIDs.keyDetailEdit}
									onclick={() => {
										onEdit(field);
									}}
								>
									<Pencil class="lc lc-s" aria-hidden="true" />
								</button>
							{/if}
						</div>
					{/if}
				</div>
			{/if}
		{/each}
	</div>
	<span class="sr-only" aria-live="polite">{copy.said}</span>
	{@render after?.()}
	{#if under}
		<p class="ftn mp-foot mp-ink2 pp">
			{#if under.icon === 'eye'}<Eye class="lc" aria-hidden="true" />{:else}<Info class="lc" aria-hidden="true" />{/if}
			<span>{under.text}</span>
		</p>
	{/if}
</section>
