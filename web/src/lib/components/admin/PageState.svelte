<script lang="ts">
	// A page that is still being read, or could not be read (Web v4 · Admin center 1a section 8). Loading: the cards keep
	// their shape as still skeletons, aria-busy set; the pulse stops after four beats, and nothing pulses under Reduce
	// Motion. Can't reach MyPaisa: nothing stale is shown, since a stale meter could make a change look safe when it
	// isn't; it says nothing changed, and tries again by itself in 30 seconds.
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';

	let {
		state,
		at,
		onretry
	}: { state: 'loading' | 'failed'; at?: string | undefined; onretry?: (() => void) | undefined } = $props();
</script>

{#if state === 'loading'}
	<div class="mp-cols" aria-busy="true" aria-label="Reading the figures">
		<div class="mp-col">
			<div class="mp-card cpad ad-skc">
				<span class="mp-skel ad-sk h"></span><span class="mp-skel ad-sk big"></span><span class="mp-skel ad-sk bar"
				></span><span class="mp-skel ad-sk w90"></span><span class="mp-skel ad-sk w70"></span><span
					class="mp-skel ad-sk w90"
				></span><span class="mp-skel ad-sk w50"></span>
			</div>
			<div class="mp-card cpad ad-skc">
				<span class="mp-skel ad-sk h"></span><span class="mp-skel ad-sk w90"></span><span class="mp-skel ad-sk w70"
				></span><span class="mp-skel ad-sk w50"></span>
			</div>
		</div>
		<div class="mp-col">
			<div class="mp-card cpad ad-skc">
				<span class="mp-skel ad-sk h"></span><span class="mp-skel ad-sk big"></span><span class="mp-skel ad-sk bar"
				></span><span class="mp-skel ad-sk w90"></span><span class="mp-skel ad-sk w70"></span><span
					class="mp-skel ad-sk w90"
				></span><span class="mp-skel ad-sk w50"></span>
			</div>
		</div>
	</div>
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
