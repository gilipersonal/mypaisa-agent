import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { appSession } from '#lib/auth/session.ts';
import { TestIDs } from '#lib/test-ids.ts';
import ClaimPage from './ClaimPage.svelte';
import JoinPage from './JoinPage.svelte';
import Notice from './Notice.svelte';
import PasskeyOffer from './PasskeyOffer.svelte';
import SignInPage from './SignInPage.svelte';

/** The page's words, with its markup gone. */
const words = (html: string) =>
	html
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

describe('MA-185 AC3: the sign-in page as it opens (Web v4 · Real sign-in states f, b1)', () => {
	it('MA-185 AC3: draws Google’s slot and the drawn words, with Apple hidden until MA-162', () => {
		const { body } = render(SignInPage);
		expect(body).toContain(`data-testid="${TestIDs.signInView}"`);
		expect(body).toContain(`data-testid="${TestIDs.signInGoogle}"`);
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

	it('MA-185 AC3: a paused member gets the one line, and no way in', () => {
		appSession().note('paused');
		const { body } = render(SignInPage);
		expect(words(body)).toContain('The household’s owner has paused your access to MyPaisa.');
		expect(body).not.toContain(TestIDs.signInGoogle);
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
