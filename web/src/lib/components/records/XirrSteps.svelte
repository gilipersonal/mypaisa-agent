<script lang="ts">
	// An XIRR in steps, then every payment (MA-462 and MA-467, options 1a; board Web v5 · XIRR formula): what the rate
	// means, the formula with one payment put through it, the steps that reach the rate with the rates tried on either side, and each payment with how long it was in and what it comes
	// to, down to a total that is the balance. Every word and figure is the document's; with amounts hidden each amount
	// hides, a miss reads "too low" or "too high", and the rates, the days and the times stay.
	// A payment read from a file carries its mark (MA-463).
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import type { XirrWorking } from '#lib/wealth/records.ts';
	import Bits from './Bits.svelte';
	import Money from './Money.svelte';
	import SourceMark from './SourceMark.svelte';
	import WayMark from './WayMark.svelte';
	import XirrExample from './XirrExample.svelte';

	let { working }: { working: XirrWorking } = $props();
	const privacy = usePrivacy();
	const worth = $derived(working.steps?.find((s) => s.formula)?.formula?.worth ?? 'Worth today');
</script>

{#if working.lead}<p class="xlead"><Bits bits={working.lead} /></p>{/if}
{#if working.steps}
	<ol class="xsteps">
		{#each working.steps as step (step.title)}
			<li class:no={step.missing}>
				<h3>{step.title}</h3>
				{#if step.text.length > 0}<p><Bits bits={step.text} /></p>{/if}
				{#if step.formula}
					{@const f = step.formula}
					<p class="fx">
						<span>{f.worth}</span><i>=</i><span class="way way-in">payment</span><i>×</i>
						<span>(1 + <b class={f.down ? 'mp-dq' : 'mp-up'}>rate</b>)<sup>years in</sup></span>
					</p>
				{/if}
				{#if step.examples}<XirrExample examples={step.examples} {worth} />{/if}
				{#if step.estimate}
					<p class="xnote">
						<span class="mp-chip chip-s mp-pause">Estimate</span><span><Bits bits={step.estimate} /></span>
					</p>
				{/if}
				{#if step.tries}
					<ul class="xtry" aria-label="The rates tried">
						{#each step.tries as t (t.rate)}
							<li class="xr" class:fit={t.fits}>
								<span class="q">{t.rate}</span>
								<span class="bar" aria-hidden="true"><i style:width={t.bar}></i></span>
								<span class="v"><Money fig={t.fig} /></span>
								<span class="n">
									{#if t.fits}<Check class="lc" aria-hidden="true" />{/if}{#if privacy.on}{t.hidden}{:else}<Bits
											bits={[t.note]}
										/>{/if}
								</span>
							</li>
						{/each}
					</ul>
				{/if}
			</li>
		{/each}
	</ol>
{/if}
{#if working.payments}
	{@const list = working.payments}
	<details class="xall" data-testid={TestIDs.xirrPayments}>
		<summary><ChevronDown class="lc xchev" aria-hidden="true" /><span>{list.label}</span></summary>
		<table class="xt" aria-label="Every payment">
			<thead>
				<tr>
					<th scope="col">{list.heads[0]}</th>
					<th scope="col" class="r">{list.heads[1]}</th>
					<th scope="col" class="r t">{list.heads[2]}</th>
					<th scope="col" class="r">{list.heads[3]}</th>
				</tr>
			</thead>
			<tbody>
				{#each list.rows as r, i (i)}
					<tr>
						<td>
							<WayMark way={r.way} small /><span class="nowrap">{r.day}</span>
							{#if r.source?.kind === 'file'}<SourceMark source={r.source} day={r.day} small />{/if}
							{#if r.estimate}<span class="mp-chip chip-s mp-pause xest">Estimate</span>{/if}
							{#if r.what}<span class="xs">{r.what}</span>{/if}
							<span class="xs tm">in for {r.span}</span>
						</td>
						<td class="r way way-{r.way}"><Money fig={r.paid} exact /></td>
						<td class="r t s">{r.span}</td>
						<td class="r"><Money fig={r.worth} exact /></td>
					</tr>
				{/each}
			</tbody>
			<tfoot>
				<tr>
					<td>{list.total.label}</td>
					<td class="r"><Money fig={list.total.paid} exact /></td>
					<td class="t"></td>
					<td class="r"><Money fig={list.total.worth} exact /></td>
				</tr>
			</tfoot>
		</table>
	</details>
{/if}
