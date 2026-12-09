<script lang="ts">
	// For the tests only (MA-37): messages as the conversation draws them, with a chat session and privacy mode given,
	// so a card read from a file draws as it does in the chat.
	import { QueryClient } from '@tanstack/query-core';
	import { Outbox } from '#lib/chat/outbox.ts';
	import { ChatSession, provideChat } from '#lib/chat/session.svelte.ts';
	import type { ChatMessage } from '#lib/chat/timeline.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Message from './Message.svelte';

	let { messages, hidden = false }: { messages: ChatMessage[]; hidden?: boolean } = $props();
	const privacy = new PrivacyMode(undefined);
	// svelte-ignore state_referenced_locally
	privacy.set(hidden);
	providePrivacy(privacy);
	provideChat(
		new ChatSession(
			new QueryClient(),
			{
				connect: () => () => undefined,
				send: () => Promise.resolve(),
				choose: () => Promise.resolve(),
				tap: () => Promise.resolve(),
				stop: () => Promise.resolve()
			},
			new Outbox(undefined),
			{ online: () => true, addEventListener: () => undefined, removeEventListener: () => undefined }
		)
	);
</script>

{#each messages as message (message.role + message.id)}
	<Message {message} onChoose={() => undefined} onTap={() => undefined} onRetry={() => undefined} />
{/each}
