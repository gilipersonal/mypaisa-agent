/** The sign-in page's moments and what moves them (MA-185, MA-426, MA-435 1c), kept apart from its markup so a test can
 * bring the page back from Google to each outcome and render it as it ends (lesson 47; SignInPage.svelte draws it).
 * Each moment comes from the api's answer (./door.ts); a cancel at Google's page or a cancelled passkey sheet leaves the
 * page as it was. Back from Google the hand-off stays down while Google's token is checked, says that Google has said
 * yes once the token is taken (F3), and is released onto every outcome that stays on this page: a refusal, a cancel, a
 * return that did not hold, a paused member, offline, no answer, the passkey offer (./handoff.ts). */
import { authConfig, googleNonce, signInWithGoogle, type AuthConfig, type MemberOut } from '#lib/auth/client.ts';
import type { GoogleGo, GoogleReturn } from '#lib/auth/google.ts';
import { addPasskey, isCancel, signInWithPasskey, type PasskeyBrowser } from '#lib/auth/passkey.ts';
import type { AppSession, Way } from '#lib/auth/session.ts';
import { momentOfOut, momentOfRefusal, momentOfReturn, takesFocus, waysLive, type Moment } from './door.ts';
import { CHECKING_BUSY, GOING_BUSY, handToGoogle, liftOnto, type DoorShade } from './handoff.ts';

/** What the sign-in and claim pages are made of: the browser's parts, which a test passes its own of. */
export interface DoorParts {
	session: AppSession;
	/** What Google's return handed this page, taken once as it opens (#lib/auth/google.ts). */
	returned: GoogleReturn | undefined;
	shade: () => DoorShade;
	passkeys: PasskeyBrowser;
	toGoogle: (go: GoogleGo) => Promise<void>;
	tick: () => Promise<void>;
	/** Takes the focus to the page's message, so a screen reader reads it first. */
	focus: () => void;
}

export interface SignInParts extends DoorParts {
	/** Goes on to the page a sign-in returns to: the app's own path (session.ts, `appPath`). */
	goto: (path: string) => Promise<unknown>;
}

export class SignInFlow {
	moment = $state<Moment>('ready');
	busy = $state<Way | undefined>();
	/** What the pressed way says while it is busy: going to Google, checking Google's answer, or signing in. */
	busyWords = $state('Signing in…');
	/** The way whose sign-in MyPaisa did not answer. */
	failedWay = $state<Way | undefined>();
	signedInWith = $state<Way>('google');
	online = $state(true);
	/** Signing in could not be set up (the api's config or a nonce): no answer, before any way. */
	trouble = $state(false);
	googleOn = $state(true);
	passkeyOn = $state(false);
	adding = $state(false);
	/** A sign-out the api never heard (MA-432 a2): said under the ways in, in place of the usual foot. */
	readonly unreached: boolean;
	readonly #parts: SignInParts;
	/** Google's ID token, back from its page: the page opened busy with it. */
	readonly #idToken: string | undefined;
	#me: MemberOut | undefined;
	#config: AuthConfig | undefined;
	#setup: Promise<void> = Promise.resolve();
	/** The moment the page left for Google's page from, to come back to if the browser restores it as it was. */
	#leftFrom: Moment | undefined;

	constructor(parts: SignInParts) {
		this.#parts = parts;
		// The page opens on why the app sent it here: nothing, a session that ended (b1), a paused member, or no answer;
		// or, back from Google, signing in with its token, or the refusal.
		const notice = parts.session.takeNotice();
		this.unreached = notice === 'unreached';
		this.moment = momentOfReturn(momentOfOut(notice), parts.returned);
		const r = parts.returned;
		this.#idToken = this.moment === 'waiting' && r?.kind === 'token' ? r.idToken : undefined;
		if (this.#idToken) {
			this.busy = 'google';
			this.busyWords = CHECKING_BUSY;
		}
	}

	/** With no connection the page says so, unless it is already further on. */
	get shown(): Moment {
		const m = this.moment;
		return !this.online && (m === 'ready' || m === 'noanswer' || m === 'refused') ? 'offline' : m;
	}

	/** The page a sign-in goes back to (b1), if one is kept. */
	get returnTo(): string | undefined {
		return this.#parts.session.returnTo();
	}

	/** The page opens: back from Google with its token, the curtain says Google has said yes and the token goes to the
	 * api; with nothing to check (a cancel, a return that did not hold, a paused member) the hand-off the cover painted
	 * lifts onto this page as it opened. Resolves when the page has its outcome. */
	async open(online: boolean): Promise<void> {
		this.online = online;
		const shade = this.#parts.shade();
		const token = this.#idToken;
		if (token) shade.accepted();
		const lifted = token
			? Promise.resolve()
			: liftOnto(shade, () => {
					this.#focus();
				});
		if (this.moment === 'paused') {
			await lifted;
			return;
		}
		this.#setup = this.#start();
		await Promise.all([lifted, token ? this.#setup.then(() => this.#withGoogle(token)) : this.#setup]);
	}

	/** Back from Google's page by the browser's Back button, with the page restored as it was left: busy no more. */
	restored(persisted: boolean): void {
		if (!persisted || this.#leftFrom === undefined) return;
		this.#putBack(this.#leftFrom);
		void this.#parts.shade().release();
	}

	/** The ways this environment offers (§3.1 step 1). */
	async #start(): Promise<void> {
		this.passkeyOn = this.#parts.passkeys.supported();
		await this.#readConfig();
	}

	async #readConfig(): Promise<AuthConfig | undefined> {
		try {
			this.#config = await authConfig(this.#parts.session.api);
			this.googleOn = this.#config.providers.includes('google');
			this.passkeyOn = this.#parts.passkeys.supported() && this.#config.providers.includes('passkey');
			return this.#config;
		} catch {
			this.trouble = true;
			return undefined;
		}
	}

	/** Google's button (§3.1 steps 2 and 3): the hand-off comes over at once (1c) while the api's nonce is fetched, then
	 * Google's sign-in page. A nonce, or the ways themselves, that cannot be had says MyPaisa did not answer, and the
	 * curtain lifts onto the page as it was; a browser that does not leave gets the page back as it was (F2). */
	async pressGoogle(): Promise<void> {
		if (!waysLive(this.shown) || this.busy) return;
		const before = this.moment;
		this.busy = 'google';
		this.busyWords = GOING_BUSY;
		this.moment = 'waiting';
		this.trouble = false;
		const { session } = this.#parts;
		const going = await handToGoogle(
			this.#parts.shade(),
			async () => {
				await this.#setup;
				const c = this.#config ?? (await this.#readConfig());
				if (!c) throw new Error('MyPaisa’s ways in could not be read');
				await this.#parts.toGoogle({
					purpose: 'google_sign_in',
					clientId: c.googleClientId,
					nonce: () => googleNonce(session.api, 'google_sign_in'),
					back: session.here()
				});
			},
			() => {
				this.busy = undefined;
				this.moment = before;
				this.trouble = true;
			},
			() => {
				this.#putBack(before);
			}
		);
		if (going) this.#leftFrom = before;
	}

	#putBack(to: Moment): void {
		this.moment = to;
		this.busy = undefined;
		this.#leftFrom = undefined;
	}

	async #refused(error: unknown, way: Way, before: Moment): Promise<void> {
		this.busy = undefined;
		this.failedWay = way;
		this.moment = isCancel(error) ? before : momentOfRefusal(error, way);
		await this.#parts.tick();
		// back from Google, the hand-off stops and the curtain fades onto the refusal, both ways live (1c); the focus goes
		// to its message once the page under it can take it
		await liftOnto(this.#parts.shade(), () => {
			this.#focus();
		});
	}

	#focus(): void {
		if (takesFocus(this.moment)) this.#parts.focus();
	}

	/** Google's ID token, back from its page, to the api (§3.1 step 4); the page opened busy with it. */
	async #withGoogle(token: string): Promise<void> {
		try {
			await this.#signedIn('google', await signInWithGoogle(this.#parts.session.api, token));
		} catch (error) {
			await this.#refused(error, 'google', 'ready');
		}
	}

	async withPasskey(): Promise<void> {
		if (!waysLive(this.shown) || this.busy) return;
		const before = this.moment;
		this.busy = 'passkey';
		this.busyWords = 'Signing in…';
		this.moment = 'waiting';
		try {
			await this.#signedIn('passkey', await signInWithPasskey(this.#parts.session.api, this.#parts.passkeys));
		} catch (error) {
			await this.#refused(error, 'passkey', before);
		}
	}

	/** Signed in: the offer, once per browser after Google (and only where a passkey can be made), else on. */
	async #signedIn(way: Way, member: MemberOut): Promise<void> {
		const { session } = this.#parts;
		this.#me = member;
		session.signedIn();
		this.busy = undefined;
		this.trouble = false;
		if (way !== 'passkey' && this.passkeyOn && session.offerDue()) {
			session.markOffered();
			this.signedInWith = way;
			this.moment = 'passkey';
			await this.#parts.tick();
			// back from Google, the offer is this page's: the hand-off lifts onto it
			await this.#parts.shade().release();
			return;
		}
		await this.onward();
	}

	async add(): Promise<void> {
		this.adding = true;
		try {
			await addPasskey(this.#parts.session.api, this.#parts.passkeys);
		} catch (error) {
			// A cancelled sheet keeps the offer; anything else goes on, as the offer can be taken up later from You.
			if (isCancel(error)) {
				this.adding = false;
				return;
			}
		}
		this.adding = false;
		await this.onward();
	}

	/** The curtain comes over the sign-in page, the mark travels into its ring, and once the page's figures are in the
	 * ring closes with a welcome and the curtain lifts (MA-390 1c, t7; MA-432 a3): the layout lifts it. The page is the
	 * one the member was on (b1), else Home. */
	async onward(): Promise<void> {
		const first = this.#me?.name.trim().split(/\s+/)[0] ?? '';
		await this.#parts.shade().arrive(first ? `Welcome back, ${first}` : 'Welcome back');
		await this.#parts.goto(this.#parts.session.takeReturn());
	}
}
