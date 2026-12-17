/** Passkeys in the browser (MA-185; docs/backend/auth-design.md §3.3 and §3.4), through `@simplewebauthn/browser`: the
 * api makes each challenge and checks each answer; the browser asks Face ID, Touch ID or the screen lock in between.
 * A browser without WebAuthn hides the passkey button, with no error (§8.4). The member closing the browser's sheet is
 * a cancel, and leaves the page as it was (MA-331). */
import {
	browserSupportsWebAuthn,
	startAuthentication,
	startRegistration,
	type AuthenticationResponseJSON,
	type PublicKeyCredentialCreationOptionsJSON,
	type PublicKeyCredentialRequestOptionsJSON,
	type RegistrationResponseJSON
} from '@simplewebauthn/browser';
import type { ApiClient } from '#lib/api/client.ts';
import {
	passkeyRegisterOptions,
	passkeySignInOptions,
	registerPasskeyAnswer,
	signInWithPasskeyAnswer,
	type MemberOut
} from './client.ts';

/** What the browser does with a passkey: the library's three calls, so a test can stand in for the browser. */
export interface PasskeyBrowser {
	supported(): boolean;
	authenticate(options: PublicKeyCredentialRequestOptionsJSON): Promise<AuthenticationResponseJSON>;
	register(options: PublicKeyCredentialCreationOptionsJSON): Promise<RegistrationResponseJSON>;
}

export const browserPasskeys: PasskeyBrowser = {
	supported: () => browserSupportsWebAuthn(),
	authenticate: (optionsJSON) => startAuthentication({ optionsJSON }),
	register: (optionsJSON) => startRegistration({ optionsJSON })
};

/** The member closed the browser's passkey sheet, or it timed out: no message, the page as it was. */
export function isCancel(error: unknown): boolean {
	return error instanceof Error && (error.name === 'NotAllowedError' || error.name === 'AbortError');
}

/** Signs in with a discoverable passkey (§3.4): the api's challenge, the browser's answer, the api's check. */
export async function signInWithPasskey(api: ApiClient, browser: PasskeyBrowser): Promise<MemberOut> {
	const options = await passkeySignInOptions(api);
	const credential = await browser.authenticate(options);
	return signInWithPasskeyAnswer(api, credential);
}

/** Adds a passkey for this browser (§3.3), for a session made in the last 10 minutes; the answer is how many the
 * member has. */
export async function addPasskey(api: ApiClient, browser: PasskeyBrowser): Promise<number> {
	const options = await passkeyRegisterOptions(api);
	const credential = await browser.register(options);
	return registerPasskeyAnswer(api, credential);
}
