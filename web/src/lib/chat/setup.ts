/** The first-run setup in the chat (MA-35, picked b1; board Web v4 · Chat basics). A new owner's first sign-in opens
 * the chat by itself on a welcome, then three questions, a card each, as MA-39's guided flows ask: the base currency,
 * what you hold, and how often to be told things. Each answer is saved as it is given, with no card and no Confirm (the
 * owner, 1 Dec 2026), and folds to one line with its tick; a holding named at step 2 is still a record, so it gets its
 * own card and Confirm. An invited member's first sign-in asks one question, how often to be told things: the currency
 * is the household's and only an admin adds what is held. Until that answer is saved she is told nothing unasked, and
 * it is her own preference, with no audit row.
 *
 * In the stub, `?setup=owner` opens as the household's owner on an empty household (whoever else `?as=` names), and
 * `?setup=invited` as an invited member who is not an admin (`?as=` names which); `?save=fail` makes the first answer not
 * save, `?save=slow` holds each save for four seconds. Every name is the stub household's, never written here. */
import type { CardRow, ConfirmCard } from '#lib/cards/kinds.ts';
import type { FlowAnswer, QuestionBody, QuestionCard } from '#lib/cards/flow.ts';
import { CARD_SCHEMA_VERSION, type CardEnvelope } from '#lib/cards/types.ts';
import { formatMoney, type Currency } from '#lib/formatting/money.ts';
import { maskAmounts } from '#lib/privacy/mask.ts';
import type { HouseholdClock } from '#lib/stub/clock.ts';
import { HOLDINGS, holdingNamed, money as moneyIn, type FlowHolding } from '#lib/stub/flows.ts';
import { ownerOf, type StubAsset, type StubHousehold, type StubMember } from '#lib/stub/household.ts';
import { COUNTRY_WORD, kindWord, listWords } from '#lib/stub/record-parts.ts';
import { inCurrency } from '#lib/stub/rates.ts';
import { HOUSEHOLD, toGbp, totals } from '#lib/stub/sums.ts';
import { amountOf } from './flows.ts';
import type { Follow } from './basics.ts';
import type { CardAction, Outgoing } from './transport.ts';

export type SetupKind = 'owner' | 'invited';

export interface SetupScenario {
	kind: SetupKind;
	/** `fail`: the first answer tapped is not saved; `slow`: each save takes four seconds. */
	save?: 'fail' | 'slow';
}

/** `?setup=owner` or `?setup=invited`, with `?save=fail` or `?save=slow`. */
export function setupScenarioOf(search: string): SetupScenario | undefined {
	const q = new URLSearchParams(search);
	const kind = q.get('setup');
	if (kind !== 'owner' && kind !== 'invited') return undefined;
	const save = q.get('save');
	return { kind, ...(save === 'fail' || save === 'slow' ? { save } : {}) };
}

/** Who a setup opens as, from the members of the household in use, so no name is written here: the owner's setup is
 * always the household's owner (a member is never told she owns it); an invited member's is the member `named` (`?as=`)
 * when she is not an admin, else the household's first member who is not one. */
export function setupMember(kind: SetupKind, members: readonly StubMember[], named?: string): string | undefined {
	if (kind === 'owner') return members.find((m) => m.role === 'owner')?.id ?? (ownerOf(members) || undefined);
	const them = members.filter((m) => !m.admin);
	return (them.find((m) => m.id === named) ?? them[0])?.id;
}

export interface SetupHost {
	emit(event: string, data: Record<string, unknown>): void;
	after(key: string, fn: () => void, ms?: number): void;
	now(): Date;
	/** The household's clock: the audit line's day and time come from it. */
	days: HouseholdClock;
	household(): StubHousehold | undefined;
}

type Step = 'currency' | 'hold' | 'often' | 'told';
/** The question waiting: its step, its card, and the turn it is in. */
interface Asking {
	step: Step;
	card: string;
	turn: string;
}

const SLOW_MS = 4000;
/** A typed answer that says no to something is asked again, never read as the thing it names ("not every day"). */
const NOT = /\b(?:not|no|don['’]?t|dont|won['’]?t)\b/i;
const CURRENCIES: readonly { id: Currency; label: string; words: string; typed: RegExp }[] = [
	{ id: 'GBP', label: 'Pounds (GBP)', words: 'pounds', typed: /\b(?:pounds?|gbp|sterling)\b|£/i },
	{ id: 'INR', label: 'Rupees (INR)', words: 'rupees', typed: /\b(?:rupees?|inr)\b|₹/i },
	{ id: 'EUR', label: 'Euros (EUR)', words: 'euros', typed: /\b(?:euros?|eur)\b|€/i },
	{ id: 'USD', label: 'Dollars (USD)', words: 'dollars', typed: /\b(?:dollars?|usd)\b|\$/i }
];
const OFTEN: readonly { id: string; label: string; fold: string; typed: RegExp }[] = [
	{
		id: 'all',
		label: 'Alerts, check-ins and the Monday digest',
		fold: 'Alerts, check-ins and the digest',
		typed: /\b(?:digest|everything|all)\b/i
	},
	{
		id: 'alerts',
		label: 'Only alerts and check-ins',
		fold: 'Only alerts and check-ins',
		typed: /\b(?:only|alerts?)\b/i
	}
];
/** An invited member's answers: check-ins and the Monday digest go to the admins (ARCHITECTURE §10.1, §14.2). */
const TOLD: readonly { id: string; label: string; done: string; typed: RegExp }[] = [
	{
		id: 'happens',
		label: 'As it happens',
		done: 'You’re told as things happen, and nothing more unless you ask.',
		typed: /\b(?:as it happens|happens|always|everything|right away|straight away|at once)\b/i
	},
	{
		id: 'daily',
		label: 'A daily summary',
		done: 'One summary a day, and nothing more unless you ask.',
		typed: /\b(?:daily|day)\b/i
	},
	{
		id: 'weekly',
		label: 'A weekly summary',
		done: 'One summary a week, and nothing more unless you ask.',
		typed: /\b(?:weekly|week)\b/i
	},
	{ id: 'ask', label: 'Only when I ask', done: 'Nothing comes unless you ask.', typed: /\b(?:ask|never|nothing)\b/i }
];
const LABEL: Record<Step, string> = {
	currency: 'Base currency',
	hold: 'What you hold',
	often: 'How often',
	told: 'How often'
};
export const NEVER =
	'MyPaisa never trades or moves money, and every figure comes from its engine, never from the chat.';

export class SetupScript {
	#answers = new Map<Step, { id: string; value: string }>();
	/** The card asking now, and the message it is in. */
	#asking: Asking | undefined;
	/** The message the folded answers are in, and its card. */
	#fold = { turn: 'setup', card: 'setup.fold' };
	#seq = 0;
	/** The turn each step was asked in: its answer folds there. */
	#askedIn = new Map<Step, string>();
	#failed = false;
	#done = false;
	/** An answer is being saved: a folded line tapped then reopens nothing. */
	#saving = false;
	/** An invited member's line reopened after her setup ended: the answer it had, put back if she says something else
	 * (R2-f5). */
	#reopened: { step: Step; answer: { id: string; value: string } } | undefined;
	/** A holding named at step 2, on its own card: open until Confirm, Cancel or Edit is tapped, and only then. */
	#holding:
		| {
				card: string;
				turn: string;
				asset: StubAsset;
				before: number | undefined;
				state: 'open' | 'saved' | 'cancelled';
		  }
		| undefined;

	constructor(
		private readonly host: SetupHost,
		readonly scenario: SetupScenario | undefined
	) {}

	/** Whether a setup is still waiting: until it ends nothing is told unasked (the check-ins wait). */
	get pending(): boolean {
		return this.#mine() && !this.#done;
	}

	/** Whether the setup is the signed-in member's: the owner's for the household's owner, an invited member's for a
	 * member who is not an admin. The shell opens each as its member (`setupMember`); any other opens nothing. */
	#mine(): boolean {
		const h = this.host.household();
		const me = h?.member(h.me);
		if (!this.scenario || !me) return false;
		return this.scenario.kind === 'owner' ? me.role === 'owner' : !me.admin;
	}

	owns(cardId: string): boolean {
		return cardId.startsWith('setup.') || this.#holding?.card === cardId;
	}

	/** The chat connected on a first sign-in: the welcome and the first question. */
	arrive(): void {
		const h = this.host.household();
		if (!this.scenario || !h || !this.#mine() || this.#done || this.#asking) return;
		this.host.after('setup.arrive', () => {
			this.#ask(this.scenario?.kind === 'invited' ? 'told' : 'currency', this.#fold.turn, this.#welcome(h));
		});
	}

	/** Words typed while a setup question waits: its answer, or a line saying how to give it. A question or a command
	 * is left to the rest of the chat. */
	answer(message: Outgoing): boolean {
		const asking = this.#asking;
		const text = message.text.trim();
		if (message.file || text.endsWith('?')) return false;
		// An amount typed beside the holding's open card changes its value there (R2-f8: "Or say what to change").
		if (this.#holding?.state === 'open' && !text.startsWith('/') && this.#changeHolding(message.id, text)) return true;
		if (!asking || text.startsWith('/')) return false;
		if (asking.step === 'hold') {
			this.#typedHolding(message.id, text);
			return true;
		}
		const id = this.#typedAnswer(asking.step, text);
		if (id) {
			this.#reopened = undefined;
			this.#tap(asking.step, id);
			return true;
		}
		// Her setup has ended and she reopened her line: words it cannot read go to the rest of the chat, and the question
		// closes with the answer it had (R2-f5: "Portfolio", "no pings after 9 pm").
		if (this.#done && this.#reopened?.step === asking.step) {
			this.#answers.set(asking.step, this.#reopened.answer);
			this.#reopened = undefined;
			this.#asking = undefined;
			this.#send(asking.turn, this.#turnText(asking.turn), []);
			return false;
		}
		this.#reask(asking, undefined, typedNote(asking.step));
		return true;
	}

	/** R2-f6: /add (or "Add a holding") typed while the owner's setup waits: adding is step 2, so it points there and
	 * starts nothing, and the next words still answer the setup's question. */
	addDuring(message: Outgoing): boolean {
		const text = message.text.trim();
		if (!/^\/add$|^add a holding\.?$/i.test(text) || this.scenario?.kind !== 'owner' || !this.pending) return false;
		const asking = this.#asking;
		const example = this.#example();
		const like = example ? `, like “${example}”` : '';
		if (asking?.step === 'hold') {
			this.#reask(asking, undefined, `Add it here, at step 2: type it${like}, or send a file.`);
			return true;
		}
		const words = this.#answers.has('hold')
			? 'What you hold was step 2 of the setup. Answer its last question first; then add anything with /add.'
			: 'Adding what you hold is step 2 of the setup, straight after this question: answer it first, then type it there or send a file.';
		this.host.after(`${message.id}.add`, () => {
			this.host.emit('message', { id: message.id, role: 'agent', text: words });
		});
		return true;
	}

	tap(cardId: string, action: CardAction): void {
		const id = action.replace(/^flow\./, '');
		if (this.#holding?.card === cardId) {
			this.#confirmTap(id);
			return;
		}
		if (id === 'reopen') {
			this.#reopen(cardId);
			return;
		}
		const asking = this.#asking;
		if (asking?.card !== cardId) return;
		if (asking.step === 'hold' && id === 'later') this.#tap('hold', 'later');
		else if (asking.step === 'hold')
			return; // Send a file and Type it are the door's own
		else this.#tap(asking.step, id);
	}

	/* ---------- the questions ---------- */

	/** The welcome's opening words, drawn in bold (boards 3 and 13). */
	#lead(h: StubHousehold): string {
		return this.scenario?.kind === 'invited'
			? `Welcome to MyPaisa, ${h.member(h.me)?.name ?? ''}.`
			: 'Welcome to MyPaisa.';
	}

	#welcome(h: StubHousehold): string {
		if (this.scenario?.kind === 'invited') {
			const owner = h.members.find((m) => m.role === 'owner')?.name ?? 'The owner';
			return [
				`${this.#lead(h)} ${owner} invited you to the household. You’re a member: you see the household’s figures and ask about them, and an admin adds and changes them.`,
				'One question to set up. Your answer is saved as you give it, and you can change it later in You.',
				NEVER
			].join('\n\n');
		}
		return [
			`${this.#lead(h)} You’re the first one here, so this household is yours: you’re its owner and its first admin.`,
			'Three questions to set up. Each answer is saved as you give it, and you can change any of them later in You.',
			NEVER
		].join('\n\n');
	}

	#question(step: Step): QuestionBody {
		const base = { state: 'open' as const, label: LABEL[step] };
		switch (step) {
			case 'currency':
				return {
					...base,
					over: 'Setup · 1 of 3',
					title: 'Which currency should totals be in?',
					text: 'Each holding keeps its own currency; totals and pages are in this one.',
					answers: CURRENCIES.map((c) => ({ id: c.id, label: c.label })),
					placeholder: 'Or type a currency'
				};
			case 'hold': {
				const example = this.#example();
				return {
					...base,
					over: 'Setup · 2 of 3',
					title: 'What do you hold?',
					text: `Send a factsheet or a screenshot of your valuations, or type it${example ? `, such as “${example}”` : ''}. Each holding gets its own card to confirm.`,
					answers: [
						{ id: 'file', label: 'Send a file', kind: 'file' },
						{ id: 'type', label: 'Type it', kind: 'type' },
						{ id: 'later', label: 'Later' }
					],
					placeholder: 'Or type what you hold'
				};
			}
			case 'often':
				return {
					...base,
					over: 'Setup · 3 of 3',
					title: 'How often should MyPaisa tell you things?',
					text: 'About ten a week at most, two of them with sound. Change it any time in You.',
					answers: OFTEN.map((o) => ({ id: o.id, label: o.label })),
					placeholder: 'Or say how often'
				};
			case 'told':
				return {
					...base,
					over: 'Setup · one question',
					title: 'How often should MyPaisa tell you things?',
					text: 'What an admin adds or changes, and how the household’s total moves. Nothing will ask you to act, and quiet hours are yours to set.',
					answers: TOLD.map((o) => ({ id: o.id, label: o.label })),
					placeholder: 'Or say how often'
				};
		}
	}

	/** Puts the step's question in `turn`, under the folded answers there are, with `text` over them. */
	#ask(step: Step, turn: string, text = ''): void {
		this.#seq += 1;
		const card = `setup.${step}.${String(this.#seq)}`;
		this.#asking = { step, card, turn };
		this.#askedIn.set(step, turn);
		this.#send(turn, text, [this.#questionCard(card, this.#question(step))]);
	}

	#reask(asking: Asking, ring: string | undefined, note: string): void {
		const body = { ...this.#question(asking.step), note, ...(ring ? { ring } : {}) };
		this.#send(asking.turn, this.#turnText(asking.turn), [this.#questionCard(asking.card, body)]);
	}

	/** The answer tapped or typed: folded at once with a spinner, the next question a skeleton, until it is saved. */
	#tap(step: Step, id: string): void {
		const value = valueOf(step, id);
		const asking = this.#asking;
		if (!value || !asking) return;
		if (this.scenario?.save === 'fail' && !this.#failed) {
			this.#failed = true;
			this.host.after(`${asking.card}.fail`, () => {
				this.#reask(asking, id, `${value} was not saved: MyPaisa did not answer. Nothing changed. Tap it again.`);
			});
			return;
		}
		this.#answers.set(step, { id, value });
		this.#asking = undefined;
		this.#saving = true;
		this.#send(asking.turn, this.#turnText(asking.turn), [], true);
		this.host.after(
			`${asking.card}.saved`,
			() => {
				this.#saved(step, id, asking.turn);
			},
			this.scenario?.save === 'slow' ? SLOW_MS : undefined
		);
	}

	/** Saved: the door is told (the currency pill moves at once), and the next question comes, or the setup ends. */
	#saved(step: Step, id: string, turn: string): void {
		const h = this.host.household();
		this.#saving = false;
		this.#reopened = undefined;
		if (!h) return;
		if (step === 'currency') this.host.emit('settings.currency', { currency: id });
		if (step === 'told' || step === 'often') h.setToldHow(h.me, id);
		const next = this.#next();
		// A holding's card still open: the last question comes after it, as its hint says.
		if (next && this.#holding?.state === 'open') {
			this.#send(turn, this.#turnText(turn), []);
			return;
		}
		if (next) {
			this.#ask(next, turn, this.#turnText(turn));
			return;
		}
		this.#send(turn, this.#turnText(turn), []);
		this.#finish(turn);
	}

	#next(): Step | undefined {
		if (this.scenario?.kind === 'invited') return this.#answers.has('told') ? undefined : 'told';
		return (['currency', 'hold', 'often'] as const).find((s) => !this.#answers.has(s));
	}

	/** A folded line tapped (b1: "can be tapped to change it"): the last answer folded on that card is asked again in
	 * its own turn, and a question waiting in another turn leaves it, to come again once the answer is saved. The
	 * owner's lines change until the setup ends; an invited member's one line changes after it too, and her answer is
	 * saved again. A holding's line is its card's, and a line tapped while an answer saves changes nothing. */
	#reopen(cardId: string): void {
		if (this.#saving || (this.#done && this.scenario?.kind !== 'invited')) return;
		const turn =
			cardId === this.#fold.card ? this.#fold.turn : cardId.endsWith('.fold') ? cardId.slice(0, -5) : undefined;
		if (turn === undefined) return;
		const step = [...this.#answers.keys()]
			.filter((s) => this.#askedIn.get(s) === turn && this.#answers.get(s)?.id !== 'holding')
			.at(-1);
		if (!step) return;
		const waiting = this.#asking;
		const had = this.#answers.get(step);
		this.#reopened = this.#done && had ? { step, answer: had } : undefined;
		this.#answers.delete(step);
		if (waiting && waiting.turn !== turn) this.#send(waiting.turn, this.#turnText(waiting.turn), []);
		this.#ask(step, turn, this.#turnText(turn));
	}

	/* ---------- a holding named at step 2 ---------- */

	/** "Balanced in my Monzo ISA, £22,925", the example built from the stub's own record. */
	#example(x?: FlowHolding): string {
		const h = this.host.household();
		const named = x ?? HOLDINGS.find((k) => h?.figures.assets.some((a) => a.id === k.id));
		const a = h?.figures.assets.find((r) => r.id === named?.id);
		if (!named || !a) return '';
		const [kind, provider] = (a.account ?? '').split(' · ');
		const where = kind && provider ? ` in my ${provider} ${kind}` : '';
		return `${named.short}${where}, ${moneyIn(a.value, a.ccy)}`;
	}

	/** "Balanced in my Monzo ISA, £22,925": the fund and its value, on its own card with Confirm (rule 4). The value
	 * keeps the currency it was typed in: one typed in another than the holding's is asked again in the holding's. */
	#typedHolding(turn: string, text: string): void {
		const h = this.host.household();
		const asking = this.#asking;
		if (!h || !asking) return;
		const x = holdingNamed(text);
		const record = x ? h.figures.assets.find((a) => a.id === x.id) : undefined;
		const typed = amountIn(text, record?.ccy);
		if (!x || !typed || !record) {
			const example = this.#example();
			this.#reask(
				asking,
				undefined,
				`I couldn’t tell the holding and its value from that. Type it${example ? ` like “${example}”` : ''}, or send a file.`
			);
			return;
		}
		if (typed.ccy !== record.ccy) {
			this.#reask(
				asking,
				undefined,
				`${x.short} is held in ${CCY_WORD[record.ccy]}, and you typed ${CCY_WORD[typed.ccy]}. Type its value in ${CCY_WORD[record.ccy]}, like “${this.#example(x)}”, or send a file.`
			);
			return;
		}
		const asset: StubAsset = { ...record, value: typed.amount, owners: [[h.me, 100]] };
		const before = h.empty ? undefined : totals(h, HOUSEHOLD).net;
		this.#answers.set('hold', { id: 'holding', value: `${x.short}, on its card` });
		this.#asking = undefined;
		// The question leaves the setup's turn; its answer folds under the member's words, with the card to confirm.
		this.#send(this.#fold.turn, this.#turnText(this.#fold.turn), []);
		const card = `${turn}.holding`;
		this.#holding = { card, turn, asset, before, state: 'open' };
		this.host.after(card, () => {
			this.host.emit('message', {
				id: turn,
				role: 'agent',
				text: '',
				cards: [this.#foldCard(`${turn}.fold`, [this.#row('hold')], false, true), this.#confirm('open')]
			});
		});
	}

	/** Confirm, Cancel or Edit on the holding's card: taken while it is open, and once; only an admin's Confirm saves. */
	#confirmTap(id: string): void {
		const held = this.#holding;
		const h = this.host.household();
		if (held?.state !== 'open' || !h) return;
		const admin = h.member(h.me)?.admin === true;
		if (id === 'confirm' && admin) {
			held.state = 'saved';
			this.host.emit('card', { card: this.#confirm('saved') });
			h.add(held.asset, this.host.now(), 'added in the chat');
			this.host.emit('records.changed', { record_id: held.asset.id, reason: 'added' });
		} else if (id === 'confirm' || id === 'cancel') {
			held.state = 'cancelled';
			this.host.emit('card', { card: this.#confirm('cancelled') });
			this.#answers.set('hold', { id: 'later', value: 'Later' });
			// R2-f3: the line step 2 was asked on now says Later, so a tap on that card reopens what it shows
			const asked = this.#askedIn.get('hold');
			if (asked !== undefined) this.#resend(asked);
			if (!admin) {
				this.host.emit('message', {
					id: `${held.card}.refused`,
					role: 'agent',
					text: 'Adding a record is for an admin, so nothing was saved.'
				});
			}
		} else {
			// Edit: the card goes, and step 2 is asked again with what was typed in mind.
			held.state = 'cancelled';
			this.host.emit('card', { card: this.#confirm('cancelled') });
			this.#answers.delete('hold');
			this.host.after(`${held.card}.again`, () => {
				// R2-f4: a folded line reopened meanwhile asks first; step 2 follows it once that answer is saved
				if (this.#asking || this.#saving) return;
				this.#ask('hold', `${held.turn}.again`);
			});
			this.#holding = undefined;
			return;
		}
		this.host.after(`${held.card}.next`, () => {
			// A folded line reopened meanwhile asks first; the last question follows it.
			const next = this.#asking || this.#saving ? undefined : this.#next();
			if (next) this.#ask(next, `${held.turn}.often`);
		});
	}

	#confirm(state: ConfirmCard['body']['state']): ConfirmCard {
		const h = this.host.household();
		const held = this.#holding;
		const a = held?.asset;
		const money = (n: number, ccy: Currency = a?.ccy ?? 'GBP') =>
			formatMoney(String(n), ccy, { whole: Number.isInteger(n) });
		const value = a ? money(a.value) : '';
		// Net worth is the household's, in the base currency chosen at step 1 (R2-f7): worked out in pounds, a holding in
		// another currency at the day's rate, then the total at the day's rate, rounded once, as Home's hero does.
		const base = CURRENCIES.find((c) => c.id === this.#answers.get('currency')?.id)?.id ?? 'GBP';
		const inBase = (gbp: number) => (h && base !== 'GBP' ? Math.round(inCurrency(gbp, 'GBP', base, h.rates)) : gbp);
		const counted = a && h ? Math.round(toGbp(a.value, a.ccy, h.rates)) : 0;
		const after = inBase((held?.before ?? 0) + counted);
		const was = held?.before === undefined ? 'nothing yet' : money(inBase(held.before), base);
		const kind = a ? kindWord(a.kind).toLowerCase() : 'holding';
		const open = state === 'open';
		const rows: CardRow[] = [
			{ label: 'Whose', value: `${h?.member(h.me)?.name ?? ''}, all of it` },
			{ label: 'Account', value: a?.account ?? '' },
			{ label: 'Value', value: open ? `${value}, from your message` : value },
			{ label: 'Where', value: a ? `${COUNTRY_WORD[a.country]} · ${CCY_WORD[a.ccy]}` : '' },
			{ label: 'Net worth', value: `${was} → ${money(after, base)}` }
		];
		return {
			type: 'confirm',
			version: CARD_SCHEMA_VERSION,
			id: held?.card ?? 'setup.holding',
			fallback: `New ${kind}: ${a?.name ?? ''}, ${value}. ${open ? 'Confirm?' : state === 'saved' ? 'Saved.' : 'Not saved.'}`,
			body: {
				over: `New ${kind} · ${open ? 'check it' : state === 'saved' ? 'saved' : 'not saved'}`,
				title: a?.name ?? '',
				rows,
				state,
				...(open
					? {
							hint: 'Nothing is saved until you tap Confirm. The setup’s last question comes after this card.',
							placeholder: 'Or say what to change'
						}
					: {}),
				...(state === 'saved' ? { saved_at: this.host.now().toISOString() } : {}),
				masked: {
					title: a?.name ?? '',
					// Hide amounts on (b1): every figure on the card is the fixed mask, its words kept
					rows: rows.map((r) => ({ ...r, value: maskAmounts(r.value, true) }))
				}
			}
		};
	}

	/* ---------- the end ---------- */

	#finish(turn: string): void {
		const h = this.host.household();
		if (!h) return;
		this.#done = true;
		const me = h.member(h.me);
		const id = `${turn}.done`;
		if (this.scenario?.kind === 'invited') {
			const told = TOLD.find((t) => t.id === this.#answers.get('told')?.id);
			const admins = h.members.filter((m) => m.admin).map((m) => m.name);
			const follow: Follow[] = [
				{ label: 'Portfolio', run: 'Portfolio', icon: 'trending', lead: true },
				{ label: 'Quiet hours', run: 'Quiet hours', icon: 'bell-off' }
			];
			this.host.after(id, () => {
				this.host.emit('message', {
					id,
					role: 'agent',
					lead: SET_UP,
					text: [
						`${SET_UP} ${told?.done ?? ''} Change it any time in You.`,
						'Ask me anything about the household’s money, in your own words. Portfolio shows every holding, the household’s or just yours. And your quiet hours are yours: say “no pings after 9 pm”.',
						`Adding and changing records is for an admin. ${listWords(admins)} ${admins.length === 1 ? 'is the household’s admin' : 'are the household’s admins'}.`
					].join('\n\n'),
					follow
				});
			});
			return;
		}
		// R2-f10: the owner's lines no longer reopen: each is drawn again with no button and no "Change"
		for (const turn of new Set(this.#askedIn.values())) this.#resend(turn);
		const ccy = CURRENCIES.find((c) => c.id === this.#answers.get('currency')?.id) ?? CURRENCIES[0];
		const added = this.#holding?.asset;
		const first =
			added && h.assets.some((a) => a.id === added.id)
				? ` ${holdingNamed(added.name)?.short ?? added.name} is your first record; add the next whenever you’re ready: send a factsheet or a screenshot, or type it.`
				: ' Add what you hold whenever you’re ready: send a factsheet or a screenshot, or type it.';
		const follow: Follow[] = [
			{ label: 'Add a holding', run: 'Add a holding', icon: 'plus', lead: true },
			{ label: 'Send a factsheet', run: 'chat.file', icon: 'file' },
			...(me?.role === 'owner' ? [{ label: 'Invite someone', run: '/invite', icon: 'users' as const }] : [])
		];
		this.host.after(id, () => {
			this.host.emit('message', {
				id,
				role: 'agent',
				lead: SET_UP,
				text: `${SET_UP} Totals are in ${ccy?.words ?? 'pounds'}.${first}`,
				meta: `Audit · Household made · ${me?.name ?? ''}, ${me?.role ?? 'owner'} · ${this.host.days.stamp(this.host.now())}`,
				follow
			});
		});
	}

	/* ---------- parts ---------- */

	/** The welcome stays over the setup's own turn; a later turn has no words of its own. */
	#turnText(turn: string): string {
		const h = this.host.household();
		return turn === this.#fold.turn && h ? this.#welcome(h) : '';
	}

	/** Sends `turn` again: the folded answers made in it, then `cards`. `saving` puts the spinner on the last fold. */
	#send(turn: string, text: string, cards: CardEnvelope[], saving = false): void {
		const rows = this.#rowsIn(turn);
		const h = this.host.household();
		const lead = text && turn === this.#fold.turn && h ? this.#lead(h) : undefined;
		const fixed = this.#done && this.scenario?.kind !== 'invited';
		const fold =
			rows.length > 0
				? [this.#foldCard(turn === this.#fold.turn ? this.#fold.card : `${turn}.fold`, rows, saving, fixed)]
				: [];
		this.host.emit('message', {
			id: turn,
			role: 'agent',
			text,
			...(lead ? { lead } : {}),
			at: this.host.now().toISOString(),
			cards: [...fold, ...cards]
		});
	}

	/** The answers folded in `turn`: those asked there. A holding's folds under the member's words, on its own turn. */
	#rowsIn(turn: string): CardRow[] {
		const steps: Step[] = this.scenario?.kind === 'invited' ? ['told'] : ['currency', 'hold', 'often'];
		return steps
			.filter((s) => this.#askedIn.get(s) === turn && this.#answers.has(s) && this.#answers.get(s)?.id !== 'holding')
			.map((s) => this.#row(s));
	}

	#row(step: Step): CardRow {
		return { label: LABEL[step], value: this.#answers.get(step)?.value ?? '' };
	}

	#foldCard(id: string, rows: CardRow[], saving: boolean, fixed = false): QuestionCard {
		return this.#questionCard(id, {
			over: 'Setup',
			title: 'Setup · saved as you answered',
			state: 'folded',
			answers: [],
			fold: {
				head: 'Setup · saved as you answered',
				rows,
				...(saving ? { saving: true } : {}),
				...(fixed ? { fixed: true } : {})
			}
		});
	}

	/** Sends `turn` again as it stands: its folded answers, and the question waiting there, if one is. */
	#resend(turn: string): void {
		const asking = this.#asking;
		const cards = asking?.turn === turn ? [this.#questionCard(asking.card, this.#question(asking.step))] : [];
		this.#send(turn, this.#turnText(turn), cards);
	}

	/** An amount typed while the holding's card is open: the card's value changes to it, in the holding's currency; one
	 * typed in another is said and changes nothing. Words with no amount are not read here. */
	#changeHolding(turn: string, text: string): boolean {
		const held = this.#holding;
		const typed = held ? amountIn(text, held.asset.ccy) : undefined;
		if (!held || !typed) return false;
		const say = (words: string) => {
			this.host.after(`${turn}.change`, () => {
				this.host.emit('message', { id: turn, role: 'agent', text: words });
			});
		};
		if (typed.ccy !== held.asset.ccy) {
			say(
				`${held.asset.name} is held in ${CCY_WORD[held.asset.ccy]}, and you typed ${CCY_WORD[typed.ccy]}. Type its value in ${CCY_WORD[held.asset.ccy]}. Nothing changed.`
			);
			return true;
		}
		held.asset = { ...held.asset, value: typed.amount };
		this.host.emit('card', { card: this.#confirm('open') });
		say(
			`Changed on its card: the value is now ${formatMoney(String(typed.amount), typed.ccy, { whole: Number.isInteger(typed.amount) })}. Nothing is saved until you tap Confirm.`
		);
		return true;
	}

	#questionCard(id: string, body: QuestionBody): QuestionCard {
		const plain = (a: FlowAnswer) => a.label;
		const fallback =
			body.state === 'folded'
				? `${body.fold?.rows.map((r) => `${r.label}: ${r.value}`).join('. ') ?? ''}.${body.fold?.saving ? ` ${SAVING}` : ''}`
				: `${body.over}: ${body.title} ${body.answers.map(plain).join(', ')}.`;
		return { type: 'question', version: CARD_SCHEMA_VERSION, id, fallback, body };
	}

	/** A typed answer to the currency or how-often question (a holding is read by `#typedHolding`): an answer's own
	 * label, or words that fit exactly one answer and say no to none; anything else is asked again. */
	#typedAnswer(step: Exclude<Step, 'hold'>, text: string): string | undefined {
		const answers = step === 'currency' ? CURRENCIES : step === 'often' ? OFTEN : TOLD;
		const plain = text
			.replace(/[.!]+$/, '')
			.trim()
			.toLowerCase();
		const exact = answers.find((a) => a.label.toLowerCase() === plain);
		if (exact) return exact.id;
		if (NOT.test(text)) return undefined;
		const hits = answers.filter((a) => a.typed.test(text));
		return hits.length === 1 ? hits[0]?.id : undefined;
	}
}

const CCY_WORD: Record<Currency, string> = { GBP: 'pounds', INR: 'rupees', EUR: 'euros', USD: 'dollars' };
const SET_UP = 'You’re set up.';
/** The words a folded line says while its answer saves (board: "an answer saving"). */
export const SAVING = 'Saving your answer…';

function valueOf(step: Step, id: string): string | undefined {
	if (step === 'currency') return CURRENCIES.find((c) => c.id === id)?.label;
	if (step === 'hold') return id === 'later' ? 'Later' : undefined;
	if (step === 'often') return OFTEN.find((o) => o.id === id)?.fold;
	return TOLD.find((o) => o.id === id)?.label;
}

/** R2-f9: the value in a holding's words: "£22,925", "22925", "22,925 pounds", "₹5,00,000" or "500000 rupees", in the
 * currency it names or, bare, the holding's. A figure written with its currency comes first; else the last number,
 * so a name with a number in it ("NASDAQ 100") is not read as its value. */
function amountIn(text: string, ccy: Currency | undefined): { amount: number; ccy: Currency } | undefined {
	const found = [...text.matchAll(/(?:[£₹$€]\s?)?\d[\d,]*(?:\.\d{1,2})?(?:\s?(?:rupees|rs\.?|pounds)\b)?/gi)].map((m) =>
		m[0].trim()
	);
	const named = found.find((f) => /[£₹$€]|[a-z]/i.test(f)) ?? found.at(-1);
	return named ? amountOf(named, ccy) : undefined;
}

function typedNote(step: Step): string {
	if (step === 'currency') return 'Tap one, or type pounds, rupees, euros or dollars.';
	return 'Tap one, or say it in a few words, like “a daily summary”.';
}
