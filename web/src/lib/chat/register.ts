/** The scripted chat's registering (MA-197; board Web v4 · Register in the chat 1a, the pick of Tue 1 Dec 2026): a
 * sentence that names a record gets one draft card, from the first reply, with every line of its kind marked where it
 * came from and the one question still open on its own line. Answers, tapped or typed, fill the card in place; Edit
 * reopens a line; Confirm saves exactly the lines on screen into the stub household, and the card edits in place to
 * Saved. A draft left a day with no answer is cleared. A kind MyPaisa does not know is proposed from the templates on
 * its own card, its generated checks run on it in place, and Approve, behind the second check, approves it; a member
 * who is not an admin is refused politely and told who can. Every value comes from the stub (`#lib/stub/register.ts`);
 * the draft tools (MA-197's backend) and the evals job (MA-254) replace it behind the chat api. */
import {
	draftHash,
	orList,
	shortHash,
	type DraftBody,
	type DraftCard,
	type DraftQuestion,
	type DraftState
} from '#lib/cards/draft.ts';
import type { KindBody, KindCard, KindChecks } from '#lib/cards/kind-approval.ts';
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import type { StubHousehold } from '#lib/stub/household.ts';
import { adminOf } from '#lib/stub/plan-state.ts';
import {
	BONDS_SPEC,
	BONDS_WORDS,
	bondsOwner,
	CHECK_GROUPS,
	failing as failingCases,
	KIND,
	expiredDay,
	specFor,
	type Ctx,
	type KindRun,
	type RecordSpec,
	type Slot
} from '#lib/stub/register.ts';
import { HOUSEHOLD, totals } from '#lib/stub/sums.ts';
import { timeOf } from './days.ts';
import type { CardAction, OpenAsk, Outgoing } from './transport.ts';

/** What the script needs from the transport it runs in. */
export interface RegisterHost {
	emit(event: string, data: Record<string, unknown>): void;
	/** Runs `fn` after `ms` on the transport's clock; returns a cancel. */
	later(fn: () => void, ms: number): () => void;
	now(): Date;
	household(): StubHousehold | undefined;
}

/** A day of silence clears an open draft (ARCHITECTURE §7, `PendingAction.expires_at`). */
export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
/** How long the engine takes to read a sentence into its draft, and between two steps of a kind's checks. */
export const READ_MS = 600;
export const CHECK_STEP_MS = 450;
const CASES_PER_STEP = 3;

export const ADD_ANYTHING_REPLY =
	'Tell me what it is in your own words: what it is, where it’s held, how much, and whose. For example “£5,000 in Monzo savings” or “our flat in Pune, half each”. I’ll ask for anything missing, one thing at a time, and nothing is saved until you tap Confirm.';
export const KIND_INTRO =
	'Premium Bonds aren’t a kind MyPaisa knows yet. Here is one from the templates for you to approve; its checks run first.';
export const NOTHING_SAVED = 'Nothing saved';

interface Flow {
	h: StubHousehold;
	spec: RecordSpec;
	turn: string;
	cardId: string;
	flow: string;
	words: string;
	answers: Record<string, string>;
	state: DraftState;
	/** The chip that asked for typed words next. */
	pending?: string | undefined;
	/** The line Edit reopened, and what it said. */
	reopen?: { key: string; was: string; chosen?: string } | undefined;
	/** Why a typed answer is asked again. */
	again?: string | undefined;
	touched: number;
	/** The hash Confirm committed. */
	committed?: string;
	at?: string;
	note?: string | undefined;
	/** The record Confirm wrote, for the saved card's row that opens it (MA-80). */
	saved?: string;
}

interface KindFlow {
	h: StubHousehold;
	turn: string;
	cardId: string;
	run: KindRun;
	attempt: number;
	done: number;
	state: KindBody['state'];
	asked: string;
	at?: string | undefined;
	checkedWith?: string;
	/** The member the sentence asked to register them for, so the draft follows the approval. */
	forOther: boolean;
}

export class RegisterScript {
	readonly #flows = new Map<string, Flow>();
	readonly #kinds = new Map<string, KindFlow>();
	/** The refusals answered, by turn, with the household they were for. */
	readonly #refusals = new Map<string, StubHousehold>();
	#approved = false;
	#n = 0;

	constructor(
		private readonly host: RegisterHost,
		/** How the kind's first run goes in the preview (`?kind=fail`). */
		private readonly run: KindRun = 'pass'
	) {}

	/** Whether a card is one of this script's. */
	owns(cardId: string): boolean {
		return this.#flows.has(cardId) || this.#kinds.has(cardId);
	}

	/** Answers a member's message when it registers, refuses, or answers the open draft's question; false leaves it. */
	answer(message: Outgoing): boolean {
		return this.start(message) || (this.open()?.take(message) ?? false);
	}

	/** The newest draft's open question, for typed words (R2-f1). */
	open(): OpenAsk | undefined {
		const f = [...this.#flows.values()].findLast((x) => x.state === 'asking' || x.state === 'ready');
		if (!f || !this.#slot(f)) return undefined;
		return { id: f.cardId, take: (message) => this.#typed(f, message.text.trim()) };
	}

	/** Words that register a record, propose a new kind or ask for Add anything, or their refusal to a member who is not
	 * an admin; false leaves them to the rest. `named` (R2-f1): only words no open card could take as its answer: a record
	 * described with a figure ("£5,000 in Monzo savings"), Premium Bonds, Add anything. A record named alone ("Parag
	 * Parikh", "the flat in Pune") is a guided flow's answer while one asks, so the chat starts it only after that. */
	start(message: Outgoing, named = false): boolean {
		const h = this.host.household();
		if (!h) return false;
		const text = message.text.trim();
		const found = specFor(text);
		const spec = found && (!named || /\d/.test(text)) ? found : undefined;
		const bonds = BONDS_WORDS.test(text);
		const add = /^add anything\.?$/i.test(text);
		if (!h.members.some((m) => m.id === h.me && m.admin) && (spec || bonds || add)) {
			this.#refuse(message.id, h, bonds);
			return true;
		}
		if (add) {
			this.host.later(() => {
				this.host.emit('message', { id: message.id, role: 'agent', text: ADD_ANYTHING_REPLY });
			}, READ_MS);
			return true;
		}
		if (spec) {
			this.#start(h, spec, message.id, text);
			return true;
		}
		if (bonds) {
			const other =
				/\bfor (her|him|them)\b/i.test(text) ||
				h.members.some((m) => m.id !== h.me && text.toLowerCase().includes(m.name.toLowerCase()));
			if (this.#approved) this.#start(h, BONDS_SPEC, message.id, text);
			else this.#propose(message.id, h, other);
			return true;
		}
		return false;
	}

	/** A chip: an answer on a draft's question, or "What's registered for me" under a refusal. */
	choose(messageId: string, chipId: string): boolean {
		const refused = this.#refusals.get(messageId);
		if (refused && chipId === 'mine') {
			this.host.emit('chosen', { message_id: messageId, chip_id: chipId });
			this.#mine(messageId, refused);
			return true;
		}
		const f = [...this.#flows.values()].find((x) => x.turn === messageId);
		const slot = f ? this.#slot(f) : undefined;
		if (!f || !slot || f.pending || !slot.chips.some((c) => c.id === chipId)) return false;
		if (slot.follow?.[chipId]) {
			f.pending = chipId;
			f.again = undefined;
		} else {
			this.#set(f, slot, chipId);
		}
		this.#touch(f);
		return true;
	}

	tap(cardId: string, action: CardAction): void {
		const k = this.#kinds.get(cardId);
		if (k) {
			this.#tapKind(k, action);
			return;
		}
		const f = this.#flows.get(cardId);
		if (!f) return;
		const open = f.state === 'asking' || f.state === 'ready' || f.state === 'editing';
		if (action === 'confirm' && f.state === 'ready') this.#save(f);
		else if (action === 'cancel' && open) this.#end(f, 'cancelled');
		else if (action === 'edit' && f.state === 'ready') this.#editing(f, true);
		else if (action === 'draft.done' && f.state === 'editing') this.#editing(f, false);
		else if (action.startsWith('draft.line.') && f.state === 'editing') this.#reopen(f, action.slice(11));
		else if (action === 'draft.again' && f.state === 'expired')
			this.#start(f.h, f.spec, `${f.turn}.${this.#next()}`, f.words);
	}

	// ── drafts ──

	#ctx(f: { h: StubHousehold }): Ctx {
		return { h: f.h, now: this.host.now() };
	}

	#next(): string {
		this.#n += 1;
		return String(this.#n);
	}

	#start(h: StubHousehold, spec: RecordSpec, turn: string, words: string): void {
		const cardId = `${turn}.draft`;
		const f: Flow = {
			h,
			spec,
			turn,
			cardId,
			flow: `f-${draftHash([{ key: 'turn', value: turn }]).slice(0, 4)}`,
			words,
			answers: { ...spec.start(words) },
			state: 'reading',
			touched: this.host.now().getTime()
		};
		this.#flows.set(cardId, f);
		this.host.emit('message', { id: turn, role: 'agent', text: '', cards: [this.#card(f)] });
		this.host.later(() => {
			this.#touch(f);
		}, READ_MS);
	}

	/** The question open now: a reopened line's, else the first not answered. */
	#slot(f: Flow): Slot | undefined {
		const c = this.#ctx(f);
		const slots = f.spec.slots(f.answers, c);
		const key = f.reopen?.key;
		if (key) return [...slots, ...(f.spec.edits?.(f.answers, c) ?? [])].find((s) => s.key === key);
		return slots.find((s) => f.answers[s.key] === undefined);
	}

	#set(f: Flow, slot: Slot, value: string): void {
		f.answers[slot.key] = value;
		if (f.reopen && f.spec.edits?.(f.answers, this.#ctx(f)).some((s) => s.key === slot.key))
			f.answers.edited = slot.key;
		if (slot.key === 'whose' && value !== 'joint') delete f.answers.shares;
		f.pending = undefined;
		f.reopen = undefined;
		f.again = undefined;
	}

	/** Typed words: the open question's answer, if they read as one. */
	#typed(f: Flow, text: string): boolean {
		const slot = this.#slot(f);
		if (!slot) return false;
		const read = slot.read(text, f.pending);
		if (read === undefined && !f.pending) return false;
		if (typeof read === 'string') this.#set(f, slot, read);
		else f.again = read?.again ?? `That didn’t read as an answer. ${this.#question(f, slot).hint}`;
		this.#touch(f);
		return true;
	}

	#editing(f: Flow, on: boolean): void {
		f.state = on ? 'editing' : 'ready';
		this.#touch(f);
	}

	/** Edit: the line's question again, its old answer kept until a new one replaces it. */
	#reopen(f: Flow, key: string): void {
		const line = f.spec.lines(f.answers, this.#ctx(f)).find((l) => l.key === key);
		if (!line) return;
		const answered = f.answers[key];
		f.reopen = { key, was: line.value, ...(answered ? { chosen: answered } : {}) };
		f.state = 'asking';
		this.#touch(f);
	}

	/** Every change: the state follows the questions left, the card edits in place, and the day of silence restarts. */
	#touch(f: Flow): void {
		if (f.state === 'reading' || f.state === 'asking' || f.state === 'ready') {
			const slot = this.#slot(f);
			f.state = !slot || (slot.optional && !f.reopen && !f.pending) ? 'ready' : 'asking';
		}
		const at = this.host.now().getTime();
		f.touched = at;
		this.host.emit('card', { card: this.#card(f) });
		this.host.later(() => {
			this.#expire(f, at);
		}, DRAFT_TTL_MS);
	}

	#expire(f: Flow, at: number): void {
		const open = f.state === 'asking' || f.state === 'ready' || f.state === 'editing';
		if (!open || f.touched !== at || this.host.now().getTime() - at < DRAFT_TTL_MS) return;
		f.note = 'This draft waited a day with no answer, so it was cleared. Nothing was saved, and nothing else changed.';
		this.#end(f, 'expired');
	}

	#end(f: Flow, state: 'cancelled' | 'expired'): void {
		f.state = state;
		f.at = this.host.now().toISOString();
		this.host.emit('card', { card: this.#card(f) });
	}

	/** Confirm: exactly the draft on screen is written, as the api does after a write (ARCHITECTURE §19.5): the record
	 * is kept, then every open door is told, and the card edits in place to Saved. */
	#save(f: Flow): void {
		const c = this.#ctx(f);
		f.committed = draftHash(f.spec.lines(f.answers, c));
		const asset = f.spec.asset(f.answers, c);
		const isNew = !c.h.assets.some((a) => a.id === asset.id);
		const before = Math.round(totals(c.h, HOUSEHOLD).net);
		c.h.add(asset, this.host.now(), 'added in the chat');
		const after = Math.round(totals(c.h, HOUSEHOLD).net);
		const pounds = (n: number) => formatMoney(String(n), 'GBP', { whole: true });
		f.note =
			f.spec.savedNote?.(f.answers, c) ??
			(isNew ? `Net worth ${pounds(before)} → ${pounds(after)}, on every open door.` : undefined);
		f.state = 'saved';
		f.saved = asset.id;
		f.at = this.host.now().toISOString();
		this.host.emit('card', { card: this.#card(f) });
		this.host.emit('records.changed', { record_id: asset.id, reason: 'added' });
	}

	#question(f: Flow, slot: Slot): DraftQuestion {
		const follow = f.pending ? slot.follow?.[f.pending] : undefined;
		const was = f.reopen
			? `It was ${f.reopen.was}. ${slot.chips.length > 0 ? 'Pick again or type it below' : 'Type it below'}; nothing else changes.`
			: undefined;
		return {
			key: slot.key,
			after: slot.after,
			q: follow?.q ?? slot.q,
			chips: follow ? [] : slot.chips,
			hint: f.again ?? was ?? follow?.hint ?? slot.hint,
			prompt: follow?.prompt ?? slot.prompt,
			optional: slot.optional === true && !f.reopen,
			...(f.reopen ? { again: true } : {}),
			...(f.reopen?.chosen ? { chosen: f.reopen.chosen } : {})
		};
	}

	#body(f: Flow): DraftBody {
		const c = this.#ctx(f);
		const done = f.state === 'saved' || f.state === 'cancelled' || f.state === 'expired';
		const slot = done || f.state === 'editing' || f.state === 'reading' ? undefined : this.#slot(f);
		const keys = new Set([...f.spec.slots(f.answers, c), ...(f.spec.edits?.(f.answers, c) ?? [])].map((s) => s.key));
		let lines = done ? f.spec.saved(f.answers, c) : f.spec.lines(f.answers, c);
		if (f.state === 'expired') lines = lines.slice(0, 2);
		if (f.reopen && slot && slot.after !== slot.key) lines = lines.filter((l) => l.key !== slot.key);
		if (f.state === 'editing') lines = lines.map((l) => (keys.has(l.key) ? { ...l, edit: true } : l));
		const hash = f.committed ?? draftHash(f.spec.lines(f.answers, c));
		return {
			over: f.spec.over(c),
			title: f.spec.title(f.answers),
			state: f.state,
			lines: f.state === 'reading' ? [] : lines,
			...(slot ? { question: this.#question(f, slot) } : {}),
			...(f.spec.legend && slot ? { legend: f.spec.legend } : {}),
			...(done ? {} : { hint: f.spec.hint(f.answers, c) }),
			...(f.note && done ? { note: f.note } : {}),
			...(f.state === 'expired' ? { day: expiredDay(c) } : {}),
			tech: [
				...f.spec.tech(f.answers, c),
				{
					label: 'Draft',
					value: `flow ${f.flow} · hash ${shortHash(hash)}`,
					note: 'Confirm commits exactly this draft'
				}
			],
			...(f.at ? { at: f.at } : {}),
			// MA-80 a1: the saved card's foot row opens the record on Assets
			...(f.state === 'saved' && f.saved ? { link: { label: 'Open it on Assets', page: `assets/${f.saved}` } } : {}),
			flow: f.flow,
			hash
		};
	}

	#card(f: Flow): DraftCard {
		const body = this.#body(f);
		const plain = f.spec.plain(f.answers);
		const q = body.question;
		const ask = q ? [q.q, q.chips.length > 0 ? `${orList(q.chips.map((x) => x.label))}.` : ''].join(' ').trim() : '';
		const fallback = {
			reading: `Reading it: ${plain}.`,
			asking: `Not saved yet: ${plain}. ${ask}`.trim(),
			ready: `Not saved yet: ${plain}. Ready to confirm.`,
			editing: `Editing: ${plain}.`,
			saved: `Saved: ${plain}.`,
			cancelled: `Cancelled, nothing was saved: ${plain}.`,
			expired: `Expired, nothing was saved: ${plain}.`
		}[f.state];
		return {
			type: 'draft',
			version: CARD_SCHEMA_VERSION,
			id: f.cardId,
			fallback,
			body
		};
	}

	// ── who may write ──

	/** A member who is not an admin: no draft, nothing saved, and the admin named, without claiming to have told them
	 * (ARCHITECTURE §7: no tool messages anyone but the member it is answering). */
	#refuse(id: string, h: StubHousehold, bonds: boolean): void {
		const admin = adminOf(h);
		const text = bonds
			? `Only an admin can add records here, and Premium Bonds aren’t a kind MyPaisa knows yet. ${admin} is the household’s admin: they can add the kind and register your bonds from their own chat.`
			: `Only an admin can add records here. ${admin} is the household’s admin: they can register it from their own chat.`;
		this.#refusals.set(id, h);
		this.host.later(() => {
			this.host.emit('message', {
				id,
				role: 'agent',
				text,
				meta: NOTHING_SAVED,
				chips: [{ id: 'mine', label: 'What’s registered for me' }]
			});
		}, READ_MS);
	}

	#mine(turn: string, h: StubHousehold): void {
		const mine = h.assets.filter((a) => a.owners.some(([m]) => m === h.me));
		const names = mine.map((a) => (a.owners.length > 1 ? `${a.name} (joint)` : a.name));
		const id = `${turn}.mine`;
		this.host.emit('message', {
			id,
			role: 'agent',
			text:
				names.length > 0
					? `Registered for you: ${names.join(', ')}. Each is on Assets, in your view.`
					: 'Nothing is registered for you yet.'
		});
	}

	// ── a new kind ──

	#propose(turn: string, h: StubHousehold, forOther: boolean): void {
		const now = this.host.now();
		const k: KindFlow = {
			h,
			turn,
			cardId: `${turn}.kind`,
			run: this.run,
			attempt: 1,
			done: 0,
			state: 'open',
			asked: `you, ${dayLabel(h.today)}, ${timeOf(now)}`,
			forOther
		};
		this.#kinds.set(k.cardId, k);
		this.host.later(() => {
			this.host.emit('message', { id: turn, role: 'agent', text: KIND_INTRO, cards: [this.#kindCard(k)] });
			this.#runChecks(k);
		}, READ_MS);
	}

	/** The 24 run a few at a time, the card updating in place. */
	#runChecks(k: KindFlow): void {
		const attempt = k.attempt;
		const step = () => {
			if (k.attempt !== attempt || k.state !== 'open') return;
			k.done = Math.min(k.done + CASES_PER_STEP, 24);
			if (k.done === 24) k.at = this.host.now().toISOString();
			this.host.emit('card', { card: this.#kindCard(k) });
			if (k.done < 24) this.host.later(step, CHECK_STEP_MS);
		};
		this.host.later(step, CHECK_STEP_MS);
	}

	#checks(k: KindFlow): KindChecks {
		const failing = k.run === 'fail' && k.attempt === 1 ? failingCases({ h: k.h, now: this.host.now() }) : [];
		const fails = failing.filter((x) => x.at < k.done);
		let offset = 0;
		const groups = CHECK_GROUPS.map((g) => {
			const run = Math.max(0, Math.min(g.total, k.done - offset));
			const failed = fails.filter((x) => x.group === g.name).length;
			offset += g.total;
			return { name: g.name, total: g.total, run, passed: run - failed };
		});
		const state = k.done < 24 ? 'running' : fails.length > 0 ? 'failed' : 'passed';
		return {
			state,
			groups,
			fails: fails.map(({ group, words, did }) => ({ group, words, did })),
			...(k.at && state !== 'running' ? { at: k.at } : {})
		};
	}

	#kindCard(k: KindFlow): KindCard {
		const checks = this.#checks(k);
		const approved = k.state === 'approved';
		const owner = bondsOwner({ h: k.h, now: this.host.now() });
		const body: KindBody = {
			over: 'New kind',
			title: approved ? `${KIND.title} is a kind now` : KIND.title,
			about: KIND.about,
			lines: KIND.lines.map((l) => ({ ...l })),
			checks,
			state: k.state,
			change: KIND.change,
			asked: k.asked,
			...(k.checkedWith ? { checked_with: k.checkedWith } : {}),
			...(approved && k.forOther ? { note: `Now you can register ${owner}’s bonds for them, with your Confirm.` } : {}),
			...(approved || k.state === 'rejected' ? { at: this.host.now().toISOString() } : {}),
			tech: KIND.tech.map((t) => ({ ...t }))
		};
		const said = {
			open:
				checks.state === 'running'
					? 'its checks are running'
					: checks.state === 'passed'
						? 'its checks passed'
						: 'its checks failed',
			approved: 'approved',
			rejected: 'rejected, nothing was added'
		}[k.state];
		return {
			type: 'kind',
			version: CARD_SCHEMA_VERSION,
			id: k.cardId,
			fallback: `New kind, ${KIND.title}: ${said}.`,
			body
		};
	}

	#tapKind(k: KindFlow, action: CardAction): void {
		if (k.state !== 'open') return;
		const checks = this.#checks(k);
		if (action === 'kind.reject') {
			k.state = 'rejected';
		} else if (action === 'kind.change' && checks.state === 'failed') {
			k.attempt += 1;
			k.done = 0;
			k.at = undefined;
			this.#runChecks(k);
		} else if (action.startsWith('kind.approve.') && checks.state === 'passed') {
			k.state = 'approved';
			k.checkedWith = action === 'kind.approve.apple' ? 'Apple, signed in again' : 'your passkey, Face ID';
			this.#approved = true;
		} else {
			return;
		}
		this.host.emit('card', { card: this.#kindCard(k) });
		if (k.state === 'approved' && k.forOther) this.#start(k.h, BONDS_SPEC, `${k.turn}.bonds`, '');
	}
}
