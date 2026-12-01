/** The navy door's moments (MA-185, option 1b, `docs/design/reviews/MA-185/Web sign-in.dc.html`): which moment the
 * sign-in page shows, and what its navy half holds. From 1024 px the window is two halves; under it the navy is a band
 * above the way in, and a refusal, the passkey offer and a used link drop the welcome so the message comes first. */
import type { InviteRole } from '#lib/auth/invite.ts';
import type { Way } from '#lib/auth/session.ts';

/** `ready`: the ways in. `waiting`: one way pressed, MyPaisa signing you in. `offline`: no connection. `noanswer`: the
 * sign-in went through but MyPaisa did not answer. `unlinked`: an account linked to no member (a removed member too).
 * `paused`: §4.5's one line. `passkey`: the offer, after the first Apple or Google sign-in on this browser. */
export type Moment = 'ready' | 'waiting' | 'offline' | 'noanswer' | 'unlinked' | 'paused' | 'passkey';

/** The review switches: `/sign-in?state=<moment>` shows that moment. */
export const SWITCHED: readonly Moment[] = ['waiting', 'offline', 'noanswer', 'unlinked', 'paused', 'passkey'];

export function momentOf(search: string): Moment {
	const s = new URLSearchParams(search).get('state');
	return SWITCHED.find((m) => m === s) ?? 'ready';
}

/** The navy half: `welcome` says what MyPaisa is; `invite` is the invitation itself; `quiet` is the mark alone (the
 * paused member). `slim` drops the welcome on a phone. */
export interface Navy {
	kind: 'welcome' | 'invite' | 'quiet';
	slim: boolean;
}

/** A join link that can no longer be used: used, expired, or cancelled by the owner (MA-32). */
export type DeadLink = 'used' | 'expired' | 'cancelled';

export function navyOf(moment: Moment | 'invite' | DeadLink): Navy {
	if (moment === 'paused') return { kind: 'quiet', slim: false };
	if (moment === 'invite') return { kind: 'invite', slim: false };
	const slim =
		moment === 'unlinked' ||
		moment === 'passkey' ||
		moment === 'used' ||
		moment === 'expired' ||
		moment === 'cancelled';
	return { kind: 'welcome', slim };
}

/** The moments that take the focus to their message as they arrive, so a screen reader reads it first. */
export function takesFocus(moment: Moment): boolean {
	return moment === 'unlinked' || moment === 'paused' || moment === 'passkey';
}

/** The ways in stay where they are but do nothing while one is signing in, or with no connection. */
export function waysLive(moment: Moment): boolean {
	return moment !== 'waiting' && moment !== 'offline';
}

export const WAY_NAMES: Record<Way, string> = { apple: 'Apple', google: 'Google', passkey: 'a passkey' };

/** What the invitation on the navy says a member or a viewer gets (MA-32, Web v4 · Members and invites 1a, section 8:
 * a viewer's invite speaks of the overview, in the invite dialog's words, not the whole wealth). Each line's icon is
 * named by its place: the money, the chat, privacy mode. */
export interface InviteWords {
	sub: string;
	money: string;
	chat: string;
	privacy: string;
}

export const INVITE_WORDS: Record<InviteRole, InviteWords> = {
	member: {
		sub: 'As a member you see the household’s whole wealth and can ask the chat anything about it; the admins add and correct the records.',
		money: 'Everything the household owns and owes, in pounds and rupees, in one place.',
		chat: 'A chat that answers your questions about it, in plain words.',
		privacy: 'Privacy mode, to hide every amount when someone is looking.'
	},
	viewer: {
		sub: 'As a viewer you see the household’s overview and what its members share with you; the admins add and correct the records.',
		money: 'The household’s overview, in pounds and rupees, in one place.',
		chat: 'A chat that answers your questions about what you can see, in plain words.',
		privacy: 'Privacy mode, to hide every amount when someone is looking.'
	}
};
