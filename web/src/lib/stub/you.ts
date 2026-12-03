/** You on stub data (MA-32, picked 1a: Web v4 · Members and invites 1a, section 9; MA-77, MA-172 and MA-288's place),
 * the same page for every member: how they sign in, where they are signed in, what MyPaisa remembers, and leaving the
 * household (the owner's card instead says they can't leave and points to Members and devices). The figures are
 * `docs/design/figures/talk-v5.json`'s, with what the MA-32 round added after its last event: Meera Rao, the viewer
 * (the local stack's `viewer_guest`), who joined from the admin's invite on Sat 17 Oct with Google, on Chrome on an
 * Android phone. MA-380: You follows the signed-in member of the stub household (household-v5's `members`), each drawn
 * by their place in it. Addresses are masked as the figures mask them. Nothing here calls a provider: adding a sign-in, removing one and
 * the second check are stubbed, and MA-77, MA-172 and MA-102 put the api behind the same calls.
 *
 * Review switches, on `/you`: `?state=taken` refuses adding Apple or Google (an account already linked to someone
 * else), `?state=lastway` opens on removing the last way in refused (the other removed from another tab),
 * `?state=closed` refuses the leaving check (the provider's window closed), and `?state=newsignin` shows the new-device
 * message a sign-in added makes (drawn for Meera only). `?as=meera` opens You as the viewer, `?as=mashu` as a member. */
import { addDays } from '#lib/api/admin.ts';
import type { Way } from '#lib/auth/session.ts';
import { SURNAME, inOrder, maskedOf } from './admin-figures.ts';
import { dayLabel } from './dates.ts';
import { StubHousehold, ownerOf, type StubMember } from './household.ts';

export type YouRole = 'owner' | 'admin' | 'member' | 'viewer';
export type PlaceKind = 'laptop' | 'phone' | 'tablet' | 'fold';

/** One way in: Apple, Google or a passkey, linked or not. */
export interface WayRow {
	way: Way;
	added: boolean;
	/** The line under its name. */
	line: string;
	/** The line while it is the member's only way in. */
	alone?: string;
	/** Added just now: the New chip. */
	fresh?: boolean;
	/** Its Add leads the card (the board's coral button): the one way the member is shown to add next. */
	lead?: boolean;
}

/** A device or a browser signed in as the member; `here` is this browser. */
export interface Place {
	id: string;
	name: string;
	line: string;
	kind: PlaceKind;
	here?: boolean;
}

/** A note MyPaisa keeps (MA-288: only its place is drawn here). */
export interface Note {
	text: string;
	line: string;
}

/** The new-device message (§4.5), as a what-if after a sign-in is added. */
export interface NewSignIn {
	where: string;
	what: string;
	place: string;
}

export interface You {
	id: string;
	/** First name, as the sidebar's foot says it. */
	name: string;
	full: string;
	role: YouRole;
	household: string;
	/** Who owns the household: who to ask for a new invite after leaving. */
	owner: string;
	ways: WayRow[];
	places: Place[];
	notes: Note[];
	/** The owner's card in place of leaving. */
	owns?: string;
	/** What the browser's own window asks for while a passkey is added. */
	keyPrompt: string;
	newSignIn?: NewSignIn;
}

const NOT_ADDED_KEY = 'Not added. Sign in with your fingerprint, face or screen lock.';

/** Each member's You, by their place in the household (MA-380: its members are the set's, `h.members`, never a name
 * written here): the admin is the owner as MA-32's board draws them, the first member who is not one is the member the
 * board draws, and the second joined with Google on one phone. Meera, the viewer, stands beside them. Days the boards
 * drew as today and the days before it follow the household's own day; the household's first days keep theirs. */
export function youTable(members: readonly StubMember[], today: string): Record<string, You> {
	const ordered = inOrder(members);
	const [admin, ...others] = ordered;
	const owner = admin?.name ?? '';
	const ago = (n: number) => dayLabel(addDays(today, -n));
	const out: Record<string, You> = {};
	if (admin) {
		const masked = maskedOf(admin.id, 'icloud.com');
		out[admin.id] = {
			id: admin.id,
			name: admin.name,
			full: `${admin.name} ${SURNAME}`,
			role: 'owner',
			household: SURNAME,
			owner,
			ways: [
				{
					way: 'apple',
					added: true,
					line: `${masked} · your first way in, since Fri 4 Sep`,
					alone: `${masked} · your only way in`
				},
				{ way: 'google', added: true, line: 'Linked Mon 12 Oct', alone: 'Linked Mon 12 Oct · your only way in' },
				{ way: 'passkey', added: false, line: NOT_ADDED_KEY, lead: true }
			],
			places: [
				{
					id: `${admin.id}_chrome`,
					name: 'Chrome on a MacBook Air',
					line: 'This browser · signed in with Apple today at 09:30',
					kind: 'laptop',
					here: true
				},
				{ id: `${admin.id}_safari`, name: 'Safari on an iPhone', line: `${ago(1)} · with Apple`, kind: 'phone' },
				{
					id: `${admin.id}_iphone`,
					name: `${admin.name}’s iPhone`,
					line: 'The app · iPhone 17 Pro · today 09:37',
					kind: 'phone'
				},
				{
					id: `${admin.id}_ipad`,
					name: `${admin.name}’s iPad`,
					line: 'The app · iPad Air · today 07:20',
					kind: 'tablet'
				},
				{ id: `${admin.id}_fold`, name: `${admin.name}’s foldable`, line: `The app · ${ago(2)}`, kind: 'fold' }
			],
			notes: [
				{ text: 'Wants the household’s figure first, then their own', line: `About you · ${dayLabel(today)}` },
				{ text: 'Likes the Technical part folded away unless they ask', line: 'About you · Wed 14 Oct' },
				{ text: 'Calls the Monzo pot ‘the joint pot’', line: 'About the household · Sat 3 Oct' }
			],
			owns: `You own the ${SURNAME} household: ${String(ordered.length + 1)} members and 1 invite waiting. Who can get in is in the Admin center.`,
			keyPrompt: 'Finish in Chrome’s window: Touch ID on this Mac'
		};
	}
	const [member, third] = others;
	if (member) {
		const masked = maskedOf(member.id, 'icloud.com');
		out[member.id] = {
			id: member.id,
			name: member.name,
			full: `${member.name} ${SURNAME}`,
			role: 'member',
			household: SURNAME,
			owner,
			ways: [
				{
					way: 'apple',
					added: true,
					line: `${masked} · your first way in, since Sun 6 Sep`,
					alone: `${masked} · your only way in`
				},
				{ way: 'google', added: true, line: 'Linked Sun 6 Sep', alone: 'Linked Sun 6 Sep · your only way in' },
				{ way: 'passkey', added: false, line: NOT_ADDED_KEY, lead: true }
			],
			// Their iPad was signed out by the pause at 10:07 and signs in when they next open it, so it is not listed.
			places: [
				{ id: `${member.id}_web`, name: 'This browser', line: 'Signed in with Apple', kind: 'laptop', here: true },
				{
					id: `${member.id}_iphone`,
					name: `${member.name}’s iPhone`,
					line: 'The app · iPhone 16 · today 10:14',
					kind: 'phone'
				}
			],
			notes: [
				{ text: 'Prefers short answers, with the detail one tap away', line: `About you · ${ago(6)}` },
				{ text: 'Calls the Monzo pot ‘the joint pot’', line: 'About the household · Sat 3 Oct' }
			],
			keyPrompt: 'Finish in the browser’s window: your fingerprint, face or screen lock'
		};
	}
	for (const m of [third, ...others.slice(2)]) {
		if (!m) continue;
		const masked = maskedOf(m.id, 'gmail.com');
		out[m.id] = {
			id: m.id,
			name: m.name,
			full: `${m.name} ${SURNAME}`,
			role: 'member',
			household: SURNAME,
			owner,
			ways: [
				{
					way: 'google',
					added: true,
					line: `${masked} · your first way in, since Sun 11 Oct`,
					alone: `${masked} · since Sun 11 Oct · your only way in`
				},
				{ way: 'apple', added: false, line: 'Not added' },
				{ way: 'passkey', added: false, line: NOT_ADDED_KEY, lead: true }
			],
			places: [
				{ id: `${m.id}_web`, name: 'This browser', line: 'Signed in with Google', kind: 'laptop', here: true },
				{ id: `${m.id}_phone`, name: `${m.name}’s phone`, line: `The app · Pixel 9 · ${ago(1)}`, kind: 'phone' }
			],
			notes: [{ text: 'Calls the Monzo pot ‘the joint pot’', line: 'About the household · Sat 3 Oct' }],
			keyPrompt: 'Finish in the browser’s window: your fingerprint, face or screen lock'
		};
	}
	out[VIEWER] = {
		id: VIEWER,
		name: 'Meera',
		full: 'Meera Rao',
		role: 'viewer',
		household: SURNAME,
		owner,
		ways: [
			{
				way: 'google',
				added: true,
				line: 'me•••@gmail.com · since Sat 17 Oct',
				alone: 'me•••@gmail.com · since Sat 17 Oct · your only way in'
			},
			{ way: 'apple', added: false, line: 'Not added' },
			{ way: 'passkey', added: false, line: 'Not added' }
		],
		places: [
			{
				id: 'meera_chrome',
				name: 'Chrome on an Android phone',
				line: 'This browser · since Sat 17 Oct',
				kind: 'phone',
				here: true
			}
		],
		notes: [],
		keyPrompt: 'Finish in Chrome’s window: your fingerprint or screen lock',
		newSignIn: {
			where: 'In Meera’s chat, and as a push to their other devices',
			what: 'Safari on a Mac, with Apple, today at 20:31. Was this you?',
			place: 'Safari on a Mac'
		}
	};
	return out;
}

/** The viewer MA-32's round added: the local stack's `viewer_guest`. */
const VIEWER = 'meera';

let drawn: { household: StubHousehold; people: Record<string, You> } | undefined;

/** Everyone You is drawn for in the stub household: made once, from its members and its day. */
function everyone(): { household: StubHousehold; people: Record<string, You> } {
	if (!drawn) {
		const household = new StubHousehold();
		drawn = { household, people: youTable(household.members, household.today) };
	}
	return drawn;
}

/** The member You is drawn for: the one signed in, or the household's admin for anyone the stub does not know (as the
 * shell's household does). `viewer_guest`, the local stack's viewer, is Meera. */
export function youId(member: string | undefined): string {
	if (member === 'viewer_guest') return VIEWER;
	const { household, people: all } = everyone();
	return member && member in all ? member : ownerOf(household.members);
}

/** A fresh copy of a member's You, to change as the page does. */
export function youOf(member: string | undefined): You {
	const all = everyone().people;
	const you = all[youId(member)] ?? Object.values(all)[0];
	if (!you) throw new Error('The household has nobody to draw You for.');
	return structuredClone(you);
}

/** The sidebar foot's name and role for whoever is signed in. */
export function personOf(member: string | undefined): { name: string; role: string } {
	const you = youOf(member);
	return { name: you.name, role: you.role };
}

/** The line under the page's title: "Akash Dutta · owner of the Dutta household". */
export function headLine(you: You): string {
	const how = you.role === 'viewer' ? 'viewer in' : `${you.role} of`;
	return `${you.full} · ${how} the ${you.household} household`;
}

// ---------- ways to sign in ----------

export const WAY_TITLES: Record<Way, string> = { apple: 'Apple', google: 'Google', passkey: 'Passkey' };
/** As a sentence says it: "Apple", "Google", "a passkey". */
const WAY_WORDS: Record<Way, string> = { apple: 'Apple', google: 'Google', passkey: 'a passkey' };

export function addLabel(way: Way): string {
	return way === 'passkey' ? 'Add a passkey' : `Add ${WAY_TITLES[way]}`;
}

function added(you: You): WayRow[] {
	return you.ways.filter((w) => w.added);
}

/** The order a sentence names ways in, whatever the rows' order: Apple, Google, then a passkey. */
const SAID: readonly Way[] = ['apple', 'google', 'passkey'];

/** The member's ways as a sentence names them, leaving out `but`. */
function saidWays(you: You, but?: Way): string[] {
	return SAID.filter((way) => way !== but && you.ways.some((w) => w.way === way && w.added)).map((w) => WAY_WORDS[w]);
}

/** The member's only way in, while there is just one. */
export function onlyWay(you: You): Way | undefined {
	const ways = added(you);
	return ways.length === 1 ? ways[0]?.way : undefined;
}

export function wayLine(you: You, row: WayRow): string {
	return row.added && onlyWay(you) === row.way && row.alone ? row.alone : row.line;
}

/** A way can be removed while another is left; the last one never can. */
export function canRemove(you: You, row: WayRow): boolean {
	return row.added && added(you).length > 1;
}

/** "Apple or Google", "Apple, Google or a passkey". */
export function orList(words: readonly string[]): string {
	if (words.length <= 1) return words[0] ?? '';
	return `${words.slice(0, -1).join(', ')} or ${words[words.length - 1] ?? ''}`;
}

/** The line under the ways: why the only way can't go, or that adding one needs no extra check (MA-77). */
export function waysHint(you: You): string {
	const only = onlyWay(you);
	if (only) return `${WAY_TITLES[only]} is your only way in, so it can’t be removed until you add another.`;
	return 'Adding one needs no extra check: you sign in with it once, and it is written to the audit log.';
}

/** While the new way's own window is open. */
export function waitingLine(you: You, way: Way): string {
	return way === 'passkey' ? you.keyPrompt : `Finish in ${WAY_TITLES[way]}’s window`;
}

function clock(at: Date): string {
	return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
}

/** A way added: linked now, with the New chip; no second check (the owner, 29 Oct 2026, MA-77). */
export function addWay(you: You, way: Way, at: Date): You {
	return {
		...you,
		ways: you.ways.map((w) =>
			w.way === way ? { ...w, added: true, fresh: true, lead: false, line: `Added just now, at ${clock(at)}` } : w
		)
	};
}

function addedName(way: Way): string {
	return way === 'passkey' ? 'A passkey' : `Sign in with ${WAY_TITLES[way]}`;
}

/** The card's line once a way is added, and the toast's. */
export function addedLine(you: You, way: Way): string {
	return `${addedName(way)} added. You can sign in with ${orList(saidWays(you))} now. Written to the audit log.`;
}

export function addedToast(way: Way): string {
	return `${addedName(way)} added.`;
}

/** A refusal on the card: its first words in bold, then the rest. */
export interface Refusal {
	kind: 'err' | 'off';
	bold: string;
	rest: string;
}

/** Adding Apple or Google with an account already linked to another member: refused without saying whose. */
export function takenRefusal(way: Way): Refusal {
	const name = WAY_TITLES[way];
	return {
		kind: 'err',
		bold: `That ${name} account is already linked to someone in MyPaisa,`,
		rest: ` so it wasn’t added. Nothing changed. Try a different ${name} account.`
	};
}

/** The way `?state=taken` refuses: the first of Apple and Google the member has not added. */
export function takenWay(you: You): Way | undefined {
	return you.ways.find((w) => !w.added && w.way !== 'passkey')?.way;
}

/** Removing a way: refused when it is the last one left. */
export function removeWay(you: You, way: Way): { you: You } | { refused: Refusal } {
	const row = you.ways.find((w) => w.way === way);
	if (!row?.added) return { you };
	if (!canRemove(you, row)) return { refused: lastWayRefusal(way) };
	return {
		you: {
			...you,
			ways: you.ways.map((w) => (w.way === way ? { ...w, added: false, fresh: false, line: 'Removed just now' } : w))
		}
	};
}

export function lastWayRefusal(way: Way): Refusal {
	return {
		kind: 'off',
		bold: `${WAY_TITLES[way]} is your only way in now,`,
		rest: ' so it can’t be removed. Add another way first.'
	};
}

/** What the Remove dialog says will happen. */
export function removeWords(you: You, way: Way): { title: string; body: string } {
	const left = saidWays(you, way);
	const name = WAY_TITLES[way];
	return {
		title: way === 'passkey' ? 'Remove your passkey?' : `Remove ${name}?`,
		body: `You won’t sign in with ${WAY_WORDS[way]} any more; you still can with ${orList(left)}. It is written to the audit log.`
	};
}

export function removedLine(you: You, way: Way): string {
	const name = way === 'passkey' ? 'Your passkey' : WAY_TITLES[way];
	return `${name} removed. You sign in with ${orList(saidWays(you))} now. Written to the audit log.`;
}

/** `?state=lastway`: another tab removed the member's second way, so the one left can't be removed. */
export function lastWayState(you: You): { you: You; refusal: Refusal } | undefined {
	const ways = added(you).filter((w) => w.way !== 'passkey');
	const [kept, gone] = ways;
	if (!kept || !gone) return undefined;
	return {
		you: {
			...you,
			ways: you.ways.map((w) =>
				w.way === gone.way ? { ...w, added: false, line: 'Removed just now, from another tab' } : w
			)
		},
		refusal: lastWayRefusal(kept.way)
	};
}

// ---------- where you're signed in ----------

/** Signing one device or browser out: it only takes access away, so no check (§4.5). */
export function signOutPlace(you: You, id: string): You {
	return { ...you, places: you.places.filter((p) => p.id !== id) };
}

export function signedOutToast(place: Place): string {
	return `Signed out ${place.name}.`;
}

/** Sign out everywhere, with its line, or only this browser when it is the one place. */
export function signOutAll(you: You): { label: string; line?: string } {
	if (you.places.length > 1) {
		return {
			label: 'Sign out everywhere',
			line: 'Every device and browser, this one too. No extra check: it only takes access away.'
		};
	}
	return { label: 'Sign out of this browser' };
}

// ---------- what MyPaisa remembers ----------

export const NOTHING_REMEMBERED = {
	title: 'Nothing yet.',
	line: 'When you ask MyPaisa to remember something, or it learns how you like your answers, it shows here, and you can correct it or make it forget.'
} as const;

// ---------- leaving the household (MA-172), with the second check (MA-76) ----------

/** The owner can't leave: nobody else could own the household. */
export function canLeave(you: You): boolean {
	return you.role !== 'owner';
}

export const LEAVE_CARD = 'Your sign-in ends and your account is deleted. Nothing in the household changes.';
export const OWNER_STAYS = 'As the owner you can’t leave the household.';

/** The ways that can answer the check: a passkey first, once the member has one, then Apple and Google as linked; a
 * member who signs in only with Google is checked with Google again (§4.5). */
export function checkWays(you: You): Way[] {
	const order: readonly Way[] = ['passkey', 'apple', 'google'];
	return order.filter((way) => you.ways.some((w) => w.way === way && w.added));
}

function providers(you: You): Way[] {
	return checkWays(you).filter((w) => w !== 'passkey');
}

export function leaveLines(you: You): string[] {
	const accounts = providers(you).map((w) => WAY_TITLES[w]);
	const whose = accounts.length > 1 ? `${accounts.join(' and ')} accounts` : `${accounts[0] ?? 'Apple'} account`;
	return [
		`Your sign-in ends and your MyPaisa account is deleted. MyPaisa gives up its access to your ${whose}.`,
		'Nothing in the household changes.',
		`You can’t undo this. To come back, ask ${you.owner} for a new invite.`,
		'Written to the household’s audit log.'
	];
}

export const CHECK_NOTE = 'Sign in again to leave the household. The sign-in is made for this one change.';
export const CHECK_SERVER = {
	before: 'The server takes it only if it is ',
	yours: 'yours',
	fresh: 'under 5 minutes old',
	made: 'made for this change',
	after: ', then writes an audit row.'
} as const;

/** The line under the check's ways: which way comes first, and why. */
export function checkFine(you: You): string {
	const ways = checkWays(you);
	if (ways[0] === 'passkey') {
		return 'Your passkey is first: the browser’s own sheet asks for Touch ID, your face or the screen lock.';
	}
	const [only] = ways;
	if (ways.length === 1 && only) {
		const other = only === 'google' ? 'Apple' : 'Google';
		const name = WAY_TITLES[only];
		return `You sign in only with ${name}, so the check is ${name} again. Add ${other} or a passkey in You, and they can answer it too.`;
	}
	return 'No passkey on your account yet: add one in You, and it can answer this check too.';
}

export function checkButton(way: Way): string {
	return way === 'passkey' ? 'Use a passkey' : `Continue with ${WAY_TITLES[way]}`;
}

/** While the provider's window, or the browser's passkey sheet, is open. */
export function checkWaiting(way: Way): { line: string; button: string } {
	if (way === 'passkey') {
		return {
			line: 'The browser’s sheet is open. Finish there; this waits for it.',
			button: 'Waiting for the passkey…'
		};
	}
	const name = WAY_TITLES[way];
	return { line: `${name}’s window is open. Finish there; this waits for it.`, button: `Waiting for ${name}…` };
}

/** The window closed before the member signed in: grey, not an error, and nothing changed. */
export function checkClosed(way: Way): string {
	const name = way === 'passkey' ? 'The browser’s sheet' : `${WAY_TITLES[way]}’s window`;
	return `${name} closed before you signed in. Nothing has changed; you are still in the household.`;
}

// ---------- the review switches ----------

export type YouState = 'taken' | 'lastway' | 'closed' | 'newsignin';
const STATES: readonly YouState[] = ['taken', 'lastway', 'closed', 'newsignin'];

export function youStateOf(search: string): YouState | undefined {
	const s = new URLSearchParams(search).get('state');
	return STATES.find((state) => state === s);
}

/** What the new-device message leaves once answered. */
export function newSignInAnswer(sign: NewSignIn, mine: boolean): string {
	return mine ? `Thanks: ${sign.place} stays signed in.` : `${sign.place} is signed out.`;
}
