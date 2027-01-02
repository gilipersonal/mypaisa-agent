<script lang="ts">
	// For the tests (MA-502): the answers as one question has them, inside what the shell provides.
	import { untrack } from 'svelte';
	import { PrivacyMode, providePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import Answers from './Answers.svelte';
	import { Finder } from './finder.svelte.ts';
	import type { FindSource } from './types.ts';

	let {
		source,
		words,
		hidden,
		phone,
		onask
	}: { source: FindSource; words: string; hidden: boolean; phone: boolean; onask?: (() => void) | undefined } =
		$props();

	const mode = new PrivacyMode(undefined);
	untrack(() => {
		if (hidden) mode.hold();
	});
	providePrivacy(mode);
	const finder = new Finder(
		() => source,
		() => hidden
	);
	untrack(() => {
		if (words !== '') finder.type(words);
	});
	const nothing = () => undefined;
</script>

<Answers {finder} {source} list="found" {phone} roomy onpick={nothing} onclear={nothing} {onask} />
