import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	GOOGLE_AUTHORIZE,
	RETURN_KEY,
	RETURN_MS,
	browserGoogleEnv,
	goToGoogle,
	googleAuthUrl,
	landFromGoogle,
	newState,
	safeBack,
	takeGoogleReturn,
	type GoogleEnv,
	type GoogleGo
} from './google.ts';
import { CLAIM, GOOGLE_RETURN, SIGN_IN } from './guard.ts';

/** Mon 14 Dec 2026, 09:12 in London. */
const T0 = Date.UTC(2026, 11, 14, 9, 12);
const ORIGIN = 'https://local.dashboard-dev.mypaisapp.com';
const CLIENT = '1234-abc.apps.googleusercontent.com';
const NONCE = 'nonce-Xq7+/=';
const CLAIM_TOKEN = 'the-claim-link-token';
/** The strings the web gate refuses in a build (MA-417): the entry's key and text carry none of them. */
const STUB_STRINGS = ['/v1/auth/local', 'auth/local', 'mp_local_session', 'StubSession', 'mp.session'];

/** This tab's storage: a map that writes each call into `log`. */
function tab(log: string[] = []) {
	const m = new Map<string, string>();
	const store = {
		getItem: (k: string) => {
			log.push(`get ${k}`);
			return m.get(k) ?? null;
		},
		setItem: (k: string, v: string) => {
			log.push(`set ${k}`);
			m.set(k, v);
		},
		removeItem: (k: string) => {
			log.push(`remove ${k}`);
			m.delete(k);
		}
	};
	return { m, log, store };
}

/** Known bytes, so the state can be checked against Node's own base64url. */
function knownBytes(bytes: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
	bytes.forEach((_, i) => {
		bytes[i] = (i * 37 + 251) & 255;
	});
	return bytes;
}

function browser(t = tab(), at = T0) {
	const went: string[] = [];
	const env: GoogleEnv = {
		tab: t.store,
		origin: ORIGIN,
		assign: (url) => {
			t.log.push('assign');
			went.push(url);
		},
		random: knownBytes,
		now: () => at
	};
	return { env, went, t };
}

const signIn = (over: Partial<GoogleGo> = {}): GoogleGo =>
	({
		purpose: 'google_sign_in',
		clientId: CLIENT,
		nonce: () => Promise.resolve(NONCE),
		back: '/sign-in',
		...over
	}) as GoogleGo;

const claim = (): GoogleGo => ({
	purpose: 'claim',
	clientId: CLIENT,
	nonce: () => Promise.resolve(NONCE),
	back: '/claim',
	claim: CLAIM_TOKEN,
	loginHint: 'mashu@example.com'
});

const STATE = Buffer.from(knownBytes(new Uint8Array(32))).toString('base64url');

describe('MA-426 AC2: the Google button goes to Google’s sign-in page (auth-design §3.1 steps 2 and 3)', () => {
	it('MA-426 AC2: exactly Google’s page: an ID token only, back to /auth/google, the api’s nonce, the state, the chooser', async () => {
		const b = browser();
		await goToGoogle(signIn(), b.env);
		expect(b.went).toHaveLength(1);
		const url = new URL(b.went[0] ?? '');
		expect(`${url.origin}${url.pathname}`).toBe('https://accounts.google.com/o/oauth2/v2/auth');
		expect(GOOGLE_AUTHORIZE).toBe('https://accounts.google.com/o/oauth2/v2/auth');
		expect([...url.searchParams.keys()]).toEqual([
			'client_id',
			'redirect_uri',
			'response_type',
			'scope',
			'nonce',
			'state',
			'prompt'
		]);
		expect(Object.fromEntries(url.searchParams)).toEqual({
			client_id: CLIENT,
			redirect_uri: `${ORIGIN}/auth/google`,
			response_type: 'id_token',
			scope: 'openid email',
			nonce: NONCE,
			state: STATE,
			prompt: 'select_account'
		});
		// every value is percent-encoded: a space is %20, and the nonce's + / = survive
		expect(b.went[0]).toContain('scope=openid%20email');
		expect(b.went[0]).toContain(`redirect_uri=${encodeURIComponent(`${ORIGIN}/auth/google`)}`);
		expect(b.went[0]).toContain('nonce=nonce-Xq7%2B%2F%3D');
		expect(GOOGLE_RETURN).toBe('/auth/google');
	});

	it('MA-426 AC2: on a claim the address the owner named is Google’s hint; the claim’s token is nowhere in the address', async () => {
		const b = browser();
		await goToGoogle(claim(), b.env);
		const raw = b.went[0] ?? '';
		const url = new URL(raw);
		expect(url.searchParams.get('login_hint')).toBe('mashu@example.com');
		expect(url.searchParams.get('nonce')).toBe(NONCE);
		expect(raw).not.toContain(CLAIM_TOKEN);
		expect(raw).not.toContain(encodeURIComponent(CLAIM_TOKEN));
		expect([...url.searchParams.values()]).not.toContain(CLAIM_TOKEN);
	});

	it('MA-426 AC2: a sign-in carries no login_hint, even if one is passed by mistake', async () => {
		const b = browser();
		await goToGoogle({ ...signIn(), loginHint: 'x@example.com' } as GoogleGo, b.env);
		expect(new URL(b.went[0] ?? '').searchParams.has('login_hint')).toBe(false);
		expect(googleAuthUrl({ clientId: 'c', origin: ORIGIN, nonce: 'n', state: 's' })).not.toContain('login_hint');
		expect(googleAuthUrl({ clientId: 'c', origin: ORIGIN, nonce: 'n', state: 's', loginHint: '' })).not.toContain(
			'login_hint'
		);
	});

	it('MA-426 AC2: the entry is written, and read back, before Google’s page: its key and its shape', async () => {
		const b = browser();
		const log = b.t.log;
		await goToGoogle(
			signIn({
				nonce: () => {
					log.push('nonce');
					return Promise.resolve(NONCE);
				}
			}),
			b.env
		);
		expect(log).toEqual(['nonce', `set ${RETURN_KEY}`, `get ${RETURN_KEY}`, 'assign']);
		expect(RETURN_KEY).toBe('mp.google-return');
		const text = b.t.m.get(RETURN_KEY) ?? '';
		expect(JSON.parse(text)).toEqual({ v: 1, state: STATE, purpose: 'google_sign_in', back: '/sign-in', at: T0 });
		for (const s of STUB_STRINGS) {
			expect(RETURN_KEY).not.toContain(s);
			expect(text).not.toContain(s);
		}
		expect([...b.t.m.keys()]).toEqual([RETURN_KEY]);
	});

	it('MA-426 AC2: a claim’s entry keeps the link’s token for the return, in this tab alone', async () => {
		const b = browser();
		await goToGoogle(claim(), b.env);
		expect(JSON.parse(b.t.m.get(RETURN_KEY) ?? '')).toEqual({
			v: 1,
			state: STATE,
			purpose: 'claim',
			back: '/claim',
			claim: CLAIM_TOKEN,
			at: T0
		});
	});

	it('MA-426 AC2: the state is 32 random bytes as unpadded base64url, fresh on every press', () => {
		expect(newState(knownBytes)).toBe(STATE);
		const real = (bytes: Uint8Array<ArrayBuffer>) => crypto.getRandomValues(bytes);
		const one = newState(real);
		const two = newState(real);
		expect(one).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(two).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(one).not.toBe(two);
		let asked = 0;
		newState((bytes) => {
			asked = bytes.length;
			return bytes;
		});
		expect(asked).toBe(32);
	});

	it('MA-426 AC2: a nonce that cannot be had never leaves for Google, and keeps nothing', async () => {
		const b = browser();
		await expect(goToGoogle(signIn({ nonce: () => Promise.reject(new TypeError('offline')) }), b.env)).rejects.toThrow(
			'offline'
		);
		expect(b.went).toEqual([]);
		expect(b.t.m.size).toBe(0);
	});

	it('MA-426 AC2: a tab that cannot keep the entry (blocked, full, or dropping it) never leaves for Google', async () => {
		const blocked = browser();
		await expect(goToGoogle(signIn(), { ...blocked.env, tab: undefined })).rejects.toThrow('cannot keep');
		expect(blocked.went).toEqual([]);
		const full = browser();
		full.env.tab = {
			...full.t.store,
			setItem: () => {
				throw new DOMException('full', 'QuotaExceededError');
			}
		};
		await expect(goToGoogle(signIn(), full.env)).rejects.toThrow('full');
		expect(full.went).toEqual([]);
		const dropping = browser();
		dropping.env.tab = { ...dropping.t.store, setItem: () => undefined };
		await expect(goToGoogle(signIn(), dropping.env)).rejects.toThrow('did not keep');
		expect(dropping.went).toEqual([]);
	});

	describe('in the page', () => {
		afterEach(() => {
			vi.unstubAllGlobals();
		});

		it('MA-426 AC2: the browser’s own: this tab’s storage, the page’s origin, location.assign and crypto', () => {
			const t = tab();
			const assign = vi.fn();
			vi.stubGlobal('window', { sessionStorage: t.store, location: { origin: ORIGIN, assign } });
			const env = browserGoogleEnv();
			expect(env.tab).toBe(t.store);
			expect(env.origin).toBe(ORIGIN);
			env.assign('https://accounts.google.com/o/oauth2/v2/auth?x=1');
			expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?x=1');
			expect(env.random(new Uint8Array(32))).toHaveLength(32);
			expect(typeof env.now()).toBe('number');
		});

		it('MA-426 AC2: a tab whose storage is blocked has none, and nothing throws', () => {
			vi.stubGlobal('window', {
				get sessionStorage(): Storage {
					throw new DOMException('blocked', 'SecurityError');
				},
				location: { origin: ORIGIN, assign: vi.fn() }
			});
			expect(browserGoogleEnv().tab).toBeUndefined();
		});
	});
});

/** `/auth/google`'s address: the fragment Google sent, and a history that records each call, in order. */
function returnPage(hash: string, log: string[]) {
	const replaced: unknown[][] = [];
	const routerState = { 'sveltekit:history': { historyIndex: 7 } };
	const address = {
		location: {
			get hash() {
				log.push('hash');
				return hash;
			},
			pathname: '/auth/google'
		},
		history: {
			state: routerState,
			replaceState: (...args: unknown[]) => {
				log.push('replace');
				replaced.push(args);
			}
		}
	};
	return { address, replaced, routerState };
}

/** A tab that holds an entry as goToGoogle writes it, with any field changed. */
function held(entry: Record<string, unknown> | string | undefined, log: string[] = []) {
	const t = tab(log);
	if (entry !== undefined) t.m.set(RETURN_KEY, typeof entry === 'string' ? entry : JSON.stringify(entry));
	return t;
}

const ENTRY = { v: 1, state: STATE, purpose: 'google_sign_in', back: '/sign-in', at: T0 };
const CLAIM_ENTRY = { v: 1, state: STATE, purpose: 'claim', back: '/claim', claim: CLAIM_TOKEN, at: T0 };

/** Google's return with `hash`, onto a tab holding `entry`, `ms` after it was written. */
function land(hash: string, entry: Record<string, unknown> | string | undefined, ms = 60_000) {
	const log: string[] = [];
	const t = held(entry, log);
	const page = returnPage(hash, log);
	const to = landFromGoogle(page.address, () => {
		log.push('env');
		return { tab: t.store, now: () => T0 + ms };
	});
	return { to, log, t, page };
}

describe('MA-426 AC3: Google’s return at /auth/google (auth-design §3.1 step 4)', () => {
	afterEach(() => {
		takeGoogleReturn();
	});

	it('MA-426 AC3: its first act takes the fragment out of the address bar and the history; then the entry is read and deleted', () => {
		const r = land(`#id_token=eyJ.abc.def&state=${STATE}`, ENTRY);
		expect(r.log).toEqual(['hash', 'replace', 'env', `get ${RETURN_KEY}`, `remove ${RETURN_KEY}`]);
		// the path alone stays; the router's own history state is kept, and it holds no token
		expect(r.page.replaced).toEqual([[r.page.routerState, '', '/auth/google']]);
		expect(JSON.stringify(r.page.routerState)).not.toContain('eyJ');
		expect(r.t.m.has(RETURN_KEY)).toBe(false);
	});

	it('MA-426 AC3: a good token goes back to the page in memory, taken once; a second take is empty', () => {
		const r = land(`#state=${STATE}&id_token=eyJ.abc.def&token_type=Bearer`, {
			...ENTRY,
			back: '/sign-in?next=%2Fassets'
		});
		expect(r.to).toBe('/sign-in?next=%2Fassets');
		expect(r.to).not.toContain('eyJ');
		expect(takeGoogleReturn()).toEqual({ kind: 'token', purpose: 'google_sign_in', idToken: 'eyJ.abc.def' });
		expect(takeGoogleReturn()).toBeUndefined();
		expect(r.t.m.size).toBe(0);
	});

	it('MA-426 AC3: a claim’s token comes back with the link’s token, to the claim page', () => {
		const r = land(`#id_token=eyJ.claim&state=${STATE}`, CLAIM_ENTRY);
		expect(r.to).toBe('/claim');
		expect(takeGoogleReturn()).toEqual({ kind: 'token', purpose: 'claim', idToken: 'eyJ.claim', claim: CLAIM_TOKEN });
		expect(takeGoogleReturn()).toBeUndefined();
	});

	it('MA-426 AC3: an error with the entry’s state is a cancel: back with nothing changed (a claim gets its link back)', () => {
		for (const error of ['access_denied', 'interaction_required', '']) {
			const r = land(`#error=${error}&state=${STATE}`, ENTRY);
			expect(r.to).toBe('/sign-in');
			expect(takeGoogleReturn()).toBeUndefined();
			expect(r.t.m.size).toBe(0);
		}
		const c = land(`#error=access_denied&state=${STATE}`, CLAIM_ENTRY);
		expect(c.to).toBe('/claim');
		expect(takeGoogleReturn()).toEqual({ kind: 'cancel', purpose: 'claim', claim: CLAIM_TOKEN });
		// an error beside a token is still a cancel: nothing is signed in with
		land(`#error=access_denied&id_token=eyJ.x&state=${STATE}`, ENTRY);
		expect(takeGoogleReturn()).toBeUndefined();
	});

	it.each([
		['no entry', undefined, `#id_token=eyJ.x&state=${STATE}`],
		['an entry that is not JSON', '{v:1,', `#id_token=eyJ.x&state=${STATE}`],
		['an entry that is null', 'null', `#id_token=eyJ.x&state=${STATE}`],
		['an entry that is a string', '"mp"', `#id_token=eyJ.x&state=${STATE}`],
		['an entry of v2', { ...ENTRY, v: 2 }, `#id_token=eyJ.x&state=${STATE}`],
		['an entry of v "1"', { ...ENTRY, v: '1' }, `#id_token=eyJ.x&state=${STATE}`],
		['an entry with no v', { ...ENTRY, v: undefined }, `#id_token=eyJ.x&state=${STATE}`],
		['an entry with no state', { ...ENTRY, state: '' }, `#id_token=eyJ.x&state=`],
		['an entry with no back', { ...ENTRY, back: 7 }, `#id_token=eyJ.x&state=${STATE}`],
		['an entry with no time', { ...ENTRY, at: 'today' }, `#id_token=eyJ.x&state=${STATE}`],
		['an entry with an unknown purpose', { ...ENTRY, purpose: 'admin' }, `#id_token=eyJ.x&state=${STATE}`],
		['a claim’s entry with no claim token', { ...CLAIM_ENTRY, claim: '' }, `#id_token=eyJ.x&state=${STATE}`],
		['no state in the return', ENTRY, '#id_token=eyJ.x'],
		['an empty state', ENTRY, '#id_token=eyJ.x&state='],
		['another state', ENTRY, `#id_token=eyJ.x&state=${STATE.slice(0, -1)}A`],
		['the state with more after it', ENTRY, `#id_token=eyJ.x&state=${STATE}x`],
		['only part of the state', ENTRY, `#id_token=eyJ.x&state=${STATE.slice(0, 20)}`],
		['neither id_token nor error', ENTRY, `#state=${STATE}`],
		['an empty id_token', ENTRY, `#id_token=&state=${STATE}`],
		['no fragment at all', ENTRY, '']
	])('MA-426 AC3: %s is refused: the sign-in page says the proof did not hold', (_name, entry, hash) => {
		const r = land(hash, entry);
		expect(r.to).toBe(SIGN_IN);
		expect(takeGoogleReturn()).toEqual({ kind: 'refused' });
		expect(r.t.m.size).toBe(0);
	});

	it('MA-426 AC3: an entry older than 10 minutes is refused; at 10 minutes it still holds', () => {
		expect(RETURN_MS).toBe(600_000);
		land(`#id_token=eyJ.x&state=${STATE}`, ENTRY, RETURN_MS + 1);
		expect(takeGoogleReturn()).toEqual({ kind: 'refused' });
		land(`#id_token=eyJ.x&state=${STATE}`, ENTRY, RETURN_MS);
		expect(takeGoogleReturn()).toMatchObject({ kind: 'token' });
	});

	it('MA-426 AC3: a refused claim goes to the sign-in page too, with no link handed on', () => {
		const r = land(`#id_token=eyJ.x&state=nope`, CLAIM_ENTRY);
		expect(r.to).toBe(SIGN_IN);
		expect(takeGoogleReturn()).toEqual({ kind: 'refused' });
	});

	it('MA-426 AC3: a tab whose storage is blocked, or missing, is no entry: refused, and nothing throws', () => {
		const log: string[] = [];
		const page = returnPage(`#id_token=eyJ.x&state=${STATE}`, log);
		const blocked = {
			getItem: () => {
				throw new DOMException('blocked', 'SecurityError');
			},
			setItem: () => undefined,
			removeItem: () => {
				throw new DOMException('blocked', 'SecurityError');
			}
		};
		expect(landFromGoogle(page.address, () => ({ tab: blocked, now: () => T0 }))).toBe(SIGN_IN);
		expect(takeGoogleReturn()).toEqual({ kind: 'refused' });
		expect(landFromGoogle(page.address, () => ({ tab: undefined, now: () => T0 }))).toBe(SIGN_IN);
		expect(takeGoogleReturn()).toEqual({ kind: 'refused' });
	});

	it.each([
		['//evil.example', SIGN_IN],
		['//evil.example/sign-in', SIGN_IN],
		['https://evil.example', SIGN_IN],
		['javascript:alert(1)', SIGN_IN],
		['/\\evil.example', SIGN_IN],
		['/sign-in\\..\\x', SIGN_IN],
		['/\t/evil.example', SIGN_IN],
		['/\n/evil.example', SIGN_IN],
		['/sign-in\u007f', SIGN_IN],
		['sign-in', SIGN_IN],
		['', SIGN_IN]
	])('MA-426 AC3: a back of %j is not followed: the sign-in page instead', (back, to) => {
		const r = land(`#id_token=eyJ.x&state=${STATE}`, { ...ENTRY, back });
		expect(r.to).toBe(to);
		expect(takeGoogleReturn()).toMatchObject({ kind: 'token' });
		const c = land(`#id_token=eyJ.x&state=${STATE}`, { ...CLAIM_ENTRY, back });
		expect(c.to).toBe(CLAIM);
	});

	it('MA-426 AC3: a back that is a path of this origin is followed as it is', () => {
		for (const back of ['/sign-in', '/sign-in?next=%2Fassets', '/claim', '/claim/', '/sign-in?a=b//c']) {
			expect(safeBack(back)).toBe(back);
		}
		for (const back of ['//x', '/\\x', 'x', '', 'https://x', '/a\tb', '/a\\b']) expect(safeBack(back)).toBeUndefined();
	});

	it('MA-426 AC3: a second return replaces what the first handed on, and a sign-in’s cancel hands nothing', () => {
		land(`#id_token=eyJ.first&state=${STATE}`, ENTRY);
		land(`#error=access_denied&state=${STATE}`, ENTRY);
		expect(takeGoogleReturn()).toBeUndefined();
		land(`#id_token=eyJ.first&state=${STATE}`, ENTRY);
		land('#id_token=eyJ.second', undefined);
		expect(takeGoogleReturn()).toEqual({ kind: 'refused' });
	});

	it('MA-426 AC3: in the page, it reads this tab’s own storage and the browser’s clock', () => {
		const t = held(ENTRY);
		vi.stubGlobal('window', { sessionStorage: t.store, location: { origin: ORIGIN, assign: vi.fn() } });
		vi.useFakeTimers();
		vi.setSystemTime(T0 + 1000);
		try {
			const page = returnPage(`#id_token=eyJ.page&state=${STATE}`, []);
			expect(landFromGoogle(page.address)).toBe('/sign-in');
			expect(takeGoogleReturn()).toEqual({ kind: 'token', purpose: 'google_sign_in', idToken: 'eyJ.page' });
			expect(t.m.size).toBe(0);
		} finally {
			vi.useRealTimers();
			vi.unstubAllGlobals();
		}
	});
});
