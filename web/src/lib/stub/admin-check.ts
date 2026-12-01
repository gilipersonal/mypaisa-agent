/** The second check, stubbed (MA-76, ARCHITECTURE §4.5). The api's half: a one-time challenge made for one action,
 * and the check of the sign-in that answers it (the member's own account, under five minutes old, made for this
 * change, used once). The browser's half: Apple's or Google's window, or the passkey sheet, simulated, never a real
 * provider call. `?check=` in the address scripts the next sign-in, to reach each refusal on stub data. */
import {
	AdminRefused,
	CheckStopped,
	actionKey,
	type AdminAction,
	type Assertion,
	type Challenge,
	type SignInAgain,
	type WayIn
} from '#lib/api/admin.ts';
import { addMinutes, clockMs, hhmm } from './admin-figures.ts';

/** How long a sign-in counts: under five minutes old when it reaches the api. */
export const FRESH_MS = 5 * 60_000;

export class StubCheck {
	#open = new Map<string, Challenge>();
	#used = new Set<string>();
	#n = 0;

	/** A challenge made for this one action. */
	issue(action: AdminAction, now: string): Challenge {
		this.#n += 1;
		const challenge: Challenge = { nonce: `n${String(this.#n)}-${now}`, for: actionKey(action), at: now };
		this.#open.set(challenge.nonce, challenge);
		return challenge;
	}

	/** Takes the sign-in only if it is one of `accounts`, under five minutes old at `now`, and answers a challenge made
	 * for exactly this action that has not been used. A sign-in is used once, refused or not. */
	verify(action: AdminAction, assertion: Assertion, accounts: readonly string[], now: string): void {
		if (this.#used.has(assertion.nonce)) {
			throw new AdminRefused('used', 'That sign-in was used already. Nothing has changed. Sign in again.');
		}
		const challenge = this.#open.get(assertion.nonce);
		this.#open.delete(assertion.nonce);
		this.#used.add(assertion.nonce);
		if (challenge?.for !== actionKey(action)) {
			throw new AdminRefused(
				'not-this-change',
				'That sign-in was made for another change. Nothing has changed. Sign in again.'
			);
		}
		if (!accounts.includes(assertion.account)) {
			throw new AdminRefused('another-account', 'That sign-in was another account. Nothing has changed.');
		}
		if (clockMs(now) - clockMs(assertion.at) >= FRESH_MS) {
			throw new AdminRefused(
				'stale',
				'That sign-in was over 5 minutes old when it arrived. Nothing has changed.',
				hhmm(assertion.at)
			);
		}
	}
}

/** What the next sign-in does, from `?check=` in the address: it passes, Apple's (or Google's) window is closed, it is
 * another account, it is over five minutes old by the time it arrives, the browser holds no passkey, or the session
 * ends while the dialog is open. */
export type CheckScript = 'pass' | 'cancelled' | 'other' | 'stale' | 'no-passkey' | 'signed-out';

const SCRIPTS: readonly CheckScript[] = ['pass', 'cancelled', 'other', 'stale', 'no-passkey', 'signed-out'];

export function checkScriptOf(search: string): CheckScript {
	const v = new URLSearchParams(search).get('check');
	return SCRIPTS.find((s) => s === v) ?? 'pass';
}

/** Apple's and Google's windows and the browser's passkey sheet, simulated for the stub: each answers after `delayMs`
 * with a sign-in carrying the challenge's nonce, as the member whose accounts are given. */
export class StubSignIn implements SignInAgain {
	constructor(
		private readonly accounts: () => Partial<Record<WayIn, string>>,
		private readonly now: () => string,
		private readonly script: CheckScript = 'pass',
		private readonly delayMs = 1200
	) {}

	signIn(way: WayIn, challenge: Challenge): Promise<Assertion> {
		return new Promise<Assertion>((resolve, reject) => {
			setTimeout(() => {
				if (this.script === 'cancelled') {
					reject(new CheckStopped('closed', way));
					return;
				}
				if (this.script === 'signed-out') {
					reject(new CheckStopped('signed-out', way));
					return;
				}
				if (this.script === 'no-passkey' && way === 'passkey') {
					reject(new CheckStopped('no-passkey', way));
					return;
				}
				const now = this.now();
				resolve({
					way,
					account: this.script === 'other' ? `${way}:someone-else` : (this.accounts()[way] ?? `${way}:unlinked`),
					nonce: challenge.nonce,
					at: this.script === 'stale' ? addMinutes(now, -6) : now
				});
			}, this.delayMs);
		});
	}
}
