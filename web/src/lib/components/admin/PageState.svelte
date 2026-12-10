<script lang="ts">
	// A page that is still being read, or could not be read (Web v4 · Admin center 1a section 8; MA-390 1c, t9). Loading:
	// the section shown draws its own cards' shapes, People's members and security log, Spend's meters and ladders,
	// Alerts' list, routes and settings; a card's title stays as words where it never changes, and only names, figures
	// and rows are shapes. They breathe at most three times, then rest, and are still under Reduce Motion (tokens.css's
	// .mp-skel); a screen reader hears one line that the page is being read. Can't reach MyPaisa: nothing stale is
	// shown, since a stale meter could make a change look safe when it isn't; it says nothing changed, and tries again
	// by itself in 30 seconds.
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import type { AdminPage } from '#lib/api/admin.ts';

	let {
		state,
		page,
		at,
		onretry
	}: {
		state: 'loading' | 'failed';
		/** The section whose cards are drawn while it loads; with none, the frame's two plain cards. */
		page?: AdminPage | undefined;
		at?: string | undefined;
		onretry?: (() => void) | undefined;
	} = $props();

	const READING = {
		people: 'Reading the members and the security log…',
		spend: 'Reading the meters…',
		alerts: 'Reading the alerts…'
	} as const;
	const n = (count: number) => Array.from({ length: count }, (_, i) => i);
	/** A line's width, varied as real lines are, the same on every render. */
	const w = (i: number, base: number, span: number) => `${String(base + ((i * 17) % span))}%`;
</script>

{#snippet head(title: string | undefined, aside: 'chip' | 'words' | 'button' | 'none' = 'words')}
	<div class="ctl ad-skh">
		{#if title}<h2 class="mp-hl ad-h2">{title}</h2>{:else}<span class="mp-skel ad-sk h"></span>{/if}
		{#if aside === 'chip'}<span class="mp-skel ad-sk ad-skchip"></span>{:else if aside === 'button'}<span
				class="mp-skel ad-sk ad-skbtn"
			></span>{:else if aside === 'words'}<span class="mp-skel ad-sk ad-skaside"></span>{/if}
	</div>
{/snippet}

{#snippet people(count: number, lead: 'avatar' | 'tile')}
	<div class="ad-prows">
		{#each n(count) as i (i)}
			<div class="ad-prow">
				<span class="mp-skel {lead === 'avatar' ? 'ad-skav' : 'ad-sktile'}"></span>
				<span class="rtx ad-skrtx">
					<span class="mp-skel ad-sk" style:width={w(i, 38, 24)}></span>
					<span class="mp-skel ad-sk ad-sksm" style:width={w(i + 1, 56, 26)}></span>
				</span>
				<span class="mp-skel ad-sk ad-skchip"></span>
			</div>
		{/each}
	</div>
{/snippet}

{#snippet kvs(count: number)}
	<div class="ad-kvs">
		{#each n(count) as i (i)}
			<div>
				<span class="mp-skel ad-sk ad-sksm" style:width={w(i, 50, 30)}></span>
				<span class="mp-skel ad-sk ad-sksm" style:width={w(i + 2, 40, 40)}></span>
			</div>
		{/each}
	</div>
{/snippet}

{#snippet meter(count: number, ladder: string | undefined)}
	<div class="ad-big"><span class="mp-skel ad-sk big"></span><span class="mp-skel ad-sk ad-sksub"></span></div>
	<span class="mp-skel ad-sk bar"></span>
	<span class="mp-skel ad-sk ad-sksm w90"></span>
	{#if ladder}<h3 class="ad-sechead">{ladder}</h3>{/if}
	<div class="ad-lad">
		{#each n(count) as i (i)}
			<div>
				<span class="mp-skel ad-sk ad-sksm ad-skp"></span>
				<span class="mp-skel ad-sk ad-sksm" style:width={w(i, 54, 34)}></span>
				<span class="mp-skel ad-sk ad-sksm ad-skat"></span>
			</div>
		{/each}
	</div>
{/snippet}

{#if state === 'loading'}
	<div class="mp-cols ad-skr" aria-hidden="true">
		{#if page === 'people'}
			<div class="mp-col">
				<div class="mp-card cpad ad-skc">{@render head(undefined, 'button')}{@render people(3, 'avatar')}</div>
			</div>
			<div class="mp-col">
				<div class="mp-card cpad ad-skc">
					{@render head('Security log', 'none')}
					{#each n(3) as i (i)}
						<span class="ad-skday">
							<span class="mp-skel ad-sk" style:width={w(i, 30, 20)}></span>
							<span class="mp-skel ad-sk ad-sksm" style:width={w(i + 1, 56, 30)}></span>
						</span>
					{/each}
				</div>
			</div>
		{:else if page === 'spend'}
			<div class="mp-col">
				<div class="mp-card cpad ad-skc">{@render head('Claude · prod', 'chip')}{@render meter(4, 'The ladder')}</div>
				<div class="mp-card cpad ad-skc">{@render head('Guards under the ladder')}{@render kvs(3)}</div>
				<div class="mp-card cpad ad-skc">{@render head('This cycle, by member')}{@render people(3, 'avatar')}</div>
			</div>
			<div class="mp-col">
				<div class="mp-card cpad ad-skc">{@render head('AWS and others', 'chip')}{@render meter(3, undefined)}</div>
				<div class="mp-card cpad ad-skc">{@render head('Behind Claude’s meter', 'none')}{@render kvs(4)}</div>
			</div>
		{:else if page === 'alerts'}
			<div class="mp-col">
				<div class="mp-card cpad ad-skc">{@render head('Alerts')}{@render people(3, 'tile')}</div>
				<div class="mp-card cpad ad-skc">{@render head('Where alerts go')}{@render kvs(4)}</div>
			</div>
			<div class="mp-col">
				<div class="mp-card cpad ad-skc">
					{@render head('Quiet hours, cooldown and the digest', 'none')}{@render kvs(3)}
				</div>
				<div class="mp-card cpad ad-skc">{@render head('Queues: tries and backoff')}{@render kvs(3)}</div>
				<div class="mp-card cpad ad-skc">{@render head('Email', 'chip')}{@render kvs(2)}</div>
			</div>
		{:else}
			<div class="mp-col">
				<div class="mp-card cpad ad-skc">{@render head(undefined)}{@render people(3, 'avatar')}</div>
			</div>
			<div class="mp-col">
				<div class="mp-card cpad ad-skc">{@render head(undefined)}{@render kvs(3)}</div>
			</div>
		{/if}
	</div>
	<p class="sr-only" aria-live="polite">{page ? READING[page] : 'Reading the Admin center…'}</p>
{:else}
	<div class="mp-card ad-errcard" role="alert">
		<span class="ad-tile ad-alert"><CloudOff class="lc" aria-hidden="true" /></span>
		<h2 class="mp-hl ad-h2">Can’t reach MyPaisa right now</h2>
		<p class="mp-sub mp-ink2 pp">
			The Admin center shows only figures it has read fresh: a stale meter could make a change look safe when it isn’t.
			Nothing has changed.
		</p>
		<p class="mp-foot mp-ink2 pp">
			api.mypaisapp.com did not answer{at ? ` at ${at}` : ''}. MyPaisa tries again by itself in 30 seconds.
		</p>
		<div class="ad-btnrow">
			<button type="button" class="mp-btn mp-btn-small mp-btn-primary ad-btn" onclick={() => onretry?.()}>
				<RefreshCw class="lc" aria-hidden="true" />Try again
			</button>
		</div>
	</div>
{/if}
