/** The bodies of the two cards the picked chat boards draw (MA-199, Web v4 · Shell and chat 2a and 2b): the Confirm
 * card (propose_change) and an engine figure. MA-174 owns the schema and may rename a field; MA-352 carries any such
 * change over. Shared by both doors: no framework, no Intl. A row's value is text the agent wrote from the draft or the
 * engine, never a figure the door works out; an amount is a decimal string with its currency, formatted at the door. */
import type { Currency, Decimal } from '#lib/formatting/money.ts';
import { CURRENCIES, isDecimal } from '#lib/formatting/money.ts';
import type { CardEnvelope } from './types.ts';

export interface CardRow {
	label: string;
	value: string;
	/** `up` draws the value in the gain's colour ("▲ £13,000"). */
	tone?: 'up';
	/** The one field the card is unsure of (MA-34, e1): the draft card's amber mark beside it ("not exact yet") and its
	 * reason under it ("Exact with Monzo’s contract note"). */
	unsure?: { mark: string; reason: string };
}

export interface ConfirmBody {
	/** The small line over the title: what kind of change, and where it stands. */
	over: string;
	title: string;
	rows: CardRow[];
	/** A quiet line under the rows, shown while the card waits. */
	hint?: string;
	/** `working` holds the card's place while the engine works the figures out (no Confirm until they are there);
	 * `closed` is a Confirm left for a day, so a stale one is never tappable (MA-39). */
	state: 'open' | 'saved' | 'cancelled' | 'working' | 'closed' | 'undone';
	/** ISO 8601, when Confirm saved it; the card says "Saved · in the audit log" with the time. */
	saved_at?: string;
	/** A guided flow's Confirm (MA-39): the saved check sits in its over line, as Web v4 · Guided flows 1a draws it. */
	guided?: boolean;
	/** The Technical fold: the working, a row each. Open from the start in technical mode. `masked` is the fold with
	 * privacy on (MA-372; MA-156 1b, h1 board 4): its sources and dates, never a figure, since the units sum and the rate
	 * sum would each give the amount away; Show amounts shows `rows`. */
	tech?: { open: boolean; rows: CardRow[]; masked?: CardRow[] };
	/** The row at the foot of a saved card that opens the record's screen: its tap sends `go.<page>` (MA-80). */
	link?: CardLink;
	/** With privacy on (1b·4b): the title, rows and hint that carry no amount and no rate; Show amounts shows this card. */
	masked?: { title: string; rows: CardRow[]; hint?: string; fallback?: string };
	/** Dimmed while an answer is being changed; it comes back worked out again. */
	dimmed?: boolean;
	/** Closed after a day: the line under the title and the footer. Start again sends `flow.again`. */
	closed?: { text: string; foot: string };
	/** A saved card's Undo (MA-34, e1), an admin's alone, with the line beside it: "Until Balanced next changes · admins
	 * only". It leaves the card once the record changes again; the Saved line stays. Its tap sends `confirm.undo`. */
	undo?: { until: string };
	/** After Undo: when (ISO 8601), and what it wrote: "The purchase is reversed by a new event; both stay in the audit
	 * log." */
	undone?: { at: string; text: string };
	/** MA-35 (b1): while the card is open, what the composer says beside it, and the suggestions step aside (the setup's
	 * holding: "Or say what to change"). */
	placeholder?: string;
}

export interface Money {
	amount: Decimal;
	currency: Currency;
}

/** The row at the foot of a card about a record or a page (MA-80 a1): "Open it on Assets ›"; its tap sends `go.<page>`,
 * `page` naming the record when there is one (`assets/ppfas`). */
export interface CardLink {
	label: string;
	page: string;
}

export interface FigureBody {
	over: string;
	/** The record the figure is (MA-80's answer card: "Parag Parikh Flexi Cap"), under the over line. */
	title?: string;
	value: Money;
	/** The same figure as Home says it in each currency (MA-488): Home adds the records up in the currency itself, so
	 * `value` converted can be out by up to half a pound's worth of it. A card without them is converted. */
	each?: Money[];
	/** What it was before, and why it moved: drawn "It was £32,596 before the new savings", the amount masked with
	 * every other in privacy mode. */
	was?: { value: Money; each?: Money[]; why: string };
	/** Where the figure came from: always the engine or the registry, never the model. */
	source: string;
	/** The page the figure is on, or its record's (MA-80). */
	link?: CardLink;
}

/** The /web reply (MA-80 a1, board The /web reply): the web app's address, what it is, and a row that copies it. */
export interface AddressBody {
	over: string;
	/** The address without its scheme: "dashboard.mypaisapp.com". */
	address: string;
	text: string;
	note: string;
	/** The foot row's words: "Copy the address". */
	copy: string;
}

export type ConfirmCard = CardEnvelope<'confirm', ConfirmBody>;
export type FigureCard = CardEnvelope<'figure', FigureBody>;
export type AddressCard = CardEnvelope<'address', AddressBody>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

function isRow(v: unknown): v is CardRow {
	return (
		isObject(v) &&
		typeof v.label === 'string' &&
		typeof v.value === 'string' &&
		(v.tone === undefined || v.tone === 'up') &&
		(v.unsure === undefined ||
			(isObject(v.unsure) && typeof v.unsure.mark === 'string' && typeof v.unsure.reason === 'string'))
	);
}

const isLink = (l: unknown): boolean => isObject(l) && typeof l.label === 'string' && typeof l.page === 'string';

const STATES = ['open', 'saved', 'cancelled', 'working', 'closed', 'undone'];
const isRows = (v: unknown) => Array.isArray(v) && v.every(isRow);
const optional = (v: unknown, test: (x: unknown) => boolean) => v === undefined || test(v);

/** The parts a guided flow's Confirm adds (MA-39); each is optional, so a card without them is as it was. */
function guidedParts(b: Record<string, unknown>): boolean {
	return (
		optional(b.guided, (g) => typeof g === 'boolean') &&
		optional(b.placeholder, (p) => typeof p === 'string') &&
		optional(b.dimmed, (d) => typeof d === 'boolean') &&
		optional(
			b.tech,
			(t) => isObject(t) && typeof t.open === 'boolean' && isRows(t.rows) && optional(t.masked, isRows)
		) &&
		optional(b.link, isLink) &&
		optional(
			b.masked,
			(m) =>
				isObject(m) &&
				typeof m.title === 'string' &&
				isRows(m.rows) &&
				optional(m.hint, (h) => typeof h === 'string') &&
				optional(m.fallback, (f) => typeof f === 'string')
		) &&
		optional(b.closed, (c) => isObject(c) && typeof c.text === 'string' && typeof c.foot === 'string') &&
		optional(b.undo, (u) => isObject(u) && typeof u.until === 'string') &&
		optional(b.undone, (u) => isObject(u) && typeof u.at === 'string' && typeof u.text === 'string')
	);
}

/** The Technical fold's rows as a door draws them (MA-372, h1 board 4): with privacy on and the card's figures not shown,
 * the masked rows when the card has them; once Show amounts is tapped, or with privacy off, the full working. */
export function foldRows(tech: ConfirmBody['tech'], privacy: boolean, shown: boolean): CardRow[] {
	return (privacy && !shown ? tech?.masked : undefined) ?? tech?.rows ?? [];
}

export function isConfirmCard(card: CardEnvelope): card is ConfirmCard {
	const b = card.body;
	return (
		card.type === 'confirm' &&
		isObject(b) &&
		typeof b.over === 'string' &&
		typeof b.title === 'string' &&
		Array.isArray(b.rows) &&
		b.rows.every(isRow) &&
		STATES.includes(b.state as string) &&
		(b.hint === undefined || typeof b.hint === 'string') &&
		(b.saved_at === undefined || typeof b.saved_at === 'string') &&
		guidedParts(b)
	);
}

function isMoney(v: unknown): v is Money {
	return (
		isObject(v) &&
		typeof v.amount === 'string' &&
		isDecimal(v.amount) &&
		(CURRENCIES as readonly unknown[]).includes(v.currency)
	);
}

const isMonies = (v: unknown): boolean => Array.isArray(v) && v.every(isMoney);

export function isFigureCard(card: CardEnvelope): card is FigureCard {
	const b = card.body;
	return (
		card.type === 'figure' &&
		isObject(b) &&
		typeof b.over === 'string' &&
		isMoney(b.value) &&
		typeof b.source === 'string' &&
		optional(b.each, isMonies) &&
		(b.was === undefined ||
			(isObject(b.was) && isMoney(b.was.value) && optional(b.was.each, isMonies) && typeof b.was.why === 'string')) &&
		optional(b.title, (t) => typeof t === 'string') &&
		optional(b.link, isLink)
	);
}

/** The web app's own hosts (ARCHITECTURE §8.4, MA-194): the only addresses a /web card may show and copy, since the
 * card tells the member to open it and sign in there. */
export const APP_HOSTS: readonly string[] = ['dashboard.mypaisapp.com', 'dashboard-dev.mypaisapp.com'];

/** Whether an address card may show this address: one of the app's own hosts, or `localhost[:port]` only when the
 * caller says it is a dev build. The web passes `import.meta.env.DEV`; this module stays free of Vite so the iOS shell
 * can share it (web/CLAUDE.md). */
export function isAppAddress(address: string, dev = false): boolean {
	return APP_HOSTS.includes(address) || (dev && /^localhost(?::\d{1,5})?$/.test(address));
}

export function isAddressCard(card: CardEnvelope, dev = false): card is AddressCard {
	const b = card.body;
	return (
		card.type === 'address' &&
		isObject(b) &&
		['over', 'address', 'text', 'note', 'copy'].every((k) => typeof b[k] === 'string') &&
		isAppAddress(b.address as string, dev)
	);
}
