/** Sign-in over the typed api client (MA-185, MA-172, MA-416; docs/backend/auth-design.md §3 and §5.1): the ways in this
 * environment offers, Google's nonce, Google and passkey sign-in, a claim link's peek, adding a passkey, and signing
 * out. The api checks every proof itself and answers with its own session cookie, HttpOnly; nothing here sees a token
 * after it is posted. A refusal is an `ApiError` carrying the api's `code` (§3.8); a fetch that never reached the api
 * rejects as the browser's own TypeError. */
import type {
	AuthenticationResponseJSON,
	PublicKeyCredentialCreationOptionsJSON,
	PublicKeyCredentialRequestOptionsJSON,
	RegistrationResponseJSON
} from '@simplewebauthn/browser';
import type { components } from '#lib/api-types.d.ts';
import { toApiError, type ApiClient } from '#lib/api/client.ts';

export type MemberOut = components['schemas']['MemberOut'];

/** A way in the api offers (§5.1). Apple's button stays hidden until MA-162, whatever the api lists (OQ-4); MA-419 brings
 * it. */
export type Provider = 'google' | 'passkey' | 'apple';

export interface AuthConfig {
	providers: readonly Provider[];
	googleClientId: string;
}

/** Who a claim link is for (§3.2 step 4): the member's name, the Google address the owner named, and when it ends. */
export interface ClaimPeek {
	memberName: string;
	loginHint: string;
	expiresAt: string;
	/** Who made the link: the household's owner, by name; undefined when the api has none (MA-185 round 2 c1). */
	ownerName?: string;
}

export type NoncePurpose = 'google_sign_in' | 'claim';

/** A body for the api from one of the browser library's JSON shapes: the same members, as a plain object. */
function plain(value: object): Record<string, unknown> {
	return { ...value };
}

export async function authConfig(api: ApiClient): Promise<AuthConfig> {
	const { data, error, response } = await api.GET('/v1/auth/config');
	if (data === undefined) throw toApiError(response.status, error);
	return { providers: data.providers, googleClientId: data.google_client_id };
}

/** A fresh, single-use nonce for Google (§3.1 step 2), tied to this browser by the pre-auth cookie the answer sets. */
export async function googleNonce(api: ApiClient, purpose: NoncePurpose): Promise<string> {
	const { data, error, response } = await api.POST('/v1/auth/nonce', { body: { purpose } });
	if (data === undefined) throw toApiError(response.status, error);
	return data.nonce;
}

/** Google's ID token to the api (§3.1 step 4); with a claim link's token, the first link (§3.2 step 5). */
export async function signInWithGoogle(api: ApiClient, idToken: string, claim?: string): Promise<MemberOut> {
	const body = claim === undefined ? { id_token: idToken } : { id_token: idToken, claim };
	const { data, error, response } = await api.POST('/v1/auth/google', { body });
	if (data === undefined) throw toApiError(response.status, error);
	return data.me;
}

export async function peekClaim(api: ApiClient, token: string): Promise<ClaimPeek> {
	const { data, error, response } = await api.POST('/v1/auth/claims/peek', { body: { token } });
	if (data === undefined) throw toApiError(response.status, error);
	return {
		memberName: data.member_name,
		loginHint: data.login_hint,
		expiresAt: data.expires_at,
		...(data.owner_name ? { ownerName: data.owner_name } : {})
	};
}

/** A passkey sign-in's challenge (§3.4 step 1). The api's schema is the browser library's own shape: the return type
 * holds that seam, and the type check fails the day it is not. */
export async function passkeySignInOptions(api: ApiClient): Promise<PublicKeyCredentialRequestOptionsJSON> {
	const { data, error, response } = await api.POST('/v1/auth/passkey/options', { body: {} });
	if (data === undefined) throw toApiError(response.status, error);
	return data;
}

export async function signInWithPasskeyAnswer(
	api: ApiClient,
	credential: AuthenticationResponseJSON
): Promise<MemberOut> {
	const { data, error, response } = await api.POST('/v1/auth/passkey', { body: { credential: plain(credential) } });
	if (data === undefined) throw toApiError(response.status, error);
	return data.me;
}

/** A new passkey's options (§3.3 step 2), held to the browser library's shape as the sign-in's are. */
export async function passkeyRegisterOptions(api: ApiClient): Promise<PublicKeyCredentialCreationOptionsJSON> {
	const { data, error, response } = await api.POST('/v1/auth/passkey/register/options', { body: {} });
	if (data === undefined) throw toApiError(response.status, error);
	return data;
}

/** The new passkey to the api (§3.3 step 3); the answer is how many this member now has. */
export async function registerPasskeyAnswer(api: ApiClient, credential: RegistrationResponseJSON): Promise<number> {
	const { data, error, response } = await api.POST('/v1/auth/passkey/register', {
		body: { credential: plain(credential) }
	});
	if (data === undefined) throw toApiError(response.status, error);
	return data.passkeys;
}

/** Signs this browser out, or every session of the member (§3.6, §3.7). The api answers 204 whatever it held. */
export async function signOutOnApi(api: ApiClient, everywhere: boolean): Promise<void> {
	const { error, response } = await api.POST('/v1/auth/sign-out', { body: { everywhere } });
	if (!response.ok) throw toApiError(response.status, error);
}

/** The address bar and history a link page reads its token from. */
export interface LinkAddress {
	location: Pick<Location, 'hash' | 'pathname' | 'search'>;
	history: Pick<History, 'replaceState' | 'state'>;
}

/** An invite or claim link carries its token in the fragment, `#t=<token>` (§1.3, [S5]), which never reaches a server
 * log, CloudFront or a Referer. The page takes it once: it reads the token, drops the fragment from the address bar at
 * once (`history.replaceState`, the path and query kept), and keeps the token in memory only. No token: undefined. */
export function takeLinkToken(address: LinkAddress): string | undefined {
	const { hash, pathname, search } = address.location;
	if (!hash) return undefined;
	address.history.replaceState(address.history.state, '', `${pathname}${search}`);
	const token = new URLSearchParams(hash.slice(1)).get('t')?.trim();
	if (!token) return undefined;
	return token;
}
