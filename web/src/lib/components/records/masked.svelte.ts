/** A document the api masked for a viewer (MA-396), drawn as Hide amounts draws it, whatever the reader's own choice says,
 * while it is on the page: Home's rule (MA-388 AC4). It holds before the page is drawn, not after, so the nought sent in
 * an amount's place is never drawn as one, and a figure that counts up finds the amounts already hidden. */
import type { PrivacyMode } from '#lib/components/shell/privacy.svelte.ts';

/** Holds privacy mode on while any of the documents drawn is masked. Called as a component is made. */
export function hideWhileMasked(
	privacy: Pick<PrivacyMode, 'hold'>,
	drawn: () => readonly ({ masked?: boolean } | undefined)[]
): void {
	const masked = $derived(drawn().some((doc) => doc?.masked === true));
	$effect.pre(() => {
		if (masked) return privacy.hold();
	});
}
