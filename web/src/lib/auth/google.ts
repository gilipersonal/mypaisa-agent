/** Google's own button (MA-185, picked 1b; docs/backend/auth-design.md §3.1 and §8.4), from Google Identity Services,
 * loaded only on /sign-in and /claim from `https://accounts.google.com/gsi/client` (the CSP lets in that script and
 * Google's sign-in frames, and nothing else of Google's). It is initialised with a nonce from the api, never auto-select,
 * Google's popup with FedCM for the button, and on a claim the address the owner named as `login_hint`. A nonce is
 * single use and the api keeps it 10 minutes, so it is fetched again 8 minutes on, and after every answer from Google,
 * and the button drawn again with it before the member taps. */

/** What Google's script answers with: the ID token, for the api to check. */
interface CredentialResponse {
	credential: string;
}

export interface GoogleInit {
	client_id: string;
	nonce: string;
	callback: (response: CredentialResponse) => void;
	auto_select: false;
	ux_mode: 'popup';
	use_fedcm_for_button: true;
	login_hint?: string;
}

export interface GoogleButtonLook {
	type: 'standard';
	theme: 'outline' | 'filled_black';
	size: 'large';
	text: 'signin_with' | 'continue_with';
	shape: 'rectangular';
	logo_alignment: 'center';
	width: number;
}

/** The part of `google.accounts.id` the door uses. */
export interface GoogleIdentity {
	initialize(init: GoogleInit): void;
	renderButton(parent: HTMLElement, look: GoogleButtonLook): void;
}

export const GIS_SRC = 'https://accounts.google.com/gsi/client';
/** How long a nonce is used for: the api keeps it 10 minutes (§3.1 step 3). */
export const RENONCE_MS = 8 * 60_000;
/** The widths Google draws its button at. */
const MIN_WIDTH = 200;
const MAX_WIDTH = 400;

interface WithGoogle {
	google?: { accounts?: { id?: GoogleIdentity } };
}

function identityOf(scope: unknown): GoogleIdentity | undefined {
	return (scope as WithGoogle | undefined)?.google?.accounts?.id;
}

let loading: Promise<GoogleIdentity> | undefined;

/** Loads Google's script once a page, and resolves with `google.accounts.id`. A script that does not load (offline, or
 * blocked) rejects, and the next call tries again. */
export function loadGoogle(doc: Document = document, scope: unknown = globalThis): Promise<GoogleIdentity> {
	const ready = identityOf(scope);
	if (ready) return Promise.resolve(ready);
	loading ??= new Promise<GoogleIdentity>((done, fail) => {
		const script = doc.createElement('script');
		script.src = GIS_SRC;
		script.async = true;
		script.addEventListener('load', () => {
			const id = identityOf(scope);
			if (id) done(id);
			else fail(new Error('Google’s sign-in script loaded without google.accounts.id'));
		});
		script.addEventListener('error', () => {
			fail(new Error('Google’s sign-in script could not be loaded'));
		});
		doc.head.append(script);
	});
	const once = loading;
	once.catch(() => {
		if (loading === once) loading = undefined;
	});
	return once;
}

/** Forgets the script's promise (tests). */
export function forgetGoogle(): void {
	loading = undefined;
}

/** Google's button follows the page's theme: outlined in light, filled black in dark (§8.4). */
export function googleTheme(root: Pick<HTMLElement, 'classList'>, systemDark: boolean): GoogleButtonLook['theme'] {
	const dark = root.classList.contains('t-dark') || (!root.classList.contains('t-light') && systemDark);
	return dark ? 'filled_black' : 'outline';
}

/** The width of the door's slot, as Google can draw it. */
export function googleWidth(slot: number): number {
	return Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, slot)));
}

export interface GoogleButtonOptions {
	slot: HTMLElement;
	clientId: string;
	/** A fresh nonce from the api, of the right purpose. */
	nonce: () => Promise<string>;
	/** Google's ID token, once the member has chosen their account in Google's window. */
	onToken: (idToken: string) => void;
	/** A nonce or the script could not be had: the page says MyPaisa did not answer. */
	onFailure: (error: unknown) => void;
	text: GoogleButtonLook['text'];
	theme: GoogleButtonLook['theme'];
	loginHint?: string | undefined;
}

export interface GoogleClock {
	setTimeout(fn: () => void, ms: number): unknown;
	clearTimeout(id: unknown): void;
}

const realClock: GoogleClock = {
	setTimeout: (fn, ms) => setTimeout(fn, ms),
	clearTimeout: (id) => {
		clearTimeout(id as ReturnType<typeof setTimeout>);
	}
};

/** Google's button in the slot, kept on a live nonce until `stop()`. Each draw initialises Google with a fresh nonce,
 * renders the button into the slot at its width, and sets the next draw 8 minutes on; Google's answer starts a fresh
 * draw at once, as its nonce is spent. A cancelled window calls nothing, and the page stays as it was. */
export class GoogleButton {
	#stopped = false;
	#timer: unknown;
	#drawing: Promise<void> = Promise.resolve();

	constructor(
		private readonly google: GoogleIdentity,
		private readonly options: GoogleButtonOptions,
		private readonly clock: GoogleClock = realClock
	) {}

	/** Draws the button now; resolves once it is drawn, or once the draw failed and was reported. */
	start(): Promise<void> {
		return this.#draw();
	}

	/** Read afresh after every wait: `stop()` may have come in the meantime. */
	#live(): boolean {
		return !this.#stopped;
	}

	#draw(): Promise<void> {
		this.#drawing = this.#drawing.then(async () => {
			if (!this.#live()) return;
			this.clock.clearTimeout(this.#timer);
			let nonce: string;
			try {
				nonce = await this.options.nonce();
			} catch (error) {
				if (this.#live()) this.options.onFailure(error);
				return;
			}
			if (!this.#live()) return;
			const o = this.options;
			this.google.initialize({
				client_id: o.clientId,
				nonce,
				callback: (response) => {
					if (this.#stopped) return;
					o.onToken(response.credential);
					void this.#draw();
				},
				auto_select: false,
				ux_mode: 'popup',
				use_fedcm_for_button: true,
				...(o.loginHint ? { login_hint: o.loginHint } : {})
			});
			this.google.renderButton(o.slot, {
				type: 'standard',
				theme: o.theme,
				size: 'large',
				text: o.text,
				shape: 'rectangular',
				logo_alignment: 'center',
				width: googleWidth(o.slot.clientWidth)
			});
			this.#timer = this.clock.setTimeout(() => void this.#draw(), RENONCE_MS);
		});
		return this.#drawing;
	}

	/** Stops drawing and clears the next draw: the page is leaving, or the member is signed in. */
	stop(): void {
		this.#stopped = true;
		this.clock.clearTimeout(this.#timer);
	}
}
