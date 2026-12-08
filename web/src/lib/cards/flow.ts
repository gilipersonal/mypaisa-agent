/** The guided flow's question card (MA-39, picked 1a: Web v4 · Guided flows 1a): a card per question, with its step
 * ("2 of 4") and Cancel; answered, it folds in place to its line ("Holding · Balanced ✓") and the next question comes
 * as the next card. What a message already gave is one folded card of its own ("from your message"). Long lists are a
 * short list plus More and Type the name; Pick a date opens the month in place. A question asked on an earlier day says
 * until when it stays open; a flow with no answer for a day closes in place, with Start again. Shared by both doors: no
 * framework, no Intl. Every value is text the agent wrote from the records or the engine, never a figure the door works
 * out; times travel as ISO 8601. MA-174 owns the card schema and may rename a field; MA-352 carries any such change. */
import type { CardRow } from './kinds.ts';
import type { CardEnvelope } from './types.ts';

/** An answer on the card. A tap sends `flow.<id>`. `more` opens the long list in place, `date` the month, `time` a
 * time; `type` puts the caret in the composer; `file` opens the file picker (MA-35: the setup's Send a file). They are
 * drawn outlined, the plain answers filled. */
export interface FlowAnswer {
	id: string;
	label: string;
	kind?: 'more' | 'type' | 'date' | 'time' | 'file';
}

/** A row of the long list: its currency's tile, its name, and whose it is. `new` is Something new, at the foot. */
export interface FlowItem {
	id: string;
	name: string;
	note: string;
	tile: '£' | '₹' | '$' | '€' | '+';
}

export interface FlowFold {
	/** Over the first fold of a flow: "Log a transaction", or "… · from your message". */
	head?: string;
	rows: CardRow[];
	/** MA-35: the last answer is being saved: a spinner in place of its tick, and the next question a skeleton. */
	saving?: boolean;
	/** MA-35: the line cannot be tapped to change it (the owner's setup has ended; a holding's line is its card's): drawn
	 * with no button and no "Change". */
	fixed?: boolean;
}

export interface QuestionBody {
	/** "Log a transaction · 2 of 4", "Update a value · closed". */
	over: string;
	title: string;
	/** The answer's name on its folded line: "Amount", so an answer tapped offline folds with its clock (board 10). */
	label?: string;
	/** A quiet line under the title: "Your three most used come first." */
	text?: string;
	/** `open` asks; `folded` is answered and shows only its line; `closed` expired after a day; `cancelled` by Cancel. */
	state: 'open' | 'folded' | 'closed' | 'cancelled';
	answers: FlowAnswer[];
	/** Whether the head offers Cancel while it asks. */
	cancel?: boolean;
	/** The rest of a long list, opened in place by More; `less` is the label that closes it. */
	more?: { less: string; items: FlowItem[] };
	/** Pick a date: today, as an ISO date; days after it cannot be picked. */
	date?: { today: string };
	/** The composer's words while this question waits: "Or type the holding's name". */
	placeholder?: string;
	/** Amber, under the answers: why a typed answer could not be used. */
	note?: string;
	/** MA-35: the answer tapped and not saved, ringed, with the note above the answers saying nothing changed. */
	ring?: string;
	/** A locked line, for a member refused before any question. */
	lock?: string;
	/** The locked line's first words, in bold before it (MA-34, e1): "Only an admin confirms." */
	lock_head?: string;
	/** One button in the card's body: "Add a holding", "Tell" and the admin's name. Its tap sends `flow.<id>`. */
	action?: { id: string; label: string; icon?: 'plus' };
	/** When it was asked and until when it stays open (24 h): the footer shows only on a question from an earlier day. */
	asked_at?: string;
	expires_at?: string;
	/** Answered: the line the card folds to. */
	fold?: FlowFold;
	/** Closed after a day: the line under the title, and the footer. Start again sends `flow.again`. */
	closed?: { text: string; foot: string };
	/** The folds of a flow closed after a day, dimmed. */
	dim?: boolean;
	/** With privacy on: the words that replace any with an amount (1b·4b: no amount and no rate on the card). */
	masked?: { title?: string; text?: string; answers?: Record<string, string> };
}

export type QuestionCard = CardEnvelope<'question', QuestionBody>;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isString = (v: unknown): v is string => typeof v === 'string';
const optional = (v: unknown, test: (x: unknown) => boolean) => v === undefined || test(v);
const listOf = (test: (x: unknown) => boolean) => (v: unknown) => Array.isArray(v) && v.every(test);
const KINDS = ['more', 'type', 'date', 'time', 'file'];
const TILES = ['£', '₹', '$', '€', '+'];
const STATES = ['open', 'folded', 'closed', 'cancelled'];

const isRow = (v: unknown) => isObject(v) && isString(v.label) && isString(v.value);
const isAnswer = (v: unknown) =>
	isObject(v) && isString(v.id) && isString(v.label) && optional(v.kind, (k) => KINDS.includes(k as string));
const isItem = (v: unknown) =>
	isObject(v) && isString(v.id) && isString(v.name) && isString(v.note) && TILES.includes(v.tile as string);
const isFold = (v: unknown) =>
	isObject(v) &&
	optional(v.head, isString) &&
	listOf(isRow)(v.rows) &&
	optional(v.saving, (x) => typeof x === 'boolean');
const isStrings = (v: unknown) => isObject(v) && Object.values(v).every(isString);

export function isQuestionCard(card: CardEnvelope): card is QuestionCard {
	const b = card.body;
	if (card.type !== 'question' || !isObject(b)) return false;
	const strings = [
		'label',
		'text',
		'placeholder',
		'note',
		'ring',
		'lock',
		'lock_head',
		'asked_at',
		'expires_at'
	] as const;
	return (
		isString(b.over) &&
		isString(b.title) &&
		STATES.includes(b.state as string) &&
		listOf(isAnswer)(b.answers) &&
		strings.every((k) => optional(b[k], isString)) &&
		optional(b.cancel, (c) => typeof c === 'boolean') &&
		optional(b.dim, (d) => typeof d === 'boolean') &&
		optional(b.more, (m) => isObject(m) && isString(m.less) && listOf(isItem)(m.items)) &&
		optional(b.date, (d) => isObject(d) && isString(d.today)) &&
		optional(b.action, (a) => isObject(a) && isString(a.id) && isString(a.label)) &&
		optional(b.fold, isFold) &&
		optional(b.closed, (c) => isObject(c) && isString(c.text) && isString(c.foot)) &&
		optional(
			b.masked,
			(m) => isObject(m) && optional(m.title, isString) && optional(m.text, isString) && optional(m.answers, isStrings)
		)
	);
}

/** The month Pick a date opens on: its days, Monday first, blanks before the 1st; a day after `today` is off. */
export interface CalendarDay {
	iso: string;
	day: number;
	today: boolean;
	off: boolean;
}

const MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
] as const;

/** "2026-10" moved by `by` months. */
export function shiftMonth(month: string, by: number): string {
	const [y = 0, m = 1] = month.split('-').map(Number);
	const at = y * 12 + (m - 1) + by;
	return `${String(Math.floor(at / 12))}-${String((at % 12) + 1).padStart(2, '0')}`;
}

/** "October 2026". */
export function monthLabel(month: string): string {
	const [y = 0, m = 1] = month.split('-').map(Number);
	return `${MONTHS[m - 1] ?? ''} ${String(y)}`;
}

/** The month's grid: `null` for the blanks before the 1st, then each day. */
export function monthDays(month: string, today: string): (CalendarDay | null)[] {
	const [y = 0, m = 1] = month.split('-').map(Number);
	const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
	const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
	const blanks: null[] = Array.from({ length: (first + 6) % 7 }, () => null);
	const days = Array.from({ length: count }, (_, i) => {
		const iso = `${month}-${String(i + 1).padStart(2, '0')}`;
		return { iso, day: i + 1, today: iso === today, off: iso > today };
	});
	return [...blanks, ...days];
}
