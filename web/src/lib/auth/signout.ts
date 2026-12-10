/** Signing out behind the curtain (MA-390 1c, t6): asked first on the sign-out sheet, then the curtain falls over
 * everything, the session and the figures kept in the browser go while it covers the window, it says "Signed out
 * safely", and it lifts on the sign-in page (the layout lifts it once that page is in). Nothing of the household is
 * seen changing under it. */
import type { QueryClient } from '@tanstack/svelte-query';
import { curtain } from '#lib/components/shell/curtain.ts';
import { browserSession } from './session.ts';

export async function signOutBehindCurtain(
	queries: Pick<QueryClient, 'clear'>,
	toSignIn: () => Promise<void>
): Promise<void> {
	await curtain().fall('Signing out…');
	browserSession().signOut();
	queries.clear();
	curtain().say('Signed out safely');
	await toSignIn();
}
