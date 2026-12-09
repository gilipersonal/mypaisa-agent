/** The scripted chat's guided flows (MA-39, picked 1a; board Web v4 · Guided flows 1a): log a transaction, update a
 * value, change a setting, and add a holding, each a card per question. A tapped answer folds its card in place to one
 * line and the next question comes as the next card; a typed answer is a bubble of the member's, and the question it
 * answers folds under it. What the message already said is one folded card ("from your message") and is not asked; the
 * last answer brings the Confirm card, held in place while the engine works it out. The currency check (MA-156, 1b)
 * asks again in the holding's currency. A question left for a day closes in place (§8.1), as does a Confirm, with Start
 * again. Each member's flows are their own; only an admin changes a record, and a member is refused before any
 * question, their own settings excepted. The words are the board's; every figure is the stub's (`#lib/stub/flows.ts`). */
import type { CardRow, ConfirmBody, ConfirmCard } from '#lib/cards/kinds.ts';
import type { FlowAnswer, QuestionBody, QuestionCard } from '#lib/cards/flow.ts';
import { CARD_SCHEMA_VERSION, type CardEnvelope } from '#lib/cards/types.ts';
import type { Currency } from '#lib/formatting/money.ts';
import { dayLabel, dayParts, shortDay } from '#lib/stub/dates.ts';
import {
	DUE_FIRST,
	HOLDINGS,
	SHORT_LIST,
	VALUED,
	dayFrom,
	holdingNamed,
	holdingNote,
	holdingOf,
	holdingPrice,
	holdingWhere,
	money,
	netWorths,
	nextValuation,
	ownersOf,
	rounded,
	valuedNamed,
	valuedNote,
	whenLabel,
	type FlowScenario
} from '#lib/stub/flows.ts';
import { DEFAULT_MEMBER, type StubAsset, type StubHousehold } from '#lib/stub/household.ts';
import { monzoSavings } from '#lib/stub/records.ts';
import { adminName } from '#lib/stub/record-parts.ts';
import { timeOf } from './days.ts';
import { heard } from './heard.ts';
import type { CardAction, OpenAsk, Outgoing } from './transport.ts';

/** What the script needs from the transport it runs in. */
export interface FlowHost {
	emit(event: string, data: Record<string, unknown>): void;
	/** Runs `fn` after the agent's pause, or after `ms`. */
	after(key: string, fn: () => void, ms?: number): void;
	now(): Date;
	household(): StubHousehold | undefined;
	/** Whose conversation this is: the signed-in member, unless a test says otherwise. */
	member?(): string;
}

type Kind = 'transaction' | 'value' | 'setting' | 'holding';
type State = 'asking' | 'changing' | 'working' | 'confirm' | 'saved' | 'cancelled' | 'closed' | 'undone';

const NAMES: Record<Kind, string> = {
	transaction: 'Log a transaction',
	value: 'Update a value',
	setting: 'Change a setting',
	holding: 'Add a holding'
};
const FIELDS: Record<Kind, string[]> = {
	transaction: ['kind', 'holding', 'amount', 'when'],
	value: ['which', 'value', 'from'],
	setting: ['setting', 'start', 'until', 'red'],
	holding: ['what', 'balance', 'whose']
};
/** Each answer's name on its folded line. */
const LABEL = {
	kind: 'Kind',
	holding: 'Holding',
	amount: 'Amount',
	when: 'When',
	which: 'Which',
	value: 'Value',
	from: 'From',
	setting: 'Setting',
	start: 'From',
	until: 'Until',
	red: 'Red alerts',
	whose: 'Whose',
	change: 'Change'
} as const satisfies Record<string, string>;
const DAY_MS = 86_400_000;
const NOTHING = 'Nothing is saved until you tap Confirm.';
const VERB: Record<string, string> = { bought: 'Bought', sold: 'Sold', dividend: 'Dividend', fee: 'Fee' };
const FROM: Record<string, string> = { estimate: 'Your estimate', valuer: 'A valuer', statement: 'A statement' };
const WEEKDAY: Record<string, string> = {
	Mon: 'Monday',
	Tue: 'Tuesday',
	Wed: 'Wednesday',
	Thu: 'Thursday',
	Fri: 'Friday',
	Sat: 'Saturday',
	Sun: 'Sunday'
};

const LOG = /^(?:i want to )?log (?:a )?(?:transaction|money)\b/i;
const PUT =
	/^i (put|invested|bought|sold|paid in)\s+([£₹]\s?[\d,]+(?:\.\d+)?|[\d,]+(?:\.\d+)?\s?(?:rupees|rs\.?|pounds))\s+(?:into|in|of|from)\s+(?:the\s+)?(.+?)(?:\s+(today|yesterday))?\.?$/i;
/** MA-35: "Log money into Balanced", the chip that follows a holding named in a reply. */
const LOG_INTO = /^log money (?:into|in) (.+?)\.?$/i;
const UPDATE = /^update (?:a )?value\b/i;
const UPDATE_OF = /^update (.+?)['’]s value\.?$/i;
const PINGS = /\bno (?:pings|notifications|alerts|pushes)(?: after (\d{1,2})(?::(\d\d))?\s?(am|pm)?)?/i;
const SETTING = /^change a setting\b|\bquiet hours\b/i;
const ADD_HOLDING = /^add £\s?([\d,]+(?:\.\d+)?)\s+in\s+monzo(?: savings)?\.?$/i;

interface Msg {
	id: string;
	at: string;
	cards: CardEnvelope[];
}

interface Flow {
	id: string;
	member: string;
	kind: Kind;
	/** The first words, sent again by Start again. */
	words: string;
	from?: string;
	values: Record<string, string>;
	given: string[];
	/** The fields asked, in order, for "2 of 4". */
	asked: string[];
	/** A transaction typed in another currency than its holding's (MA-156): kept for the Confirm's words. */
	typed?: { amount: number; ccy: Currency };
	recorded?: 'ecb' | 'typed';
	/** The holding list kept to one currency, after "A rupee holding instead". */
	only?: Currency;
	state: State;
	asking?: { field: string; card: string; at: Date };
	confirm?: { card: string; at: Date };
	/** MA-34 (e1): a saved change to one record, with the record as it was before and as the save left it. Undo is an
	 * admin's until the record next changes: when the record is no longer what the save left, Undo leaves the card. */
	undo?: { was: StubAsset; left: StubAsset; row: string };
	/** The record's name once Undo has left the card, so a stale tap can say why. */
	undoGone?: string;
	messages: Msg[];
}

const isQuestion = (c: CardEnvelope): c is QuestionCard => c.type === 'question';

export class FlowScript {
	#flows: Flow[] = [];
	#seq = 0;
	/** Simple (default) or technical: every Confirm's Technical fold open (ARCHITECTURE §8.1, `/technical`). */
	#technical = false;
	#settings = new Map<string, { start: string; until: string; red: boolean }>();

	constructor(
		private readonly host: FlowHost,
		private readonly scenario?: FlowScenario
	) {}

	/** The member whose conversation this is. */
	get #me(): string {
		return this.host.member?.() ?? this.host.household()?.me ?? DEFAULT_MEMBER;
	}

	#admin(): boolean {
		const h = this.host.household();
		return h === undefined || h.member(this.#me)?.admin === true;
	}

	/** A member's quiet hours, once confirmed. */
	quietHours(member: string): { start: string; until: string; red: boolean } | undefined {
		return this.#settings.get(member);
	}

	/** Whether a card is one of this script's: a question, a fold, or a flow's Confirm. */
	owns(cardId: string): boolean {
		return this.#flows.some((f) => f.messages.some((m) => m.cards.some((c) => c.id === cardId)));
	}

	/** The chat connected: closes what has waited a day, and opens the scenario's moment once (boards 7 and 8). */
	arrive(): void {
		// After the agent's pause, as the check-ins arrive: the conversation is read before anything lands in it.
		this.host.after('flows.arrive', () => {
			const scenario = this.scenario;
			if (scenario && this.#flows.length === 0) this.#seed(scenario);
			this.#sweep();
		});
	}

	/** A member's words this script answers: a flow begun, a typed answer, or a mode. */
	answer(message: Outgoing): boolean {
		return this.start(message) || (this.open()?.take(message) ?? false);
	}

	/** The question a flow asks now, for typed words (R2-f1): its answer, read or asked again; a question ("?") is not
	 * one. The flow with no holding to log to asks for none: it waits for "Add £5,000 in Monzo savings", a flow's own. */
	open(): OpenAsk | undefined {
		this.#sweep();
		const flow = this.#open();
		const asking = flow?.asking;
		if (!flow || !asking || asking.field === 'empty') return undefined;
		return {
			id: asking.card,
			take: (message) => {
				const text = message.text.trim();
				if (text.endsWith('?')) return false;
				this.#typed(flow, message.id, text);
				return true;
			}
		};
	}

	/** A flow begun in its own words, or a mode (/technical, /simple): false leaves the words to the rest. */
	start(message: Outgoing): boolean {
		this.#sweep();
		const text = message.text.trim();
		if (/^\/(technical|simple)$/i.test(text)) {
			this.#technical = text.toLowerCase() === '/technical';
			this.#say(
				message.id,
				this.#technical
					? 'Technical mode is on: every card opens with its Technical fold. /simple closes them again.'
					: 'Simple mode is on: the Technical fold stays shut until you open it. /technical opens them all.'
			);
			return true;
		}
		return this.#begin(message, text);
	}

	/** A tap on one of this script's cards: an answer, Cancel, a folded line, Edit, Confirm, Start again, Open. */
	tap(cardId: string, action: CardAction): void {
		this.#sweep();
		const flow = this.#flows.find((f) => f.messages.some((m) => m.cards.some((c) => c.id === cardId)));
		if (!flow) return;
		if (action.startsWith('go.')) return; // Open: the door goes to the record's page (MA-80); nothing is said
		const id = action.startsWith('flow.') ? action.slice(5) : action;
		if (id === 'again') this.#again(flow);
		else if (id === 'tell') this.#tell(flow, cardId);
		else if (id === 'add') this.#addFirst(flow, cardId);
		else if (flow.confirm?.card === cardId) this.#confirmTap(flow, id);
		else if (id === 'reopen') this.#reopenFold(flow, cardId);
		else if (flow.asking?.card === cardId) {
			if (id === 'cancel') this.#cancel(flow);
			else if (id.startsWith('change:')) this.#change(flow, id.slice(7));
			else this.#tapped(flow, id);
		}
	}

	/* ---------- starting ---------- */

	#begin(message: Outgoing, text: string): boolean {
		const h = this.host.household();
		const put = PUT.exec(text);
		const updateOf = UPDATE_OF.exec(text);
		const pings = PINGS.exec(text);
		const addHolding = ADD_HOLDING.exec(text);
		const kind: Kind | undefined =
			LOG.test(text) || put
				? 'transaction'
				: updateOf || UPDATE.test(text)
					? 'value'
					: pings || SETTING.test(text)
						? 'setting'
						: addHolding
							? 'holding'
							: undefined;
		if (!kind || !h) return false;
		// Only an admin changes a record: a member is told at once, before any question (board 6). Their settings are their own.
		if (kind !== 'setting' && !this.#admin()) {
			this.#refuse(message.id, text, put);
			return true;
		}
		const flow = this.#flow(kind, message, text);
		if (kind === 'transaction') {
			if (!HOLDINGS.some((x) => h.assets.some((a) => a.id === x.id))) {
				this.#empty(flow);
				return true;
			}
			if (put) this.#givenPut(flow, put);
			// MA-35 (b1): "Log money into Balanced", the chip after a holding is named: the holding is given.
			const into = put ? undefined : holdingNamed(LOG_INTO.exec(text)?.[1] ?? '');
			if (into) this.#give(flow, 'holding', into.id);
		} else if (kind === 'value' && updateOf?.[1]) {
			const asset = valuedNamed(h, updateOf[1]);
			if (asset) this.#give(flow, 'which', asset.id);
		} else if (kind === 'setting') {
			if (pings || /quiet hours/i.test(text)) this.#give(flow, 'setting', 'quiet');
			if (pings?.[1]) this.#give(flow, 'start', clock(pings[1], pings[2], pings[3]));
		} else if (addHolding?.[1]) {
			this.#give(flow, 'what', 'monzo_savings');
			this.#give(flow, 'balance', addHolding[1].replaceAll(',', ''));
			this.#give(flow, 'whose', this.#me);
		}
		flow.asked = FIELDS[kind].filter((f) => !flow.given.includes(f));
		const msg = this.#msg(flow, message.id);
		if (flow.given.length > 0) msg.cards.push(this.#givenFold(flow));
		this.#next(flow, msg);
		return true;
	}

	#flow(kind: Kind, message: Outgoing, words: string): Flow {
		const flow: Flow = {
			id: message.id,
			member: this.#me,
			kind,
			words,
			...(message.from ? { from: message.from } : {}),
			values: {},
			given: [],
			asked: [],
			state: 'asking',
			messages: []
		};
		this.#flows.push(flow);
		return flow;
	}

	#give(flow: Flow, field: string, value: string): void {
		flow.values[field] = value;
		flow.given.push(field);
	}

	/** "I put £200 into Balanced today": the kind, the holding, the amount and the day (MA-38). */
	#givenPut(flow: Flow, put: RegExpExecArray): void {
		const [, verb = '', amountWords = '', holdingWords = '', day] = put;
		this.#give(flow, 'kind', /sold/i.test(verb) ? 'sold' : 'bought');
		const holding = holdingNamed(holdingWords);
		if (holding) this.#give(flow, 'holding', holding.id);
		const typed = amountOf(amountWords);
		const h = this.host.household();
		const ccy = holding ? h?.assets.find((a) => a.id === holding.id)?.ccy : undefined;
		if (typed && ccy && typed.ccy !== ccy) flow.typed = typed;
		else if (typed) this.#give(flow, 'amount', String(typed.amount));
		if (day && h) this.#give(flow, 'when', day.toLowerCase() === 'today' ? h.today : dayFrom(h, -1));
	}

	/* ---------- the cards ---------- */

	#msg(flow: Flow, id: string, at: Date = this.host.now()): Msg {
		const msg = { id, at: at.toISOString(), cards: [] };
		flow.messages.push(msg);
		return msg;
	}

	#id(flow: Flow, what: string): string {
		this.#seq += 1;
		return `${flow.id}.${what}.${String(this.#seq)}`;
	}

	#emit(msg: Msg): void {
		this.host.emit('message', { id: msg.id, role: 'agent', text: '', at: msg.at, cards: msg.cards });
	}

	#where(flow: Flow, cardId: string): Msg | undefined {
		return flow.messages.find((m) => m.cards.some((c) => c.id === cardId));
	}

	#replace(flow: Flow, cardId: string, next: CardEnvelope | undefined): void {
		const msg = this.#where(flow, cardId);
		if (!msg) return;
		msg.cards = next ? msg.cards.map((c) => (c.id === cardId ? next : c)) : msg.cards.filter((c) => c.id !== cardId);
		this.#emit(msg);
	}

	#card<T extends QuestionCard | ConfirmCard>(type: T['type'], id: string, fallback: string, body: T['body']): T {
		return { type, version: CARD_SCHEMA_VERSION, id, fallback, body } as T;
	}

	/** The newest message of the flow, unless the day has turned since: the next card then comes under today (board 7). */
	#tail(flow: Flow): Msg {
		const last = flow.messages.at(-1);
		const now = this.host.now();
		if (last && sameDay(new Date(last.at), now)) return last;
		return this.#msg(flow, this.#id(flow, 'day'), now);
	}

	/** What the member's message gave: one folded card of its own, every answer ticked. */
	#givenFold(flow: Flow): QuestionCard {
		const rows = flow.given.map((f) => this.#row(flow, f));
		const head = `${NAMES[flow.kind]} · ${flow.from ? 'from its page' : 'from your message'}`;
		return this.#card<QuestionCard>(
			'question',
			this.#id(flow, 'given'),
			`${head}: ${rows.map((r) => `${r.label} ${r.value}`).join(', ')}.`,
			{ over: head, title: NAMES[flow.kind], state: 'folded', answers: [], fold: { head, rows } }
		);
	}

	/** An answered question's line: "Holding · Balanced". */
	#row(flow: Flow, field: string): CardRow {
		const h = this.host.household();
		const v = flow.values[field] ?? '';
		switch (field) {
			case 'kind':
				return { label: 'Kind', value: VERB[v] ?? v };
			case 'holding':
				return { label: 'Holding', value: holdingOf(v)?.short ?? v };
			case 'amount':
				return flow.recorded === 'ecb'
					? { label: 'Recorded', value: 'the ECB estimate' }
					: { label: 'Amount', value: money(Number(v), this.#ccy(flow)) };
			case 'when':
				return { label: 'When', value: h ? whenLabel(h, v) : v };
			case 'which':
				return { label: 'Which', value: h?.assets.find((a) => a.id === v)?.name ?? v };
			case 'value':
				return { label: 'Value', value: money(Number(v), this.#asset(flow)?.ccy ?? 'GBP') };
			case 'from':
				return { label: 'From', value: FROM[v] ?? v };
			case 'setting':
				return { label: 'Setting', value: 'Quiet hours' };
			case 'start':
				return { label: 'From', value: v };
			case 'until':
				return { label: 'Until', value: v };
			case 'red':
				return { label: 'Red alerts', value: v === 'yes' ? 'Yes, red alerts only' : 'No, hold them too' };
			case 'what':
				return { label: 'What', value: 'Savings account · Monzo' };
			case 'balance':
				return { label: 'Balance', value: money(Number(v), 'GBP') };
			default:
				return { label: 'Whose', value: h?.member(v)?.name ?? v };
		}
	}

	#holding(flow: Flow) {
		return holdingOf(flow.values.holding ?? '');
	}

	#asset(flow: Flow): StubAsset | undefined {
		const id = flow.kind === 'value' ? flow.values.which : flow.values.holding;
		return this.host.household()?.assets.find((a) => a.id === id);
	}

	#ccy(flow: Flow): Currency {
		return this.#asset(flow)?.ccy ?? 'GBP';
	}

	#over(flow: Flow, field: string): string {
		const n = flow.asked.indexOf(field) + 1;
		const of = flow.asked.length;
		return `${NAMES[flow.kind]} · ${of <= 1 ? 'one question' : `${String(Math.max(n, 1))} of ${String(of)}`}`;
	}

	/** The question a field asks, as the board draws it. */
	#question(flow: Flow, field: string): QuestionBody {
		const h = this.host.household();
		const base = { over: this.#over(flow, field), state: 'open' as const, cancel: true };
		const type = (label: string): FlowAnswer => ({ id: 'type', label, kind: 'type' });
		switch (field) {
			case 'kind':
				return {
					...base,
					title: 'What kind?',
					answers: Object.entries(VERB).map(([id, label]) => ({ id, label })),
					placeholder: 'Or type your answer'
				};
			case 'holding': {
				const owned = HOLDINGS.filter((x) => {
					const a = h?.assets.find((r) => r.id === x.id);
					return a && (!flow.only || a.ccy === flow.only);
				});
				const short = owned.slice(0, SHORT_LIST);
				const rest = owned.length - short.length;
				const verb = flow.values.kind === 'sold' ? 'From which holding?' : 'Into which holding?';
				return {
					...base,
					title: flow.only ? `${verb.slice(0, -1)}, in rupees?` : verb,
					text: rest > 0 ? 'Your three most used come first.' : 'Every holding that takes money.',
					answers: [
						...short.map((x) => ({ id: x.id, label: x.short })),
						...(rest > 0 ? [{ id: 'more', label: `More (${String(rest)})`, kind: 'more' as const }] : []),
						type('Type the name')
					],
					more: {
						less: 'Fewer',
						items: [
							...owned.flatMap((x) => {
								const a = h?.assets.find((r) => r.id === x.id);
								return a && h ? [{ id: x.id, name: a.name, note: holdingNote(h, a), tile: tileOf(a.ccy) }] : [];
							}),
							{ id: 'new', name: 'Something new', note: 'add it first, then log the money', tile: '+' as const }
						]
					},
					placeholder: 'Or type the holding’s name'
				};
			}
			case 'amount':
				return flow.typed && this.#ccy(flow) !== flow.typed.ccy
					? this.#currencyCheck(flow, base)
					: this.#amountQuestion(flow, base);
			case 'when':
				return {
					...base,
					title: 'When?',
					answers: [
						{ id: 'today', label: 'Today' },
						{ id: 'yesterday', label: 'Yesterday' },
						{ id: 'date', label: 'Pick a date', kind: 'date' }
					],
					date: { today: h?.today ?? '' },
					placeholder: 'Or type a date'
				};
			case 'which': {
				const records = VALUED.flatMap((v) => {
					const a = h?.assets.find((r) => r.id === v.id);
					return a ? [{ v, a }] : [];
				});
				const short = records.slice(0, DUE_FIRST);
				return {
					...base,
					title: 'Which one?',
					text: 'What’s due comes first.',
					answers: [
						...short.map(({ a }) => ({ id: a.id, label: a.name })),
						{ id: 'more', label: `More (${String(records.length - short.length)})`, kind: 'more' },
						type('Type the name')
					],
					more: {
						less: 'Fewer',
						items: [
							...records.map(({ a }) => ({
								id: a.id,
								name: a.name,
								note: h ? valuedNote(h, a) : '',
								tile: tileOf(a.ccy)
							})),
							{ id: 'new', name: 'Something new', note: 'add it first, then log the money', tile: '+' as const }
						]
					},
					placeholder: 'Or type its name'
				};
			}
			case 'value': {
				const a = this.#asset(flow) as (StubAsset & { value_note?: string }) | undefined;
				const was = a ? money(a.value, a.ccy) : '';
				const valued = a?.valued ? `, valued on ${dayLabel(a.valued)}` : a?.value_note ? `, its ${a.value_note}` : '';
				const due = a?.valuation_due
					? a.valuation_due < (h?.today ?? '')
						? `; due since ${shortDay(a.valuation_due)}`
						: `; due ${dayLabel(a.valuation_due)}`
					: '';
				return {
					...base,
					title: `What’s ${a?.name ?? 'it'} worth now?`,
					text: `It was ${was}${valued}${due}.`,
					answers: [{ id: 'still', label: `Still ${was}` }, type('Type an amount')],
					placeholder: 'Or type an amount',
					masked: {
						text: `It was valued${valued.replace(/^, valued/, '')}${due}.`,
						answers: { still: 'Still the same' }
					}
				};
			}
			case 'from':
				return {
					...base,
					title: 'Where’s the figure from?',
					answers: Object.entries(FROM).map(([id, label]) => ({ id, label })),
					placeholder: 'Or type your answer'
				};
			case 'setting':
				return {
					...base,
					title: 'Which setting?',
					answers: [{ id: 'quiet', label: 'Quiet hours' }],
					placeholder: 'Or type your answer'
				};
			case 'start':
			case 'until': {
				const times = field === 'start' ? ['21:00', '22:00', '23:00'] : ['07:00', '08:00', '09:00'];
				return {
					...base,
					title: field === 'start' ? 'Quiet from when?' : 'Quiet until when?',
					answers: [
						...times.map((t) => ({ id: `t:${t}`, label: t })),
						{ id: 'time', label: 'Pick a time', kind: 'time' }
					],
					placeholder: 'Or type a time'
				};
			}
			case 'red':
				return {
					...base,
					title: 'Let red alerts through?',
					text: 'A red alert is time-sensitive: a missed payment, a large spend.',
					answers: [
						{ id: 'yes', label: 'Yes, red alerts only' },
						{ id: 'no', label: 'No, hold them too' }
					],
					placeholder: 'Or type your answer'
				};
			default:
				return {
					...base,
					title: 'Whose is it?',
					answers: (h?.members ?? []).map((m) => ({ id: m.id, label: m.name })),
					placeholder: 'Or type your answer'
				};
		}
	}

	#amountQuestion(flow: Flow, base: Pick<QuestionBody, 'over' | 'state' | 'cancel'>): QuestionBody {
		const x = this.#holding(flow);
		const ccy = this.#ccy(flow);
		const steps = ccy === 'INR' ? [5000, 10000, 25000] : [100, 200, 500];
		const unit = ccy === 'INR' ? 'rupees' : 'pounds';
		return {
			...base,
			title: `How much, in ${unit}?`,
			text: `${x?.short ?? 'It'} is held in ${unit}.`,
			answers: [
				...steps.map((s) => ({ id: `amt:${String(s)}`, label: money(s, ccy) })),
				{ id: 'type', label: 'Type an amount', kind: 'type' }
			],
			placeholder: 'Or type an amount'
		};
	}

	/** MA-156, as picked (1b): the amount asked again in the holding's currency, the ECB estimate one tap, a rupee
	 * holding named; with privacy on, no amount and no rate on the card (1b·4b). */
	#currencyCheck(flow: Flow, base: Pick<QuestionBody, 'over' | 'state' | 'cancel'>): QuestionBody {
		const h = this.host.household();
		const x = this.#holding(flow);
		const typed = flow.typed ?? { amount: 0, ccy: 'INR' as Currency };
		const estimate = rounded(typed.amount / (h?.fx ?? 1), 2);
		const name = x?.short ?? 'It';
		const broker = x?.broker ?? 'the bank';
		return {
			...base,
			title: `${name} is held in pounds. How many pounds arrived?`,
			text: `You typed ${money(typed.amount, typed.ccy)}. Type the pounds from ${broker}’s statement, or send a screenshot of it.`,
			answers: [
				{ id: 'ecb', label: `Use the ECB estimate: ${money(estimate, 'GBP')}` },
				{ id: 'rupee', label: 'A rupee holding instead' },
				{ id: 'type', label: 'Type the pounds', kind: 'type' }
			],
			placeholder: 'Or type the pounds that arrived',
			masked: {
				title: `${name} is held in pounds, and you typed rupees. How many pounds arrived?`,
				text: 'Amounts are hidden. Type the pounds, or send a screenshot of the statement.',
				answers: { ecb: 'Use the ECB estimate' }
			}
		};
	}

	/** Asks the next field not yet answered, or brings the Confirm card. */
	#next(flow: Flow, msg?: Msg): void {
		const h = this.host.household();
		// After "A rupee holding instead", an amount typed in rupees fits a rupee holding as it is.
		if (flow.typed && flow.values.amount === undefined && flow.values.holding && this.#ccy(flow) === flow.typed.ccy) {
			flow.values.amount = String(flow.typed.amount);
			delete flow.typed;
		}
		const field = FIELDS[flow.kind].find((f) => flow.values[f] === undefined);
		const target = msg ?? this.#tail(flow);
		if (!field || !h) {
			this.#working(flow, target);
			return;
		}
		if (!flow.asked.includes(field)) flow.asked.push(field);
		const body = { ...this.#question(flow, field), label: LABEL[field as keyof typeof LABEL] };
		const now = this.host.now();
		const id = this.#id(flow, field);
		target.cards.push(this.#card<QuestionCard>('question', id, this.#plain(body), this.#dated(body, now)));
		flow.state = 'asking';
		flow.asking = { field, card: id, at: now };
		this.#emit(target);
		this.host.after(
			`${id}.expiry`,
			() => {
				this.#sweep();
			},
			DAY_MS + 1000
		);
	}

	#dated(body: QuestionBody, at: Date): QuestionBody {
		return { ...body, asked_at: at.toISOString(), expires_at: new Date(at.getTime() + DAY_MS).toISOString() };
	}

	/** "Log a transaction, question 1 of 4: What kind? Bought, Sold, Dividend or Fee." */
	#plain(body: QuestionBody): string {
		const labels = body.answers.filter((a) => !a.kind).map((a) => a.label);
		const or = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} or ${labels.at(-1) ?? ''}` : (labels[0] ?? '');
		const [name = '', step = ''] = body.over.split(' · ');
		const which = step === 'one question' ? 'one question' : `question ${step}`;
		return `${name}, ${which}: ${body.title}${or ? ` ${or}.` : ''}`;
	}

	/* ---------- answers ---------- */

	/** A tapped answer: the card folds in place to its line, and the next question follows (no bubble: board 1). */
	#tapped(flow: Flow, id: string): void {
		const asking = flow.asking;
		if (!asking) return;
		if (id === 'new') {
			this.#somethingNew(flow);
			return;
		}
		if (!this.#take(flow, asking.field, id)) return;
		this.#fold(flow, asking.card, asking.field);
		this.host.after(`${asking.card}.next`, () => {
			this.#next(flow);
		});
	}

	/** Keeps a tapped answer if it is one the question offers; false leaves the question as it is. */
	#take(flow: Flow, field: string, id: string): boolean {
		const h = this.host.household();
		if (!h) return false;
		if (field === 'amount' && flow.typed && this.#ccy(flow) !== flow.typed.ccy) {
			if (id === 'ecb') {
				flow.values.amount = String(rounded(flow.typed.amount / h.fx, 2));
				flow.recorded = 'ecb';
				return true;
			}
			if (id !== 'rupee') return false;
			flow.only = flow.typed.ccy;
			delete flow.values.holding;
			flow.asked = flow.asked.filter((f) => f !== 'holding');
			return true;
		}
		const set = (value: string) => {
			flow.values[field] = value;
			return true;
		};
		switch (field) {
			case 'kind':
				return id in VERB && set(id);
			case 'holding':
				return HOLDINGS.some((x) => x.id === id) && set(id);
			case 'amount':
				return id.startsWith('amt:') && set(id.slice(4));
			case 'when':
				if (id === 'today') return set(h.today);
				if (id === 'yesterday') return set(dayFrom(h, -1));
				return id.startsWith('date:') && id.slice(5) <= h.today && set(id.slice(5));
			case 'which':
				return VALUED.some((v) => v.id === id) && set(id);
			case 'value':
				return id === 'still' && set(String(this.#asset(flow)?.value ?? 0));
			case 'from':
				return id in FROM && set(id);
			case 'setting':
				return id === 'quiet' && set(id);
			case 'start':
			case 'until':
				return /^t:\d\d:\d\d$/.test(id) && set(id.slice(2));
			case 'red':
				return (id === 'yes' || id === 'no') && set(id);
			case 'whose':
				return h.members.some((m) => m.id === id) && set(id);
			default:
				return false;
		}
	}

	/** The asking card folds in place to its line; the first card of a flow carries the flow's name over it. */
	#fold(flow: Flow, cardId: string, field: string): void {
		const msg = this.#where(flow, cardId);
		const was = msg?.cards.find((c) => c.id === cardId);
		if (!msg || !was || !isQuestion(was)) return;
		const first = flow.messages[0]?.cards[0]?.id === cardId;
		const row = this.#row(flow, field);
		const body: QuestionBody = {
			...was.body,
			state: 'folded',
			fold: { ...(first ? { head: NAMES[flow.kind] } : {}), rows: [row] }
		};
		delete flow.asking;
		this.#replace(flow, cardId, { ...was, fallback: `${row.label}: ${row.value}.`, body });
	}

	/** A typed answer: a bubble of the member's, the question folded under it; one it cannot use asks again, saying why. */
	#typed(flow: Flow, turn: string, text: string): void {
		const asking = flow.asking;
		if (!asking) return;
		this.#replace(flow, asking.card, undefined);
		const msg = this.#msg(flow, turn);
		if (asking.field === 'change') {
			const field = FIELDS[flow.kind].find((f) => text.toLowerCase().includes(this.#row(flow, f).label.toLowerCase()));
			if (field) this.#reopen(flow, field, msg);
			else this.#askChange(flow, msg, 'Tap the answer to change, or say its name, like “amount”.');
			return;
		}
		const note = this.#typedAnswer(flow, asking.field, text);
		if (note === undefined) {
			const row = this.#row(flow, asking.field);
			msg.cards.push(
				this.#card<QuestionCard>('question', this.#id(flow, 'typed'), `${row.label}: ${row.value}.`, {
					over: NAMES[flow.kind],
					title: row.label,
					state: 'folded',
					answers: [],
					fold: { rows: [row] }
				})
			);
			this.#next(flow, msg);
			return;
		}
		// asked again under the bubble, in the same step; a currency typed in another is asked in the holding's own
		const id = this.#id(flow, asking.field);
		const body = {
			...this.#question(flow, asking.field),
			label: LABEL[asking.field as keyof typeof LABEL],
			...(note ? { note } : {})
		};
		msg.cards.push(
			this.#card<QuestionCard>('question', id, `${this.#plain(body)} ${note}`.trim(), this.#dated(body, asking.at))
		);
		flow.asking = { ...asking, card: id };
		this.#emit(msg);
	}

	/** Reads a typed answer into its field; returns why it cannot be used, or nothing when it is kept. */
	#typedAnswer(flow: Flow, field: string, text: string): string | undefined {
		const h = this.host.household();
		if (!h) return 'I can’t use that one yet.';
		if (field === 'amount' || field === 'value' || field === 'balance') {
			const ccy = field === 'balance' ? 'GBP' : this.#ccy(flow);
			const typed = amountOf(text, ccy);
			const unit = ccy === 'INR' ? '₹10,000 or ₹10,000.50' : '£200 or £200.50';
			if (!typed) {
				return field === 'amount'
					? `I need the exact amount that left your account, like ${unit}.`
					: `I need the amount itself, like ${unit}.`;
			}
			if (field === 'amount' && flow.typed && typed.ccy === 'GBP' && this.#ccy(flow) === 'GBP') {
				flow.values.amount = String(typed.amount);
				flow.recorded = 'typed';
				delete flow.typed;
				return undefined;
			}
			if (field === 'amount' && typed.ccy !== ccy) {
				flow.typed = typed; // the currency check, asked in the holding's own currency (MA-156)
				return '';
			}
			flow.values[field] = String(typed.amount);
			return undefined;
		}
		if (field === 'when') {
			const day = dateOf(text, h);
			if (!day) return `I need a day, like today, yesterday or ${shortDay(dayFrom(h, -4))}.`;
			if (day > h.today) return `Days after today can’t be picked: a day up to ${dayLabel(h.today)}.`;
			flow.values.when = day;
			return undefined;
		}
		if (field === 'holding' || field === 'which') {
			const id = field === 'holding' ? holdingNamed(text)?.id : valuedNamed(h, text)?.id;
			if (!id || !this.#take(flow, field, id))
				return 'I can’t find that one. Pick it from the list, or type more of its name.';
			return undefined;
		}
		if (field === 'start' || field === 'until') {
			const t = /^(\d{1,2})(?::(\d\d))?\s?(am|pm)?$/i.exec(text.trim());
			if (!t?.[1]) return 'I need a time, like 07:00.';
			flow.values[field] = clock(t[1], t[2], t[3]);
			return undefined;
		}
		const pick = this.#question(flow, field).answers.find(
			(a) => !a.kind && a.label.toLowerCase() === text.toLowerCase()
		);
		if (!pick || !this.#take(flow, field, pick.id)) return 'Tap one of the answers, or say it as it is written.';
		return undefined;
	}

	/* ---------- the Confirm card ---------- */

	/** The card holds its place while the engine works the figures out; no Confirm until every one is there (board 6). */
	#working(flow: Flow, msg: Msg): void {
		if (flow.confirm) this.#replace(flow, flow.confirm.card, undefined);
		const id = this.#id(flow, 'confirm');
		const now = this.host.now();
		flow.state = 'working';
		flow.confirm = { card: id, at: now };
		msg.cards.push(this.#confirmCard(flow, 'working', id));
		this.#emit(msg);
		this.host.after(`${id}.worked`, () => {
			if (flow.confirm?.card !== id || flow.state !== 'working') return;
			flow.state = 'confirm';
			this.#replace(flow, id, this.#confirmCard(flow, 'open', id));
			this.host.after(
				`${id}.expiry`,
				() => {
					this.#sweep();
				},
				DAY_MS + 1000
			);
		});
	}

	#confirmCard(flow: Flow, state: ConfirmBody['state'], id: string, extra: Partial<ConfirmBody> = {}): ConfirmCard {
		const built = this.#confirmBody(flow);
		const over = (word: string) => `${built.over} · ${word}`;
		const words: Record<ConfirmBody['state'], string> = {
			open: 'check it',
			working: 'check it',
			saved: 'saved',
			cancelled: 'not saved',
			closed: 'closed',
			undone: 'undone'
		};
		const body: ConfirmBody = {
			over: over(words[state]),
			title: built.title,
			rows: state === 'open' ? built.rows : state === 'saved' ? built.saved : [],
			state,
			guided: true,
			...(state === 'open'
				? {
						hint: built.hint,
						tech: {
							open: this.#technical,
							rows: built.tech,
							...(built.techMasked ? { masked: built.techMasked } : {})
						}
					}
				: {}),
			...(state === 'open' && built.masked ? { masked: built.masked } : {}),
			...(state === 'saved' && built.link ? { link: built.link } : {}),
			...extra
		};
		const fallback =
			state === 'open'
				? `${built.plain} Confirm, Edit or Cancel.`
				: state === 'saved'
					? `${built.title}: saved.`
					: state === 'undone'
						? `${built.title}: undone, reversed by a new event.`
						: state === 'working'
							? `${built.title}: working it out with the engine.`
							: `${built.title}: nothing was saved.`;
		return this.#card<ConfirmCard>('confirm', id, fallback, body);
	}

	#confirmBody(flow: Flow): {
		over: string;
		title: string;
		rows: CardRow[];
		saved: CardRow[];
		hint: string;
		tech: CardRow[];
		techMasked?: CardRow[];
		plain: string;
		masked?: ConfirmBody['masked'];
		link?: { label: string; page: string };
	} {
		const h = this.host.household();
		const v = flow.values;
		if (flow.kind === 'setting') {
			const red = v.red === 'yes';
			return {
				over: 'Your setting',
				title: 'Quiet hours',
				rows: [
					{ label: 'Quiet', value: `${v.start ?? ''} to ${v.until ?? ''}, UK time, every day` },
					{ label: 'Red alerts', value: red ? 'still come through' : 'held too' },
					{
						label: `Held until ${v.until ?? ''}`,
						value: red ? 'amber alerts and other pushes' : 'every alert and push'
					},
					{ label: 'For', value: 'you, in the app and the browser' }
				],
				saved: [{ label: 'Quiet', value: `${v.start ?? ''} to ${v.until ?? ''}` }],
				hint: 'Your own setting: anyone in the household can set theirs.',
				tech: [
					{ label: 'Setting', value: `quiet_hours · ${v.start ?? ''}–${v.until ?? ''} · Europe/London` },
					{ label: 'Red alerts', value: red ? 'pass through' : 'held' },
					{ label: 'Writes', value: 'your settings + an audit row · via chat' }
				],
				plain: `Quiet hours ${v.start ?? ''} to ${v.until ?? ''}, red alerts ${red ? 'still come through' : 'held too'}.`
			};
		}
		if (flow.kind === 'holding' && h) {
			const amount = Number(v.balance ?? 0);
			const record = monzoSavings(String(amount), [v.whose ?? this.#me]);
			const nw = netWorths(h, record);
			const name = h.member(v.whose ?? this.#me)?.name ?? '';
			return {
				over: 'New savings account',
				title: 'Instant access savings · Monzo',
				rows: [
					{ label: 'Whose', value: `${name}, all of it` },
					{ label: 'Balance', value: `${money(amount, 'GBP')}, from your message` },
					{ label: 'Where', value: 'UK · pounds' },
					{ label: 'Get at it', value: 'any time, so it counts as liquid' },
					{ label: 'Net worth', value: `${money(nw.before, 'GBP')} → ${money(nw.after, 'GBP')}` }
				],
				saved: [
					{ label: 'Whose', value: `${name}, all of it` },
					{ label: 'Balance', value: money(amount, 'GBP') }
				],
				hint: NOTHING,
				tech: [
					{ label: 'Event', value: 'new record · savings account' },
					{
						label: 'Net worth',
						value: `${money(nw.before, 'GBP')} + ${money(amount, 'GBP')} = ${money(nw.after, 'GBP')}`
					},
					{ label: 'Checked', value: 'the savings kind’s spec: provider, balance, owner' },
					{ label: 'Writes', value: 'one record + its audit row · via chat' }
				],
				plain: `New savings account at Monzo: ${money(amount, 'GBP')}, ${name}’s.`
			};
		}
		const asset = this.#asset(flow);
		if (flow.kind === 'value' && h && asset) {
			const next = Number(v.value ?? asset.value);
			const diff = next - asset.value;
			const nw = netWorths(h, { ...asset, value: next });
			const m = (n: number) => money(n, asset.ccy);
			const from = (FROM[v.from ?? ''] ?? '').toLowerCase();
			const due = asset.valuation_due;
			const soon = due !== undefined && due >= h.today && due <= dayFrom(h, 7);
			return {
				over: 'Update a value',
				title: asset.name,
				rows: [
					{ label: 'Value', value: `${m(asset.value)} → ${m(next)}` },
					diff > 0
						? { label: 'Change', value: `▲ ${m(diff)}`, tone: 'up' }
						: { label: 'Change', value: diff < 0 ? `▼ ${m(-diff)}` : 'no change' },
					{ label: 'From', value: `${from}, ${dayLabel(h.today)}` },
					...(due ? [{ label: 'Next due', value: dayLabel(nextValuation(h), true) }] : []),
					{ label: 'Net worth', value: `${money(nw.before, 'GBP')} → ${money(nw.after, 'GBP')}` }
				],
				saved: [
					{ label: 'Value', value: m(next) },
					{ label: 'Net worth', value: money(nw.after, 'GBP') }
				],
				hint: soon ? `This answers today’s 09:00 check-in too. ${NOTHING}` : NOTHING,
				tech: [
					{ label: 'Event', value: `valuation · ${asset.id} · ${from}` },
					{ label: 'Change', value: `${m(next)} − ${m(asset.value)} = ${diff < 0 ? '−' : ''}${m(Math.abs(diff))}` },
					{
						label: 'Net worth',
						value: `${money(nw.before, 'GBP')} → ${money(nw.after, 'GBP')}, in pounds at the day’s rate`
					},
					{ label: 'Writes', value: 'one valuation + its audit row · via chat' }
				],
				plain: `${asset.name}, ${m(asset.value)} to ${m(next)}, ${from}.`,
				link: { label: 'Open it on Assets', page: `assets/${asset.id}` }
			};
		}
		return this.#transactionBody(flow);
	}

	#transactionBody(flow: Flow) {
		const h = this.host.household();
		const x = this.#holding(flow);
		const asset = this.#asset(flow);
		const ccy = asset?.ccy ?? 'GBP';
		const v = flow.values;
		const amount = Number(v.amount ?? 0);
		const kind = v.kind ?? 'bought';
		const m = (n: number) => money(n, ccy);
		const name = x?.named ?? '';
		const title =
			kind === 'bought'
				? `Bought ${m(amount)} of ${name}`
				: kind === 'sold'
					? `Sold ${m(amount)} of ${name}`
					: kind === 'dividend'
						? `Dividend of ${m(amount)} from ${name}`
						: `Fee of ${m(amount)} on ${name}`;
		const day = dayLabel(v.when ?? h?.today ?? '');
		const trades = kind === 'bought' || kind === 'sold';
		const price = x && asset && h ? holdingPrice(h, x, asset) : undefined;
		const units = trades && price ? amount / price.value : undefined;
		const about = units === undefined ? '' : rounded(units, 1).toFixed(1);
		const before = asset?.value ?? 0;
		const after = rounded(before + (kind === 'sold' ? -amount : amount), 2);
		const priceLabel = x?.id === 'infosys' ? 'Price' : 'NAV';
		const ecb = flow.recorded === 'ecb';
		const typedWords = this.#typedWords(flow);
		const owner = asset && h ? ownersOf(h, asset) : '';
		const mine = asset?.owners.some(([id]) => id === this.#me) === true;
		const event: CardRow = {
			label: 'Event',
			value: `transaction · ${kind === 'bought' ? 'buy' : kind === 'sold' ? 'sell' : kind} · ${x?.id ?? ''}`
		};
		const foot: CardRow[] = [
			{ label: 'Checked', value: 'the fund kind’s spec: amount, date, account' },
			{ label: 'Writes', value: 'one event + its audit row · via chat' }
		];
		const tech: CardRow[] = [
			event,
			...(units !== undefined && price
				? [
						{ label: 'Units', value: `${m(amount)} ÷ ${price.value.toFixed(2)} = ${units.toFixed(2)}` },
						{ label: priceLabel, value: price.source }
					]
				: []),
			...(ecb && typedWords ? [{ label: 'Rate', value: `${typedWords.rate} · ${typedWords.sum}` }] : []),
			...foot
		];
		// MA-372 (MA-156 1b, h1 board 4): with privacy on the fold names its sources, not its figures: units times the NAV,
		// or the rupees over the rate, would each give the amount away. The NAV, or a share's price, is a public price and
		// stays with its day and source, as the pick settled (MA-371 h1: "the NAV stays visible under privacy").
		const techMasked: CardRow[] = [
			event,
			...(units !== undefined && price
				? [
						{ label: 'Units', value: 'hidden, with the amount' },
						{ label: priceLabel, value: price.source }
					]
				: []),
			...(ecb && typedWords
				? [
						{ label: 'Rate', value: `ECB reference rate, ${dayLabel(h?.rates.day ?? '')}` },
						{ label: 'Sum', value: 'worked out by the engine · hidden' }
					]
				: []),
			...foot
		];
		const link = x ? { label: 'Open it on Assets', page: `assets/${x.id}` } : undefined;
		const saved: CardRow[] = [
			...(units !== undefined ? [{ label: 'Units', value: `about ${about}` }] : []),
			...(trades ? [{ label: x?.row ?? '', value: m(after) }] : [{ label: 'Amount', value: m(amount) }])
		];
		if (ecb && typedWords) {
			const verb = VERB[kind] ?? 'Bought';
			return {
				over: 'Log a transaction',
				title,
				rows: [
					{ label: 'Recorded', value: `${m(amount)}, the ECB estimate` },
					{ label: 'You typed', value: typedWords.typed },
					{ label: 'Rate', value: typedWords.rate },
					{ label: 'On', value: day },
					...(units !== undefined && price
						? [{ label: 'Units', value: `about ${about}, at NAV ${price.value.toFixed(2)}` }]
						: [])
				],
				saved,
				hint: `Worked out by MyPaisa’s engine. ${NOTHING}`,
				tech,
				techMasked,
				plain: `${title}, the ECB estimate for the ${typedWords.typed} you typed.`,
				masked: {
					title: `${verb} ${name}, in pounds`,
					rows: [
						{ label: 'Recorded', value: 'in pounds, the ECB estimate' },
						{ label: 'You typed', value: 'in rupees' },
						{ label: 'Rate', value: `ECB, ${dayLabel(h?.rates.day ?? '')}` },
						{ label: 'On', value: day },
						...(units !== undefined ? [{ label: 'Units', value: 'hidden' }] : [])
					],
					hint: 'Amounts and the rate are hidden. Show amounts shows this card only.',
					fallback: `${verb} ${name} in pounds, from an amount typed in rupees; amounts hidden. Confirm, Edit or Cancel.`
				},
				...(link ? { link } : {})
			};
		}
		const hint = mine
			? `${NOTHING}${units !== undefined && x?.broker ? ` The exact units come with ${x.broker}’s contract note.` : ''}`
			: `${owner}’s holding, logged by you as an admin. ${NOTHING}`;
		return {
			over: 'Log a transaction',
			title,
			rows: [
				{ label: 'Holding', value: `${asset?.name ?? ''}, ${asset && h ? holdingWhere(h, asset, x) : ''}` },
				{ label: 'Amount', value: m(amount) },
				{ label: 'On', value: day },
				...(units !== undefined && price
					? [
							{
								label: 'Units',
								value: `about ${about}, at ${price.words}`,
								// MA-34 (e1): the one field the card is unsure of, with the draft card's amber mark
								...(x?.broker
									? { unsure: { mark: 'not exact yet', reason: `Exact with ${x.broker}’s contract note` } }
									: {})
							}
						]
					: []),
				...(trades ? [{ label: x?.row ?? '', value: `${m(before)} → ${m(after)}` }] : [])
			],
			saved,
			hint,
			tech,
			techMasked,
			plain: `${title} on ${day}${units !== undefined ? `, about ${about} units` : ''}.`,
			...(link ? { link } : {})
		};
	}

	/** The typed amount and the rate a currency check recorded at: "₹20,000", "£1 = ₹110.18 · ECB, Tue 1 Dec". */
	#typedWords(flow: Flow): { typed: string; rate: string; sum: string } | undefined {
		const h = this.host.household();
		const was = flow.typed;
		if (!h || !was) return undefined;
		return {
			typed: money(was.amount, was.ccy),
			rate: `£1 = ${money(h.fx, 'INR')} · ECB, ${dayLabel(h.rates.day)}`,
			sum: `${money(was.amount, was.ccy)} ÷ ${String(h.fx)} = ${money(Number(flow.values.amount ?? 0), 'GBP')}`
		};
	}

	#confirmTap(flow: Flow, action: string): void {
		const id = flow.confirm?.card;
		if (id && action === 'confirm.undo') {
			this.#undo(flow, id);
			return;
		}
		if (!id || flow.state !== 'confirm') return;
		if (action === 'confirm') this.#save(flow, id);
		else if (action === 'cancel') {
			flow.state = 'cancelled';
			this.#replace(flow, id, this.#confirmCard(flow, 'cancelled', id));
		} else if (action === 'edit') this.#edit(flow, id);
	}

	/** Confirm, a separate tap: the record is kept, the card edits in place to Saved, and every open door is told. */
	#save(flow: Flow, id: string): void {
		const h = this.host.household();
		const now = this.host.now();
		// The saved card says what the Confirm showed: its figures are worked out before the record changes.
		const saved = this.#confirmCard(flow, 'saved', id, { saved_at: now.toISOString() });
		flow.state = 'saved';
		const v = flow.values;
		const asset = this.#asset(flow);
		if (h && flow.kind === 'transaction' && asset && (v.kind === 'bought' || v.kind === 'sold')) {
			const amount = Number(v.amount ?? 0);
			const left = { ...asset, value: rounded(asset.value + (v.kind === 'sold' ? -amount : amount), 2) };
			h.add(left, now, 'logged in the chat');
			this.#keepUndo(flow, saved, asset, left);
			this.host.emit('records.changed', { record_id: asset.id, reason: 'updated' });
		} else if (h && flow.kind === 'value' && asset) {
			const left = {
				...asset,
				value: Number(v.value ?? asset.value),
				valued: h.today,
				...(asset.valuation_due ? { valuation_due: nextValuation(h) } : {})
			};
			h.add(left, now, 'revalued in the chat');
			this.#keepUndo(flow, saved, asset, left);
			this.host.emit('records.changed', { record_id: asset.id, reason: 'updated' });
		} else if (h && flow.kind === 'holding') {
			const record = monzoSavings(v.balance ?? '0', [v.whose ?? this.#me]);
			h.add(record, now, 'added in the chat');
			this.host.emit('records.changed', { record_id: record.id, reason: 'added' });
		} else if (flow.kind === 'setting') {
			this.#settings.set(flow.member, { start: v.start ?? '', until: v.until ?? '', red: v.red === 'yes' });
		}
		this.#replace(flow, id, saved);
		// Another save on the same record: an earlier card's Undo leaves it (MA-34, e1).
		this.#expireUndos();
	}

	/** A saved change to one record keeps its Undo, an admin's, until the record next changes (MA-34, e1). */
	#keepUndo(flow: Flow, saved: ConfirmCard, was: StubAsset, left: StubAsset): void {
		const row = flow.kind === 'value' ? was.name : (this.#holding(flow)?.row ?? was.name);
		flow.undo = { was, left, row };
		saved.body.undo = { until: `Until ${row} next changes · admins only` };
	}

	/** Undo leaves every saved card whose record has changed since; the card keeps its Saved line. */
	#expireUndos(): void {
		const h = this.host.household();
		for (const flow of this.#flows) {
			const undo = flow.undo;
			const id = flow.confirm?.card;
			if (!undo || !id || flow.state !== 'saved') continue;
			if (h?.assets.find((a) => a.id === undo.left.id) === undo.left) continue;
			delete flow.undo;
			flow.undoGone = undo.row;
			const card = this.#where(flow, id)?.cards.find((c) => c.id === id) as ConfirmCard | undefined;
			if (!card) continue;
			const { undo: _, ...body } = card.body;
			this.#replace(flow, id, { ...card, body });
		}
	}

	/** Undo: the change is reversed by a new event and the record is as it was; both stay in the audit log. Once the
	 * record has changed again, Undo has gone and the card says so: a change now is a correction in the chat. */
	#undo(flow: Flow, id: string): void {
		const h = this.host.household();
		if (flow.state !== 'saved' || !this.#admin()) return;
		// Every tap sweeps first, so a record changed since has already taken Undo off the card: say why, once.
		this.#expireUndos();
		const undo = flow.undo;
		if (!h || !undo) {
			if (flow.undoGone) {
				this.#say(
					`${id}.gone`,
					`${flow.undoGone} has changed since, so Undo has gone. Say what it should be, and it comes as a correction to confirm.`
				);
				delete flow.undoGone;
			}
			return;
		}
		const now = this.host.now();
		h.add(undo.was, now, 'undone in the chat');
		delete flow.undo;
		flow.state = 'undone';
		const what = flow.kind === 'value' ? 'The valuation' : flow.values.kind === 'sold' ? 'The sale' : 'The purchase';
		this.#replace(
			flow,
			id,
			this.#confirmCard(flow, 'undone', id, {
				undone: { at: now.toISOString(), text: `${what} is reversed by a new event; both stay in the audit log.` }
			})
		);
		this.host.emit('records.changed', { record_id: undo.was.id, reason: 'updated' });
	}

	/** Edit asks which answer to change; the Confirm waits, dimmed, and comes back worked out again (board 6). */
	#edit(flow: Flow, confirmId: string): void {
		const was = this.#where(flow, confirmId)?.cards.find((c) => c.id === confirmId) as ConfirmCard | undefined;
		if (!was) return;
		this.#replace(flow, confirmId, { ...was, body: { ...was.body, dimmed: true } });
		this.#askChange(flow, this.#tail(flow));
	}

	/** "What would you like to change?", each answer with its value; a note when a typed reply named none of them. */
	#askChange(flow: Flow, msg: Msg, note?: string): void {
		const h = this.host.household();
		const answers = FIELDS[flow.kind]
			.filter((f) => flow.values[f] !== undefined && !(flow.kind === 'holding' && f === 'what'))
			.map((f) => {
				const row = this.#row(flow, f);
				const short = f === 'when' && h ? whenLabel(h, flow.values.when ?? '').split(',')[0] : row.value;
				return { id: `change:${f}`, label: `${row.label} · ${short ?? ''}` };
			});
		const id = this.#id(flow, 'change');
		const body: QuestionBody = {
			over: `${NAMES[flow.kind]} · change an answer`,
			title: 'What would you like to change?',
			label: 'Change',
			state: 'open',
			cancel: true,
			answers,
			placeholder: 'Or say what to change',
			...(note ? { note } : {})
		};
		msg.cards.push(this.#card<QuestionCard>('question', id, this.#plain(body), this.#dated(body, this.host.now())));
		flow.state = 'changing';
		flow.asking = { field: 'change', card: id, at: this.host.now() };
		this.#emit(msg);
	}

	/** Which answer to change: its card folds to the choice, and that one question is asked again. */
	#change(flow: Flow, field: string): void {
		const asking = flow.asking;
		if (!asking || !FIELDS[flow.kind].includes(field)) return;
		const label = this.#row(flow, field).label;
		const was = this.#where(flow, asking.card)?.cards.find((c) => c.id === asking.card);
		if (was && isQuestion(was)) {
			const row = { label: 'Change', value: label };
			this.#replace(flow, asking.card, {
				...was,
				fallback: `Change: ${label}.`,
				body: { ...was.body, state: 'folded', fold: { rows: [row] } }
			});
		}
		delete flow.asking;
		this.host.after(`${asking.card}.next`, () => {
			this.#reopen(flow, field);
		});
	}

	/** Asks one answered question again; the answers after it are kept. */
	#reopen(flow: Flow, field: string, msg?: Msg): void {
		flow.values = Object.fromEntries(Object.entries(flow.values).filter(([k]) => k !== field));
		if (field === 'amount') {
			delete flow.recorded;
			delete flow.typed;
		}
		if (field === 'holding') delete flow.only;
		this.#next(flow, msg);
	}

	/** A folded line tapped before Confirm reopens its question; the flow's given fold asks which answer to change. */
	#reopenFold(flow: Flow, cardId: string): void {
		if (flow.state !== 'asking' && flow.state !== 'confirm') return;
		const card = this.#where(flow, cardId)?.cards.find((c) => c.id === cardId);
		if (!card || !isQuestion(card) || card.body.state !== 'folded') return;
		const rows = card.body.fold?.rows ?? [];
		const field = FIELDS[flow.kind].find((f) => rows.length === 1 && this.#row(flow, f).label === rows[0]?.label);
		if (flow.state === 'confirm' && flow.confirm) {
			if (field) {
				const was = this.#where(flow, flow.confirm.card)?.cards.find((c) => c.id === flow.confirm?.card) as
					ConfirmCard | undefined;
				if (was) this.#replace(flow, was.id, { ...was, body: { ...was.body, dimmed: true } });
				this.#reopen(flow, field);
			} else this.#edit(flow, flow.confirm.card);
			return;
		}
		if (!field || !flow.asking || flow.asking.field === field) return;
		this.#replace(flow, flow.asking.card, undefined);
		delete flow.asking;
		this.#reopen(flow, field);
	}

	/* ---------- the other states ---------- */

	/** Cancel leaves the card in place, saying nothing was saved. */
	#cancel(flow: Flow): void {
		const asking = flow.asking;
		if (!asking) return;
		const was = this.#where(flow, asking.card)?.cards.find((c) => c.id === asking.card);
		delete flow.asking;
		if (flow.confirm) {
			const confirm = flow.confirm.card;
			this.#replace(flow, confirm, this.#confirmCard(flow, 'cancelled', confirm));
			this.#replace(flow, asking.card, undefined);
		} else if (was && isQuestion(was)) {
			this.#replace(flow, asking.card, {
				...was,
				fallback: `${was.body.title}: cancelled; nothing was saved.`,
				body: { ...was.body, over: `${NAMES[flow.kind]} · not saved`, state: 'cancelled', answers: [] }
			});
		}
		flow.state = 'cancelled';
	}

	/** What has waited a day closes in place, quietly: no push and no message (§8.1; board 8). */
	#sweep(): void {
		this.#expireUndos();
		const now = this.host.now();
		for (const flow of this.#flows) {
			if (flow.member !== this.#me) continue;
			if ((flow.state === 'asking' || flow.state === 'changing') && flow.asking) {
				const at = new Date(flow.asking.at.getTime() + DAY_MS);
				if (now >= at) this.#close(flow, flow.asking.card, at, false);
			} else if ((flow.state === 'confirm' || flow.state === 'working') && flow.confirm) {
				const at = new Date(flow.confirm.at.getTime() + DAY_MS);
				if (now >= at) this.#close(flow, flow.confirm.card, at, true);
			}
		}
	}

	#close(flow: Flow, cardId: string, at: Date, confirm: boolean): void {
		const h = this.host.household();
		const offset = Math.round((startOfDay(at) - startOfDay(this.host.now())) / DAY_MS);
		const day = h ? dayFrom(h, offset) : '';
		const when = `${h ? dayLabel(day) : ''} at ${timeOf(at)}`;
		flow.state = 'closed';
		delete flow.asking;
		for (const msg of flow.messages) {
			msg.cards = msg.cards.map((c) =>
				isQuestion(c) && c.body.state === 'folded' && c.id !== cardId ? { ...c, body: { ...c.body, dim: true } } : c
			);
		}
		const card = this.#where(flow, cardId)?.cards.find((c) => c.id === cardId);
		if (confirm && card?.type === 'confirm') {
			const figuresDay = h ? (WEEKDAY[dayParts(dayFrom(h, offset - 1)).weekday] ?? '') : '';
			const closed = {
				text: `Not confirmed for a day, so this closed on ${when}. Its figures were ${figuresDay}’s; Start again works them out afresh.`,
				foot: 'Closed after a day with no Confirm · nothing was saved'
			};
			const next = this.#confirmCard(flow, 'closed', cardId, { closed });
			this.#replace(flow, cardId, {
				...next,
				fallback: `${next.body.title}, closed after a day with no Confirm; nothing was saved.`
			});
		} else if (card && isQuestion(card)) {
			this.#replace(flow, cardId, {
				...card,
				fallback: `${card.body.title}, closed after a day with no answer; nothing was saved.`,
				body: {
					...card.body,
					over: `${NAMES[flow.kind]} · closed`,
					state: 'closed',
					answers: [],
					closed: {
						text: `No answer came for a day, so this closed on ${when}. Start again asks from the first question.`,
						foot: 'Closed after a day with no answer · nothing was saved'
					}
				}
			});
		}
		for (const msg of flow.messages) this.#emit(msg);
	}

	/** Start again sends the first words again and asks from the first question: the answers went with the flow. */
	#again(flow: Flow): void {
		if (flow.state !== 'closed') return;
		this.#seq += 1;
		const id = `${flow.id}.again${String(this.#seq)}`;
		const at = this.host.now().toISOString();
		this.host.emit('message', { id, role: 'member', text: flow.words, at });
		this.host.after(id, () => {
			this.answer({ id, text: flow.words });
		});
	}

	/** A member who is not an admin: refused at once, before any question; nothing is saved and nothing is asked. */
	#refuse(id: string, text: string, put: RegExpExecArray | null): void {
		const h = this.host.household();
		const admin = h ? adminName(h) : 'An admin';
		const holding = put?.[3] ? holdingNamed(put[3]) : undefined;
		const amount = put?.[2] ? amountOf(put[2]) : undefined;
		const said =
			holding && amount
				? `${money(amount.amount, amount.ccy)} into ${holding.short}, your words.`
				: `“${text}”, your words.`;
		const flow = this.#flow('transaction', { id, text }, text);
		flow.state = 'cancelled';
		const msg = this.#msg(flow, id);
		const body: QuestionBody = {
			over: 'Not saved',
			title: 'Records are an admin’s to change',
			text: said,
			state: 'open',
			answers: [],
			lock_head: 'Only an admin confirms.',
			lock: `${admin} is the household’s admin. Nothing is saved, and nothing is asked.`,
			action: { id: 'tell', label: `Tell ${admin}` }
		};
		msg.cards.push(this.#card<QuestionCard>('question', `${id}.refused`, `${body.title}. Nothing is saved.`, body));
		this.host.after(`${id}.refused`, () => {
			this.#emit(msg);
		});
	}

	#tell(flow: Flow, cardId: string): void {
		const card = this.#where(flow, cardId)?.cards.find((c) => c.id === cardId);
		if (!card || !isQuestion(card) || !card.body.action) return;
		const admin = card.body.action.label.replace(/^Tell /, '');
		const { action: _, ...rest } = card.body;
		this.#replace(flow, cardId, { ...card, body: rest });
		this.#say(
			`${cardId}.told`,
			`${admin} will see it in their chat once MyPaisa is connected; in this preview nothing is sent. Nothing is saved.`
		);
	}

	/** A household with no holdings yet: the flow stops at once and offers to add one first (board 6). */
	#empty(flow: Flow): void {
		flow.state = 'cancelled';
		const msg = this.#msg(flow, flow.id);
		const body: QuestionBody = {
			over: NAMES[flow.kind],
			title: 'There’s nothing to log against yet',
			text: 'Money is logged against a holding or an account. Add the first one, then log the money.',
			state: 'open',
			cancel: true,
			answers: [],
			action: { id: 'add', label: 'Add a holding', icon: 'plus' }
		};
		const id = this.#id(flow, 'empty');
		msg.cards.push(this.#card<QuestionCard>('question', id, `${body.title}. ${body.text ?? ''}`, body));
		flow.asking = { field: 'empty', card: id, at: this.host.now() };
		this.#emit(msg);
	}

	#addFirst(flow: Flow, cardId: string): void {
		if (flow.asking?.card === cardId) {
			this.#cancel(flow);
		}
		this.#say(
			`${cardId}.add`,
			'Tell me the holding the way you’d say it, like “Add £5,000 in Monzo savings”, and I’ll add it first.'
		);
	}

	/** Something new, at the foot of the long list: the holding is added first, then the money logged. */
	#somethingNew(flow: Flow): void {
		this.#cancel(flow);
		this.#say(
			`${flow.id}.new`,
			'A new holding is added first: tell me it the way you’d say it, like “Add £5,000 in Monzo savings”. Then log the money.'
		);
	}

	#say(id: string, text: string): void {
		this.host.after(id, () => {
			this.host.emit('message', { id, role: 'agent', text });
		});
	}

	/** The flow waiting on this member, if any. */
	#open(): Flow | undefined {
		return this.#flows.findLast(
			(f) => f.member === this.#me && (f.state === 'asking' || f.state === 'changing') && f.asking !== undefined
		);
	}

	/* ---------- the boards' moments ---------- */

	#seed(scenario: FlowScenario): void {
		const h = this.host.household();
		if (!h) return;
		const now = this.host.now();
		if (scenario === 'resumed') {
			// Sun 20:40 in the iPhone app, stopped at How much; opened in the browser the next morning (board 7).
			const yesterday = new Date(now.getTime() - DAY_MS);
			const asked = new Date(yesterday);
			asked.setHours(20, 41, 0, 0);
			const at = new Date(Math.max(asked.getTime(), yesterday.getTime() + 5 * 60_000));
			const said = new Date(at.getTime() - 60_000);
			const flow = this.#flow(
				'transaction',
				{ id: 'resumed', text: 'I want to log a transaction' },
				'I want to log a transaction'
			);
			this.host.emit('message', {
				id: flow.id,
				role: 'member',
				text: flow.words,
				at: said.toISOString(),
				meta: `${timeOf(said)} · in the iPhone app`,
				meta_icon: 'phone'
			});
			flow.asked = [...FIELDS.transaction];
			const msg = this.#msg(flow, flow.id, at);
			for (const [field, value] of [
				['kind', 'bought'],
				['holding', 'balanced']
			] as const) {
				flow.values[field] = value;
				const id = this.#id(flow, field);
				const row = this.#row(flow, field);
				msg.cards.push(
					this.#card<QuestionCard>('question', id, `${row.label}: ${row.value}.`, {
						...this.#question(flow, field),
						state: 'folded',
						fold: { ...(msg.cards.length === 0 ? { head: NAMES.transaction } : {}), rows: [row] }
					})
				);
			}
			const body = this.#dated(this.#question(flow, 'amount'), at);
			const id = this.#id(flow, 'amount');
			msg.cards.push(this.#card<QuestionCard>('question', id, `${this.#plain(body)} Asked yesterday.`, body));
			flow.asking = { field: 'amount', card: id, at };
			this.#emit(msg);
			return;
		}
		// Expired: asked two days ago and left (board 8): a question, or a Confirm.
		const twoDays = new Date(now.getTime() - 2 * DAY_MS);
		if (scenario === 'expired') {
			twoDays.setHours(18, 6, 0, 0);
			const flow = this.#flow('value', { id: 'expired', text: 'Update a value' }, 'Update a value');
			this.host.emit('message', {
				id: flow.id,
				role: 'member',
				text: flow.words,
				at: new Date(twoDays.getTime() - 120_000).toISOString()
			});
			flow.asked = [...FIELDS.value];
			flow.values.which = 'home';
			const msg = this.#msg(flow, flow.id, twoDays);
			const row = this.#row(flow, 'which');
			msg.cards.push(
				this.#card<QuestionCard>('question', this.#id(flow, 'which'), `${row.label}: ${row.value}.`, {
					...this.#question(flow, 'which'),
					state: 'folded',
					fold: { head: NAMES.value, rows: [row] }
				})
			);
			const id = this.#id(flow, 'value');
			const body = this.#dated(this.#question(flow, 'value'), twoDays);
			msg.cards.push(this.#card<QuestionCard>('question', id, this.#plain(body), body));
			flow.asking = { field: 'value', card: id, at: twoDays };
			flow.state = 'asking';
			this.#emit(msg);
			return;
		}
		twoDays.setHours(11, 15, 0, 0);
		const words = 'I put £200 into Balanced today';
		const flow = this.#flow('transaction', { id: 'expired-confirm', text: words }, words);
		this.host.emit('message', {
			id: flow.id,
			role: 'member',
			text: words,
			at: new Date(twoDays.getTime() - 60_000).toISOString()
		});
		for (const [field, value] of [
			['kind', 'bought'],
			['holding', 'balanced'],
			['amount', '200'],
			['when', dayFrom(h, -2)]
		] as const)
			this.#give(flow, field, value);
		const msg = this.#msg(flow, flow.id, twoDays);
		msg.cards.push(this.#givenFold(flow));
		const id = this.#id(flow, 'confirm');
		msg.cards.push(this.#confirmCard(flow, 'open', id));
		flow.state = 'confirm';
		flow.confirm = { card: id, at: twoDays };
		this.#emit(msg);
	}
}

/* ---------- reading what was typed ---------- */

const SYMBOL_CCY: Record<string, Currency> = { '£': 'GBP', '₹': 'INR', $: 'USD', '€': 'EUR' };

/** "£200", "₹20,000", "200.50", "10000 rupees": an exact amount, in the currency it names or `ccy`. "about 200" is not. */
export function amountOf(text: string, ccy: Currency = 'GBP'): { amount: number; ccy: Currency } | undefined {
	const t = /^([£₹$€])?\s?(\d[\d,]*(?:\.\d{1,2})?)\s?(rupees|rs\.?|pounds)?$/i.exec(text.trim());
	if (!t?.[2]) return undefined;
	const amount = Number(t[2].replaceAll(',', ''));
	if (!(amount > 0)) return undefined;
	heard(t[2]); // MA-372 (R1-f2): the member's message hides this figure
	const named = t[3] ? (/pounds/i.test(t[3]) ? 'GBP' : 'INR') : undefined;
	return { amount, ccy: (t[1] ? SYMBOL_CCY[t[1]] : named) ?? ccy };
}

const MONTH_NUM: Record<string, number> = {
	jan: 1,
	feb: 2,
	mar: 3,
	apr: 4,
	may: 5,
	jun: 6,
	jul: 7,
	aug: 8,
	sep: 9,
	oct: 10,
	nov: 11,
	dec: 12
};

/** "today", "yesterday", "22 Oct", "22/10" or "2026-10-22", as an ISO date in the household's year. */
export function dateOf(text: string, h: StubHousehold): string | undefined {
	const t = text.trim().toLowerCase();
	if (t === 'today') return h.today;
	if (t === 'yesterday') return dayFrom(h, -1);
	if (/^\d{4}-\d\d-\d\d$/.test(t)) return t;
	const year = h.today.slice(0, 4);
	const named = /^(?:[a-z]{3}\s)?(\d{1,2})\s([a-z]{3})[a-z]*$/.exec(t);
	const slash = /^(\d{1,2})\/(\d{1,2})$/.exec(t);
	const [d, m] = named ? [named[1], MONTH_NUM[named[2] ?? '']] : slash ? [slash[1], Number(slash[2])] : [];
	if (!d || !m || m > 12 || Number(d) > 31) return undefined;
	return `${year}-${String(m).padStart(2, '0')}-${d.padStart(2, '0')}`;
}

/** "9", "pm" → "21:00". */
function clock(hour: string, minute = '00', half?: string): string {
	let h = Number(hour) % 24;
	if (half?.toLowerCase() === 'pm' && h < 12) h += 12;
	if (half?.toLowerCase() === 'am' && h === 12) h = 0;
	if (!half && h > 0 && h < 7) h += 12; // "after 9" means the evening
	return `${String(h).padStart(2, '0')}:${minute.padStart(2, '0')}`;
}

const TILE = { GBP: '£', INR: '₹', USD: '$', EUR: '€' } as const;

function tileOf(ccy: Currency): '£' | '₹' | '$' | '€' {
	return TILE[ccy];
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const sameDay = (a: Date, b: Date) => startOfDay(a) === startOfDay(b);
