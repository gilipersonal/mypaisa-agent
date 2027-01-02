import { render } from 'svelte/server';
import { afterEach, describe, expect, it } from 'vitest';
import { RETURN_KEY, landFromGoogle, takeGoogleReturn } from '#lib/auth/google.ts';
import { appSession } from '#lib/auth/session.ts';
import { TestIDs } from '#lib/test-ids.ts';
import ClaimPage from './ClaimPage.svelte';
import JoinPage from './JoinPage.svelte';
import Notice from './Notice.svelte';
import PasskeyOffer from './PasskeyOffer.svelte';
import SignInPage from './SignInPage.svelte';
import Ways from './Ways.svelte';

/** The page's words, with its markup gone. */
const words = (html: string) =>
	html
		.split(/<!--[\s\S]*?-->/)
		.join('')
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

/** Google's return as /auth/google takes it (#lib/auth/google.ts): `hash` onto a tab holding `entry`, a minute on. */
function backFromGoogle(hash: string, entry?: Record<string, unknown>): string {
	const kept = new Map<string, string>();
	if (entry) kept.set(RETURN_KEY, JSON.stringify(entry));
	const tab = {
		getItem: (k: string) => kept.get(k) ?? null,
		setItem: (k: string, v: string) => void kept.set(k, v),
		removeItem: (k: string) => void kept.delete(k)
	};
	const address = {
		location: { hash, pathname: '/auth/google' },
		history: { state: null, replaceState: () => undefined }
	};
	return landFromGoogle(address, () => ({ tab, now: () => AT + 60_000 }));
}

const AT = Date.UTC(2026, 11, 14, 9, 12);
const STATE = 'c3RhdGUtb2YtdGhpcy10YWItMzItYnl0ZXMtbG9uZy4';
const SIGN_IN_ENTRY = { v: 1, state: STATE, purpose: 'google_sign_in', back: '/sign-in', at: AT };
const CLAIM_ENTRY = { v: 1, state: STATE, purpose: 'claim', back: '/claim', claim: 'Vd7xQ2', at: AT };

/** The Google button's own markup: from its <button to its </button>. */
function googleButton(body: string, id: string = TestIDs.signInGoogle): string {
	const at = body.indexOf(`data-testid="${id}"`);
	if (at < 0) return '';
	const open = body.lastIndexOf('<button', at);
	return body.slice(open, body.indexOf('</button>', at) + '</button>'.length);
}

describe('MA-426 AC1: MyPaisa’s own Google button, as the picked board draws it (Browser · Sign in, Google and a passkey)', () => {
	it('MA-426 AC1: a real button: Google’s G in Google’s colours, then Sign in with Google, with its id, never disabled', () => {
		const { body } = render(Ways, { props: { verb: 'Sign in', live: true, passkey: true } });
		const g = googleButton(body);
		expect(g).toMatch(/^<button[^>]*type="button"/);
		expect(g).toMatch(/class="mp-btn door-way door-google"/);
		expect(g).toContain('<svg class="ggl" viewBox="0 0 48 48" aria-hidden="true">');
		for (const colour of ['#EA4335', '#4285F4', '#FBBC05', '#34A853']) expect(g).toContain(`fill="${colour}"`);
		expect(words(g)).toBe('Sign in with Google');
		expect(g).not.toMatch(/\sdisabled|aria-disabled|aria-busy/);
		// Google's comes first, then the passkey, its twin
		expect(body.indexOf(TestIDs.signInGoogle)).toBeLessThan(body.indexOf(TestIDs.signInPasskey));
		expect(body).not.toMatch(/<iframe|gsi|google\.accounts|Sign in as/);
	});

	it('MA-426 AC1: on a link it says Continue with Google, under the link’s own id', () => {
		const { body } = render(Ways, { props: { verb: 'Continue', live: true, googleId: TestIDs.claimGoogle } });
		expect(words(googleButton(body, TestIDs.claimGoogle))).toBe('Continue with Google');
		expect(body).not.toContain(TestIDs.signInGoogle);
	});

	it('MA-426 AC1: pressed, it is busy and says so; the other way does nothing, and neither is ever disabled', () => {
		const { body } = render(Ways, { props: { verb: 'Sign in', live: true, passkey: true, busy: 'google' } });
		const g = googleButton(body);
		expect(g).toContain('aria-busy="true"');
		expect(g).not.toContain('aria-disabled');
		expect(words(g)).toBe('Signing in…');
		const key = googleButton(body, TestIDs.signInPasskey);
		expect(key).toContain('aria-disabled="true"');
		expect(body).not.toMatch(/\sdisabled[\s=>]/);
		const linking = render(Ways, {
			props: { verb: 'Continue', live: true, busy: 'google', busyLabel: 'Linking…', googleId: TestIDs.claimGoogle }
		});
		expect(words(googleButton(linking.body, TestIDs.claimGoogle))).toBe('Linking…');
	});

	it('MA-426 AC1: offline, or while the passkey signs in, it stays in its place and in the tab order, aria-disabled', () => {
		for (const props of [
			{ verb: 'Sign in' as const, live: false },
			{ verb: 'Sign in' as const, live: true, passkey: true, busy: 'passkey' as const }
		]) {
			const g = googleButton(render(Ways, { props }).body);
			expect(g).toContain('aria-disabled="true"');
			expect(g).not.toContain('aria-busy');
			expect(g).not.toMatch(/\sdisabled[\s=>]|tabindex="-1"/);
		}
	});

	it('MA-426 AC1: where the api offers no Google, there is no Google button', () => {
		expect(render(Ways, { props: { verb: 'Sign in', live: true, google: false } }).body).not.toContain(
			TestIDs.signInGoogle
		);
	});
});

describe('MA-185 AC3: the sign-in page as it opens (Web v4 · Real sign-in states f, b1)', () => {
	it('MA-185 AC3: draws Google’s button and the drawn words, with Apple hidden until MA-162', () => {
		const { body } = render(SignInPage);
		expect(body).toContain(`data-testid="${TestIDs.signInView}"`);
		expect(words(googleButton(body))).toBe('Sign in with Google');
		const text = words(body);
		expect(text).toContain('Sign in With the Google account you joined with.');
		expect(text).toContain('No password. A passkey works after your first sign-in with Google.');
		expect(text).toContain('New here? MyPaisa is by invite. Ask your household’s owner for a link.');
		expect(text).not.toMatch(/Apple/);
	});

	it('MA-185 AC3: b1, sent to the door by a session that ended, says so in its heading, read first', () => {
		appSession().note('ended');
		const { body } = render(SignInPage);
		expect(body).toMatch(/<h1[^>]*role="alert"[^>]*>\s*You’ve been signed out/);
		expect(words(body)).toContain('This browser has cleared what it kept');
	});

	it('MA-432 AC2: a sign-out the api never heard (a2) says so under the ways in, with MyPaisa’s no-answer notice', () => {
		appSession().note('unreached');
		const text = words(render(SignInPage).body);
		expect(text).toContain('Sign in With the Google account you joined with.');
		expect(text).toContain('MyPaisa didn’t answer.');
		expect(text).toContain(
			'Signing out didn’t reach MyPaisa. This browser has cleared what it kept; sign out again once MyPaisa answers.'
		);
		expect(text).not.toContain('No password. A passkey works after your first sign-in with Google.');
		// Said once: the next time the page opens it is the plain door.
		expect(words(render(SignInPage).body)).not.toContain('Signing out didn’t reach MyPaisa.');
	});

	it('MA-185 AC3: a paused member gets the one line, and no way in', () => {
		appSession().note('paused');
		const { body } = render(SignInPage);
		expect(words(body)).toContain('The household’s owner has paused your access to MyPaisa.');
		expect(body).not.toContain(TestIDs.signInGoogle);
	});
});

describe('MA-426 AC3: the sign-in page, back from Google’s sign-in page', () => {
	afterEach(() => {
		takeGoogleReturn();
	});

	it('MA-435 AC2: with Google’s token it opens checking it: the Google button busy, never disabled, the token nowhere on the page', () => {
		expect(backFromGoogle(`#id_token=eyJ.page.token&state=${STATE}`, SIGN_IN_ENTRY)).toBe('/sign-in');
		const { body } = render(SignInPage);
		const g = googleButton(body);
		expect(g).toContain('aria-busy="true"');
		expect(g).not.toMatch(/\sdisabled[\s=>]|aria-disabled/);
		expect(words(g)).toBe('Checking with MyPaisa…');
		// the polite live region says what happens, under the curtain's own
		expect(body).toMatch(/<p class="sr-only" role="status">Checking with MyPaisa…<\/p>/);
		expect(googleButton(body, TestIDs.signInPasskey)).toBe('');
		expect(body).not.toContain('eyJ');
		// taken once: the next page to open is the plain sign-in page
		expect(googleButton(render(SignInPage).body)).not.toContain('aria-busy');
	});

	it('MA-426 AC3: a return that did not hold opens on the proof-refused notice, once', () => {
		expect(backFromGoogle(`#id_token=eyJ.x&state=not-this-tabs`, SIGN_IN_ENTRY)).toBe('/sign-in');
		const { body } = render(SignInPage);
		expect(words(body)).toContain('Couldn’t sign you in. Try again.');
		expect(body).toContain(`data-testid="${TestIDs.signInNotice}"`);
		expect(googleButton(body)).not.toMatch(/aria-busy|aria-disabled/);
		expect(words(render(SignInPage).body)).not.toContain('Couldn’t sign you in.');
	});

	it('MA-426 AC3: a cancel at Google’s page opens the page as it was', () => {
		expect(backFromGoogle(`#error=access_denied&state=${STATE}`, SIGN_IN_ENTRY)).toBe('/sign-in');
		const { body } = render(SignInPage);
		expect(words(body)).not.toContain('Couldn’t sign you in.');
		expect(googleButton(body)).not.toContain('aria-busy');
	});

	it('MA-426 AC3: a paused member keeps the one line, whatever Google sent', () => {
		backFromGoogle(`#id_token=eyJ.x&state=${STATE}`, SIGN_IN_ENTRY);
		appSession().note('paused');
		const { body } = render(SignInPage);
		expect(words(body)).toContain('The household’s owner has paused your access to MyPaisa.');
		expect(body).not.toContain(TestIDs.signInGoogle);
	});

	it('MA-426 AC3: a claim’s return is not the sign-in page’s: it opens as it would have', () => {
		backFromGoogle(`#id_token=eyJ.x&state=${STATE}`, CLAIM_ENTRY);
		expect(googleButton(render(SignInPage).body)).not.toContain('aria-busy');
	});
});

describe('MA-185 AC3: the notices', () => {
	it('MA-185 AC3: offline, no answer after a way or before one, and a proof that did not hold', () => {
		expect(words(render(Notice, { props: { kind: 'offline' } }).body)).toContain('You’re offline.');
		expect(words(render(Notice, { props: { kind: 'noanswer', way: 'google' } }).body)).toContain(
			'Your Google sign-in went through, but MyPaisa didn’t answer in time.'
		);
		expect(words(render(Notice, { props: { kind: 'noanswer', way: 'passkey' } }).body)).toContain(
			'Your passkey sign-in went through'
		);
		expect(words(render(Notice, { props: { kind: 'noanswer' } }).body)).toContain(
			'Signing in isn’t reachable just now.'
		);
		const refused = render(Notice, { props: { kind: 'refused' } }).body;
		expect(words(refused)).toContain('Couldn’t sign you in. Try again.');
		expect(refused).toContain(`data-testid="${TestIDs.signInNotice}"`);
	});
});

describe('MA-185 AC2: the passkey offer', () => {
	it('MA-185 AC2: after Google: Add a passkey and Not now, each with its id', () => {
		const props = { way: 'google' as const, onadd: () => undefined, onlater: () => undefined };
		const { body } = render(PasskeyOffer, { props });
		expect(words(body)).toContain('Signed in with Google Sign in faster next time?');
		expect(body).toContain(`data-testid="${TestIDs.passkeyOfferAdd}"`);
		expect(body).toContain(`data-testid="${TestIDs.passkeyOfferLater}"`);
		expect(words(render(PasskeyOffer, { props: { ...props, adding: true } }).body)).toContain('Adding a passkey…');
	});
});

describe('MA-416 AC1: the claim page (c1)', () => {
	it('MA-416 AC1: with a token, it checks the link first, its slot still', () => {
		const { body } = render(ClaimPage, { props: { token: 'Vd7xQ2' } });
		expect(body).toContain(`data-testid="${TestIDs.claimView}"`);
		expect(words(body)).toContain(
			'Checking your link… This takes a moment. Nothing is saved until you continue with Google.'
		);
		expect(body).not.toContain('Vd7xQ2');
	});

	it('MA-416 AC1: with none, it is the link MyPaisa does not know', () => {
		const text = words(render(ClaimPage, { props: { token: undefined } }).body);
		expect(text).toContain('This link doesn’t work');
		expect(text).toContain('Already signed in to MyPaisa before? Sign in');
	});
	it('MA-426 AC3: back from Google, the link’s token comes back with it: the link is checked, not lost, and shown nowhere', () => {
		takeGoogleReturn();
		expect(backFromGoogle(`#id_token=eyJ.claim.token&state=${STATE}`, CLAIM_ENTRY)).toBe('/claim');
		const { body } = render(ClaimPage, { props: { token: undefined } });
		expect(words(body)).toContain('Checking your link…');
		expect(body).not.toContain('Vd7xQ2');
		expect(body).not.toContain('eyJ');
		expect(words(render(ClaimPage, { props: { token: undefined } }).body)).toContain('This link doesn’t work');
	});

	it('MA-426 AC3: a cancel at Google’s page gives the claim page its link back, as it was', () => {
		expect(backFromGoogle(`#error=access_denied&state=${STATE}`, CLAIM_ENTRY)).toBe('/claim');
		expect(words(render(ClaimPage, { props: { token: undefined } }).body)).toContain('Checking your link…');
	});

	it('MA-426 AC3: a sign-in’s return is not the claim page’s', () => {
		backFromGoogle(`#id_token=eyJ.x&state=${STATE}`, SIGN_IN_ENTRY);
		expect(words(render(ClaimPage, { props: { token: undefined } }).body)).toContain('This link doesn’t work');
		takeGoogleReturn();
	});
});

describe('MA-185 AC3: the join page from /join#t= (f), Apple hidden', () => {
	it('MA-185 AC3: the invite has Continue with Google alone', () => {
		const text = words(render(JoinPage, { props: { token: '8Kq2Xw' } }).body);
		expect(text).toContain('Join the household Continue with Google');
		expect(text).not.toMatch(/Apple/);
	});

	it('MA-185 AC3: an expired invite says how long invites last and when this one ended', () => {
		expect(words(render(JoinPage, { props: { token: 'expired' } }).body)).toContain(
			'This invite has expired Each invite lasts 24 hours. This one ended on Sun 6 Sep at 18:00.'
		);
	});
});
