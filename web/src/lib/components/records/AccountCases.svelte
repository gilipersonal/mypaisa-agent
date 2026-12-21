<script lang="ts">
	// For the tests only (MA-459): a section of an investment account, every investment together, or the working of a
	// return over several, inside the shell's privacy and actions, so a test can render it and read what a member sees
	// and hears. `keeps` stands in the place of the lines a corrected row keeps, and the editor is the app's own.
	import Editor from '#lib/components/correct/Editor.svelte';
	import { provideShell } from '#lib/components/shell/actions.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { fromRecord } from '#lib/wealth/edit.ts';
	import type { RecordEdit } from '#lib/wealth/records.ts';
	import type { AccountCase } from './account-cases.ts';
	import Inside from './Inside.svelte';
	import InvestmentsPane from './InvestmentsPane.svelte';
	import Ledger from './Ledger.svelte';
	import Returns from './Returns.svelte';
	import WentIn from './WentIn.svelte';
	import XirrWorking from './XirrWorking.svelte';

	let { c, on = false }: { c: AccountCase; on?: boolean } = $props();
	providePrivacy(
		new PrivacyMode({
			getItem: () => (on ? '1' : null),
			setItem: () => undefined,
			removeItem: () => undefined
		})
	);
	provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
</script>

{#snippet editor(edit: RecordEdit)}
	<Editor edit={fromRecord(edit, 'Stocks and Shares ISA')} onSave={() => undefined} onCancel={() => undefined} />
{/snippet}
{#snippet after(fields: readonly string[])}<i data-keeps={fields.join(' ')}></i>{/snippet}

{#if c.kind === 'ledger'}
	<Ledger
		section={c.section}
		uid="s"
		index={2}
		editing={c.editing}
		kept={c.kept}
		onEdit={() => undefined}
		{editor}
		{after}
		tab={c.tab}
		all={{ payments: c.all === true, balances: c.all === true }}
	/>
{:else if c.kind === 'returns'}
	<Returns section={c.section} uid="s" editing={c.editing} onEdit={() => undefined} {editor} {after} />
{:else if c.kind === 'inside'}
	<Inside section={c.section} id="s-s3" all={c.all === true} />
{:else if c.kind === 'went_in'}
	<WentIn section={c.section} id="s-s1" />
{:else if c.kind === 'working'}
	<XirrWorking working={c.working} onOffer={() => undefined} />
{:else}
	<InvestmentsPane page={c.page} all={c.all === true} />
{/if}
