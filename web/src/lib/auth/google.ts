/** Google's way in by redirect (MA-426, the owner's pick of 14 Dec 2026: "Our button, redirect"; auth-design §3.1
 * steps 2 to 4, §3.2 step 5, §8.4). MyPaisa draws its own Google button, as the picked boards do; pressing it fetches a
 * nonce from the api, keeps one entry in this tab (`mp.google-return`: a fresh `state`, the purpose, the page to come
 * back to, a claim link's token, and when), and sends the browser to Google's sign-in page: OpenID Connect's implicit
 * flow, an ID token only, no code and no client secret. Google sends the browser back to `/auth/google` with the token
 * (or a cancel) in the fragment; that page takes the fragment out of the address bar and the history first, then reads
 * and deletes the entry, checks the `state`, and hands the token to the page it goes back to in memory only, taken once
 * by `takeGoogleReturn()`. No Google script, frame or style is on any page, and the CSP names no Google host. */
import type { KeyValue } from '#lib/chat/outbox.ts';
import type { NoncePurpose } from './client.ts';
import { CLAIM, GOOGLE_RETURN, SIGN_IN } from './guard.ts';

/** Google's sign-in page (OpenID Connect's authorization endpoint). */
export const GOOGLE_AUTHORIZE = 'https://accounts.google.com/o/oauth2/v2/auth';
/** The one entry this tab keeps while the member is at Google's page. */
export const RETURN_KEY = 'mp.google-return';
/** How long a return holds: the api keeps the nonce 10 minutes (§3.1 step 2). */
export const RETURN_MS = 10 * 60_000;
/** The bytes of a `state`: 32, as unpadded base64url. */
const STATE_BYTES = 32;

/** What this tab keeps while the member is at Google's page. */
interface Entry {
	v: 1;
	state: string;
	purpose: NoncePurpose;
	/** The same-origin path and query to come back to. */
	back: string;
	/** A claim link's token: on a claim alone. */
	claim?: string;
	at: number;
}

/** What Google's return hands the page it goes back to, in memory only: the ID token (with the claim link's token on a
 * claim), a claim's cancel (the link's token, so the claim page opens as it was), or the refusal of a return that did
 * not hold, for the sign-in page to say. A sign-in's cancel hands nothing. */
export type GoogleReturn =
	| { kind: 'token'; purpose: 'google_sign_in'; idToken: string }
	| { kind: 'token'; purpose: 'claim'; idToken: string; claim: string }
	| { kind: 'cancel'; purpose: 'claim'; claim: string }
	| { kind: 'refused' };

/** What going to Google and coming back need of the browser; a test passes its own. */
export interface GoogleEnv {
	/** This tab's storage (sessionStorage), or nothing when it is blocked. */
	tab: KeyValue | undefined;
	/** The page's origin, to which Google sends the browser back. */
	origin: string;
	/** A top-level navigation to Google's page (which the CSP does not govern). */
	assign: (url: string) => void;
	random: (bytes: Uint8Array<ArrayBuffer>) => Uint8Array<ArrayBuffer>;
	now: () => number;
}

/** The browser's own: sessionStorage, location and crypto. */
export function browserGoogleEnv(): GoogleEnv {
	let tab: KeyValue | undefined;
	try {
		tab = window.sessionStorage;
	} catch {
		tab = undefined;
	}
	return {
		tab,
		origin: window.location.origin,
		assign: (url) => {
			window.location.assign(url);
		},
		random: (bytes) => crypto.getRandomValues(bytes),
		now: () => Date.now()
	};
}

function base64url(bytes: Uint8Array): string {
	let text = '';
	for (const b of bytes) text += String.fromCharCode(b);
	return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** A fresh `state`: 32 random bytes, unpadded base64url (43 characters). */
export function newState(random: GoogleEnv['random']): string {
	return base64url(random(new Uint8Array(STATE_BYTES)));
}

export interface GoogleUrl {
	clientId: string;
	origin: string;
	nonce: string;
	state: string;
	/** The address a claim link is for (§3.2 step 4): on a claim alone. */
	loginHint?: string | undefined;
}

/** Google's sign-in page for this press: an ID token only, back to this origin's `/auth/google`, with the api's nonce,
 * the tab's `state`, the account chooser always shown, and on a claim the address the owner named. */
export function googleAuthUrl(p: GoogleUrl): string {
	const params: [string, string][] = [
		['client_id', p.clientId],
		['redirect_uri', `${p.origin}${GOOGLE_RETURN}`],
		['response_type', 'id_token'],
		['scope', 'openid email'],
		['nonce', p.nonce],
		['state', p.state],
		['prompt', 'select_account']
	];
	if (p.loginHint) params.push(['login_hint', p.loginHint]);
	return `${GOOGLE_AUTHORIZE}?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

export type GoogleGo = {
	clientId: string;
	/** A fresh nonce from the api, of this purpose (`googleNonce` in ./client.ts); it also sets the pre-auth cookie. */
	nonce: () => Promise<string>;
	/** The same-origin path and query to come back to. */
	back: string;
} & (
	| { purpose: 'google_sign_in' }
	| {
			purpose: 'claim';
			/** The claim link's token: kept in this tab for the return, never sent to Google. */
			claim: string;
			loginHint: string;
	  }
);

/** The member pressed Google's button: the nonce, then the entry, then Google's page. Rejects when the nonce cannot be
 * had, or this tab cannot keep the entry (the page says MyPaisa did not answer); it never leaves for Google then. */
export async function goToGoogle(go: GoogleGo, env: GoogleEnv = browserGoogleEnv()): Promise<void> {
	const nonce = await go.nonce();
	const state = newState(env.random);
	const entry: Entry = {
		v: 1,
		state,
		purpose: go.purpose,
		back: go.back,
		...(go.purpose === 'claim' ? { claim: go.claim } : {}),
		at: env.now()
	};
	const text = JSON.stringify(entry);
	if (!env.tab) throw new Error('This tab cannot keep Google’s return');
	env.tab.setItem(RETURN_KEY, text);
	if (env.tab.getItem(RETURN_KEY) !== text) throw new Error('This tab did not keep Google’s return');
	env.assign(
		googleAuthUrl({
			clientId: go.clientId,
			origin: env.origin,
			nonce,
			state,
			...(go.purpose === 'claim' ? { loginHint: go.loginHint } : {})
		})
	);
}

/** The entry, read and deleted at once; anything that does not parse as one is no entry. */
function takeEntry(tab: KeyValue | undefined): Entry | undefined {
	let text: string | null;
	try {
		text = tab?.getItem(RETURN_KEY) ?? null;
	} catch {
		text = null;
	}
	try {
		tab?.removeItem(RETURN_KEY);
	} catch {
		// blocked: there was nothing to read either
	}
	if (!text) return undefined;
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return undefined;
	}
	if (typeof value !== 'object' || value === null) return undefined;
	const e = value as Record<string, unknown>;
	if (e.v !== 1 || typeof e.state !== 'string' || !e.state || typeof e.back !== 'string') return undefined;
	if (typeof e.at !== 'number' || !Number.isFinite(e.at)) return undefined;
	const base = { v: 1 as const, state: e.state, back: e.back, at: e.at };
	if (e.purpose === 'google_sign_in') return { ...base, purpose: 'google_sign_in' };
	if (e.purpose === 'claim' && typeof e.claim === 'string' && e.claim) {
		return { ...base, purpose: 'claim', claim: e.claim };
	}
	return undefined;
}

/** `back`, when it is a path of this origin: it starts with exactly one `/` (not `//`, not `/\`), so it names no scheme
 * or host, and carries no backslash and no control character (a URL parser drops a tab or a newline, which could make
 * `/<tab>/host` a host). Otherwise nothing. */
export function safeBack(back: string): string | undefined {
	if (!back.startsWith('/') || back.startsWith('//')) return undefined;
	for (const c of back) {
		const code = c.charCodeAt(0);
		if (c === '\\' || code < 0x20 || code === 0x7f) return undefined;
	}
	return back;
}

let handed: GoogleReturn | undefined;

/** What Google's return handed this page, once: a second take is empty. */
export function takeGoogleReturn(): GoogleReturn | undefined {
	const r = handed;
	handed = undefined;
	return r;
}

/** The address bar and history `/auth/google` reads its fragment from. */
export interface ReturnAddress {
	location: Pick<Location, 'hash' | 'pathname'>;
	history: Pick<History, 'replaceState' | 'state'>;
}

/** Google's return, at `/auth/google`: the path to go to. First the fragment is read and taken out of the address bar
 * and the history (the path alone stays; the router's own history state is kept, and it holds no token); then the
 * tab's entry is read and deleted. A return with no entry, an entry that does not parse, is not v1 or is older than 10
 * minutes, a `state` missing or not exactly the entry's, or neither `id_token` nor `error`, is refused: the sign-in page
 * says the proof did not hold. An `error` with the entry's `state` is a cancel: back as the page was. A good token is
 * handed to the page at `back` in memory. */
export function landFromGoogle(
	address: ReturnAddress,
	env: () => Pick<GoogleEnv, 'tab' | 'now'> = browserGoogleEnv
): string {
	const hash = address.location.hash;
	address.history.replaceState(address.history.state, '', address.location.pathname);
	const browser = env();
	const entry = takeEntry(browser.tab);
	handed = undefined;
	const answer = new URLSearchParams(hash.replace(/^#/, ''));
	const state = answer.get('state');
	if (!entry || browser.now() - entry.at > RETURN_MS || !state || state !== entry.state) return refuse();
	const back = safeBack(entry.back) ?? (entry.purpose === 'claim' ? CLAIM : SIGN_IN);
	const idToken = answer.get('id_token');
	if (answer.has('error')) {
		if (entry.purpose === 'claim' && entry.claim) handed = { kind: 'cancel', purpose: 'claim', claim: entry.claim };
		return back;
	}
	if (!idToken) return refuse();
	handed =
		entry.purpose === 'claim' && entry.claim
			? { kind: 'token', purpose: 'claim', idToken, claim: entry.claim }
			: { kind: 'token', purpose: 'google_sign_in', idToken };
	return back;
}

function refuse(): string {
	handed = { kind: 'refused' };
	return SIGN_IN;
}
