/** The session in the app (MA-185, MA-75; docs/backend/auth-design.md §8.2). It is the api's own, in a cookie the api
 * sets HttpOnly, so no script here reads or holds it. Who is signed in is TanStack Query's members query
 * (`GET /v1/members`, MA-412): an answer means signed in, a 401 means signed out, and there is no refresh. This browser
 * keeps two preferences beside it, never a session: the passkey offer, made once (§3.1 step 11), and, for this tab only,
 * the page to go back to after signing in again (b1, the owner, 14 Dec 2026). A session that ends while the app is open, or
 * a member the owner paused, takes the app to the door at once, with what this browser kept for them forgotten first:
 * the query cache, their waiting corrections, the chat's outbox and what the search looked at lately (§8.2, S1; MA-502). */
import type { QueryClient } from '@tanstack/query-core';
import { ApiError, createApiClient, type ApiClient } from '#lib/api/client.ts';
import { memberKeys, membersQuery } from '#lib/api/queries.ts';
import { ApiWealthSource, type Members } from '#lib/api/wealth-api.ts';
import { Outbox, type KeyValue } from '#lib/chat/outbox.ts';
import { dropLate } from '#lib/components/search/late.ts';
import { createQueryClient } from '#lib/query/client.ts';
import { CorrectionOutbox } from '#lib/wealth/correct-outbox.ts';
import { HOME, SIGN_IN, isDoor } from './guard.ts';

/** How a member signs in: Google's account or a passkey added after it; Apple's comes back with MA-419 (§4.5, OQ-4). */
export type Way = 'apple' | 'google' | 'passkey';

/** Why the app is at the door: no session (`none`), a session that ended (`ended`, b1), a member the owner paused
 * (`paused`), or an api that did not answer (`noanswer`). */
export type Out = 'none' | 'ended' | 'paused' | 'noanswer';

/** What the sign-in page is told as it opens: why the app is at the door, or a sign-out the api never heard
 * (`unreached`, MA-432 a2). */
export type DoorNotice = Out | 'unreached';

export type Check = { kind: 'in'; members: Members } | { kind: 'out'; why: Out };

/** What the members query's refusal says about the session (§3.5, §3.8). */
export function outOf(error: unknown): Out {
	if (error instanceof ApiError) {
		if (error.status === 401) return error.code === 'session_ended' ? 'ended' : 'none';
		if (error.status === 403 && error.code === 'paused') return 'paused';
	}
	return 'noanswer';
}

/** The passkey offer was made on this browser (Add a passkey, or Not now): once per browser, not per sign-in. */
export const OFFERED = 'mp.passkey.offered';
/** The page to go back to after signing in, for this tab only. */
export const RETURN = 'mp.door.return';

/** A page of the app this session may go back to: a path of this origin, never a door, never another host. */
export function appPath(path: string | null | undefined): string | undefined {
	if (!path?.startsWith('/') || path.startsWith('//') || path.includes('\\')) return undefined;
	const pathname = path.split(/[?#]/)[0] ?? '';
	return isDoor(pathname) ? undefined : path;
}

/** Storage that may be blocked: what it holds, or the page's own copy when it is. Nothing throws. */
class Kept {
	private readonly memory = new Map<string, string>();

	constructor(private readonly store: KeyValue | undefined) {}

	get(key: string): string | undefined {
		try {
			const v = this.store?.getItem(key);
			if (v !== null && v !== undefined) return v;
		} catch {
			// blocked: the page's own copy below
		}
		return this.memory.get(key);
	}

	set(key: string, value: string | undefined): void {
		if (value === undefined) this.memory.delete(key);
		else this.memory.set(key, value);
		try {
			if (value === undefined) this.store?.removeItem(key);
			else this.store?.setItem(key, value);
		} catch {
			// blocked: it lasts as long as the page
		}
	}
}

export interface SessionParts {
	queries?: QueryClient;
	/** The api's base: empty, as the api is same-origin (auth-design §1.3); a test names a host. */
	baseUrl?: string;
	fetch?: typeof fetch;
	/** This browser's storage: the passkey offer, the waiting corrections, the chat's outbox. */
	store?: KeyValue | undefined;
	/** This tab's storage: the page to go back to. */
	tab?: KeyValue | undefined;
	/** The address the app is at: its path and query. */
	here?: () => string;
	/** The app's own navigation, which the layout sets once the router is up. */
	go?: (path: string) => unknown;
}

export class AppSession {
	readonly queries: QueryClient;
	readonly api: ApiClient;
	readonly store: KeyValue | undefined;
	go: (path: string) => unknown;
	readonly here: () => string;
	readonly #browser: Kept;
	readonly #tab: Kept;
	#notice: DoorNotice | undefined;
	#checking = 0;
	#leaving = false;
	/** A refusal came while a check was reading: what this browser kept is forgotten once the check has its answer. */
	#owed = false;
	#owedMember: string | undefined;

	constructor(parts: SessionParts = {}) {
		this.queries = parts.queries ?? createQueryClient();
		this.api = createApiClient(parts.baseUrl ?? '', parts.fetch, (refusal) => {
			this.refused(refusal);
		});
		this.store = parts.store;
		this.#browser = new Kept(parts.store);
		this.#tab = new Kept(parts.tab);
		this.here = parts.here ?? (() => `${location.pathname}${location.search}`);
		this.go =
			parts.go ??
			((path) => {
				location.assign(path);
			});
	}

	/** Who is signed in: the members query's answer, from the cache when it holds one (read again behind it when it is
	 * stale), else from the api. Anything but an answer is the door, with why. */
	async check(): Promise<Check> {
		const read = membersQuery(new ApiWealthSource(this.api));
		const held = this.queries.getQueryData<Members>(read.queryKey);
		if (held !== undefined) {
			// Read again behind it when it is stale (`query` asks the api only then): a session that has ended meets the api
			// client's watch, and anything else (offline, no answer) leaves the page as it is.
			this.queries.query(read).catch(() => undefined);
			return { kind: 'in', members: held };
		}
		this.#checking += 1;
		try {
			const members = await this.queries.query(read);
			return { kind: 'in', members };
		} catch (error) {
			return { kind: 'out', why: outOf(error) };
		} finally {
			this.#checking -= 1;
			if (this.#checking === 0 && this.#owed) {
				// the check has its answer: now what the refusal owed is forgotten, without cancelling the check's own read
				this.#owed = false;
				this.#forget(this.#owedMember);
				this.#owedMember = undefined;
			}
		}
	}

	/** The members answer this page holds, if any. */
	me(): Members | undefined {
		return this.queries.getQueryData<Members>(memberKeys.all);
	}

	/** A sign-in answered: whatever the cache held is another session's, so it goes, and the next check asks the api. What the
	 * search looked at lately goes with it: where a cookie ran out with no page open, nothing else was there to drop it. */
	signedIn(): void {
		this.queries.clear();
		dropLate(this.store);
	}

	/** Forgets what this browser kept for the member signed in: the query cache, their corrections waiting to be sent,
	 * the chat's outbox, whose messages the next session would otherwise send in its own name (S1), and the records the
	 * search looked at lately (MA-502). */
	forget(): void {
		this.#forget(this.me()?.me);
	}

	#forget(member: string | undefined): void {
		this.queries.clear();
		if (member) new CorrectionOutbox(this.store).discard(member);
		new Outbox(this.store).clear();
		dropLate(this.store);
	}

	/** Any call's 401 `session_ended` or 403 `paused` (the api client's watch, §8.2): forget, note why, keep the page
	 * for after the next sign-in (b1), and go to the door. While the guard is checking, the forgetting waits for the
	 * check's answer (clearing the cache now would cancel the very read that is refused), and the guard sends the page
	 * to the door itself. */
	refused(refusal: ApiError): void {
		this.#notice = refusal.code === 'paused' ? 'paused' : 'ended';
		if (this.#checking > 0) {
			this.#owed = true;
			this.#owedMember ??= this.me()?.me;
			return;
		}
		this.forget();
		if (this.#leaving) return;
		const here = this.here();
		if (isDoor(here.split(/[?#]/)[0] ?? '')) return;
		this.remember(here);
		this.#leaving = true;
		void Promise.resolve(this.go(SIGN_IN)).finally(() => {
			this.#leaving = false;
		});
	}

	/** Why the door is shown, for the sign-in page to say: a reason already noted is kept, as `none` says less. */
	note(why: DoorNotice): void {
		if (why !== 'none' || this.#notice === undefined) this.#notice = why;
	}

	/** Why the door is shown, once: the sign-in page reads it as it opens. */
	takeNotice(): DoorNotice | undefined {
		const why = this.#notice;
		this.#notice = undefined;
		return why;
	}

	/** Keeps the page to go back to after signing in, for this tab (b1: its address only). */
	remember(path: string): void {
		const p = appPath(path);
		if (p) this.#tab.set(RETURN, p);
	}

	/** The page a sign-in goes back to, without taking it. */
	returnTo(): string | undefined {
		return appPath(this.#tab.get(RETURN));
	}

	/** The page a sign-in goes to: the one kept, once, else Home. */
	takeReturn(): string {
		const p = this.returnTo();
		this.#tab.set(RETURN, undefined);
		return p ?? HOME;
	}

	/** Whether this browser still owes the passkey offer: once, after the first Google sign-in here (§3.1 step 11). */
	offerDue(): boolean {
		return this.#browser.get(OFFERED) !== '1';
	}

	markOffered(): void {
		this.#browser.set(OFFERED, '1');
	}
}

/** This browser's storage, or nothing when it is blocked. */
export function browserStorage(): KeyValue | undefined {
	try {
		return window.localStorage;
	} catch {
		return undefined;
	}
}

/** This tab's storage, or nothing when it is blocked. */
export function tabStorage(): KeyValue | undefined {
	try {
		return window.sessionStorage;
	} catch {
		return undefined;
	}
}

let shared: AppSession | undefined;

/** The app's one session, made the first time it is asked for, with the one QueryClient. */
export function appSession(): AppSession {
	shared ??= new AppSession({ store: browserStorage(), tab: tabStorage() });
	return shared;
}

/** The line at the sidebar's foot (MA-185, the owner, 25 Nov 2026: Sign out lives there from 1024 px): who is signed in,
 * by their name and their role in the household, beside Sign out. */
export function signedInLine(member: { name: string; role: string } | undefined): { name: string; role: string } {
	if (!member) return { name: 'Signed in', role: '' };
	const role = member.role.trim();
	return { name: member.name, role: role.charAt(0).toUpperCase() + role.slice(1) };
}
