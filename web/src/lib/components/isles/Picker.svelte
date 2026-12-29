<script lang="ts">
	// The five islands side by side on one line, in one plane and to one scale (MA-497, 3a): the ring's tabs, and the honest
	// comparison of size that depth cannot give. Arrows move along them and the one in front is marked; a press on that one
	// goes nearer, as it does in the picture. For a member's or a country's part each is drawn at the size of that part.
	import '#lib/styles/isles.css';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskedMoney } from '#lib/privacy/mask.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { Isle } from '#lib/wealth/isles.ts';
	import type { Fig } from '#lib/wealth/overview.ts';
	import type { KindId } from '#lib/wealth/records.ts';
	import MiniIsle from './MiniIsle.svelte';
	import { sizesOf } from './picker.ts';

	let {
		kinds,
		front,
		label = 'The islands, side by side to one scale',
		most = 58,
		parts,
		even = false,
		row = false,
		panel,
		onpick
	}: {
		kinds: readonly Isle[];
		front: KindId | null;
		label?: string;
		/** How wide the largest is drawn, in px. */
		most?: number;
		/** A part of the household: what each island has of it, and how much of the island that is. */
		parts?: Partial<Record<KindId, { fig: Fig; brief: string; share: number }>> | undefined;
		/** A viewer's copy: every one the same size. */
		even?: boolean;
		/** Each with its words beside it, where there is room. */
		row?: boolean;
		/** The id of what the picked one fills. */
		panel?: string | undefined;
		/** The one pressed, which may be the one in front already. */
		onpick: (id: KindId) => void;
	} = $props();
	const privacy = usePrivacy();
	const same = $derived(even || privacy.on);
	const sizes = $derived(sizesOf(kinds, most, same));
	/** A tab can be reached though nothing is in front yet. */
	const reached = $derived(front ?? kinds[0]?.id);
	let list: HTMLElement | undefined = $state();

	const nothing = (fig: Fig): Fig => ({ ...fig, amount: '0' });
	function shown(kind: Isle) {
		const part = parts?.[kind.id];
		const fig = part?.fig ?? (parts ? nothing(kind.fig) : kind.fig);
		const none = parts !== undefined && !(part && part.share > 0);
		return {
			fig,
			none,
			share: none ? 0 : same ? 1 : (part?.share ?? 1),
			brief: part?.brief ?? (parts ? '0' : kind.brief)
		};
	}
	const written = (fig: Fig, brief: string) =>
		privacy.on || brief === ''
			? maskedMoney(fig.amount, fig.currency, privacy.on, { compact: true })
			: brief === '0'
				? maskedMoney('0', fig.currency, false, { whole: true })
				: brief;
	/** ₹7.22 Cr is half as wide again as £655k: five of them side by side are written smaller. */
	const long = $derived(
		!privacy.on &&
			kinds.some((kind) => {
				const { fig, brief } = shown(kind);
				return written(fig, brief).length > 6;
			})
	);
	const said = (kind: Isle, fig: Fig) =>
		`${kind.label}, ${privacy.on ? 'hidden' : maskedMoney(fig.amount, fig.currency, false, { whole: true })}`;

	function key(e: KeyboardEvent) {
		const now = kinds.findIndex((k) => k.id === reached);
		const steps: Record<string, number> = { ArrowRight: now + 1, ArrowLeft: now - 1, Home: 0, End: kinds.length - 1 };
		const to = steps[e.key];
		if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		const next = kinds[(to + kinds.length) % kinds.length];
		if (!next || next.id === front) return;
		onpick(next.id);
		list?.querySelector<HTMLElement>(`[data-kind="${next.id}"]`)?.focus({ preventScroll: true });
	}
</script>

<div
	class="isl-pick"
	class:row
	class:few={kinds.length < 4}
	class:even={same}
	class:long
	role="tablist"
	tabindex="-1"
	aria-label={label}
	bind:this={list}
	onkeydown={key}
>
	{#each kinds as kind, i (kind.id)}
		{@const now = shown(kind)}
		<button
			type="button"
			role="tab"
			class="isl-tab isl-{kind.tone}"
			class:none={now.none}
			aria-selected={kind.id === front}
			aria-controls={panel}
			aria-label={said(kind, now.fig)}
			tabindex={kind.id === reached ? 0 : -1}
			data-kind={kind.id}
			data-testid={TestIDs.isleTab}
			onclick={() => {
				onpick(kind.id);
			}}
		>
			<span class="isl-pic">
				<MiniIsle kind={kind.id} tone={kind.tone} size={sizes[i] ?? most} share={now.share} />
			</span>
			<span class="isl-n">{kind.label}</span>
			<b>{written(now.fig, now.brief)}</b>
		</button>
	{/each}
</div>
