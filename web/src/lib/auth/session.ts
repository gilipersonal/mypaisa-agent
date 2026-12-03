/** The stubbed sign-in (MA-185, option 1b "The navy door", picked by the owner on 25 Nov 2026): who is signed in on this
 * browser, kept in its storage, with no network and no real sign-in. MA-109, MA-143 and MA-73 put the real one behind
 * the same calls. Storage may be blocked: the session then lasts as long as the page, and nothing throws. */
import { Outbox, type KeyValue } from '#lib/chat/outbox.ts';
import household from '#lib/stub/household-v5.json' with { type: 'json' };
import { CorrectionOutbox } from '#lib/wealth/correct-outbox.ts';

/** How a member signs in: Apple's or Google's account, or a passkey added after the first of those (§4.5). */
export type Way = 'apple' | 'google' | 'passkey';

export interface SignedIn {
	member: string;
	way: Way;
	/** When, as an ISO time. */
	at: string;
}

const SESSION = 'mp.session';
/** The passkey offer is made once per browser, straight after the first Apple or Google sign-in there; Not now is
 * remembered (decision.md, default 2). */
const OFFERED = 'mp.passkey.offered';

const WAYS: readonly Way[] = ['apple', 'google', 'passkey'];

/** Who signs in when no member is named: the stub household's admin (MA-380: household-v5's), read from the figure set
 * itself so no name is written here, and so the e2e suite, which loads this file outside Vite, signs in the same way. */
export const DEFAULT_MEMBER: string = (household.members.find((m) => m.admin) ?? household.members[0])?.id ?? '';

function parse(raw: string | null | undefined): SignedIn | undefined {
	if (!raw) return undefined;
	try {
		const v = JSON.parse(raw) as unknown;
		if (typeof v !== 'object' || v === null) return undefined;
		const s = v as Record<string, unknown>;
		const way = WAYS.find((w) => w === s.way);
		if (typeof s.member !== 'string' || !s.member || !way || typeof s.at !== 'string') return undefined;
		return { member: s.member, way, at: s.at };
	} catch {
		return undefined;
	}
}

export class StubSession {
	/** What the page holds when storage is blocked, or as well as it: read when storage has nothing. */
	private readonly memory = new Map<string, string>();
	/** A dev switch in the address (`?as=mashu`, `?stub=empty`, ...) counts as signed in for the life of this page. */
	private passed = false;

	constructor(private readonly store?: KeyValue) {}

	private read(key: string): string | null {
		try {
			const v = this.store?.getItem(key);
			if (v !== null && v !== undefined) return v;
		} catch {
			// blocked: the page's own copy below
		}
		return this.memory.get(key) ?? null;
	}

	private write(key: string, value: string | undefined): void {
		if (value === undefined) this.memory.delete(key);
		else this.memory.set(key, value);
		try {
			if (value === undefined) this.store?.removeItem(key);
			else this.store?.setItem(key, value);
		} catch {
			// blocked: the session lasts as long as the page
		}
	}

	/** Who is signed in on this browser, if anyone. */
	current(): SignedIn | undefined {
		return parse(this.read(SESSION));
	}

	/** Signed in, or let in for this page by a dev switch. */
	get signedIn(): boolean {
		return this.passed || this.current() !== undefined;
	}

	/** Lets this page in without a session: the dev switches keep working with nothing stored. */
	passForPage(): void {
		this.passed = true;
	}

	/** Signs in, and says whether to make the passkey offer: only after Apple or Google, and only the first time on this
	 * browser. Making the offer is remembered at once, so a reload or a second sign-in never makes it again. With no
	 * member named, the stub household's admin signs in (MA-380: household-v5's, `akash`). */
	signIn(way: Way, member: string = DEFAULT_MEMBER, now: Date = new Date()): { offer: boolean } {
		this.write(SESSION, JSON.stringify({ member, way, at: now.toISOString() } satisfies SignedIn));
		const offer = way !== 'passkey' && !this.offered();
		if (offer) this.markOffered();
		return { offer };
	}

	/** The offer was made on this browser (Add a passkey, or Not now). */
	offered(): boolean {
		return this.read(OFFERED) === '1';
	}

	markOffered(): void {
		this.write(OFFERED, '1');
	}

	/** Signs out: the session and the page's pass go; the offer stays made, as it is per browser, not per sign-in. What
	 * the member queued offline and did not send goes with them (S1): their waiting corrections, and the chat's outbox,
	 * whose messages the next session would otherwise send in its own name. */
	signOut(): void {
		const member = this.current()?.member;
		this.passed = false;
		this.write(SESSION, undefined);
		if (member) new CorrectionOutbox(this.store).discard(member);
		new Outbox(this.store).clear();
	}
}

/** This browser's storage, or nothing when it is blocked. */
export function browserStorage(): KeyValue | undefined {
	try {
		return window.localStorage;
	} catch {
		return undefined; // blocked: the session lives only as long as the page
	}
}

let shared: StubSession | undefined;

/** The browser's one session, made the first time it is asked for. */
export function browserSession(): StubSession {
	shared ??= new StubSession(browserStorage());
	return shared;
}

/** The line at the sidebar's foot (MA-185, the owner, 25 Nov 2026: Sign out lives there from 1024 px): who is signed in,
 * by their name and their role in the household, beside Sign out. */
export function signedInLine(member: { name: string; role: string } | undefined): { name: string; role: string } {
	if (!member) return { name: 'Signed in', role: '' };
	const role = member.role.trim();
	return { name: member.name, role: role.charAt(0).toUpperCase() + role.slice(1) };
}
