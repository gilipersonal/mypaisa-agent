<script lang="ts">
	// The composer (boards 1a, 2a, 2c, 2d): + to attach a file, the field, and Send, which becomes Stop while a reply
	// streams. A file waits as a chip with its name and size, removable with ×, until Send. Enter sends; Shift+Enter is a
	// new line. Offline, what is typed still sends: it waits in this browser until the connection is back. MA-37 (cs): a
	// copied screenshot pasted here (⌘V or Ctrl+V) waits as the file does; and while the chat asks for a PDF's password,
	// the composer is a password field for that one file: what is typed is sent once and kept nowhere, not even here.
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import FileText from '@lucide/svelte/icons/file-text';
	import ImageIcon from '@lucide/svelte/icons/image';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Plus from '@lucide/svelte/icons/plus';
	import Square from '@lucide/svelte/icons/square';
	import X from '@lucide/svelte/icons/x';
	import {
		ACCEPTS,
		attach,
		firstFile,
		isPicture,
		measured,
		pastedName,
		revealed,
		showTapped,
		withShape,
		type Attachment
	} from '#lib/chat/files.ts';
	import type { SecretAsk } from '#lib/chat/timeline.ts';
	import { TestIDs } from '#lib/test-ids.ts';

	let {
		placeholder,
		streaming,
		attachment = $bindable(),
		text = $bindable(''),
		onSend,
		onStop,
		secret,
		onSecret,
		shownFor = $bindable(),
		field = $bindable(),
		picker = $bindable()
	}: {
		placeholder: string;
		streaming: boolean;
		attachment: Attachment | undefined;
		text?: string;
		onSend: (text: string) => void;
		onStop: () => void;
		/** MA-37: the password the chat asks for, whole: the turn that asks and the PDF's name. The field is a password
		 * field for that one ask, so Show never carries to the next one, the same file's included (R2-a2). */
		secret?: SecretAsk | undefined;
		/** Sends the password once; true when it went, so the field clears. */
		onSecret?: (password: string) => Promise<boolean>;
		/** The ask whose password Show reveals; any other ask, the next locked PDF's included, shows dots (R1-f50). */
		shownFor?: string | undefined;
		field?: HTMLTextAreaElement | undefined;
		picker?: HTMLInputElement | undefined;
	} = $props();

	const ready = $derived(text.trim().length > 0 || attachment !== undefined);
	/** Shown as dots unless the member asks to see it, for this ask alone; the password lives only in the input itself. */
	const reveal = $derived(revealed(secret, shownFor));
	/** Each ask takes the focus once, as it arrives: the turn, not the object, which every new message makes again. */
	const askedTurn = $derived(secret?.turn);
	let secretField: HTMLInputElement | undefined = $state();

	$effect(() => {
		if (askedTurn) secretField?.focus({ preventScroll: true });
	});

	function send() {
		if (!ready) return;
		onSend(text);
		text = '';
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
			event.preventDefault();
			send();
		}
	}

	/** Holds the file for Send; an image's width and height join its description once measured. */
	function hold(file: File, name = file.name) {
		const held = attach(file, name);
		attachment = held;
		void measured(file).then((shape) => {
			if (attachment?.file === file) attachment = withShape(held, shape);
		});
	}

	function onpick(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = firstFile(input.files);
		if (file) hold(file);
		input.value = '';
		field?.focus();
	}

	/** ⌘V or Ctrl+V of a copied screenshot: the image waits as a file; pasted words are left to the field. */
	function onpaste(event: ClipboardEvent) {
		const file = firstFile(event.clipboardData?.files);
		if (!file) return;
		event.preventDefault();
		hold(file, pastedName(file));
	}

	async function sendSecret() {
		const input = secretField;
		if (!input || input.value === '' || !onSecret) return;
		const value = input.value;
		// the field is cleared at once: the password is held only for the call that uses it
		input.value = '';
		if (!(await onSecret(value))) input.value = value;
		shownFor = undefined;
	}
</script>

<div class="comp">
	<button type="button" class="cplus" aria-label="Attach a file" onclick={() => picker?.click()}>
		<Plus class="lc" aria-hidden="true" />
	</button>
	<input
		bind:this={picker}
		class="sr-file"
		type="file"
		accept={ACCEPTS}
		tabindex="-1"
		aria-hidden="true"
		onchange={onpick}
	/>
	{#if secret}
		<!-- MA-37 (cs): a password field for this one file; autocomplete off, and nothing binds its value -->
		<div class="cfield pw">
			<KeyRound class="lc" aria-hidden="true" />
			<input
				bind:this={secretField}
				type={reveal ? 'text' : 'password'}
				autocomplete="off"
				spellcheck="false"
				data-testid={TestIDs.chatFilePassword}
				aria-label="Password for {secret.file}"
				placeholder="Password for {secret.file}"
				onkeydown={(e: KeyboardEvent) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						void sendSecret();
					}
				}}
			/>
			<button
				type="button"
				class="iconbtn"
				data-testid={TestIDs.chatFileShow}
				aria-label="Show the password"
				aria-pressed={reveal}
				onclick={() => (shownFor = showTapped(secret, shownFor))}
			>
				{#if reveal}<EyeOff class="lc" aria-hidden="true" />{:else}<Eye class="lc" aria-hidden="true" />{/if}
			</button>
			<button type="button" class="send on" aria-label="Send the password" onclick={() => void sendSecret()}>
				<ArrowUp class="lc" aria-hidden="true" />
			</button>
		</div>
	{:else if attachment}
		<div class="cfield att">
			<div class="file">
				<span class="ftile">
					{#if isPicture(attachment)}<ImageIcon class="lc" aria-hidden="true" />{:else}<FileText
							class="lc"
							aria-hidden="true"
						/>{/if}
				</span>
				<span class="flex min-w-0 flex-1 flex-col">
					<span class="fname">{attachment.name}</span>
					<span class="fmeta">{attachment.meta}</span>
				</span>
				<button type="button" class="xbtn" aria-label="Remove the file" onclick={() => (attachment = undefined)}>
					<X class="lc" aria-hidden="true" />
				</button>
			</div>
			<div class="attline">
				<textarea
					bind:this={field}
					bind:value={text}
					class="ph"
					rows="1"
					style="field-sizing: content"
					aria-label="Message MyPaisa"
					placeholder="Say what it is (optional)"
					{onkeydown}
					{onpaste}></textarea>
				<button type="button" class="send on" aria-label="Send" onclick={send}>
					<ArrowUp class="lc" aria-hidden="true" />
				</button>
			</div>
		</div>
	{:else}
		<div class="cfield">
			<textarea
				bind:this={field}
				bind:value={text}
				class="ph"
				rows="1"
				style="field-sizing: content"
				aria-label="Message MyPaisa"
				{placeholder}
				{onkeydown}
				{onpaste}></textarea>
			{#if streaming && !ready}
				<button type="button" class="send on" aria-label="Stop" onclick={onStop}>
					<Square class="lc" aria-hidden="true" />
				</button>
			{:else}
				<!-- Send joins the Tab order once there is something to send (Web v4 · Chat sheet, Tab order). -->
				<button type="button" class="send" class:on={ready} aria-label="Send" tabindex={ready ? 0 : -1} onclick={send}>
					<ArrowUp class="lc" aria-hidden="true" />
				</button>
			{/if}
		</div>
	{/if}
</div>
