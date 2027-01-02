<script lang="ts">
	// One answer (MA-502): a type as a tile, a small cell or the card at the head of its records; a record as the large card,
	// a line or a short line; or a way to ask. It is an option of the list: the focus stays in the field, and the list hears
	// the press.
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { spoken as amount } from '../debts/page/say.ts';
	import { spoken } from '../records/mask.ts';
	import Money from '../records/Money.svelte';
	import Words from '../records/Words.svelte';
	import { FindIDs } from './ids.ts';
	import { calledAs, countOf, type Option, type RecordOption, type TypeOption } from './lay.ts';
	import type { Query } from './letters.ts';
	import Marked from './Marked.svelte';
	import Portrait from './Portrait.svelte';

	let {
		option,
		id,
		on,
		phone,
		short = false,
		shows,
		words,
		each = '',
		noun
	}: {
		option: Option;
		id: string;
		/** The keys are at it. */
		on: boolean;
		phone: boolean;
		/** Its amount is written in short: there is no room for the longest beside it whole. */
		short?: boolean;
		/** On the picture a kind is one thing, its island. */
		shows: boolean;
		words: readonly Query[];
		/** What a record is: "Fixed deposit". */
		each?: string;
		/** "asset", "assets". */
		noun: readonly [string, string];
	} = $props();
	const privacy = usePrivacy();
	const OPEN = 'Open its page';

	const see = $derived.by(() => {
		if (phone) return 'On the picture';
		const one = option.form !== 'whole' || option.count === 1 || (shows && option.type.of === undefined);
		return one ? 'See it on the picture' : 'See them on the picture';
	});
	const doing = ({ form, count }: TypeOption) => {
		if (form === 'whole') return see;
		if (form === 'card') return count === 1 ? 'See it' : `See all ${String(count)}`;
		return '';
	};
	/** The api's figure is of the whole type: of a part of it none is said. */
	const figOf = ({ type, count }: TypeOption) => (count === type.count ? type.fig : undefined);
	const second = ({ record: r, form }: RecordOption) =>
		[
			...new Set([
				r.held && !r.name.includes(r.held) ? r.held : '',
				r.whose,
				form === 'mini' ? each : r.where,
				r.line ?? ''
			])
		].filter((t) => t !== '');

	/** What is heard: the same words, in one line. */
	const label = $derived.by(() => {
		if (option.form === 'way') return `${option.label}, ${String(option.count)} ${noun[option.count === 1 ? 0 : 1]}`;
		if ('type' in option) {
			const fig = figOf(option);
			const said = [calledAs(option.type, option.count), countOf(option.type, option.count)];
			if (fig) said.push(amount(fig, privacy.on));
			return said.join(', ') + (option.form === 'whole' ? `. ${see}` : '');
		}
		const { record: r, why, note, form } = option;
		const said = [r.name, each, ...second(option), amount(r.fig, privacy.on)];
		// what the large card shows of it is its facts, and a line its end or why it was found
		if (form === 'best')
			said.push(why, ...r.facts.map((f) => `${f.label} ${f.fig ? amount(f.fig, privacy.on) : (f.text ?? '')}`));
		else said.push(note);
		const line = [...new Set(said.filter((t) => t !== ''))].join(', ');
		return spoken(form === 'best' ? `${line}. ${OPEN}` : line, privacy.on);
	});
	const paint = $derived('type' in option ? option.type.pic.paint : 'record' in option ? option.record.pic.paint : '');
	const field = $derived(['tile', 'whole', 'card', 'best'].includes(option.form));
</script>

<div
	{id}
	class="fnd-o fnd-{option.form} {paint}"
	class:fnd-t={field}
	class:is-on={on}
	role="option"
	aria-selected={on}
	aria-label={label}
	tabindex="-1"
	data-key={option.key}
	data-testid={'record' in option ? FindIDs.record : 'type' in option ? FindIDs.type : FindIDs.chip}
>
	{#if option.form === 'way'}
		<span>{option.label}</span><span class="fnd-n">{option.count}</span>
	{:else if 'type' in option}
		{@const { type, count } = option}
		{@const fig = figOf(option)}
		<span class="fnd-pic"><Portrait pic={type.pic} large={field} /></span>
		{#if option.form === 'cell'}
			<span class="fnd-tx"><b class="fnd-nm">{calledAs(type, count)}</b><span class="fnd-n">{count}</span></span>
		{:else}
			<span class="fnd-tx">
				<b class="fnd-nm">{calledAs(type, count)}</b>
				<span class="fnd-l2">{count}<span class="fnd-w1">&nbsp;{count === 1 ? type.one : type.many}</span></span>
			</span>
			{#if fig}<b class="fnd-fg"><Money {fig} {short} /></b>{/if}
			{#if doing(option)}<span class="fnd-do">{doing(option)}<ArrowRight class="lc" aria-hidden="true" /></span>{/if}
		{/if}
	{:else}
		{@const { record: r, why, note } = option}
		<span class="fnd-pic"><Portrait pic={r.pic} large={field} /></span>
		<span class="fnd-tx">
			{#if option.form === 'best'}<span class="fnd-eb">{each}</span>{/if}
			<b class="fnd-nm"><Marked text={r.name} {words} /></b>
			<span class="fnd-l2">
				{#if why && phone && option.form === 'row'}<span class="fnd-why">{why}</span>{/if}
				{#each second(option) as text (text)}<span><Marked {text} {words} /></span>{/each}
			</span>
		</span>
		{#if option.form === 'row' && !phone}<span class="fnd-wn" class:fnd-why={why !== ''}>{note}</span>{/if}
		<b class="fnd-fg"><Money fig={r.fig} short={short && field} /></b>
		{#if option.form === 'best'}
			<span class="fnd-fs">
				{#each r.facts as f (f.label)}
					<span>
						<span>{f.label}</span><b>
							{#if f.fig}<Money fig={f.fig} />{:else}<Words text={f.text ?? ''} />{/if}
						</b>
					</span>
				{/each}
			</span>
			<span class="fnd-do">{OPEN}<ArrowRight class="lc" aria-hidden="true" /></span>
		{/if}
	{/if}
</div>
