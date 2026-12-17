/** The press of Google's button, with the hand-off (MA-435, option 1c, board Web v5 · Signing in with Google 1c, picked
 * 17 Dec 2026): the curtain comes over at once and the mark's dot runs to Google's G, while the api's nonce is fetched
 * and the browser goes to Google's sign-in page. Nothing waits for the motion: Google's page cuts it short. When the
 * browser cannot go (the nonce, the ways in or this tab's storage cannot be had), the page is put back as it was first,
 * then the curtain is released onto it. The pages (sign-in, claim) also release it on a cancel at Google's page, a
 * refusal and the Back button. */

/** What the press needs of the curtain (shell/curtain.ts). */
export interface HandOff {
	away(): Promise<void>;
	release(): Promise<void>;
}

/** The pressed button's words while the member is handed to Google and back; the passkey keeps "Signing in…". */
export const GOING_BUSY = 'Going to Google…';
export const CHECKING_BUSY = 'Checking with MyPaisa…';

/** Hands the member to Google: true once the browser is on its way, false (with the page put back by `back` and the
 * curtain released) when it cannot go. */
export async function handToGoogle(shade: HandOff, go: () => Promise<void>, back: () => void): Promise<boolean> {
	void shade.away();
	try {
		await go();
		return true;
	} catch {
		back();
		await shade.release();
		return false;
	}
}
