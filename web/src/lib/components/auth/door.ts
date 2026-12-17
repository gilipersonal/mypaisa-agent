/** The navy door's moments (MA-185, option 1b, picked 25 Nov 2026; round 2's picks, 14 Dec 2026: a1, b1, c1): which
 * moment the sign-in and claim pages show, what their navy half holds, and their words. Every moment comes from the
 * api's answer (docs/backend/auth-design.md §3.8, §8.3) or the browser's; no address switch opens one. From 1024 px the
 * window is two halves; under it the navy is a band above the way in, and a refusal, the passkey offer and a link that
 * no longer works drop the welcome so the message comes first. Apple's button is hidden until MA-162 (OQ-4), so every
 * line names Google alone (Web v4 · Real sign-in states, f). */
import { ApiError } from '#lib/api/client.ts';
import type { GoogleReturn } from '#lib/auth/google.ts';
import type { InviteRole } from '#lib/auth/invite.ts';
import { isCancel } from '#lib/auth/passkey.ts';
import type { DoorNotice, Way } from '#lib/auth/session.ts';
import { placeOf } from '#lib/components/shell/nav.ts';
import { londonWall } from '#lib/stub/clock.ts';
import { dayLabel } from '#lib/stub/dates.ts';

/** `ready`: the ways in. `waiting`: one way pressed, MyPaisa signing you in. `offline`: no connection. `noanswer`: the
 * api did not answer (503 `sign_in_unavailable`, or a timeout). `refused`: the proof did not hold (401
 * `proof_refused`), so try again. `unlinked`: a Google account linked to no member (a removed member too). `unheld`: a
 * passkey MyPaisa does not know (a1). `paused`: §4.5's one line. `ended`: the session ended while the app was open (b1).
 * `passkey`: the offer, after the first Google sign-in on this browser. */
export type Moment =
	'ready' | 'waiting' | 'offline' | 'noanswer' | 'refused' | 'unlinked' | 'unheld' | 'paused' | 'ended' | 'passkey';

/** A refusal the api means, by its status. */
function transient(error: ApiError): boolean {
	return error.status >= 500 || error.status === 408 || error.status === 429;
}

/** What signing in with `way` led to, when it did not sign in (§3.8, §8.3). A cancel at Google's page comes back with
 * nothing to sign in with (MA-426), and a cancelled passkey sheet is the browser's NotAllowedError: both leave the page
 * as it was. */
export function momentOfRefusal(error: unknown, way: Way): Moment {
	if (isCancel(error)) return 'ready';
	if (error instanceof TypeError) return 'offline';
	if (!(error instanceof ApiError)) return 'refused';
	if (error.status === 401 && error.code === 'not_linked') return way === 'passkey' ? 'unheld' : 'unlinked';
	if (error.status === 403 && error.code === 'paused') return 'paused';
	if (error.status === 401 && error.code === 'session_ended') return 'ended';
	return transient(error) ? 'noanswer' : 'refused';
}

/** The moment the sign-in page opens on, from why the app sent it there. */
export function momentOfOut(why: DoorNotice | undefined): Moment {
	if (why === 'ended' || why === 'paused' || why === 'noanswer') return why;
	if (why === 'unreached') return 'noanswer';
	return 'ready';
}

/** The moment the sign-in page opens on when it is back from Google's sign-in page (MA-426, auth-design §3.1 step 4):
 * signing in with the ID token Google sent (`waiting`), or the refusal of a return that did not hold (`refused`, as for
 * the api's 401 `proof_refused`). A paused member keeps the one line; anything else opens as it would have. */
export function momentOfReturn(out: Moment, returned: GoogleReturn | undefined): Moment {
	if (out === 'paused' || !returned) return out;
	if (returned.kind === 'refused') return 'refused';
	return returned.kind === 'token' && returned.purpose === 'google_sign_in' ? 'waiting' : out;
}

/** The navy half: `welcome` says what MyPaisa is; `invite` is the invitation itself; `claim` is who the link is for
 * (c1, for the open claim page and while it signs in); `quiet` is the mark alone (a paused member, a claim's refusal, a link being checked). `slim` drops the welcome
 * on a phone. */
export interface Navy {
	kind: 'welcome' | 'invite' | 'claim' | 'quiet';
	slim: boolean;
}

/** A join link that can no longer be used: used, expired, or cancelled by the owner (MA-32). */
export type DeadLink = 'used' | 'expired' | 'cancelled';

/** The claim page's moments (MA-416, c1, d, e): `checking` the link; `open`, the way in; `waiting` on the api; `wrong`,
 * a Google account that is not the one the link is for (403 `claim_wrong_account`); `taken`, a Google account that
 * already signs in another member (409 `already_linked`); `used`, `expired` and `unknown`, a link that no longer works;
 * `paused`; `offer`, the passkey offer once the claim is done. */
export type ClaimMoment =
	'checking' | 'open' | 'waiting' | 'wrong' | 'taken' | 'used' | 'expired' | 'unknown' | 'paused' | 'offer';

const SLIM: readonly string[] = [
	'unlinked',
	'unheld',
	'passkey',
	'ended',
	'used',
	'expired',
	'cancelled',
	'unknown',
	'offer'
];
const QUIET: readonly string[] = ['paused', 'checking', 'wrong', 'taken'];

export function navyOf(moment: Moment | ClaimMoment | DeadLink | 'invite' | 'claim'): Navy {
	if (QUIET.includes(moment)) return { kind: 'quiet', slim: false };
	if (moment === 'invite') return { kind: 'invite', slim: false };
	if (moment === 'claim') return { kind: 'claim', slim: false };
	return { kind: 'welcome', slim: SLIM.includes(moment) };
}

/** The moments that take the focus to their message as they arrive, so a screen reader reads it first. */
export function takesFocus(moment: Moment | ClaimMoment): boolean {
	return ['unlinked', 'unheld', 'paused', 'passkey', 'ended', 'wrong', 'taken', 'offer'].includes(moment);
}

/** The ways in stay where they are but do nothing while one is signing in, or with no connection. */
export function waysLive(moment: Moment): boolean {
	return moment !== 'waiting' && moment !== 'offline';
}

/** "Signed in with Google", "Signed in with a passkey". */
export const WAY_NAMES: Record<Way, string> = { apple: 'Apple', google: 'Google', passkey: 'a passkey' };

/** "Your Google sign-in went through", "Your passkey sign-in went through". */
export const SIGN_IN_NAMES: Record<Way, string> = { apple: 'Apple', google: 'Google', passkey: 'passkey' };

/** The name of the page a sign-in goes back to (b1: "you're back on Assets"), when it is one of the app's. */
export function backLabel(path: string | undefined): string | undefined {
	if (!path) return undefined;
	return placeOf(path.split(/[?#]/)[0] ?? '/')?.label;
}

/** The sign-in page's words for a moment: its heading (small, and read first, for a refusal), the line under it, the
 * foot under the ways in, and the line under the hairline. */
export interface DoorWords {
	heading: string;
	small: boolean;
	alert: boolean;
	body: string;
	foot?: string;
	hair?: string;
}

/** The foot when a sign-out never reached the api (MA-432 a2): this browser forgot what it kept, but only the api can
 * end the session its cookie holds. */
export const UNREACHED_LINE =
	'Signing out didn’t reach MyPaisa. This browser has cleared what it kept; sign out again once MyPaisa answers.';

const INVITE_ONLY = 'MyPaisa is by invite. Ask your household’s owner for a link.';
const CLEARED = 'This browser has cleared what it kept: the figures, and anything typed in the chat and not sent.';

/** The sign-in page's words (Web v4 · Real sign-in states: f, a1, b1). `back` names the page a sign-in returns to. */
export function doorWords(moment: Moment, back?: string): DoorWords {
	if (moment === 'unlinked') {
		return {
			heading: 'That Google account isn’t linked to MyPaisa',
			small: true,
			alert: true,
			body: 'Sign in with the Google account you joined with, or with your passkey.',
			hair: `Not a member yet? ${INVITE_ONLY}`
		};
	}
	if (moment === 'unheld') {
		return {
			heading: 'That passkey isn’t linked to MyPaisa',
			small: true,
			alert: true,
			body: 'MyPaisa doesn’t know the passkey this browser offered. Sign in with Google; then you can add a passkey for this browser.',
			hair: `Not a member yet? ${INVITE_ONLY}`
		};
	}
	if (moment === 'ended') {
		return {
			heading: 'You’ve been signed out',
			small: false,
			alert: true,
			body: 'Your sign-in on this browser has ended. That happens after a week without using MyPaisa here, after 30 days, or when you sign out everywhere from another device.',
			foot: back ? `Sign in again and you’re back on ${back}. ${CLEARED}` : CLEARED
		};
	}
	return {
		heading: 'Sign in',
		small: false,
		alert: false,
		body: 'With the Google account you joined with.',
		foot: 'No password. A passkey works after your first sign-in with Google.',
		hair: `New here? ${INVITE_ONLY}`
	};
}

/** What a claim's answer led to (§3.2, §3.8; d, e): a moment of its own, or a notice over the open page. A cancel at
 * Google's page comes back to the open page (MA-426). */
export function claimOutcome(error: unknown): ClaimMoment | 'offline' | 'noanswer' | 'refused' {
	if (isCancel(error)) return 'open';
	if (error instanceof TypeError) return 'offline';
	if (!(error instanceof ApiError)) return 'refused';
	if (error.status === 410) return error.code === 'claim_expired' ? 'expired' : 'used';
	if (error.status === 404) return 'unknown';
	if (error.status === 409) return error.code === 'already_linked' ? 'taken' : 'used';
	if (error.status === 403) {
		if (error.code === 'claim_wrong_account') return 'wrong';
		if (error.code === 'paused') return 'paused';
	}
	return transient(error) ? 'noanswer' : 'refused';
}

/** Who a claim's words name when the api does not say who made the link: the household's owner. */
export const OWNER = 'your household’s owner';

/** "as•••@gmail.com": the address a claim link is for, with all but its first two letters hidden (d, the wrong
 * account). */
export function maskEmail(address: string): string {
	const at = address.lastIndexOf('@');
	if (at < 1) return '•••';
	const local = address.slice(0, at);
	return `${local.slice(0, Math.min(2, local.length - 1) || 1)}•••${address.slice(at)}`;
}

/** "09:42 today", or "Thu 10 Dec 00:10" on another day, on the household's clock (London's, ARCHITECTURE §5.3). */
export function untilLabel(iso: string, now: Date): string {
	const at = londonWall(new Date(iso));
	return at.date === londonWall(now).date ? `${at.time} today` : `${dayLabel(at.date)} ${at.time}`;
}

/** "today at 09:20", or "on Thu 10 Dec at 09:20", on the household's clock. */
export function atLabel(iso: string, now: Date): string {
	const at = londonWall(new Date(iso));
	return at.date === londonWall(now).date ? `today at ${at.time}` : `on ${dayLabel(at.date)} at ${at.time}`;
}

/** A time the api sent with a refusal, when it is one. */
function timeOf(extra: Readonly<Record<string, unknown>>, key: string): string | undefined {
	const v = extra[key];
	return typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : undefined;
}

/** Who the claim link is for (§3.2 step 4), as the page draws it. */
export interface ClaimLink {
	name: string;
	hint: string;
	expiresAt: string;
	/** The household's owner, who made the link, by name (MA-185 round 2 c1); absent when the api names none. */
	owner?: string;
}

export interface ClaimWords {
	/** The navy's line and the line under it (c1). */
	say: string;
	sub: string;
	heading: string;
	body?: string;
	sub2?: string;
	foot?: string;
	hair?: string;
	/** The way on: Google's button, Sign in as a button, Sign in as a link, or nothing. */
	way: 'google' | 'signin' | 'signin-link' | 'none';
	alert: boolean;
	small: boolean;
}

function first(name: string): string {
	return name.trim().split(/\s+/)[0] ?? name;
}

/** The claim page's words for a moment (Web v4 · Real sign-in states c1, d, e). The api's peek names the member, the
 * address, the end and the owner who made the link (§5.1, MA-185 round 2 c1); with no owner's name it says "your
 * household's owner". `refusal` carries a time the api may send with a 410 (`used_at`, `expires_at`). */
export function claimWords(
	moment: ClaimMoment,
	link: ClaimLink | undefined,
	now: Date,
	refusal?: ApiError
): ClaimWords {
	const who = link ? first(link.name) : undefined;
	const owner = link?.owner ? first(link.owner) : OWNER;
	const base = {
		say: 'You’ve been added to your household in MyPaisa',
		sub: who
			? `You are ${who} in MyPaisa. Link your Google account once, and it signs you in from then on.`
			: 'Link your Google account once, and it signs you in from then on.',
		alert: false,
		small: false
	};
	const notYou = who ? `Not ${who}? Close this page and tell ${owner}.` : undefined;
	const extra = refusal?.extra ?? {};
	switch (moment) {
		case 'checking':
			return {
				...base,
				heading: 'Checking your link…',
				foot: 'This takes a moment. Nothing is saved until you continue with Google.',
				way: 'none'
			};
		case 'wrong':
			return {
				...base,
				heading: 'That isn’t the Google account this link is for',
				body: link
					? `${link.owner ? first(link.owner) : 'Your household’s owner'} made this link for ${maskEmail(link.hint)}. Continue with that account; if it isn’t yours, ask ${owner} for a new link.`
					: `Continue with the account this link was made for; if it isn’t yours, ask ${owner} for a new link.`,
				...(notYou ? { hair: notYou } : {}),
				way: 'google',
				alert: true,
				small: true
			};
		case 'taken':
			return {
				...base,
				heading: 'That Google account already signs in someone in the household',
				body: `One Google account signs in one member, so this link can’t finish with it. Ask ${owner} for a new link with your own Google address.`,
				foot: 'If you’re already in the household with this account, sign in instead.',
				way: 'signin',
				alert: true,
				small: true
			};
		case 'expired': {
			const ended = timeOf(extra, 'expires_at') ?? link?.expiresAt;
			return {
				...base,
				heading: 'This link has expired',
				body: ended
					? `Each sign-in link lasts 30 minutes. This one ended ${atLabel(ended, now)}.`
					: 'Each sign-in link lasts 30 minutes.',
				sub2: `Ask ${owner} for a new one. They make it on their laptop, and it lasts 30 minutes.`,
				hair: 'Already signed in to MyPaisa before?',
				way: 'signin-link'
			};
		}
		case 'used': {
			const used = timeOf(extra, 'used_at');
			return {
				...base,
				heading: 'This link has been used',
				body: used
					? `Each sign-in link works once. This one was used ${atLabel(used, now)}.`
					: 'Each sign-in link works once.',
				sub2: `If that was you, sign in with the same Google account. If it wasn’t, tell ${owner}.`,
				way: 'signin'
			};
		}
		case 'unknown':
			return {
				...base,
				heading: 'This link doesn’t work',
				body: 'MyPaisa doesn’t know it. It may have been copied with a part missing.',
				sub2: `Open it again from the message it came in, or ask ${owner} for a new one.`,
				hair: 'Already signed in to MyPaisa before?',
				way: 'signin-link'
			};
		case 'paused':
			return { ...base, heading: 'The household’s owner has paused your access to MyPaisa.', way: 'none', alert: true };
		default:
			return {
				...base,
				heading: who ? `Sign in as ${who}` : 'Sign in',
				...(link
					? {
							foot: `Use the Google account ${owner} named for you. This link works once, until ${untilLabel(link.expiresAt, now)}.`
						}
					: {}),
				...(notYou ? { hair: notYou } : {}),
				way: 'google'
			};
	}
}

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
