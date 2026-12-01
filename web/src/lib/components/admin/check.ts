/** The second check's words (MA-76; Web v4 · Admin center 1a section 2, Members and invites 1a section 5): what the
 * check says while it waits, and what it says when the sign-in stops or is refused. Nothing changed in any case, and
 * the dialog stays where it was, so the change is not lost. */
import { AdminRefused, CheckStopped, type WayIn } from '#lib/api/admin.ts';

export const WAY_NAME: Record<WayIn, string> = { apple: 'Apple', google: 'Google', passkey: 'a passkey' };

export interface CheckNotice {
	/** `info` is grey, not an error: a window closed. */
	tone: 'info' | 'error';
	icon: 'info' | 'stop' | 'clock';
	text: string;
	/** The session on this browser ended: the dialog offers Sign in. */
	signedOut?: boolean;
}

/** "Sign in again to replay this job. The sign-in is made for this one change." */
export function leadOf(what: string): string {
	return `Sign in again to ${what}. The sign-in is made for this one change.`;
}

/** While Apple's or Google's window, or the passkey sheet, is open. */
export function waitingLead(way: WayIn): string {
	return way === 'passkey'
		? 'The browser’s passkey sheet is open. Finish there; this waits for it.'
		: `${WAY_NAME[way]}’s window is open. Finish there; this waits for it.`;
}

/** The pressed button's words: "Waiting for Apple…". */
export function doorLabel(way: WayIn, waiting: boolean): string {
	if (waiting) return way === 'passkey' ? 'Waiting for the passkey…' : `Waiting for ${WAY_NAME[way]}…`;
	return way === 'passkey' ? 'Use a passkey' : `Continue with ${WAY_NAME[way]}`;
}

/** The line under the ways in: where a passkey or another way can be added, or that the passkey comes first. */
export function waysNote(ways: readonly WayIn[]): string {
	if (ways.includes('passkey')) {
		return 'Your passkey is first: the browser’s own sheet asks for Touch ID, your face or the screen lock.';
	}
	if (ways.length === 1 && ways[0] === 'google') {
		return 'You sign in only with Google, so the check is Google again. Add Apple or a passkey in You, and they can answer it too.';
	}
	return 'No passkey on your account yet: add one in You, and it can answer this check too.';
}

/** What the check says when the sign-in did not confirm the change. */
export function noticeOf(error: unknown, way: WayIn, account: string): CheckNotice {
	if (error instanceof CheckStopped) {
		if (error.reason === 'closed') {
			const what = way === 'passkey' ? 'The passkey sheet' : `${WAY_NAME[way]}’s window`;
			return {
				tone: 'info',
				icon: 'info',
				text: `${what} closed before you signed in. Nothing has changed; try again when you’re ready.`
			};
		}
		if (error.reason === 'no-passkey') {
			return {
				tone: 'error',
				icon: 'stop',
				text: 'This browser holds no passkey for MyPaisa. Nothing has changed. Use your phone from the browser’s own sheet, or continue with Apple or Google.'
			};
		}
		return {
			tone: 'error',
			icon: 'stop',
			text: 'Your sign-in on this browser ended while this was open (Sign out everywhere, from another device), so nothing changed.',
			signedOut: true
		};
	}
	if (error instanceof AdminRefused) {
		if (error.reason === 'another-account') {
			const who = way === 'passkey' ? 'another account’s passkey' : `another ${WAY_NAME[way]} account`;
			return {
				tone: 'error',
				icon: 'stop',
				text: `That sign-in was ${who}, not ${account}. Nothing has changed. Sign in with the account you use for MyPaisa.`
			};
		}
		if (error.reason === 'stale') {
			return {
				tone: 'error',
				icon: 'clock',
				text: `The server refused it: that sign-in, made at ${error.madeAt ?? 'then'}, was over 5 minutes old when it arrived. Nothing has changed. Sign in again.`
			};
		}
		return { tone: 'error', icon: 'stop', text: error.message };
	}
	return {
		tone: 'error',
		icon: 'stop',
		text: 'MyPaisa couldn’t be reached, so nothing has changed. Try again in a moment.'
	};
}
