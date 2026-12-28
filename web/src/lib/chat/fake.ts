/** A scripted stand-in for the agent (MA-199), so the chat can be built and used before the chat api (MA-31) and the
 * stream (MA-30) exist. It speaks the stream's own frames (delta, reading, message, card, chosen), as the local stack's
 * do, so the timeline cannot tell it from the real thing. MA-352 replaces it with the real transport; it stays for tests
 * and the local preview. Its words are the boards' (Web v4 · Shell and chat, 2a to 2d), worded from the stub household
 * (MA-380): whose chips from its members, the figures from its records, what is due from the scenes' check-ins. It says
 * plainly that it is a preview whenever it is asked something off its script. */
import type { StreamFrame } from '#lib/api/stream.ts';
import type { AddressCard, ConfirmCard, FigureCard } from '#lib/cards/kinds.ts';
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import { CURRENCIES, formatMoney, type Currency } from '#lib/formatting/money.ts';
import { spansOf } from '#lib/privacy/mask.ts';
import { dayLabel, shortDay } from '#lib/stub/dates.ts';
import { inDisplay } from '#lib/stub/display.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { monzoSavings } from '#lib/stub/records.ts';
import { whoseSplit } from '#lib/stub/assets.ts';
import { COUNTRY_WORD, count, kindWord, listWords, nameOf } from '#lib/stub/record-parts.ts';
import { HOLDINGS, dayFrom, flowScenarioOf, holdingNamed, ownersOf, type FlowScenario } from '#lib/stub/flows.ts';
import { HOUSEHOLD, liquidityOf } from '#lib/stub/sums.ts';
import { HouseholdClock } from '#lib/stub/clock.ts';
import { StubPause } from '#lib/stub/pause.ts';
import { StubAuditSource, type FileLedger } from '#lib/stub/audit.ts';
import { FileScript } from './file-chat.ts';
import { hearing } from './heard.ts';
import { BasicsScript, NET_WORTH, aliasOf, type Follow } from './basics.ts';
import { CHANGED_FOLLOW, CHANGES_ASK, READING_AUDIT, changesCard } from './changes.ts';
import type { CheckInScript } from './checkins.ts';
import { BudgetScript } from './budget.ts';
import { FlowScript } from './flows.ts';
import { PlanScript } from './plans.ts';
import { PORTFOLIO_ASK, portfolioCard } from './portfolio.ts';
import { jointIds, kindRunOf } from '#lib/stub/register.ts';
import { RegisterScript } from './register.ts';
import { SetupScript, setupScenarioOf, type SetupScenario } from './setup.ts';
import type { CardAction, ChatTransport, OpenAsk, Outgoing } from './transport.ts';
import { WaysScript } from './ways.ts';
import { DeleteScript, deleteRunOf, type RecordedWhat } from './delete.ts';

export interface Clock {
	now(): Date;
	/** Runs `fn` after `ms`; returns a cancel. */
	later(fn: () => void, ms: number): () => void;
}

export const realClock: Clock = {
	now: () => new Date(),
	later: (fn, ms) => {
		const t = setTimeout(fn, ms);
		return () => {
			clearTimeout(t);
		};
	}
};

export const PREVIEW_REPLY =
	'This is a preview of the chat: the replies are scripted until MyPaisa is connected. Try "£5,000 in Monzo savings", "What can we get at quickly now?" or "What\'s due this week?", or send a statement.';
/** "Money you could get at within days": the household's liquid records, counted, then the first fixed one to unlock
 * and the age the pensions unlock at, each from the records. */
export function liquidReply(h: StubHousehold): string {
	const liquid = h.assets.filter((a) => liquidityOf(a) === 'liquid');
	const cash = liquid.filter((a) => a.kind === 'cash' || a.kind === 'savings_account' || a.liquidity === 'matured');
	const sold = liquid.length - cash.length;
	const fresh = h.assets.some((a) => a.id === h.scenes.first_record.record.id);
	const parts = [
		`${count(cash.length, 'cash or savings account', 'cash and savings accounts')}${fresh ? ', the new savings among them' : ''}`,
		...(sold > 0 ? [`${count(sold, 'fund or share', 'funds and shares')} if you sold them`] : [])
	];
	const next = h.assets
		.filter((a) => liquidityOf(a) === 'fixed' && (a.matures ?? '') >= h.today)
		.sort((a, b) => (a.matures ?? '').localeCompare(b.matures ?? ''))[0];
	const ages = h.assets.flatMap((a) => (a.unlocks_at === undefined ? [] : [a.unlocks_at]));
	const unlock = next?.matures
		? ` ${ownersOf(h, next)}’s ${nameOf(next)} unlocks on ${dayLabel(next.matures)}${ages.length > 0 ? ';' : '.'}`
		: '';
	const pensions = ages.length > 0 ? ` ${unlock ? 'the' : 'The'} pensions not until ${String(Math.min(...ages))}.` : '';
	return `Money you could get at within days: ${parts.join(', and ')}.${unlock}${pensions}`;
}

const NUMBER = ['Nothing', 'One thing', 'Two things', 'Three things', 'Four things', 'Five things'];

/** "What's due this week": the scenes' check-ins from today to six days on, each in words from its record. */
export function dueReply(h: StubHousehold): string {
	const last = dayFrom(h, 6);
	const due = h.scenes.check_ins.filter((c) => c.when.slice(0, 10) >= h.today && c.when.slice(0, 10) <= last);
	if (due.length === 0) return 'Nothing is due this week.';
	const items = due.map((c) => {
		const day = dayLabel(c.when);
		const asset = h.assets.find((a) => a.id === c.record);
		const valued = asset?.valuation_due;
		if (asset && valued)
			return valued >= h.today
				? `the valuation of ${nameOf(asset)} is due on ${dayLabel(valued)}`
				: `the valuation of ${nameOf(asset)} has been due since ${shortDay(valued)}`;
		if (c.record) return `the ${c.what}${c.amount ? ` of ${c.amount}` : ''} is due on ${day}`;
		return `${c.what.charAt(0).toLowerCase()}${c.what.slice(1)}, ${day}`;
	});
	return `${NUMBER[due.length] ?? `${String(due.length)} things`} this week: ${listWords(items)}.`;
}
export const NET_WORTH_REPLY =
	"The household's net worth today, everything owned less everything owed, from the engine:";
export const DONE_REPLY = 'Done. Tell me the next one the same way, or send a statement.';
export const WHOSE_ASK = 'A savings account at Monzo. Whose is it?';
/** MA-80: the /web reply and its card (board Browser · The /web reply a1). */
export const WEB_REPLY = 'Here is the web app’s address.';
export const WEB_ADDRESS = 'dashboard.mypaisapp.com';
/** MA-80: the answer a page's Ask gets about one record, its card opening the record's page. */
export const RECORD_REPLY = 'Here it is, as the engine has it.';
const ASKED_ASSET = /^how is (.+?)(?: doing)?\??$/i;
const ASKED_DEBT = /^how much is left on (?:the )?(.+?), and when does it end\??$/i;
/** "£5,000 in Monzo savings", the preview's own example, with no household to register it in. */
const SAVINGS = /£\s?([\d,]+(?:\.\d+)?)\s+in\s+monzo/i;
/** The everyday asks are read only as asks (R2-f1): a question, or the chip's own words, never words typed for a card's
 * question ("GIA", "£1,000", "the overdue one"). */
const QUESTION = /^(?:what|how|which|when|show|tell|is|are|can|do|does)\b|\?$/i;
const asks = (text: string, words: RegExp, bare: RegExp): boolean =>
	bare.test(text) || (QUESTION.test(text) && words.test(text));
export const isNetWorthAsk = (text: string): boolean =>
	asks(text, /\bnet ?worth\b/i, /^(?:our |the )?net ?worth(?: today| now)?[.!]?$/i);
export const isLiquidAsk = (text: string): boolean =>
	asks(text, /\bquickly\b|\bliquid\b/i, /^(?:liquid|what we can get at)(?: now)?[.!]?$/i);
export const isDueAsk = (text: string): boolean =>
	asks(text, /\bdue\b/i, /^(?:what(?:’|')s )?due(?: this week)?[.!]?$/i);

/** Whose is it: the household's members, then Joint, which holds it for Joint's members in equal shares. */
function whoseChips(h: StubHousehold): { id: string; label: string }[] {
	return [...h.members.map((m) => ({ id: m.id, label: m.name })), { id: 'joint', label: 'Joint' }];
}

/** The members a choice holds it for: one member, or Joint's. */
function ownersChosen(h: StubHousehold, chip: string | undefined): string[] {
	return chip === 'joint' ? jointIds(h) : [chip ?? h.me];
}

/** The Whose row: "Akash, all of it", or Joint's names "half each". */
function ownerWords(h: StubHousehold, chip: string | undefined): string {
	const names = ownersChosen(h, chip).map((id) => h.member(id)?.name ?? id);
	if (names.length === 1) return `${names[0] ?? ''}, all of it`;
	return `${listWords(names)}, ${names.length === 2 ? 'half each' : 'in equal shares'}`;
}

/** MA-35: the chat basics' stub state: the household's pause flag, a first-run setup, and `?pause=fail`. */
export interface BasicsOptions {
	pause?: StubPause;
	/** The household's clock, which the door shares; by default one made on the household's day when the chat is. */
	days?: HouseholdClock;
	/** The audit ledger the pause and the resume write their rows to (the stub's, which Audit reads). */
	audit?: (what: 'paused' | 'resumed', by: string, at: Date) => void;
	setup?: SetupScenario | undefined;
	pauseFails?: boolean;
	/** MA-37: Files, which keeps each file sent before anything reads it; by default a stub ledger of its own. */
	files?: FileLedger;
	/** MA-37: `?upload=stop`: the first file's upload stops, so it is not sent and offers Try again. */
	uploadStops?: boolean;
	/** MA-309: the audit row a delete, a restore or a close writes, to the ledger Audit reads. */
	records?: (what: RecordedWhat, id: string, name: string, by: string, at: string) => void;
}

/** The address's own: `?setup=owner|invited` (with `?save=`), and `?pause=fail`. */
export function basicsOptionsOf(search: string): BasicsOptions {
	const setup = setupScenarioOf(search);
	return {
		...(setup ? { setup } : {}),
		...(new URLSearchParams(search).get('pause') === 'fail' ? { pauseFails: true } : {}),
		...(new URLSearchParams(search).get('upload') === 'stop' ? { uploadStops: true } : {})
	};
}

interface Draft {
	turn: string;
	amount: string;
	owner?: string;
	cardId: string;
}

export class FakeTransport implements ChatTransport {
	#onFrame: ((frame: StreamFrame) => void) | undefined;
	#cancels = new Map<string, () => void>();
	#drafts = new Map<string, Draft>();
	#seq = 0;
	/** MA-40: how many writes the stream has told the doors of, so a Confirm that wrote can be told from one that did not. */
	#writes = 0;
	/** The stub household the words are worded from when the transport was given none (a test's). */
	#fallback: StubHousehold | undefined;
	/** MA-263: the ways to cover a gap a plan leaves, in their own script (`./ways.ts`). */
	#ways = new WaysScript({
		emit: (event, data) => {
			this.#emit(event, data);
		},
		after: (key, fn) => {
			this.#after(key, fn);
		},
		now: () => this.clock.now(),
		household: () => this.household
	});
	/** MA-96: a change to the budget made by talking, in its own script (`./budget.ts`). */
	#budget = new BudgetScript({
		emit: (event, data) => {
			this.#emit(event, data);
		},
		after: (key, fn) => {
			this.#after(key, fn);
		},
		now: () => this.clock.now(),
		household: () => this.household
	});
	/** MA-197: registering a record on one draft card, and approving a new kind, in their own script (`./register.ts`).
	 * It answers only with the stub household; `?kind=fail` makes the kind's first run of checks fail. */
	#register = new RegisterScript(
		{
			emit: (event, data) => {
				this.#emit(event, data);
			},
			later: (fn, ms) => this.clock.later(fn, ms),
			now: () => this.clock.now(),
			household: () => this.household
		},
		kindRunOf(typeof location === 'undefined' ? '' : location.search)
	);
	/** MA-222: a plan item made by talking, in its own script (`./plans.ts`). */
	#plans = new PlanScript({
		emit: (event, data) => {
			this.#emit(event, data);
		},
		after: (key, fn) => {
			this.#after(key, fn);
		},
		now: () => this.clock.now(),
		household: () => this.household,
		ways: (turn, gap) => this.#ways.offer(turn, gap)
	});

	/** MA-39: the guided flows, a card per question (`./flows.ts`); set up in the constructor, which knows the scenario. */
	#flows: FlowScript;
	/** MA-35: Help, pause and resume, Hide amounts and the owner's commands (`./basics.ts`). */
	#basics: BasicsScript;
	/** MA-35: the first-run setup, the owner's three questions or an invited member's one (`./setup.ts`). */
	#setup: SetupScript;
	/** MA-40: the household's clock, for when What changed was asked. */
	#days: HouseholdClock;
	/** MA-37: a file in the chat, kept, then read into the c2 card (`./file-chat.ts`). */
	#files: FileScript;
	#ledger: FileLedger | undefined;
	/** MA-309: delete and restore through the chat, and a debt closed when it was paid off (`./delete.ts`). */
	#delete: DeleteScript;
	#stopUpload: boolean;
	/** The frame each message and card first reached the conversation in: where the conversation draws it, so the newest
	 * card asking for typed words is known whatever script's it is (R2-f1). */
	readonly #seen = new Map<string, number>();

	constructor(
		private readonly clock: Clock = realClock,
		/** How long between two words while a reply streams. */
		private readonly wordMs = 45,
		/** How long the agent takes before it answers. */
		private readonly thinkMs = 500,
		/** The stub household Confirm writes to (MA-208), so the pages beside the chat move when a record is saved. */
		private readonly household?: StubHousehold,
		/** The scripted check-ins (MA-205), when the address asks for them. */
		private readonly checkIns?: CheckInScript,
		/** MA-39: the guided flow moment to open on (`?flow=resumed`, `expired`, `expired-confirm`); by default the
		 * address's own, until the shell passes it as it does `?checkin=`. */
		flowScenario: FlowScenario | undefined = flowScenarioOf(typeof location === 'undefined' ? '' : location.search),
		/** MA-35: the household's pause flag and a first-run setup; by default the address's own. */
		basics: BasicsOptions = basicsOptionsOf(typeof location === 'undefined' ? '' : location.search)
	) {
		const days = basics.days ?? new HouseholdClock(this.#h().today, clock.now());
		this.#days = days;
		this.#ledger = basics.files;
		this.#stopUpload = basics.uploadStops === true;
		this.#delete = new DeleteScript(
			{
				emit: (event, data) => {
					this.#emit(event, data);
				},
				later: (fn, ms) => this.clock.later(fn, ms),
				now: () => this.clock.now(),
				household: () => this.household,
				days,
				...(basics.records ? { record: basics.records } : {})
			},
			deleteRunOf(typeof location === 'undefined' ? '' : location.search)
		);
		this.#files = new FileScript({
			emit: (event, data) => {
				this.#emit(event, data);
			},
			later: (fn, ms) => this.clock.later(fn, ms),
			now: () => this.clock.now(),
			household: () => this.#h(),
			days,
			ledger: () => (this.#ledger ??= new StubAuditSource({ household: this.#h(), me: this.#h().me, days }))
		});
		this.#basics = new BasicsScript({
			emit: (event, data) => {
				this.#emit(event, data);
			},
			after: (key, fn, ms) => {
				this.#after(key, fn, ms);
			},
			now: () => this.clock.now(),
			days,
			household: () => this.#h(),
			pause: basics.pause ?? new StubPause(),
			ask: (id, text) => {
				this.#answer({ id, text });
			},
			...(basics.pauseFails ? { pauseFails: true } : {}),
			...(basics.audit ? { audit: basics.audit } : {})
		});
		this.#setup = new SetupScript(
			{
				emit: (event, data) => {
					this.#emit(event, data);
				},
				after: (key, fn, ms) => {
					this.#after(key, fn, ms);
				},
				now: () => this.clock.now(),
				days,
				household: () => this.#h()
			},
			basics.setup
		);
		this.#flows = new FlowScript(
			{
				emit: (event, data) => {
					this.#emit(event, data);
				},
				after: (key, fn, ms) => {
					this.#after(key, fn, ms);
				},
				now: () => this.clock.now(),
				household: () => this.household
			},
			flowScenario
		);
		// MA-205: the check-ins speak through this transport's frames and clock.
		this.checkIns?.attach({
			emit: (event, data) => {
				this.#emit(event, data);
			},
			after: (key, fn) => {
				this.#after(key, fn);
			},
			now: () => this.clock.now()
		});
	}

	connect(onFrame: (frame: StreamFrame) => void): () => void {
		this.#onFrame = onFrame;
		this.#basics.arrive(); // MA-35: the door learns whether the household is paused
		this.#setup.arrive(); // MA-35: a first sign-in opens on its setup
		// MA-205: today's check-in arrives once the chat is connected; MA-35: not while the household is paused (every
		// scheduled run checks the flag first, §7), and not before a first-run setup is answered (told nothing unasked).
		if (!this.#basics.paused && !this.#setup.pending) this.checkIns?.arrive();
		this.#flows.arrive(); // MA-39: a flow left open waits where it was asked; one left a day has closed
		this.#files.arrive(); // MA-37: an admin is told of a member's file kept and not read
		return () => {
			this.#onFrame = undefined;
			for (const cancel of this.#cancels.values()) cancel();
			this.#cancels.clear();
		};
	}

	send(message: Outgoing): Promise<void> {
		if (!this.#onFrame) return Promise.reject(new Error('not connected'));
		// MA-39: a flow's answer that waited offline: it goes to its card, and makes no bubble.
		if (message.answer) {
			return this.tap(message.answer.card, message.answer.action);
		}
		// MA-37: a file is uploaded, kept, then read; an upload that stops keeps nothing
		if (message.file || message.read) {
			if (message.file && this.#stopUpload) {
				this.#stopUpload = false;
				return Promise.reject(new Error('the upload stopped'));
			}
			this.#files.send(message);
			return Promise.resolve();
		}
		this.#emit('message', {
			id: message.id,
			role: 'member',
			text: message.text,
			at: this.clock.now().toISOString(),
			...(message.from ? { meta: `from ${message.from}’s page` } : {})
		});
		this.#after(message.id, () => {
			// MA-372 (R1-f2): every figure read as an amount while the message is answered is marked on it, so Hide amounts
			// hides exactly what the chat read as money
			const amounts = spansOf(
				message.text,
				hearing(() => {
					this.#answer(message);
				})
			);
			if (amounts.length > 0) this.#emit('message', { id: message.id, role: 'member', amounts });
		});
		return Promise.resolve();
	}

	choose(messageId: string, chipId: string): Promise<void> {
		if (this.#files.choose(messageId, chipId)) return Promise.resolve();
		if (this.#budget.choose(messageId, chipId)) return Promise.resolve();
		if (this.#plans.choose(messageId, chipId)) return Promise.resolve();
		if (this.#register.choose(messageId, chipId)) return Promise.resolve();
		const draft = this.#drafts.get(messageId);
		const chip = whoseChips(this.#h()).find((c) => c.id === chipId);
		if (!draft || !chip) return Promise.resolve();
		draft.owner = chipId;
		this.#emit('chosen', { message_id: messageId, chip_id: chipId });
		const answer = `${messageId}.a`;
		this.#emit('message', { id: answer, role: 'member', text: chip.label, at: this.clock.now().toISOString() });
		this.#after(answer, () => {
			this.#emit('message', { id: answer, role: 'agent', text: '', cards: [this.#confirm(draft, 'open')] });
		});
		return Promise.resolve();
	}

	tap(cardId: string, action: CardAction): Promise<void> {
		// MA-37: a card read from a file; a Confirm that wrote gets the reply a confirmed change gets
		if (this.#files.owns(cardId)) {
			if (this.#files.tap(cardId, action)) this.#done(cardId, false);
			return Promise.resolve();
		}
		if (this.#delete.owns(cardId)) {
			this.#delete.tap(cardId, action);
			return Promise.resolve();
		}
		if (this.#setup.owns(cardId)) {
			this.#setup.tap(cardId, action);
			return Promise.resolve();
		}
		if (this.#basics.owns(cardId)) {
			this.#basics.tap(cardId, action);
			return Promise.resolve();
		}
		if (this.#flows.owns(cardId)) {
			this.#flows.tap(cardId, action);
			return Promise.resolve();
		}
		if (this.#budget.owns(cardId, action)) {
			this.#budget.tap(cardId, action);
			return Promise.resolve();
		}
		if (this.#ways.owns(action)) {
			this.#ways.tap(cardId, action);
			return Promise.resolve();
		}
		if (this.#register.owns(cardId)) {
			const writes = this.#writes;
			this.#register.tap(cardId, action);
			// MA-40 (doffer): a draft confirmed and written gets the reply a confirmed change gets, with What changed
			if (action === 'confirm' && this.#writes > writes) this.#done(cardId, false);
			return Promise.resolve();
		}
		if (this.#plans.tap(cardId, action)) return Promise.resolve();
		// MA-205: a check-in card, or a step of its short flow, is the script's own.
		if (this.checkIns?.owns(cardId)) {
			this.checkIns.tap(cardId, action);
			return Promise.resolve();
		}
		const draft = [...this.#drafts.values()].find((d) => d.cardId === cardId);
		if (!draft) return Promise.resolve();
		if (action === 'confirm') {
			this.#emit('card', { card: this.#confirm(draft, 'saved') });
			// As the api does after a write (ARCHITECTURE §19.5): the record is kept, then every open door is told.
			if (this.household) {
				const record = monzoSavings(draft.amount, ownersChosen(this.household, draft.owner));
				this.household.add(record, this.clock.now(), 'added in the chat');
				this.#emit('records.changed', { record_id: record.id, reason: 'added' });
			}
			this.#done(cardId);
		} else if (action === 'cancel') {
			this.#emit('card', { card: this.#confirm(draft, 'cancelled') });
		} else {
			// Edit reopens the question it changes: whose.
			const turn = `${cardId}.edit`;
			this.#drafts.set(turn, { ...draft, turn, cardId: `${cardId}.e` });
			this.#emit('message', { id: turn, role: 'agent', text: WHOSE_ASK, chips: whoseChips(this.#h()) });
		}
		return Promise.resolve();
	}

	/** MA-40 (doffer): the reply after a change the member confirmed, which was written: it offers What changed, leading,
	 * then Net worth and What's due. A change cancelled or not saved writes nothing and never gets it. A draft saved in
	 * place (MA-197) already took its time to read and check, so its reply comes with the save (`wait` false). */
	#done(cardId: string, wait = true): void {
		const say = () => {
			this.#emit('message', { id: `${cardId}.done`, role: 'agent', text: DONE_REPLY, follow: CHANGED_FOLLOW });
		};
		if (wait) this.#after(`${cardId}.done`, say);
		else say();
	}

	/** MA-37: a locked PDF's password, used once by the reader and kept nowhere. */
	unlock(turnId: string, password: string): Promise<void> {
		this.#files.unlock(turnId, password);
		return Promise.resolve();
	}

	stop(turnId: string): Promise<void> {
		this.#cancels.get(turnId)?.();
		this.#cancels.delete(turnId);
		return Promise.resolve();
	}

	/** The household the words are worded from: the transport's, else a stub household of its own. */
	#h(): StubHousehold {
		return this.household ?? (this.#fallback ??= new StubHousehold());
	}

	#emit(event: string, data: Record<string, unknown>): void {
		if (event === 'records.changed') this.#writes += 1;
		this.#seq += 1;
		const cards: unknown[] =
			event === 'card' ? [data.card] : event === 'message' && Array.isArray(data.cards) ? data.cards : [];
		const ids = [...(event === 'message' ? [data.id] : []), ...cards.map(idOf)];
		for (const id of ids) if (typeof id === 'string' && !this.#seen.has(id)) this.#seen.set(id, this.#seq);
		this.#onFrame?.({ id: this.#seq, event, data });
	}

	#after(key: string, fn: () => void, ms = this.thinkMs): void {
		const cancel = this.clock.later(() => {
			this.#cancels.delete(key);
			fn();
		}, ms);
		this.#cancels.set(key, cancel);
	}

	/** `command`: the words stand for a command typed (/add, /update), so a setup question waiting does not take them. */
	#answer(message: Outgoing, command = false): void {
		// MA-35: a command typed as another script's words (/add, /update), Help, pause, Hide amounts, the setup's answers.
		// A command goes to the rest of the chat even while a setup question waits, except /add during the owner's setup,
		// which points to step 2 rather than start an add the setup's next answer would cut across (R2-f6).
		if (!command && this.#setup.addDuring(message)) return;
		const alias = aliasOf(message.text);
		if (alias) {
			this.#answer({ ...message, text: alias }, true);
			return;
		}
		if (this.#basics.answer(message)) return;
		if (!command && this.#setup.answer(message)) return;
		// R2-f1 (lesson 59): every ask named in its own words first, whatever card is open; then typed words go to one card
		// only, the newest asking in the conversation (the one the composer prompts for), never to an older one
		if (this.#named(message)) return;
		if (this.#newestAsk()?.take(message)) return;
		// a record named with no figure ("My dollar account at Wise"), once no card has taken the words as its answer
		if (this.#register.start(message)) return;
		this.#stream(message.id, PREVIEW_REPLY, []);
	}

	/** The asks the chat answers in their own words, whatever card is open (R2-f1): the Portfolio, What changed, /web, a
	 * record by name, each script's own starts, and the everyday asks, read only as asks. True when one answered. */
	#named(message: Outgoing): boolean {
		const id = message.id;
		const text = message.text.trim();
		// MA-36: the Portfolio card; the door reads its figures.
		if (PORTFOLIO_ASK.test(message.text)) {
			this.#emit('message', { id, role: 'agent', text: '', cards: [portfolioCard(id, this.household)] });
			return true;
		}
		// MA-40: What changed this week: one call to get_audit, read first, then the card; the door reads its rows.
		if (CHANGES_ASK.test(message.text)) {
			this.#emit('reading', { turn_id: id, text: READING_AUDIT });
			const at = this.#days.time(this.clock.now());
			this.#after(id, () => {
				this.#emit('message', { id, role: 'agent', text: '', cards: [changesCard(id, at)] });
			});
			return true;
		}
		if (/^\/web$/i.test(text)) {
			this.#stream(id, WEB_REPLY, [this.#address(id)]);
			return true;
		}
		const record = this.#record(id, text);
		if (record) {
			this.#stream(id, RECORD_REPLY, [record], undefined, this.#follows(record));
			return true;
		}
		if (
			this.#delete.start(message) ||
			this.#budget.start(message) ||
			this.#plans.start(message) ||
			this.#ways.answer(message) ||
			this.#flows.start(message) ||
			this.#register.start(message, true)
		)
			return true;
		const savings = SAVINGS.exec(text);
		if (savings?.[1]) {
			const amount = savings[1].replaceAll(',', '');
			this.#drafts.set(id, { turn: id, amount, cardId: `${id}.card` });
			this.#emit('message', { id, role: 'agent', text: WHOSE_ASK, chips: whoseChips(this.#h()) });
		} else if (isNetWorthAsk(text)) {
			this.#stream(id, NET_WORTH_REPLY, [this.#netWorth(id)]);
		} else if (isLiquidAsk(text)) {
			this.#stream(id, liquidReply(this.#h()), [this.#liquid(id)]);
		} else if (isDueAsk(text)) {
			this.#stream(id, dueReply(this.#h()), [], 'From the registry: what is due');
		} else {
			return false;
		}
		return true;
	}

	/** The newest card asking for typed words, whatever script's: a card read from a file, a draft, a guided flow's
	 * question, a plan card, the budget's name, a check-in's amount (R2-f1). An ask not drawn yet comes last: the words
	 * were typed for what the member sees. */
	#newestAsk(): OpenAsk | undefined {
		const at = (a: OpenAsk) => this.#seen.get(a.id) ?? -1;
		const asks = [
			this.#budget.open(),
			this.#plans.open(),
			this.#flows.open(),
			this.checkIns?.open(),
			this.#files.open(),
			this.#register.open(),
			this.#delete.open()
		];
		return asks.reduce<OpenAsk | undefined>(
			(newest, a) => (a && (!newest || at(a) > at(newest)) ? a : newest),
			undefined
		);
	}

	/** MA-35 (b1): the chips that follow a record named in the reply, for an admin: Log money into it, for a holding the
	 * guided flow logs to; Update its value; then Net worth. */
	#follows(card: FigureCard): Follow[] | undefined {
		const h = this.#h();
		const page = card.body.link?.page ?? '';
		const r = page.startsWith('assets/') ? h.assets.find((a) => a.id === page.slice(7)) : undefined;
		if (h.member(h.me)?.admin !== true || !r) return undefined;
		const x = HOLDINGS.find((k) => k.id === r.id);
		return [
			...(x ? [{ label: 'Log money into it', run: `Log money into ${x.short}`, icon: 'plus' as const }] : []),
			{ label: 'Update its value', run: `Update ${r.name}'s value`, icon: 'pencil' },
			NET_WORTH
		];
	}

	/** Streams `text` a word at a time, then the finished message with its cards. Stop cancels what is left. */
	#stream(id: string, text: string, cards: unknown[], meta?: string, follow?: Follow[]): void {
		const words = text.split(/(?<= )/);
		let i = 0;
		const next = () => {
			const word = words[i];
			if (word === undefined) {
				this.#emit('message', {
					id,
					role: 'agent',
					text,
					cards,
					...(meta ? { meta } : {}),
					...(follow ? { follow } : {})
				});
				return;
			}
			this.#emit('delta', { turn_id: id, text: word });
			i += 1;
			this.#after(id, next, this.wordMs);
		};
		next();
	}

	#confirm(draft: Draft, state: ConfirmCard['body']['state']): ConfirmCard {
		const amount = formatMoney(draft.amount, 'GBP', { whole: !draft.amount.includes('.') });
		const owner = ownerWords(this.#h(), draft.owner);
		const open = state === 'open';
		return {
			type: 'confirm',
			version: CARD_SCHEMA_VERSION,
			id: draft.cardId,
			fallback: `New savings account at Monzo: ${amount}. ${open ? 'Confirm?' : state === 'saved' ? 'Saved.' : 'Not saved.'}`,
			body: {
				over: `New savings account · ${open ? 'check it' : state === 'saved' ? 'saved' : 'not saved'}`,
				title: 'Instant access savings · Monzo',
				rows: open
					? [
							{ label: 'Whose', value: owner },
							{ label: 'Balance', value: `${amount}, from your message` },
							{ label: 'Where', value: 'UK · pounds' },
							{ label: 'Get at it', value: 'any time, so it counts as liquid' }
						]
					: [
							{ label: 'Whose', value: owner },
							{ label: 'Balance', value: amount }
						],
				state,
				...(open ? { hint: 'Nothing is saved until you tap Confirm.' } : {}),
				...(state === 'saved'
					? {
							saved_at: this.clock.now().toISOString(),
							// MA-80: the saved card's foot row opens the new record on Assets
							link: { label: 'Open it on Assets', page: `assets/${monzoSavings('0', []).id}` }
						}
					: {})
			}
		};
	}

	#address(id: string): AddressCard {
		return {
			type: 'address',
			version: CARD_SCHEMA_VERSION,
			id: `${id}.web`,
			fallback: `The web app: ${WEB_ADDRESS}. Open it on a laptop or another phone and sign in.`,
			body: {
				over: 'The web app',
				address: WEB_ADDRESS,
				text: 'You are on it now. On a laptop or another phone, open this address and sign in with your passkey or Google.',
				note: 'The same household, the same chat and the same Hide amounts.',
				copy: 'Copy the address'
			}
		};
	}

	/** MA-80: "How is Parag Parikh Flexi Cap doing?", as a page's Ask puts it: the record's figure from the stub
	 * household, with the row that opens it on its page. A name it does not know is left to the other answers. */
	#record(id: string, text: string): FigureCard | undefined {
		const h = this.household;
		if (!h) return undefined;
		const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
		const asked = ASKED_ASSET.exec(text)?.[1];
		// MA-35 (b1): "How is Balanced?" names a holding by the words a member uses for it, as the guided flows read them.
		const called = asked ? holdingNamed(asked) : undefined;
		const asset = asked
			? (h.assets.find((a) => same(nameOf(a), asked)) ?? h.assets.find((a) => a.id === called?.id))
			: undefined;
		const loan = ASKED_DEBT.exec(text)?.[1];
		const debt = loan ? h.debts.find((d) => same(nameOf(d), loan)) : undefined;
		const r = asset ?? debt;
		if (!r) return undefined;
		const name = nameOf(r);
		const page = asset ? 'Assets' : 'Debts';
		return {
			type: 'figure',
			version: CARD_SCHEMA_VERSION,
			id: `${id}.record`,
			fallback: `${name}, from the engine. Open it on ${page}.`,
			body: {
				over: `${kindWord(r.kind)} · ${COUNTRY_WORD[r.country]} · ${whoseSplit(h, r.owners)}`,
				title: name,
				value: { amount: String(Math.round(asset ? asset.value : (debt?.balance ?? 0))), currency: r.ccy },
				source: debt ? 'From the engine · left to pay' : 'From the engine',
				link: { label: `Open it on ${page}`, page: `${page.toLowerCase()}/${r.id}` }
			}
		};
	}

	/** One of the household's figures as Home says it in each currency (MA-488), now and, once the chat has added the
	 * scenes' first record, before it. */
	#figure(id: string, over: string, what: 'net' | 'liquid'): FigureCard {
		const { assets, debts, members, rates, scenes } = this.#h();
		const said = (held: typeof assets) => {
			const at = (currency: Currency) => ({
				amount: String(inDisplay({ assets: held, debts, members, rates }, HOUSEHOLD, currency)[what]),
				currency
			});
			return { value: at('GBP'), each: CURRENCIES.map(at) };
		};
		const now = said(assets);
		const first = scenes.first_record.record.id;
		return {
			type: 'figure',
			version: CARD_SCHEMA_VERSION,
			id,
			fallback: `${over}, household: ${formatMoney(now.value.amount, 'GBP', { whole: true })}.`,
			body: {
				over: `${over} · household`,
				...now,
				...(assets.some((a) => a.id === first)
					? { was: { ...said(assets.filter((a) => a.id !== first)), why: 'before the new savings' } }
					: {}),
				source: 'Figures: the engine',
				link: { label: 'Open it on Home', page: 'home' }
			}
		};
	}

	#netWorth(id: string): FigureCard {
		return this.#figure(`${id}.networth`, 'Net worth', 'net');
	}

	#liquid(id: string): FigureCard {
		return this.#figure(`${id}.liquid`, 'Liquid now', 'liquid');
	}
}

/** A card's id, if it has one. */
function idOf(card: unknown): unknown {
	return typeof card === 'object' && card !== null && 'id' in card ? card.id : undefined;
}
