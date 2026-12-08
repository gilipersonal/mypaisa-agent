<script lang="ts">
	// For the tests only (MA-35): one message as the conversation draws it, with privacy mode given.
	import type { ChatMessage } from '#lib/chat/timeline.ts';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Message from './Message.svelte';

	let { message, hidden = false }: { message: ChatMessage; hidden?: boolean } = $props();
	const privacy = new PrivacyMode(undefined);
	// svelte-ignore state_referenced_locally
	privacy.set(hidden);
	providePrivacy(privacy);
</script>

<Message {message} onChoose={() => undefined} onTap={() => undefined} />
