/** The claim page's moments and what moves them (MA-416, MA-426, MA-435 1c), kept apart from its markup so a test can
 * bring the page back from Google to each outcome and render it as it ends (lesson 47; ClaimPage.svelte draws it). The
 * page asks the api who the link is for (claims/peek), then shows MyPaisa's own Google button; back from Google it
 * claims with Google's token at once. The hand-off stays down while the link and the claim are checked, says that
 * Google has said yes once the token is taken (F3), and is released onto every outcome that stays on this page: a
 * refusal, a cancel, offline (before the link is checked, or between the check and the claim: F1), no answer, the
 * passkey offer (./handoff.ts). */
import { ApiError } from '#lib/api/client.ts';
import {
	authConfig,
	googleNonce,
	peekClaim,
	signInWithGoogle,
	type AuthConfig,
	type MemberOut
} from '#lib/auth/client.ts';
import { addPasskey, isCancel } from '#lib/auth/passkey.ts';
import { claimOutcome, takesFocus, type ClaimLink, type ClaimMoment } from './door.ts';
import { handToGoogle, liftOnto } from './handoff.ts';
import type { DoorParts } from './sign-in.svelte.ts';

export interface ClaimParts extends DoorParts {
	/** The link's token, taken from `/claim#t=` by the route, in memory only. */
	token: string | undefined;
	/** Goes on to Home once the claim is done. */
	home: () => Promise<unknown>;
}

export type ClaimNotice = 'offline' | 'noanswer' | 'refused';

export class ClaimFlow {
	moment = $state<ClaimMoment>('unknown');
	link = $state<ClaimLink | undefined>();
	refusal = $state<ApiError | undefined>();
	notice = $state<ClaimNotice | undefined>();
	online = $state(true);
	adding = $state(false);
	/** On the way to Google's page, before any claim. */
	going = $state(false);
	readonly #parts: ClaimParts;
	/** The link's token: the route's, or back from Google, the one this tab kept for the return. */
	readonly #token: string | undefined;
	/** Google's ID token, back from its page, spent on the first claim. */
	#pending: string | undefined;
	#passkeyOn = false;
	#config: AuthConfig | undefined;
	#me: MemberOut | undefined;
	/** The moment the page left for Google's page from, to come back to if the browser restores it as it was. */
	#leftFrom: ClaimMoment | undefined;

	constructor(parts: ClaimParts) {
		this.#parts = parts;
		// Back from Google's sign-in page on a claim (MA-426): the link's token comes back with Google's ID token, or alone
		// after a cancel, so the page opens as it was. A sign-in's return is not this page's.
		const r = parts.returned;
		const back = r && r.kind !== 'refused' && r.purpose === 'claim' ? r : undefined;
		this.#token = parts.token ?? back?.claim;
		this.#pending = back?.kind === 'token' ? back.idToken : undefined;
		this.moment = this.#token ? 'checking' : 'unknown';
	}

	get shownNotice(): ClaimNotice | undefined {
		return this.online ? this.notice : 'offline';
	}

	get live(): boolean {
		return this.online && this.moment !== 'waiting';
	}

	/** The page opens: with no link there is nothing to check and the hand-off lifts onto the link MyPaisa does not
	 * know; else the link is checked (and back from Google, claimed). Resolves when the page has its outcome. */
	async open(online: boolean): Promise<void> {
		this.online = online;
		const shade = this.#parts.shade();
		if (this.#pending) shade.accepted();
		if (!this.#token) {
			await shade.release();
			return;
		}
		await this.peek();
	}

	/** The connection is back: a link whose check could not be made is checked again. */
	async connected(): Promise<void> {
		this.online = true;
		if (this.moment === 'checking' && this.notice) await this.peek();
	}

	/** Back from Google's page by the browser's Back button, with the page restored as it was left: busy no more. */
	restored(persisted: boolean): void {
		if (!persisted || this.#leftFrom === undefined) return;
		this.#putBack(this.#leftFrom);
		void this.#parts.shade().release();
	}

	#putBack(to: ClaimMoment): void {
		this.moment = to;
		this.going = false;
		this.#leftFrom = undefined;
	}

	async #settle(outcome: ReturnType<typeof claimOutcome>, error: unknown): Promise<void> {
		if (outcome === 'offline' || outcome === 'noanswer' || outcome === 'refused') {
			this.notice = outcome;
		} else {
			this.notice = undefined;
			this.refusal = error instanceof ApiError ? error : undefined;
			this.moment = outcome;
			await this.#parts.tick();
		}
		// back from Google, the hand-off stops and the curtain fades onto what the page now says (1c); the focus goes to
		// its message once the page under it can take it
		await liftOnto(this.#parts.shade(), () => {
			if (takesFocus(this.moment)) this.#parts.focus();
		});
	}

	/** Who the link is for (§3.2 step 4), then Google's button for them; back from Google, the claim at once. */
	async peek(): Promise<void> {
		const token = this.#token;
		if (!token) return;
		this.notice = undefined;
		try {
			const answer = await peekClaim(this.#parts.session.api, token);
			this.link = {
				name: answer.memberName,
				hint: answer.loginHint,
				expiresAt: answer.expiresAt,
				...(answer.ownerName ? { owner: answer.ownerName } : {})
			};
			await this.#readConfig();
			this.moment = 'open';
			const idToken = this.#pending;
			this.#pending = undefined;
			if (idToken) await this.#claim(idToken);
			else await this.#parts.shade().release();
		} catch (error) {
			await this.#settle(claimOutcome(error), error);
		}
	}

	/** The ways this environment offers: Google's client, and whether a passkey can be offered once the claim is done. */
	async #readConfig(): Promise<AuthConfig | undefined> {
		try {
			this.#config = await authConfig(this.#parts.session.api);
			this.#passkeyOn = this.#config.providers.includes('passkey') && this.#parts.passkeys.supported();
			return this.#config;
		} catch {
			this.notice = 'noanswer';
			return undefined;
		}
	}

	/** Continue with Google (§3.2 step 5): busy while the api's nonce of purpose claim is fetched, then Google's sign-in
	 * page with the address the owner named as its hint. The link's token stays in this tab for the return. A nonce, or
	 * Google's client, that cannot be had says MyPaisa did not answer, and the page stays as it was; a browser that does
	 * not leave gets the page back as it was (F2). */
	async pressGoogle(): Promise<void> {
		const token = this.#token;
		const link = this.link;
		if (!token || !link || !this.live) return;
		const before = this.moment;
		this.moment = 'waiting';
		this.going = true;
		this.notice = undefined;
		const { session } = this.#parts;
		const gone = await handToGoogle(
			this.#parts.shade(),
			async () => {
				const c = this.#config ?? (await this.#readConfig());
				if (!c) throw new Error('MyPaisa’s ways in could not be read');
				await this.#parts.toGoogle({
					purpose: 'claim',
					clientId: c.googleClientId,
					nonce: () => googleNonce(session.api, 'claim'),
					back: session.here(),
					claim: token,
					loginHint: link.hint
				});
			},
			() => {
				this.moment = before;
				this.going = false;
				this.notice = 'noanswer';
			},
			() => {
				this.#putBack(before);
			}
		);
		if (gone) this.#leftFrom = before;
	}

	/** Google's token with the link's (§3.2 steps 5 to 9): linked and signed in, or the drawn refusal. Offline between
	 * the link's check and the claim, Google's token is dropped and the hand-off lifts onto the page, which says so and
	 * keeps Continue with Google for when the connection is back (F1). */
	async #claim(idToken: string): Promise<void> {
		const token = this.#token;
		const shade = this.#parts.shade();
		if (!token || !this.live) {
			await shade.release();
			return;
		}
		const before = this.moment;
		this.moment = 'waiting';
		this.notice = undefined;
		try {
			this.#me = await signInWithGoogle(this.#parts.session.api, idToken, token);
		} catch (error) {
			this.moment = before;
			if (isCancel(error)) await shade.release();
			else await this.#settle(claimOutcome(error), error);
			return;
		}
		const { session } = this.#parts;
		session.signedIn();
		if (this.#passkeyOn && session.offerDue()) {
			session.markOffered();
			this.moment = 'offer';
			await this.#parts.tick();
			await shade.release();
			return;
		}
		await this.onward();
	}

	async add(): Promise<void> {
		this.adding = true;
		try {
			await addPasskey(this.#parts.session.api, this.#parts.passkeys);
		} catch (error) {
			if (isCancel(error)) {
				this.adding = false;
				return;
			}
		}
		this.adding = false;
		await this.onward();
	}

	async onward(): Promise<void> {
		const first = this.#me?.name.trim().split(/\s+/)[0] ?? '';
		await this.#parts.shade().arrive(first ? `Welcome, ${first}` : 'Welcome');
		await this.#parts.home();
	}
}
