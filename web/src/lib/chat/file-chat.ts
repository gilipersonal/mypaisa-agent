/** A file in the chat, scripted (MA-37; board Web v4 · A file in the chat, the pick c2 of Tue 1 Dec 2026, with cs and
 * cdraw). A file is kept before anything reads it (ARCHITECTURE §4.6), then read by the quarantined reader (§21.2,
 * `./reader.ts`) into the 1a draft card (MA-197), each line marked "from the file", "not sure", "needed", "your answer"
 * or "worked out", the file's own words one tap away in "What the file says". Nothing is saved until Confirm, which
 * saves exactly the lines on screen; its audit row names the file. A PDF with a password asks for it once and forgets
 * it; a file it cannot read, or one sent before, is kept and not read. A member who is not an admin has her file kept
 * and not read, and the admin is told in his chat and reads it into a card from Files. Every figure is the stub
 * household's; the documents api and the draft tools (MA-148, MA-197, MA-352) replace this behind the chat api. */
import {
	draftHash,
	orList,
	shortHash,
	type DraftBody,
	type DraftCard,
	type DraftLine,
	type DraftQuestion,
	type DraftState,
	type FileSource,
	type TechRow
} from '#lib/cards/draft.ts';
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import { convert } from '#lib/formatting/fx.ts';
import { formatMoney, type Currency } from '#lib/formatting/money.ts';
import type { FedChange, FileLedger, SameFile } from '#lib/stub/audit.ts';
import type { HouseholdClock } from '#lib/stub/clock.ts';
import { dayLabel, shortDay } from '#lib/stub/dates.ts';
import type { Share, StubAsset, StubHousehold } from '#lib/stub/household.ts';
import { amountIn } from '#lib/stub/register.ts';
import { totalsWithout } from '#lib/stub/flows.ts';
import { HOUSEHOLD, totals } from '#lib/stub/sums.ts';
import { isPicture } from './files.ts';
import {
	FACTSHEET,
	SURE,
	factsheetRecord,
	knownFile,
	opens,
	readValue,
	type KnownFile,
	type ReadLine,
	type ValueRead
} from './reader.ts';
import type { CardAction, OpenAsk, Outgoing } from './transport.ts';

export interface FileHost {
	emit(event: string, data: Record<string, unknown>): void;
	/** Runs `fn` after `ms` on the transport's clock; returns a cancel. */
	later(fn: () => void, ms: number): () => void;
	now(): Date;
	household(): StubHousehold;
	days: HouseholdClock;
	ledger(): FileLedger;
}

/** How long the upload takes in the preview, and the reader. */
export const UPLOAD_MS = 700;
export const READ_MS = 900;

export const KEPT = 'kept in Files';
export const NOT_SENT_STOPPED = 'Not sent: the upload stopped. Nothing was kept or read.';
export const NOT_SENT_OFFLINE = 'Not sent: you’re offline. Nothing was kept or read.';
export const PASSWORD_ASK =
	'This PDF has a password. Type it below to open it once: it is used to read this file and then forgotten. It is never stored, shown in the chat or written to a log.';
export const PASSWORD_WRONG =
	'That password didn’t open it. Try it again below, or leave it: the file stays kept in Files, locked, either way.';
export const CANNOT_READ =
	'I couldn’t read this one: the photo is too blurred to make out any words or figures. It’s kept in Files, so nothing is lost. Send a sharper photo or a screenshot, or type what it says.';
export const CANNOT_READ_PDF =
	'I couldn’t read this one: there are no words or figures in it I can make out. It’s kept in Files, so nothing is lost. Send another, or type what it says.';
export const NOTHING_TO_READ = 'There’s nothing new in it to read.';
/** Read it into a card refused, each saying why, so the admin's message is answered (R2-f3). */
export const READ_GONE = 'That file isn’t in Files any more, so there’s nothing to read.';
export const READ_ADMINS = 'Only an admin reads a file into a card, so it wasn’t read, and nothing was written.';
export const READ_ALREADY = `It’s already been read into a change. ${NOTHING_TO_READ}`;
export const READ_OPEN = 'A card from this file is already open above: answer it there. Nothing was read again.';
export const READ_LOCKED =
	'Its password is already asked for above: type it there, or leave it locked. Nothing was read again.';
export const NEEDS_ADMIN_SAID = 'Kept · nothing saved';
export const HINT_READY = 'Nothing is saved until you tap Confirm.';

const OPEN_IN_FILES = 'Open it in Files';
/** Chip ids the door acts on itself, beside the answer the chat records: a page, the picker, the composer. */
export const filesPage = (id: string, open = false): `go.${string}` =>
	`go.audit?view=files&file=${id}${open ? `&open=${id}` : ''}`;

type Kind = 'holding' | 'value';

interface FileFlow {
	kind: Kind;
	turn: string;
	cardId: string;
	file: { id: string; name: string };
	/** Who sent the file, and who reads it into the card (an admin). */
	sender: string;
	reader: string;
	flow: string;
	state: DraftState;
	answers: Record<string, string>;
	/** The value read: the record, the figure, its day and the words. */
	value?: ValueRead;
	/** The member's words named the record, so the match is theirs: "your answer". */
	named?: boolean;
	at?: string;
	note?: string;
	committed?: string;
	/** The question Edit reopened. */
	reopen?: string;
}

interface Locked {
	turn: string;
	file: { id: string; name: string };
	sender: string;
	tries: number;
}

const QUESTIONS: Readonly<Record<Kind, readonly string[]>> = {
	holding: ['holds', 'account', 'value', 'whose'],
	value: ['record']
};

const pounds = (n: number) => formatMoney(String(Math.round(n)), 'GBP', { whole: true });
const gbp = (n: number) => ({ amount: String(Math.round(n)), currency: 'GBP' as Currency });

export class FileScript {
	readonly #flows = new Map<string, FileFlow>();
	readonly #locked = new Map<string, Locked>();
	/** The chips that act on a page or the composer, by turn, so `choose` knows them. */
	readonly #chipTurns = new Set<string>();
	#told = false;

	constructor(private readonly host: FileHost) {}

	owns(cardId: string): boolean {
		return this.#flows.has(cardId);
	}

	/** Once the chat connects: an admin is told of each file a member kept for him and nothing has read. */
	arrive(): void {
		if (this.#told) return;
		this.#told = true;
		const h = this.host.household();
		if (!this.#admin(h.me)) return;
		// a moment after the chat connects, as a check-in arrives, so the conversation is there to take it
		this.host.later(() => {
			this.#tell();
		}, 1);
	}

	#tell(): void {
		for (const f of this.host.ledger().unread()) {
			const name = this.#name(f.sentBy);
			const what = f.kind === 'PDF' ? 'a PDF' : `${/^[aeiou]/i.test(f.kind) ? 'an' : 'a'} ${f.kind.toLowerCase()}`;
			const said = f.words ? `: “${f.words}”` : '';
			const turn = `told.${f.id}`;
			this.#chipTurns.add(turn);
			this.host.emit('message', {
				id: turn,
				role: 'agent',
				text: `${name} sent ${what}${said}. It’s kept in Files and not read, because only an admin adds or changes records. You can read it into a card from Files.`,
				meta: `From ${name} · ${f.at.slice(11, 16)}`,
				meta_icon: 'shield',
				chips: [{ id: filesPage(f.id), label: OPEN_IN_FILES }]
			});
		}
	}

	/** A member's message with a file, or an admin's Read it into a card: the upload, then the reply. */
	send(message: Outgoing): boolean {
		if (message.read) {
			this.#readFromFiles(message);
			return true;
		}
		if (!message.file) return false;
		const file = message.file;
		this.host.later(() => {
			this.#kept(message, file);
		}, UPLOAD_MS);
		return true;
	}

	#kept(message: Outgoing, file: { name: string; meta: string }): void {
		const h = this.host.household();
		const now = this.host.now();
		const time = this.host.days.time(now);
		const known = knownFile(file.name);
		const kb = message.upload ? Math.round(message.upload.size / 1024) : sizeKb(file.meta);
		const same = this.host.ledger().same(file.name, kb);
		const meta = same ? keptMeta(file.meta, { shape: same.shape }) : keptMeta(file.meta, known);
		const kind = file.meta.split(' · ')[0] ?? 'File';
		const shape = known?.shape ?? (file.meta.split(' · ').length > 2 ? (file.meta.split(' · ')[1] ?? '') : '');
		this.host.emit('message', {
			id: message.id,
			role: 'member',
			text: message.text,
			at: now.toISOString(),
			file: { name: file.name, meta },
			meta: `${time} · ${same ? 'already in Files' : KEPT}`,
			meta_icon: same ? 'copy' : 'check'
		});
		if (same) {
			this.host.later(() => {
				this.#already(message.id, same);
			}, READ_MS / 2);
			return;
		}
		const wall = this.host.days.wall(now);
		const id = this.host.ledger().keep({
			name: file.name,
			kind,
			// a PDF the reader does not know has no pages counted: Files lists it as "PDF · 20 KB", never "PDF · PDF"
			shape: shape || (kind === 'PDF' ? '' : 'one image'),
			kb,
			sentBy: h.me,
			at: `${wall.date}T${wall.time}`,
			words: message.text,
			...(known ? { pages: known.pages } : {})
		});
		this.host.emit('files.changed', { file: id });
		const ref = { id, name: file.name };
		if (!this.#admin(h.me)) {
			this.#notAdmin(message.id, ref);
			return;
		}
		if (known?.locked) {
			this.#askPassword(message.id, ref, h.me);
			return;
		}
		if (known?.kind === 'factsheet') {
			this.#start('holding', message.id, ref, h.me, undefined);
			return;
		}
		const value = known ? readValue(h, known.kind, h.me, named(message.text)) : undefined;
		if (value) {
			this.#start('value', message.id, ref, h.me, value);
			return;
		}
		this.#cannotRead(message.id, file);
	}

	/** Chips on the file's replies (the door acts on the page ones itself), and the card's questions. Open it in Files,
	 * Send another and Type it instead are actions, not answers (R1-f51): they stay live, tapped as often as wanted;
	 * only Don't read it answers the password's ask. */
	choose(messageId: string, chipId: string): boolean {
		const locked = this.#locked.get(messageId);
		if (locked) {
			if (chipId === 'file.leave') {
				this.host.emit('chosen', { message_id: messageId, chip_id: chipId });
				this.#locked.delete(messageId);
			}
			return true;
		}
		if (this.#chipTurns.has(messageId)) return true;
		const f = [...this.#flows.values()].find((x) => x.turn === messageId);
		const q = f ? this.#question(f) : undefined;
		if (!f || !q?.chips.some((c) => c.id === chipId)) return false;
		this.#answer(f, q.key, chipId);
		return true;
	}

	/** The newest card read from a file that asks, for typed words: the account, the value or whose (its other questions
	 * take a chip). The transport gives it words only after every named ask, and only while it is the newest card asking
	 * in the conversation, whatever script's (R1-f4, R2-f1). */
	open(): OpenAsk | undefined {
		const f = [...this.#flows.values()].findLast((x) => x.state === 'asking');
		if (!f) return undefined;
		return { id: f.cardId, take: (message) => this.#typed(f, message.text) };
	}

	/** Typed words while the card asks for the account, the value or whose: true when they were taken. */
	#typed(f: FileFlow, text: string): boolean {
		const q = this.#question(f);
		if (!q || !['account', 'value', 'whose'].includes(q.key)) return false;
		if (q.key === 'value') {
			const amount = amountIn(text);
			if (!amount || amount.n <= 0) return false;
			this.#answer(f, 'value', String(amount.n));
			return true;
		}
		if (q.key === 'whose') {
			const h = this.host.household();
			const m = h.members.find((x) => text.toLowerCase().includes(x.name.toLowerCase()));
			if (!m) return false;
			this.#answer(f, 'whose', m.id);
			return true;
		}
		const words = text.trim();
		if (!words) return false;
		this.#answer(f, 'account', words);
		return true;
	}

	/** The password for a locked PDF, used once to read it and dropped: it is never put in a frame or kept. */
	unlock(turnId: string, password: string): void {
		const locked = this.#locked.get(turnId);
		if (!locked) return;
		const right = opens(password);
		locked.tries += 1;
		if (!right) {
			const turn = `${turnId}.wrong.${String(locked.tries)}`;
			this.#locked.set(turn, locked);
			this.#locked.delete(turnId);
			this.host.later(() => {
				this.host.emit('message', {
					id: turn,
					role: 'agent',
					text: PASSWORD_WRONG,
					meta: 'Nothing read',
					meta_icon: 'lock',
					secret: locked.file.name,
					chips: [{ id: 'file.leave', label: 'Leave it locked' }]
				});
			}, READ_MS / 2);
			return;
		}
		this.#locked.delete(turnId);
		const h = this.host.household();
		const value = readValue(h, 'statement', locked.sender, () => true);
		const turn = `${turnId}.open`;
		if (value) this.#start('value', turn, locked.file, locked.sender, value);
		else this.#cannotRead(turn, { name: locked.file.name, meta: 'PDF' });
	}

	tap(cardId: string, action: CardAction): boolean {
		const f = this.#flows.get(cardId);
		if (!f) return false;
		const open = f.state === 'asking' || f.state === 'ready' || f.state === 'editing';
		if (action === 'confirm' && f.state === 'ready') return this.#save(f);
		if (action === 'cancel' && open) {
			this.#end(f);
			return false;
		}
		if (action === 'edit' && f.state === 'ready') f.state = 'editing';
		else if (action === 'draft.done' && f.state === 'editing') f.state = 'ready';
		else if (action.startsWith('draft.line.') && f.state === 'editing') {
			const key = action.slice(11);
			if (!this.#asks(f).includes(key)) return false;
			f.reopen = key;
			f.state = 'asking';
		} else return false;
		this.#card(f);
		return false;
	}

	// ── the replies when a file is not read ──

	#notAdmin(turn: string, file: { id: string }): void {
		const h = this.host.household();
		const admin = h.members.find((m) => m.admin)?.name ?? '';
		this.#chipTurns.add(turn);
		this.host.later(() => {
			this.host.emit('message', {
				id: turn,
				role: 'agent',
				text: `I’ve kept it in Files. Only an admin adds or changes records, so I haven’t read it into a card, and nothing was written. I’ve told ${admin}, the household’s admin: they can read it into a card from Files.`,
				meta: NEEDS_ADMIN_SAID,
				meta_icon: 'check',
				chips: [{ id: filesPage(file.id), label: OPEN_IN_FILES }]
			});
		}, READ_MS / 2);
	}

	#askPassword(turn: string, file: { id: string; name: string }, sender: string): void {
		this.#locked.set(turn, { turn, file, sender, tries: 0 });
		this.host.later(() => {
			this.host.emit('message', {
				id: turn,
				role: 'agent',
				text: PASSWORD_ASK,
				meta: 'Kept, locked, as you sent it',
				meta_icon: 'lock',
				secret: file.name,
				chips: [{ id: 'file.leave', label: 'Don’t read it' }]
			});
		}, READ_MS / 2);
	}

	#cannotRead(turn: string, file: { name: string; meta: string }): void {
		this.#chipTurns.add(turn);
		this.host.later(() => {
			this.host.emit('message', {
				id: turn,
				role: 'agent',
				text: isPicture(file) ? CANNOT_READ : CANNOT_READ_PDF,
				meta: 'Nothing read · nothing saved',
				meta_icon: 'file-x',
				chips: [
					{ id: 'chat.file', label: 'Send another' },
					{ id: 'chat.type', label: 'Type it instead' }
				]
			});
		}, READ_MS / 2);
	}

	#already(turn: string, same: SameFile): void {
		const h = this.host.household();
		const who = same.sentBy === h.me ? 'You' : this.#name(same.sentBy);
		const day = dayLabel(same.at);
		const record = h.assets.find((a) => a.id === same.record);
		const after = same.after;
		const fed =
			record && after !== undefined && typeof after !== 'string'
				? ` It valued ${record.name} at ${formatMoney(after.amount, after.currency, { whole: true })}${record.valued ? ` at ${shortDay(record.valued)}` : ''}, and it’s kept once, in Files.`
				: ' It’s kept once, in Files.';
		this.#chipTurns.add(turn);
		this.host.emit('message', {
			id: turn,
			role: 'agent',
			text: `${who} sent this same file on ${day} at ${same.at.slice(11, 16)}.${fed} ${NOTHING_TO_READ}`,
			meta: 'Same file · nothing saved',
			meta_icon: 'copy',
			chips: [{ id: filesPage(same.id), label: OPEN_IN_FILES }]
		});
	}

	/** An admin's Read it into a card, from Files: his act as his own message with her file, then the card. Only an
	 * admin reads one (R1-f7), only while it waits, and only once: not after Confirm fed it, nor while a card from it is
	 * open (R1-f13) or its password is asked for (R2-f5). A read refused says why, so his message is answered (R2-f3). */
	#readFromFiles(message: Outgoing): void {
		const h = this.host.household();
		const file = this.host.ledger().chatFile(message.read ?? '');
		const now = this.host.now();
		const time = this.host.days.time(now);
		this.host.emit('message', {
			id: message.id,
			role: 'member',
			text: message.text,
			at: now.toISOString(),
			...(file
				? {
						file: { name: file.name, meta: file.meta },
						meta: `${time} · from Files, sent by ${this.#name(file.sentBy)}`
					}
				: { meta: time }),
			meta_icon: 'folder'
		});
		if (!file) {
			this.#refuse(message.id, READ_GONE);
			return;
		}
		const refused = !this.#admin(h.me)
			? READ_ADMINS
			: !file.unread
				? READ_ALREADY
				: this.#asked(file.id)
					? READ_LOCKED
					: this.#reading(file.id)
						? READ_OPEN
						: undefined;
		if (refused) {
			this.#refuse(message.id, refused);
			return;
		}
		const known = knownFile(file.name);
		const ref = { id: file.id, name: file.name };
		const value =
			known && known.kind !== 'factsheet' ? readValue(h, known.kind, file.sentBy, named(file.words)) : undefined;
		// a locked PDF asks the admin for its password, as it would have asked her (R1-f6)
		if (known?.locked) this.#askPassword(message.id, ref, file.sentBy);
		else if (known?.kind === 'factsheet') this.#start('holding', message.id, ref, file.sentBy, undefined);
		else if (value) this.#start('value', message.id, ref, file.sentBy, value);
		else this.#cannotRead(message.id, file);
	}

	/** Read it into a card refused, saying why (R2-f3). */
	#refuse(turn: string, why: string): void {
		this.host.later(() => {
			this.host.emit('message', {
				id: turn,
				role: 'agent',
				text: why,
				meta: 'Nothing read · nothing saved',
				meta_icon: 'file-x'
			});
		}, READ_MS / 2);
	}

	/** Whether the file's password is asked for now (R2-f5). */
	#asked(fileId: string): boolean {
		return [...this.#locked.values()].some((l) => l.file.id === fileId);
	}

	/** Whether a card read from the file is still open. */
	#reading(fileId: string): boolean {
		return [...this.#flows.values()].some(
			(x) => x.file.id === fileId && x.state !== 'saved' && x.state !== 'cancelled' && x.state !== 'expired'
		);
	}

	// ── the card ──

	#start(
		kind: Kind,
		turn: string,
		file: { id: string; name: string },
		sender: string,
		value: ValueRead | undefined
	): void {
		const h = this.host.household();
		const f: FileFlow = {
			kind,
			turn,
			cardId: `${turn}.file`,
			file,
			sender,
			reader: h.me,
			flow: `f-${draftHash([{ key: 'file', value: file.id }]).slice(0, 4)}`,
			state: 'reading',
			answers: {},
			...(value ? { value } : {})
		};
		if (value && value.match.confidence >= SURE) {
			f.answers.record = value.record.id;
			// an estimate is matched by the member's words; a SIPP or a statement names its record itself
			if (value.place === 'One screenshot' && value.record.id === h.scenes.correction.record) f.named = true;
		}
		this.#flows.set(f.cardId, f);
		this.host.emit('message', { id: turn, role: 'agent', text: '', cards: [this.#cardOf(f)] });
		this.host.later(() => {
			f.state = 'asking';
			this.#card(f);
		}, READ_MS);
	}

	#asks(f: FileFlow): string[] {
		if (f.kind === 'value') return f.value && f.value.match.confidence < SURE ? [...QUESTIONS.value] : [];
		const isa = (f.answers.account ?? '').toLowerCase().includes('isa');
		return QUESTIONS.holding.filter((k) => k !== 'whose' || (f.answers.account !== undefined && !isa));
	}

	/** The questions still to answer, in order: a reopened one first. */
	#left(f: FileFlow): string[] {
		const left = this.#asks(f).filter((k) => f.answers[k] === undefined);
		return f.reopen ? [f.reopen, ...left.filter((k) => k !== f.reopen)] : left;
	}

	#answer(f: FileFlow, key: string, value: string): void {
		f.answers[key] = value;
		if (f.reopen === key) delete f.reopen;
		if (key === 'record' && value === 'none') {
			f.note = 'Left out: nothing was saved.';
			this.#end(f);
			return;
		}
		this.#card(f);
	}

	#question(f: FileFlow): DraftQuestion | undefined {
		if (f.state !== 'asking') return undefined;
		const key = this.#left(f)[0];
		if (!key) return undefined;
		const h = this.host.household();
		const again = f.reopen === key;
		const base = { key, optional: false, ...(again ? { again: true } : {}) };
		if (key === 'holds') {
			const holds = FACTSHEET.find((l) => l.key === 'holds');
			return {
				...base,
				after: 'holds',
				q: 'Is the mix right?',
				chips: [
					{ id: 'keep', label: 'Yes, keep it' },
					{ id: 'leave', label: 'Leave it out' }
				],
				words: { where: 'Page 2, the allocation chart:', text: holds?.words ?? '' },
				hint: 'I read it from a chart, so I’m not sure of it. Leave it out and the holding is saved without a mix.',
				prompt: ''
			};
		}
		if (key === 'account') {
			const accounts = [
				...new Set(
					h.assets
						.filter((a) => a.country === 'UK' && /\b(ISA|GIA)\b/.test(a.account ?? ''))
						.map((a) => a.account ?? '')
				)
			];
			return {
				...base,
				after: 'account',
				q: 'Which account is it in?',
				chips: accounts.map((a) => ({ id: a, label: a })),
				hint: 'The factsheet doesn’t say. Tap one, or type it below.',
				prompt: 'Or type the account'
			};
		}
		if (key === 'value') {
			return {
				...base,
				after: 'value',
				q: 'What is it worth today?',
				chips: [],
				hint: 'Type it as your app or statement shows it: what you hold isn’t on a factsheet.',
				prompt: 'Type what it’s worth'
			};
		}
		if (key === 'whose') {
			return {
				...base,
				after: 'whose',
				q: 'Whose is it?',
				chips: h.members.map((m) => ({ id: m.id, label: m.name })),
				hint: 'Or type whose it is below.',
				prompt: 'Or type whose'
			};
		}
		const v = f.value;
		const record = v?.record;
		const others = h.assets.filter(
			(a) =>
				a.id !== record?.id &&
				a.kind === record?.kind &&
				h.scenes.check_ins.some((c) => c.record === a.id && c.when.slice(0, 10) <= h.today)
		);
		return {
			...base,
			after: 'record',
			q: `Is this ${record?.name ?? 'the record'}?`,
			chips: [
				...(record ? [{ id: record.id, label: `Yes, ${record.name}` }] : []),
				...others.map((a) => ({ id: a.id, label: a.name })),
				{ id: 'none', label: 'Neither: leave it out' }
			],
			words: { where: 'The top of the screenshot:', text: v?.match.words ?? '' },
			hint: 'The street is cut off, so I matched it by the town.',
			prompt: ''
		};
	}

	/** The record the value is for: the one matched, or the one the member picked. */
	#record(f: FileFlow): StubAsset | undefined {
		const h = this.host.household();
		const id = f.answers.record ?? f.value?.record.id;
		return h.assets.find((a) => a.id === id);
	}

	/** The file's figure in the record's own currency: as read, or worked out at the day's rate for another record. */
	#after(f: FileFlow, record: StubAsset): number {
		const v = f.value;
		if (!v) return record.value;
		if (record.ccy === v.record.ccy) return v.after;
		return Number(convert(String(v.after), v.record.ccy, record.ccy, this.host.household().rates));
	}

	/** Whose the holding is: the answer, else (an ISA, one owner) the member who sent the file, never the admin who read
	 * it for her (R1-f2). */
	#owners(f: FileFlow): Share[] {
		const whose = f.answers.whose ?? f.sender;
		return [[whose, 100]];
	}

	#whoseWords(owners: readonly Share[]): string {
		const [first] = owners;
		if (owners.length === 1 && first) return `${this.#name(first[0])}, all of it`;
		if (first && owners.every(([, p]) => p === first[1])) return `joint, ${String(first[1])}% each`;
		return owners.map(([id, p]) => `${this.#name(id)} ${String(p)}%`).join(', ');
	}

	#lines(f: FileFlow, saved: boolean): DraftLine[] {
		const h = this.host.household();
		if (f.kind === 'holding') {
			const read = (key: string): ReadLine | undefined => FACTSHEET.find((l) => l.key === key);
			const fromFile = (key: string): DraftLine => {
				const l = read(key);
				return { key, label: l?.label ?? key, value: l?.value ?? '', mark: 'file' };
			};
			const holds = f.answers.holds;
			const holdsLine: DraftLine =
				holds === 'leave'
					? { key: 'holds', label: 'Holds', value: 'left out', mark: 'answer', note: 'saved without a mix' }
					: holds === 'keep'
						? { ...fromFile('holds'), mark: 'answer', note: 'you kept the mix as read' }
						: { ...fromFile('holds'), mark: 'unsure' };
			const account = f.answers.account;
			const value = f.answers.value;
			const lines: DraftLine[] = [
				fromFile('fund'),
				fromFile('kind'),
				fromFile('currency'),
				holdsLine,
				account
					? { key: 'account', label: 'Account', value: account, mark: 'answer' }
					: { key: 'account', label: 'Account', value: 'not given', mark: 'needed', note: 'the factsheet doesn’t say' },
				value
					? { key: 'value', label: 'Value', value: pounds(Number(value)), mark: 'answer' }
					: {
							key: 'value',
							label: 'Value',
							value: 'not given',
							mark: 'needed',
							note: 'what you hold isn’t on a factsheet'
						}
			];
			if (account && value) {
				const isa = account.toLowerCase().includes('isa');
				lines.push({
					key: 'asof',
					label: 'As of',
					value: saved ? dayLabel(h.today) : `today, ${dayLabel(h.today)}`,
					mark: 'worked'
				});
				if (isa)
					lines.push({
						key: 'whose',
						label: 'Whose',
						value: this.#whoseWords(this.#owners(f)),
						mark: 'worked',
						note: 'an ISA has one owner'
					});
				else if (f.answers.whose)
					lines.push({ key: 'whose', label: 'Whose', value: this.#whoseWords(this.#owners(f)), mark: 'answer' });
				else lines.push({ key: 'whose', label: 'Whose', value: 'not given', mark: 'needed' });
			}
			return saved ? lines.map(({ mark: _, note: __, ...l }) => ({ ...l, mark: 'said' })) : lines;
		}
		const record = this.#record(f);
		const v = f.value;
		if (!record || !v) return [];
		const after = this.#after(f, record);
		const money = (n: number) => formatMoney(String(n), record.ccy, { whole: true });
		const picked = f.answers.record !== undefined && v.match.confidence < SURE;
		const recordLine: DraftLine = {
			key: 'record',
			label: 'Record',
			value: record.name,
			mark: picked || f.named ? 'answer' : f.answers.record ? 'file' : 'unsure',
			note: f.answers.record ? this.#theirs(record.owners) : 'the best match: the town and the kind'
		};
		// once saved, the record's value is the new one: the line keeps the value it had before Confirm
		const before = f.answers.before === undefined ? record.value : Number(f.answers.before);
		const delta = after - before;
		const net = totals(h, HOUSEHOLD).net;
		const deltaGbp = Number(convert(String(delta), record.ccy, 'GBP', h.rates));
		const lines: DraftLine[] = [
			recordLine,
			{
				key: 'value',
				label: 'Value',
				value: `${money(before)} → ${money(after)}`,
				mark: 'file',
				change: {
					before: { amount: String(before), currency: record.ccy },
					after: { amount: String(after), currency: record.ccy }
				}
			},
			{ key: 'valued', label: 'Valued on', value: dayLabel(v.day), mark: 'file' },
			{
				key: 'change',
				label: 'Change',
				value: `${money(Math.abs(delta))} ${delta >= 0 ? 'more' : 'less'}`,
				mark: 'worked'
			},
			{
				key: 'networth',
				label: 'Net worth',
				value: `${pounds(net)} → ${pounds(net + deltaGbp)}`,
				mark: 'worked',
				change: { before: gbp(net), after: gbp(net + deltaGbp) }
			}
		];
		if (saved) return lines.slice(0, 3).map(({ mark: _, ...l }) => ({ ...l, mark: 'said' }));
		return lines;
	}

	#theirs(owners: readonly Share[]): string {
		const [first] = owners;
		if (owners.length === 1 && first) return `${this.#name(first[0])}’s, all of it`;
		return this.#whoseWords(owners);
	}

	#source(f: FileFlow): FileSource {
		if (f.kind === 'holding')
			return {
				id: f.file.id,
				name: f.file.name,
				count: '4 lines · pages 1 and 2',
				lines: FACTSHEET.map((l) => ({
					label: l.label,
					words: l.words,
					where: l.confidence < SURE ? `${l.where} · not sure` : l.where,
					...(l.confidence < SURE ? { unsure: true } : {})
				}))
			};
		const v = f.value;
		return {
			id: f.file.id,
			name: f.file.name,
			count: v?.count ?? '',
			lines: (v?.lines ?? []).map((l) => {
				const unsure = l.confidence < SURE && f.answers.record === undefined;
				return {
					label: l.label,
					words: l.words,
					where: unsure ? `${l.where} · not sure` : l.where,
					...(unsure ? { unsure: true } : {})
				};
			})
		};
	}

	#over(f: FileFlow): string {
		const h = this.host.household();
		if (f.state === 'reading') return 'From your file';
		const what = f.kind === 'holding' ? 'New holding' : 'New value';
		if (f.state === 'saved' || f.state === 'cancelled') return what;
		const file = f.kind === 'holding' || f.file.name.toLowerCase().endsWith('.pdf') ? 'file' : 'screenshot';
		const whose = f.sender === h.me ? 'your' : `${this.#name(f.sender)}’s`;
		return `${what} · from ${whose} ${file}`;
	}

	#title(f: FileFlow): string {
		if (f.kind === 'holding') return factsheetRecord(this.host.household())?.name ?? FACTSHEET[0]?.value ?? '';
		const record = this.#record(f);
		return `${record?.name ?? ''} · value`;
	}

	#hint(f: FileFlow): string {
		const h = this.host.household();
		if (f.kind === 'holding') return `${HINT_READY} Confirm saves exactly these lines, and the change names the file.`;
		const record = this.#record(f);
		if (!record) return HINT_READY;
		const checkIn = h.scenes.check_ins.find(
			(c) => c.record === record.id && c.when.slice(0, 10) === h.today && h.answerOf(c.id) === undefined
		);
		if (checkIn && f.sender === f.reader)
			return `${HINT_READY} Confirm answers the check-in for ${record.name} with this value.`;
		const [first] = record.owners;
		const whose = record.owners.length === 1 && first ? `${this.#name(first[0])}’s ` : '';
		const file = f.sender === f.reader ? 'the file' : `${this.#name(f.sender)}’s file`;
		return `${HINT_READY} Confirm saves this value to ${whose}${record.name}, and the change names ${file}.`;
	}

	#body(f: FileFlow): DraftBody {
		const done = f.state === 'saved' || f.state === 'cancelled';
		const lines = f.state === 'reading' ? [] : this.#lines(f, f.state === 'saved');
		const question = this.#question(f);
		const left = this.#left(f).length;
		const hash = f.committed ?? draftHash(this.#lines(f, false));
		const tech: TechRow[] = [
			{
				label: 'Read by',
				value: 'the file reader · no tools',
				note: 'a strict schema: each field’s source words and confidence'
			},
			{ label: 'Draft', value: `flow ${f.flow} · hash ${shortHash(hash)}`, note: 'Confirm commits exactly this draft' }
		];
		return {
			over: this.#over(f),
			title: f.state === 'reading' ? '' : this.#title(f),
			state: f.state === 'asking' && !question ? 'ready' : f.state,
			lines,
			...(question ? { question } : {}),
			...(question && left > 1 ? { left } : {}),
			...(done ? {} : { hint: this.#hint(f) }),
			...(done && f.note ? { note: f.note } : {}),
			tech,
			...(f.at ? { at: f.at } : {}),
			flow: f.flow,
			hash,
			source: this.#source(f)
		};
	}

	#cardOf(f: FileFlow): DraftCard {
		if (f.state === 'asking' && !this.#question(f)) f.state = 'ready';
		const body = this.#body(f);
		const plain = body.title === '' ? 'your file' : body.title;
		const q = body.question;
		const ask = q ? [q.q, q.chips.length > 0 ? `${orList(q.chips.map((x) => x.label))}.` : ''].join(' ').trim() : '';
		const fallback = {
			reading: `Reading your file: ${f.file.name}.`,
			asking: `Not saved yet: ${plain}, from ${f.file.name}. ${ask}`.trim(),
			ready: `Not saved yet: ${plain}, from ${f.file.name}. Ready to confirm.`,
			editing: `Editing: ${plain}.`,
			saved: `Saved: ${plain}, from ${f.file.name}.`,
			cancelled: `Cancelled, nothing was saved: ${plain}.`,
			expired: `Expired, nothing was saved: ${plain}.`
		}[f.state];
		const editing = f.state === 'editing';
		const keys = new Set(this.#asks(f));
		return {
			type: 'draft',
			version: CARD_SCHEMA_VERSION,
			id: f.cardId,
			fallback,
			body: editing ? { ...body, lines: body.lines.map((l) => (keys.has(l.key) ? { ...l, edit: true } : l)) } : body
		};
	}

	#card(f: FileFlow): void {
		this.host.emit('card', { card: this.#cardOf(f) });
	}

	#end(f: FileFlow): void {
		f.state = 'cancelled';
		f.at = this.host.now().toISOString();
		this.#card(f);
	}

	/** Confirm: exactly the lines on screen are written, the row names the file, every open door is told. Only an admin
	 * saves (R1-f7). The file is fed first (R1-f52): a file Files no longer holds, or one already fed, refuses the save
	 * and nothing is written. True when it was written. */
	#save(f: FileFlow): boolean {
		const h = this.host.household();
		if (!this.#admin(h.me)) return false;
		const now = this.host.now();
		const wall = this.host.days.wall(now);
		const at = `${wall.date}T${wall.time}`;
		const committed = draftHash(this.#lines(f, false));
		const before = totals(h, HOUSEHOLD).net;
		const read = {
			by: 'by the file reader, then confirmed',
			lines: this.#lines(f, false)
				.filter((l) => l.mark === 'file' || l.mark === 'answer')
				// a figure is kept as money, so Files masks it under Hide amounts
				.map((l) => ({
					label: l.label,
					value:
						l.change?.after ??
						(f.kind === 'holding' && l.key === 'value'
							? { amount: f.answers.value ?? '0', currency: 'GBP' as Currency }
							: l.value)
				}))
		};
		let record: string;
		if (f.kind === 'holding') {
			const existing = factsheetRecord(h);
			// household-v5 already holds the fund the factsheet names: the net worth before is the household without it,
			// as the scripted chat says "before the new savings" (MA-208), so the line reads as the boards' new holding
			const without = existing ? totalsWithout(h, existing.id).net : before;
			const asset: StubAsset = {
				...(existing ?? {}),
				id: existing?.id ?? 'balanced',
				kind: 'oeic',
				name: this.#title(f),
				account: f.answers.account ?? '',
				country: 'UK',
				ccy: 'GBP',
				owners: this.#owners(f),
				value: Number(f.answers.value ?? '0'),
				liquidity: 'liquid'
			};
			const fed = this.#feed(f, {
				at,
				who: f.reader,
				title: `${asset.name} · added`,
				heading: 'Added from a file',
				about: `${asset.name} · ${asset.account ?? ''}`,
				field: 'Value',
				before: 'No record',
				after: { amount: String(asset.value), currency: 'GBP' },
				record: asset.id,
				owners: asset.owners.map(([id]) => id),
				what: `${asset.name} added to ${asset.account ?? ''}`,
				line: `${asset.name}, ${this.#theirs(asset.owners).replace(/, all of it$/, '')}`,
				read
			});
			if (!fed) return false;
			h.add(asset, now, 'added from a file in the chat');
			record = asset.id;
			const after = totals(h, HOUSEHOLD).net;
			f.note = `In Assets under ${asset.account ?? ''}. Net worth ${pounds(without)} → ${pounds(after)}, on every open door.`;
		} else {
			const asset = this.#record(f);
			const v = f.value;
			if (!asset || !v) return false;
			const after = this.#after(f, asset);
			const money = (n: number) => formatMoney(String(n), asset.ccy, { whole: true });
			const fed = this.#feed(f, {
				at,
				who: f.reader,
				title: `${asset.name} · value`,
				heading: 'Valued from a file',
				about: `${asset.name} · ${this.#theirs(asset.owners)}`,
				field: 'Value',
				before: { amount: String(asset.value), currency: asset.ccy },
				after: { amount: String(after), currency: asset.ccy },
				record: asset.id,
				owners: asset.owners.map(([id]) => id),
				what: `${asset.name} valued at ${money(after)} on ${dayLabel(v.day)}`,
				line: `${asset.name}, ${this.#theirs(asset.owners).replace(/, all of it$/, '')}`,
				read
			});
			if (!fed) return false;
			f.answers.before = String(asset.value);
			h.correctRecord(
				{ recordId: asset.id, field: 'value', value: String(after), was: String(asset.value), by: f.reader, at: now },
				{ ...asset, value: after, valued: v.day }
			);
			const checkIn = h.scenes.check_ins.find((c) => c.record === asset.id && c.when.slice(0, 10) === h.today);
			if (checkIn && f.sender === f.reader && h.answerOf(checkIn.id) === undefined)
				h.answer(checkIn.id, { answer: 'valued from a file', at: now });
			record = asset.id;
			const net = totals(h, HOUSEHOLD).net;
			f.note = `Net worth ${pounds(before)} → ${pounds(net)}, on every open door.`;
		}
		f.committed = committed;
		f.state = 'saved';
		f.at = now.toISOString();
		this.#card(f);
		this.host.emit('records.changed', { record_id: record, reason: f.kind === 'holding' ? 'added' : 'valued' });
		this.host.emit('files.changed', { file: f.file.id });
		return true;
	}

	/** The change's row, naming the file: false when Files refuses it (the file gone, or already fed). */
	#feed(f: FileFlow, change: FedChange): boolean {
		try {
			this.host.ledger().feed(f.file.id, change);
			return true;
		} catch {
			return false;
		}
	}

	#admin(id: string): boolean {
		return this.host.household().member(id)?.admin === true;
	}

	#name(id: string): string {
		return this.host.household().member(id)?.name ?? id;
	}
}

/** Whether the member's words name a record: its name, or the word before its comma ("Home"). */
function named(words: string): (a: StubAsset) => boolean {
	const said = words.toLowerCase();
	return (a) => {
		const name = a.name.toLowerCase();
		const [first = name] = name.split(/[,·]/);
		return (
			said.includes(name) ||
			said.includes(first.trim()) ||
			name
				.split(', ')
				.slice(1)
				.some((w) => said.includes(w))
		);
	};
}

/** A file's size back from its description, in KB: "486 KB", "2.1 MB". */
export function sizeKb(meta: string): number {
	const m = /([\d.]+)\s*(bytes|KB|MB)\s*$/.exec(meta);
	if (!m?.[1]) return 0;
	const n = Number(m[1]);
	return m[2] === 'MB' ? Math.round(n * 1024) : m[2] === 'bytes' ? Math.round(n / 1024) : n;
}

/** The description the bubble keeps once the file is kept: its pages or its shape, read by the reader. */
export function keptMeta(meta: string, known: Pick<KnownFile, 'shape'> | undefined): string {
	if (!known) return meta;
	const parts = meta.split(' · ');
	if (parts.length > 2) return meta;
	const [kind = '', size = ''] = parts;
	return [kind, known.shape, size].filter(Boolean).join(' · ');
}
