/** MA-435's security read (F1, F4): back from Google, every outcome that stays on the sign-in or the claim page ends with
 * the hand-off released and the page's words there to read. Each case is done, not described (lesson 47): Google's
 * return is landed as /auth/google lands it, the page's flow is opened against an api that answers as the case says,
 * under the real curtain on a stand-in page, and the page is then rendered as it ends. */
import { render } from 'svelte/server';
import { afterEach, describe, expect, it } from 'vitest';
import { RETURN_KEY, landFromGoogle, takeGoogleReturn, type GoogleReturn } from '#lib/auth/google.ts';
import type { PasskeyBrowser } from '#lib/auth/passkey.ts';
import { AppSession, type DoorNotice } from '#lib/auth/session.ts';
import { CHECKING_SUB, Curtain, HANDING, type CurtainEnv, type Part } from '#lib/components/shell/curtain.ts';
import { TestIDs } from '#lib/test-ids.ts';
import ClaimPage from './ClaimPage.svelte';
import { ClaimFlow } from './claim.svelte.ts';
import SignInPage from './SignInPage.svelte';
import { SignInFlow } from './sign-in.svelte.ts';

const AT = Date.UTC(2026, 11, 14, 9, 12);
const STATE = 'c3RhdGUtb2YtdGhpcy10YWItMzItYnl0ZXMtbG9uZy4';
const SIGN_IN_ENTRY = { v: 1, state: STATE, purpose: 'google_sign_in', back: '/sign-in', at: AT };
const CLAIM_ENTRY = { v: 1, state: STATE, purpose: 'claim', back: '/claim', claim: 'Vd7xQ2', at: AT };
const TOKEN = `#id_token=eyJ.page.token&state=${STATE}`;
const CANCEL = `#error=access_denied&state=${STATE}`;
const FORGED = `#id_token=eyJ.forged&state=not-this-tabs`;

/** Google's return as /auth/google lands it (#lib/auth/google.ts), a minute after the press; what it handed the page. */
function backFromGoogle(hash: string, entry: Record<string, unknown>): GoogleReturn | undefined {
	const kept = new Map<string, string>([[RETURN_KEY, JSON.stringify(entry)]]);
	const tab = {
		getItem: (k: string) => kept.get(k) ?? null,
		setItem: (k: string, v: string) => void kept.set(k, v),
		removeItem: (k: string) => void kept.delete(k)
	};
	landFromGoogle(
		{ location: { hash, pathname: '/auth/google' }, history: { state: null, replaceState: () => undefined } },
		() => ({ tab, now: () => AT + 60_000 })
	);
	return takeGoogleReturn();
}

/** The real curtain, painted down on Google's way back, over a stand-in page: what it says, and whether it covers. */
function cover() {
	let clock = 0;
	const node = () => {
		const n = {
			hidden: false,
			textContent: '',
			dataset: {} as Record<string, string>,
			attrs: {} as Record<string, string>,
			setAttribute(k: string, v: string) {
				n.attrs[k] = v;
			},
			removeAttribute(k: string) {
				Reflect.deleteProperty(n.attrs, k);
			}
		};
		return n;
	};
	const el = node();
	const page = node();
	const parts = new Map<Part, ReturnType<typeof node>>();
	const subs: string[] = [];
	const part = (name: Part) => {
		let p = parts.get(name);
		if (!p) {
			p = node();
			if (name === 'sub') {
				let text = '';
				Object.defineProperty(p, 'textContent', {
					get: () => text,
					set: (v: string) => {
						text = v;
						subs.push(v);
					}
				});
			}
			parts.set(name, p);
		}
		return p;
	};
	const classes = new Set<string>();
	const env: CurtainEnv = {
		el: () => el as unknown as HTMLElement,
		line: () => part('in') as unknown as HTMLElement,
		part: (name) => part(name) as unknown as Element,
		page: () => page as unknown as Element,
		focused: () => null,
		root: () =>
			({
				classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) }
			}) as unknown as HTMLElement,
		reduced: () => false,
		ease: (token) => token,
		origin: () => null,
		handing: () => true,
		paintedAt: () => 0,
		drawn: () => Promise.resolve(),
		gather: () => null,
		transformOf: () => null,
		now: () => clock,
		wait: (ms) => {
			clock += ms;
			return Promise.resolve();
		},
		later: () => () => undefined,
		stayed: () => () => undefined,
		theme: () => undefined
	};
	const c = new Curtain(env);
	return {
		c,
		subs,
		/** The hand-off is gone: the curtain hidden and up, the page under it live again. */
		released: () => !c.down && !c.handing && el.hidden && !classes.has(HANDING) && page.attrs.inert === undefined,
		covering: () => (c.down ? 'curtain down' : 'curtain up') + (page.attrs.inert === undefined ? '' : ', page inert')
	};
}

type Answer = () => Response | Error;
const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), {
		status,
		headers: { 'content-type': status >= 400 ? 'application/problem+json' : 'application/json' }
	});
const problem =
	(status: number, code: string): Answer =>
	() =>
		json(status, { type: `about:blank#${code}`, status, detail: code });
const offline: Answer = () => new TypeError('Failed to fetch');
const ME = { id: 'akash', name: 'Akash Dutta', role: 'member' };
const PEEK = {
	member_name: 'Mashu Dutta',
	login_hint: 'mashu@example.com',
	expires_at: '2026-12-14T09:42:00Z',
	owner_name: 'Akash Dutta'
};

/** An api that answers each `METHOD /path` as the case says, and keeps what it was asked. */
function api(routes: Record<string, Answer>) {
	const sent: string[] = [];
	const answer = (request: Request) => {
		const call = `${request.method} ${new URL(request.url).pathname}`;
		sent.push(call);
		const a = routes[call]?.() ?? json(500, {});
		return a instanceof Error ? Promise.reject(a) : Promise.resolve(a);
	};
	return { fetch: answer as unknown as typeof fetch, sent };
}

function kv() {
	const m = new Map<string, string>();
	return {
		getItem: (k: string) => m.get(k) ?? null,
		setItem: (k: string, v: string) => void m.set(k, v),
		removeItem: (k: string) => void m.delete(k)
	};
}

const passkeys = (supported: boolean): PasskeyBrowser => ({
	supported: () => supported,
	authenticate: () => Promise.reject(new Error('not in this test')),
	register: () => Promise.reject(new Error('not in this test'))
});

/** A page's parts against `routes`, under the painted curtain; `log` keeps where the page went and when it took the
 * focus. */
function parts(returned: GoogleReturn | undefined, routes: Record<string, Answer>, o: { passkeys?: boolean } = {}) {
	const net = api(routes);
	const session = new AppSession({
		baseUrl: 'http://api.test',
		fetch: net.fetch,
		store: kv(),
		tab: kv(),
		here: () => '/sign-in',
		go: () => undefined
	});
	const shade = cover();
	const log: string[] = [];
	return {
		net,
		shade,
		log,
		session,
		base: {
			session,
			returned,
			shade: () => shade.c,
			passkeys: passkeys(o.passkeys ?? false),
			toGoogle: () => Promise.resolve(),
			tick: () => Promise.resolve(),
			focus: () => log.push(`focus, ${shade.covering()}`)
		}
	};
}

/** The page's words, with its markup gone: every character from a `<` to its `>` (a tag or a comment) is left out, by a
 * scan rather than a pattern, so nothing of a tag survives (CodeQL, incomplete multi-character sanitization). */
const words = (html: string) => {
	let text = '';
	let inTag = false;
	for (const ch of html) {
		if (ch === '<') inTag = true;
		else if (ch === '>' && inTag) {
			inTag = false;
			text += ' ';
		} else if (!inTag) text += ch;
	}
	return text.replace(/\s+/g, ' ').trim();
};

const CONFIG: Answer = () => json(200, { providers: ['google'], google_client_id: 'web.apps' });
const CONFIG_PASSKEY: Answer = () => json(200, { providers: ['google', 'passkey'], google_client_id: 'web.apps' });

/** The sign-in page back from Google with `hash`, the api answering its sign-in with `google`. */
async function signIn(
	hash: string,
	google: Answer,
	o: { notice?: DoorNotice; online?: boolean; passkeys?: boolean } = {}
) {
	const p = parts(
		backFromGoogle(hash, SIGN_IN_ENTRY),
		{
			'GET /v1/auth/config': o.passkeys ? CONFIG_PASSKEY : CONFIG,
			'POST /v1/auth/google': google
		},
		o
	);
	if (o.notice) p.session.note(o.notice);
	const flow = new SignInFlow({
		...p.base,
		goto: (path) => {
			p.log.push(`goto ${path}`);
			return Promise.resolve();
		}
	});
	await flow.open(o.online ?? true);
	const body = render(SignInPage, { props: { flow } }).body;
	return { ...p, flow, body, text: words(body) };
}

const REFUSED = 'Couldn’t sign you in. Try again.';
const OFFLINE = 'You’re offline.';

afterEach(() => {
	takeGoogleReturn();
});

describe('MA-435 AC4: the sign-in page back from Google: every outcome that stays here releases the hand-off onto its words', () => {
	it.each([
		['401 proof_refused', problem(401, 'proof_refused'), REFUSED],
		['401 not_linked', problem(401, 'not_linked'), 'That Google account isn’t linked to MyPaisa'],
		['403 paused', problem(403, 'paused'), 'The household’s owner has paused your access to MyPaisa.'],
		['401 session_ended', problem(401, 'session_ended'), 'You’ve been signed out'],
		[
			'503 sign_in_unavailable',
			problem(503, 'sign_in_unavailable'),
			'Your Google sign-in went through, but MyPaisa didn’t answer in time.'
		],
		['504 from the gateway', () => json(504, { message: 'Endpoint request timed out' }), 'MyPaisa didn’t answer.'],
		['no connection', offline, OFFLINE]
	])('MA-435 AC4: a token MyPaisa answers with %s: released, the page says “%s”', async (_case, google, said) => {
		const r = await signIn(TOKEN, google);
		expect(r.net.sent).toContain('POST /v1/auth/google');
		expect(r.shade.released()).toBe(true);
		expect(r.text).toContain(said);
		expect(r.body).not.toContain('eyJ');
		expect(r.text).not.toContain('Checking with MyPaisa…'); // busy no more
		// the token was this tab's, so the curtain said Google had said yes (F3)
		expect(r.shade.subs).toContain(CHECKING_SUB);
	});

	it.each([
		['401 not_linked', problem(401, 'not_linked')],
		['403 paused', problem(403, 'paused')],
		['401 session_ended', problem(401, 'session_ended')]
	])(
		'MA-435 AC2: %s takes the focus to its message once the curtain is up and the page live again',
		async (_case, google) => {
			const r = await signIn(TOKEN, google);
			expect(r.log).toEqual(['focus, curtain up']);
		}
	);

	it('MA-435 AC4: a cancel at Google’s page: released onto the page as it was, nothing posted, nothing said of a yes', async () => {
		const r = await signIn(CANCEL, problem(500, 'never'));
		expect(r.shade.released()).toBe(true);
		expect(r.net.sent).not.toContain('POST /v1/auth/google');
		expect(r.text).toContain('Sign in With the Google account you joined with.');
		expect(r.text).not.toContain(REFUSED);
		expect(r.shade.subs.join(' ')).not.toContain('said yes');
	});

	it('MA-435 AC4: a return that did not hold (a forged state): released onto the proof-refused notice, nothing posted', async () => {
		const r = await signIn(FORGED, problem(500, 'never'));
		expect(r.shade.released()).toBe(true);
		expect(r.net.sent).toEqual(['GET /v1/auth/config']); // the ways in, and nothing posted
		expect(r.text).toContain(REFUSED);
		expect(r.shade.subs.join(' ')).not.toContain('said yes');
	});

	it('MA-435 AC4: a paused member, whatever Google sent: released onto the one line, focused once the page is live', async () => {
		const r = await signIn(TOKEN, problem(500, 'never'), { notice: 'paused' });
		expect(r.shade.released()).toBe(true);
		expect(r.net.sent).toEqual([]);
		expect(r.text).toContain('The household’s owner has paused your access to MyPaisa.');
		expect(r.body).not.toContain(TestIDs.signInGoogle);
		expect(r.log).toEqual(['focus, curtain up']);
	});

	it('MA-435 AC4: the browser offline as the page opens: released onto the offline notice', async () => {
		const r = await signIn(TOKEN, offline, { online: false });
		expect(r.shade.released()).toBe(true);
		expect(r.text).toContain(OFFLINE);
	});

	it('MA-435 AC4: signed in, the passkey offer is this page’s: released onto it', async () => {
		const r = await signIn(TOKEN, () => json(200, { me: ME }), { passkeys: true });
		expect(r.shade.released()).toBe(true);
		expect(r.text).toContain('Sign in faster next time?');
		expect(r.log).toEqual([]);
	});

	it('MA-435 AC2: signed in with nothing to offer, the hand-off hands on to a3 (not released) and the page goes on', async () => {
		const r = await signIn(TOKEN, () => json(200, { me: ME }));
		expect(r.shade.c.arriving).toBe(true);
		expect(r.shade.covering()).toBe('curtain down');
		expect(r.log).toEqual(['goto /']);
	});
});

/** The claim page back from Google with `hash`, the api answering the link's check with `peek` and the claim with
 * `google`; `between` runs after the link's check, before the claim. */
async function claim(
	hash: string,
	google: Answer,
	o: { peek?: Answer; online?: boolean; passkeys?: boolean; between?: (flow: ClaimFlow) => void } = {}
) {
	const held: { flow?: ClaimFlow } = {};
	const p = parts(
		backFromGoogle(hash, CLAIM_ENTRY),
		{
			'POST /v1/auth/claims/peek': o.peek ?? (() => json(200, PEEK)),
			'GET /v1/auth/config': () => {
				if (held.flow) o.between?.(held.flow);
				return (o.passkeys ? CONFIG_PASSKEY : CONFIG)();
			},
			'POST /v1/auth/google': google
		},
		o
	);
	const home: string[] = [];
	const flow = new ClaimFlow({
		...p.base,
		token: undefined,
		home: () => {
			home.push('/');
			return Promise.resolve();
		}
	});
	held.flow = flow;
	await flow.open(o.online ?? true);
	const body = render(ClaimPage, { props: { token: undefined, flow } }).body;
	return { ...p, flow, body, text: words(body), home };
}

/** Continue with Google, from its id to its </button>. */
function continueButton(body: string): string {
	const at = body.indexOf(`data-testid="${TestIDs.claimGoogle}"`);
	if (at < 0) return '';
	return body.slice(body.lastIndexOf('<button', at), body.indexOf('</button>', at) + '</button>'.length);
}

describe('MA-435 AC4: the claim page back from Google: every outcome that stays here releases the hand-off onto its words', () => {
	it.each([
		['403 claim_wrong_account', problem(403, 'claim_wrong_account'), 'That isn’t the Google account this link is for'],
		[
			'409 already_linked',
			problem(409, 'already_linked'),
			'That Google account already signs in someone in the household'
		],
		['410 claim_expired', problem(410, 'claim_expired'), 'This link has expired'],
		['410 claim_used', problem(410, 'claim_used'), 'This link has been used'],
		['404 claim_unknown', problem(404, 'claim_unknown'), 'This link doesn’t work'],
		['403 paused', problem(403, 'paused'), 'The household’s owner has paused your access to MyPaisa.'],
		['401 proof_refused', problem(401, 'proof_refused'), REFUSED],
		['503 sign_in_unavailable', problem(503, 'sign_in_unavailable'), 'Signing in isn’t reachable just now.'],
		['no connection', offline, OFFLINE]
	])('MA-435 AC4: the claim answered with %s: released, the page says “%s”', async (_case, google, said) => {
		const r = await claim(TOKEN, google);
		expect(r.net.sent).toContain('POST /v1/auth/google');
		expect(r.shade.released()).toBe(true);
		expect(r.text).toContain(said);
		expect(r.body).not.toMatch(/eyJ|Vd7xQ2/);
		expect(r.text).not.toContain('Linking…');
		expect(r.shade.subs).toContain(CHECKING_SUB);
	});

	it.each([
		['403 claim_wrong_account', problem(403, 'claim_wrong_account')],
		['409 already_linked', problem(409, 'already_linked')],
		['403 paused', problem(403, 'paused')]
	])(
		'MA-435 AC2: %s takes the focus to its message once the curtain is up and the page live again',
		async (_case, google) => {
			const r = await claim(TOKEN, google);
			expect(r.log).toEqual(['focus, curtain up']);
		}
	);

	it.each([
		['410 claim_used', problem(410, 'claim_used'), 'This link has been used'],
		['404 claim_unknown', problem(404, 'claim_unknown'), 'This link doesn’t work'],
		['503 sign_in_unavailable', problem(503, 'sign_in_unavailable'), 'Signing in isn’t reachable just now.'],
		['no connection', offline, OFFLINE]
	])(
		'MA-435 AC4: the link’s check answered with %s: released, nothing claimed, the page says “%s”',
		async (_case, peek, said) => {
			const r = await claim(TOKEN, problem(500, 'never'), { peek });
			expect(r.net.sent).not.toContain('POST /v1/auth/google');
			expect(r.shade.released()).toBe(true);
			expect(r.text).toContain(said);
		}
	);

	it('MA-435 AC4: a cancel at Google’s page: the link checked again, released onto Continue with Google, nothing claimed', async () => {
		const r = await claim(CANCEL, problem(500, 'never'));
		expect(r.shade.released()).toBe(true);
		expect(r.net.sent).toEqual(['POST /v1/auth/claims/peek', 'GET /v1/auth/config']);
		expect(r.text).toContain('Sign in as Mashu');
		expect(continueButton(r.body)).not.toMatch(/aria-busy|aria-disabled/);
		expect(r.shade.subs.join(' ')).not.toContain('said yes');
	});

	it('MA-435 AC4: a return that did not hold never reaches the claim page’s link: released onto the link it does not know', async () => {
		const r = await claim(FORGED, problem(500, 'never'));
		expect(r.shade.released()).toBe(true);
		expect(r.net.sent).toEqual([]);
		expect(r.text).toContain('This link doesn’t work');
	});

	it('MA-435 AC4 (F1): offline between the link’s check and the claim: Google’s token is dropped, released onto the offline notice and Continue with Google', async () => {
		const r = await claim(TOKEN, problem(500, 'never'), {
			between: (flow) => {
				flow.online = false;
			}
		});
		expect(r.net.sent).toEqual(['POST /v1/auth/claims/peek', 'GET /v1/auth/config']);
		expect(r.shade.released()).toBe(true);
		expect(r.text).toContain(OFFLINE);
		expect(r.text).toContain('Sign in as Mashu');
		const button = continueButton(r.body);
		expect(button).toContain('Continue with Google');
		expect(button).toContain('aria-disabled="true"'); // it waits for the connection, in its place
		expect(r.text).not.toContain('Still checking');
	});

	it('MA-435 AC4 (F1): the browser offline as the page opens (navigator.onLine false): the same', async () => {
		const r = await claim(TOKEN, problem(500, 'never'), { online: false });
		expect(r.net.sent).not.toContain('POST /v1/auth/google');
		expect(r.shade.released()).toBe(true);
		expect(r.text).toContain(OFFLINE);
		expect(continueButton(r.body)).toContain('Continue with Google');
	});

	it('MA-435 AC4: claimed, the passkey offer is this page’s: released onto it', async () => {
		const r = await claim(TOKEN, () => json(200, { me: ME }), { passkeys: true });
		expect(r.shade.released()).toBe(true);
		expect(r.text).toContain('Sign in faster next time?');
		expect(r.home).toEqual([]);
	});

	it('MA-435 AC2: claimed with nothing to offer, the hand-off hands on to a3 and the page goes Home', async () => {
		const r = await claim(TOKEN, () => json(200, { me: ME }));
		expect(r.shade.c.arriving).toBe(true);
		expect(r.home).toEqual(['/']);
	});
});
