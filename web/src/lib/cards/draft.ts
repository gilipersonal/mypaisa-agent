/** The draft card (MA-197; board Web v4 · Register in the chat 1a, "one draft card that fills in"): the first reply to a
 * sentence that registers a record is the draft itself, one card with every line of the record's kind, each marked
 * where it came from, and the one question still open on its own line with chips. Answers fill the card in place by its
 * id; with nothing left its foot becomes Confirm, and Confirm saves exactly the lines on screen, which edits in place to
 * Saved. Shared by both doors: no framework, no Intl. A line's value is text code wrote from the draft, the engine or a
 * price source, never a figure the door works out; its amounts are masked at the door. MA-174 owns the schema and may
 * rename a field; MA-352 carries any such change over. */
import type { CardEnvelope } from './types.ts';

/** Where a line came from. Unmarked: the member's message. Colour is never the only sign: each mark has its icon and
 * its word. */
export type Mark = 'said' | 'worked' | 'looked' | 'answer' | 'estimate' | 'needed' | 'optional';

export const MARKS: readonly Mark[] = ['said', 'worked', 'looked', 'answer', 'estimate', 'needed', 'optional'];

/** Each mark's word on its line, and what the key under the lines says it means. */
export const MARK_WORDS: Readonly<Record<Mark, { tag: string; key: string }>> = {
	said: { tag: '', key: 'Unmarked: from your message' },
	worked: { tag: 'worked out', key: 'by MyPaisa’s engine, never guessed' },
	looked: { tag: 'looked up', key: 'from a price source, with its day' },
	answer: { tag: 'your answer', key: 'what you answered' },
	estimate: { tag: 'your estimate', key: 'a figure you gave' },
	needed: { tag: 'needed', key: 'not known yet' },
	optional: { tag: 'optional', key: 'not given yet' }
};

export interface DraftLine {
	/** The field it shows, stable across the card's updates: Edit reopens a line by it. */
	key: string;
	label: string;
	value: string;
	mark: Mark;
	/** A quiet line under the value: the rate it used, the price's day, the sum. */
	note?: string;
	/** In Edit, the line is a button that reopens it. */
	edit?: boolean;
}

export interface DraftChip {
	id: string;
	label: string;
}

/** The one question open, drawn on its own amber line under the line it asks for. */
export interface DraftQuestion {
	/** The field it asks for. */
	key: string;
	/** The line it is drawn under; at the end of the lines when that line is not on the card. */
	after: string;
	q: string;
	chips: DraftChip[];
	/** The sentence under the chips: what typing does, what follows. */
	hint: string;
	/** The composer's prompt while it is open: "Or type whose". */
	prompt: string;
	/** Not needed to save: Confirm does not wait for it. */
	optional: boolean;
	/** Edit reopened it: the old answer's chip stays selected, and the foot says to answer it again. */
	again?: boolean;
	chosen?: string;
}

export interface TechRow {
	label: string;
	value: string;
	note?: string;
}

export type DraftState = 'reading' | 'asking' | 'ready' | 'editing' | 'saved' | 'cancelled' | 'expired';

export interface DraftBody {
	/** What kind of record, before the state: "New savings", "New mutual fund · for" and the owner's name. */
	over: string;
	title: string;
	state: DraftState;
	lines: DraftLine[];
	question?: DraftQuestion;
	/** Marks the key names though no line carries them yet: "your estimate", while it is offered. */
	legend?: Mark[];
	/** A quiet line under the key while the card waits: "Nothing is saved until you tap Confirm." */
	hint?: string;
	/** A line once saved, or an expired draft's reason. */
	note?: string;
	tech: TechRow[];
	/** ISO 8601: when it was saved, cancelled or cleared. */
	at?: string;
	/** Once saved, the row at its foot that opens the record (MA-80): "Open it on Assets ›", sending `go.<page>`. */
	link?: { label: string; page: string };
	/** The day an expired draft was cleared, as the household's calendar has it: "Tue 27 Oct". */
	day?: string;
	/** The draft's flow id and hash, as `PendingAction` holds them: Confirm commits exactly this draft. */
	flow: string;
	hash: string;
}

export type DraftCard = CardEnvelope<'draft', DraftBody>;

const STATE_WORD: Readonly<Record<DraftState, string>> = {
	reading: 'reading',
	asking: 'not saved yet',
	ready: 'not saved yet',
	editing: 'editing',
	saved: 'saved',
	cancelled: 'cancelled',
	expired: 'expired'
};

/** The small line over the title: "New savings · not saved yet". */
export function overLine(body: DraftBody): string {
	return `${body.over} · ${STATE_WORD[body.state]}`;
}

/** Whether the card offers Confirm: nothing needed is left, and it is not being edited or finished. */
export function canConfirm(body: DraftBody): boolean {
	return body.state === 'ready' || (body.state === 'asking' && body.question?.optional === true);
}

/** Whether the card is still a draft the member can answer or change. */
export function isOpen(body: DraftBody): boolean {
	return body.state === 'asking' || body.state === 'ready' || body.state === 'editing';
}

/** The count at the top right: how many are left, "1 optional", or "ready". None once the card is finished. */
export function badge(body: DraftBody): { tone: 'needed' | 'ready'; text: string } | undefined {
	if (!isOpen(body)) return undefined;
	const q = body.question;
	if (body.state === 'editing' || !q) return { tone: 'ready', text: 'ready' };
	if (q.optional) return { tone: 'needed', text: '1 optional' };
	return { tone: 'needed', text: answered(body) && !q.again ? '1 more to answer' : '1 to answer' };
}

const answered = (body: DraftBody): boolean => body.lines.some((l) => l.mark === 'answer');

/** The foot beside Cancel while a needed question is open. */
export function footLine(body: DraftBody): string {
	if (body.question?.again) return 'Answer it again, then Confirm';
	return answered(body) ? '1 more to answer, then Confirm' : '1 thing to answer, then Confirm';
}

/** The marks the key under the lines explains, in their fixed order: the message's always first. */
export function legendOf(body: DraftBody): Mark[] {
	const seen = new Set<Mark>(['said', ...body.lines.map((l) => l.mark), ...(body.legend ?? [])]);
	return MARKS.filter((m) => seen.has(m));
}

/** A line Edit can reopen: one from the message or an answer that the card offers to change. A line the engine worked
 * out or looked up follows the line it came from, so it has no pencil, whatever the card says. */
export function editable(line: DraftLine): boolean {
	return line.edit === true && (line.mark === 'said' || line.mark === 'answer' || line.mark === 'estimate');
}

/** Where the question is drawn: after the line it names, or after the last line. */
export function questionAt(body: DraftBody): number {
	const q = body.question;
	if (!q) return -1;
	const at = body.lines.findIndex((l) => l.key === q.after);
	return at === -1 ? body.lines.length - 1 : at;
}

/** A short, stable hash of exactly what Confirm would commit: each line's field and value, in order. FNV-1a, twice
 * over, so the technical line can show "4f1c…9a2e" (a check that the card is the draft, not a secret). */
export function draftHash(lines: readonly Pick<DraftLine, 'key' | 'value'>[]): string {
	const text = lines.map((l) => `${l.key}=${l.value}`).join('\n');
	const fnv = (seed: number) => {
		let h = seed;
		for (let i = 0; i < text.length; i += 1) {
			h ^= text.charCodeAt(i);
			h = Math.imul(h, 0x01000193) >>> 0;
		}
		return h.toString(16).padStart(8, '0');
	};
	return fnv(0x811c9dc5) + fnv(0x01000193);
}

/** The hash as the technical line shows it. */
export const shortHash = (hash: string): string => `${hash.slice(0, 4)}…${hash.slice(-4)}`;

/** The chips as a sentence: "A, B or Joint". */
export function orList(words: readonly string[]): string {
	if (words.length < 2) return words.join('');
	return `${words.slice(0, -1).join(', ')} or ${words.slice(-1).join('')}`;
}

/** The composer's prompt while a draft's question is open, from the newest draft card in the conversation. */
export function openPrompt(messages: readonly { cards?: readonly CardEnvelope[] }[]): string | undefined {
	const drafts = messages.flatMap((m) => (m.cards ?? []).filter(isDraftCard));
	const last = drafts.at(-1)?.body;
	return last && isOpen(last) && last.state !== 'editing' ? last.question?.prompt : undefined;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isText = (v: unknown): v is string => typeof v === 'string';
const STATES: readonly string[] = Object.keys(STATE_WORD);

function isLine(v: unknown): v is DraftLine {
	return (
		isObject(v) &&
		isText(v.key) &&
		isText(v.label) &&
		isText(v.value) &&
		(MARKS as readonly unknown[]).includes(v.mark) &&
		(v.note === undefined || isText(v.note))
	);
}

function isQuestion(v: unknown): v is DraftQuestion {
	return (
		isObject(v) &&
		isText(v.key) &&
		isText(v.after) &&
		isText(v.q) &&
		Array.isArray(v.chips) &&
		v.chips.every((c) => isObject(c) && isText(c.id) && isText(c.label)) &&
		isText(v.hint) &&
		isText(v.prompt) &&
		typeof v.optional === 'boolean'
	);
}

export function isDraftCard(card: CardEnvelope): card is DraftCard {
	const b = card.body;
	return (
		card.type === 'draft' &&
		isObject(b) &&
		isText(b.over) &&
		isText(b.title) &&
		STATES.includes(b.state as string) &&
		Array.isArray(b.lines) &&
		b.lines.every(isLine) &&
		(b.question === undefined || isQuestion(b.question)) &&
		Array.isArray(b.tech) &&
		b.tech.every((r) => isObject(r) && isText(r.label) && isText(r.value)) &&
		isText(b.flow) &&
		isText(b.hash) &&
		(b.link === undefined || (isObject(b.link) && isText(b.link.label) && isText(b.link.page)))
	);
}
