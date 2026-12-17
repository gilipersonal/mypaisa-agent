/** Signing out behind the curtain (MA-390 1c, t6; MA-172, auth-design §3.6 and §3.7): asked first on the sign-out sheet,
 * then the curtain falls over everything, the api ends this browser's session (or, with "everywhere", every session the
 * member has: its epoch moves on, with an audit row) and clears its cookie, the figures and anything unsent this
 * browser kept go while the curtain covers the window, it says "Signed out safely", and it lifts on the sign-in page
 * (the layout lifts it once that page is in). Nothing of the household is seen changing under it. When the api cannot
 * be reached, this browser still forgets what it kept, and the curtain does not say "safely": the sign-in page then
 * says what it can (offline, or no answer). */
import { curtain } from '#lib/components/shell/curtain.ts';
import { signOutOnApi } from './client.ts';
import type { AppSession } from './session.ts';

export async function signOutBehindCurtain(
	session: Pick<AppSession, 'api' | 'forget'>,
	everywhere: boolean,
	toSignIn: () => Promise<void>
): Promise<void> {
	await curtain().fall(everywhere ? 'Signing out everywhere…' : 'Signing out…');
	let ended = true;
	try {
		await signOutOnApi(session.api, everywhere);
	} catch {
		ended = false;
	}
	session.forget();
	if (ended) curtain().say('Signed out safely');
	await toSignIn();
}
