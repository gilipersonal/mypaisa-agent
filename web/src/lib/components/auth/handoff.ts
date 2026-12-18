/** The press of Google's button, with the hand-off (MA-435, option 1c, board Web v5 · Signing in with Google 1c, picked
 * 17 Dec 2026): the curtain comes over at once and the mark's dot runs to Google's G, while the api's nonce is fetched
 * and the browser goes to Google's sign-in page. Nothing waits for the motion: Google's page cuts it short. When the
 * browser cannot go (the nonce, the ways in or this tab's storage cannot be had), the page is put back as it was first,
 * then the curtain is released onto it. The pages (sign-in, claim) also release it on a cancel at Google's page, a
 * refusal and the Back button, and the curtain itself when the browser did not leave or nothing came for 35 s (F2). */

/** What the press needs of the curtain (shell/curtain.ts). */
export interface HandOff {
	away(restore?: () => void): Promise<void>;
	/** The browser has been sent to Google's page: should it not leave, the curtain puts the page back and releases. */
	gone(): void;
	release(): Promise<void>;
}

/** What the sign-in and claim pages need of the curtain beyond the press: whether it is handing, that Google's token was
 * taken (F3), and a3's arrival. */
export interface DoorShade extends HandOff {
	readonly handing: boolean;
	accepted(): void;
	arrive(welcome: string): Promise<void>;
}

/** The pressed button's words while the member is handed to Google and back; the passkey keeps "Signing in…". */
export const GOING_BUSY = 'Going to Google…';
export const CHECKING_BUSY = 'Checking with MyPaisa…';

/** Hands the member to Google: true once the browser is on its way, false (with the page put back by `back` and the
 * curtain released) when it cannot go. Once it is on its way the curtain watches that it left (MA-435, F2): if it did
 * not, `restore` puts the page back as it was, as the Back button does, and the curtain is released. */
export async function handToGoogle(
	shade: HandOff,
	go: () => Promise<void>,
	back: () => void,
	restore: () => void
): Promise<boolean> {
	void shade.away(restore);
	try {
		await go();
	} catch {
		back();
		await shade.release();
		return false;
	}
	shade.gone();
	return true;
}

/** Lifts the hand-off onto the page as it now stands, and takes the focus to the page's message (`focus`) once the
 * page can take it: at once when the curtain is not handing, else after the release, as the page under the hand-off is
 * inert until then. */
export async function liftOnto(shade: DoorShade, focus: (() => void) | undefined): Promise<void> {
	const handing = shade.handing;
	if (!handing) focus?.();
	await shade.release();
	if (handing) focus?.();
}
