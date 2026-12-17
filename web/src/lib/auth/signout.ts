/** Signing out behind the curtain (MA-390 1c, t6; MA-172, auth-design §3.6 and §3.7): asked first on the sign-out sheet,
 * then the curtain falls over everything, the api ends this browser's session (or, with "everywhere", every session the
 * member has: its epoch moves on, with an audit row) and clears its cookie, the figures and anything unsent this
 * browser kept go while the curtain covers the window, it says "Signed out safely" with its line once the ring has
 * drained (MA-432 a2), and it fades on the sign-in page (the layout lifts it once that page is in). Nothing of the household is seen changing under it. When the api cannot
 * be reached, this browser still forgets what it kept, and the curtain does not say "safely": the sign-in page then
 * says what it can (offline, or no answer) and that the sign-out did not reach MyPaisa (MA-432 a2). */
import { curtain } from '#lib/components/shell/curtain.ts';
import { signOutOnApi } from './client.ts';
import type { AppSession } from './session.ts';

/** The line under "Signed out safely" (MA-432 a2). */
export const SIGNED_OUT_LINE = 'This browser has forgotten your sign-in. Your household’s records are untouched.';

export async function signOutBehindCurtain(
	session: Pick<AppSession, 'api' | 'forget' | 'note'>,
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
	if (ended) await curtain().done('Signed out safely', SIGNED_OUT_LINE);
	else session.note('unreached');
	await toSignIn();
}
