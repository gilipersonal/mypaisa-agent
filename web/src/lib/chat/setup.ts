/** The first-run setup in the chat (MA-35, picked b1; board Web v4 · Chat basics). A new owner's first sign-in opens
 * the chat by itself on a welcome, then three questions, a card each, as MA-39's guided flows ask: the base currency,
 * what you hold, and how often to be told things. Each answer is saved as it is given, with no card and no Confirm (the
 * owner, 1 Dec 2026), and folds to one line with its tick; a holding named at step 2 is still a record, so it gets its
 * own card and Confirm. An invited member's first sign-in asks one question, how often to be told things: the currency
 * is the household's and only an admin adds what is held. Until that answer is saved she is told nothing unasked, and
 * it is her own preference, with no audit row.
 *
 * In the stub, `?setup=owner` opens as a new owner on an empty household, `?setup=invited` as an invited member who is
 * not an admin (`?as=` names which); `?save=fail` makes the first answer not save, `?save=slow` holds each save for four
 * seconds. Every name is the stub household's, never written here. */
import type { CardRow, ConfirmCard } from '#lib/cards/kinds.ts';
import type { FlowAnswer, QuestionBody, QuestionCard } from '#lib/cards/flow.ts';
import { CARD_SCHEMA_VERSION, type CardEnvelope } from '#lib/cards/types.ts';
import { formatMoney, type Currency } from '#lib/formatting/money.ts';
import { maskAmounts } from '#lib/privacy/mask.ts';
import household from '#lib/stub/household-v5.json' with { type: 'json' };
import { holdingNamed } from '#lib/stub/flows.ts';
import type { StubAsset, StubHousehold } from '#lib/stub/household.ts';
import { COUNTRY_WORD, kindWord, listWords } from '#lib/stub/record-parts.ts';
import { HOUSEHOLD, totals } from '#lib/stub/sums.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { timeOf } from './days.ts';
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

/** Who an invited member's setup opens as, unless `?as=` names one: the stub household's first member who is not an
 * admin, read from the figure set so no name is written here. */
export const INVITED_MEMBER: string = household.members.find((m) => !m.admin)?.id ?? '';

export interface SetupHost {
	emit(event: string, data: Record<string, unknown>): void;
	after(key: string, fn: () => void, ms?: number): void;
	now(): Date;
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
		typed: /digest|everything|all/i
	},
	{ id: 'alerts', label: 'Only alerts and check-ins', fold: 'Only alerts and check-ins', typed: /only|alerts/i }
];
/** An invited member's answers: check-ins and the Monday digest go to the admins (ARCHITECTURE §10.1, §14.2). */
const TOLD: readonly { id: string; label: string; done: string; typed: RegExp }[] = [
	{
		id: 'happens',
		label: 'As it happens',
		done: 'You’re told as things happen, and nothing more unless you ask.',
		typed: /happens|always|every/i
	},
	{
		id: 'daily',
		label: 'A daily summary',
		done: 'One summary a day, and nothing more unless you ask.',
		typed: /dai|day/i
	},
	{
		id: 'weekly',
		label: 'A weekly summary',
		done: 'One summary a week, and nothing more unless you ask.',
		typed: /week/i
	},
	{ id: 'ask', label: 'Only when I ask', done: 'Nothing comes unless you ask.', typed: /ask|never|nothing/i }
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
	/** A holding named at step 2, waiting on its own Confirm. */
	#holding: { card: string; turn: string; asset: StubAsset; before: number | undefined } | undefined;

	constructor(
		private readonly host: SetupHost,
		readonly scenario: SetupScenario | undefined
	) {}

	/** Whether a setup is still waiting: until it ends nothing is told unasked (the check-ins wait). */
	get pending(): boolean {
		return this.scenario !== undefined && !this.#done;
	}

	owns(cardId: string): boolean {
		return cardId.startsWith('setup.') || this.#holding?.card === cardId;
	}

	/** The chat connected on a first sign-in: the welcome and the first question. */
	arrive(): void {
		const h = this.host.household();
		if (!this.scenario || !h || this.#done || this.#asking) return;
		this.host.after('setup.arrive', () => {
			this.#ask(this.scenario?.kind === 'invited' ? 'told' : 'currency', this.#fold.turn, this.#welcome(h));
		});
	}

	/** Words typed while a setup question waits: its answer, or a line saying how to give it. A question or a command
	 * is left to the rest of the chat. */
	answer(message: Outgoing): boolean {
		const asking = this.#asking;
		const text = message.text.trim();
		if (!asking || message.file || text.startsWith('/') || text.endsWith('?')) return false;
		if (asking.step === 'hold') {
			this.#typedHolding(message.id, text);
			return true;
		}
		const id = this.#typedAnswer(asking.step, text);
		if (id) {
			this.#tap(asking.step, id);
			return true;
		}
		this.#reask(asking, undefined, typedNote(asking.step));
		return true;
	}

	tap(cardId: string, action: CardAction): void {
		const id = action.replace(/^flow\./, '');
		if (this.#holding?.card === cardId) {
			this.#confirmTap(id);
			return;
		}
		if (id === 'reopen') {
			this.#reopen();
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

	#welcome(h: StubHousehold): string {
		const me = h.member(h.me);
		if (this.scenario?.kind === 'invited') {
			const owner = h.members.find((m) => m.role === 'owner')?.name ?? 'The owner';
			return [
				`Welcome to MyPaisa, ${me?.name ?? ''}. ${owner} invited you to the household. You’re a member: you see the household’s figures and ask about them, and an admin adds and changes them.`,
				'One question to set up. Your answer is saved as you give it, and you can change it later in You.',
				NEVER
			].join('\n\n');
		}
		return [
			'Welcome to MyPaisa. You’re the first one here, so this household is yours: you’re its owner and its first admin.',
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
			case 'hold':
				return {
					...base,
					over: 'Setup · 2 of 3',
					title: 'What do you hold?',
					text: 'Send a factsheet or a screenshot of your valuations, or type it, such as “Balanced in my Monzo ISA, £22,925”. Each holding gets its own card to confirm.',
					answers: [
						{ id: 'file', label: 'Send a file', kind: 'file' },
						{ id: 'type', label: 'Type it', kind: 'type' },
						{ id: 'later', label: 'Later' }
					],
					placeholder: 'Or type what you hold'
				};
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
		if (!h) return;
		if (step === 'currency') this.host.emit('settings.currency', { currency: id });
		if (step === 'told' || step === 'often') h.setToldHow(h.me, id);
		const next = this.#next();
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

	/** A folded line tapped while the setup is still going: its question is asked again in place of the one waiting. */
	#reopen(): void {
		const asking = this.#asking;
		if (this.#done || !asking) return;
		if (asking.turn !== this.#fold.turn) return;
		const step = [...this.#answers.keys()]
			.filter((s) => this.#askedIn.get(s) === asking.turn && this.#answers.get(s)?.id !== 'holding')
			.at(-1);
		if (!step) return;
		this.#answers.delete(step);
		this.#ask(step, asking.turn, this.#turnText(asking.turn));
	}

	/* ---------- a holding named at step 2 ---------- */

	/** "Balanced in my Monzo ISA, £22,925": the fund and its value, on its own card with Confirm (rule 4). */
	#typedHolding(turn: string, text: string): void {
		const h = this.host.household();
		const asking = this.#asking;
		if (!h || !asking) return;
		const x = holdingNamed(text);
		const written = /[£₹$€]\s?\d[\d,]*(?:\.\d{1,2})?/.exec(text)?.[0];
		const typed = written ? amountOf(written) : undefined;
		const record = x ? h.figures.assets.find((a) => a.id === x.id) : undefined;
		if (!x || !typed || !record) {
			this.#reask(
				asking,
				undefined,
				'I couldn’t tell the holding and its value from that. Type it like “Balanced in my Monzo ISA, £22,925”, or send a file.'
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
		this.#holding = { card, turn, asset, before };
		this.host.after(card, () => {
			this.host.emit('message', {
				id: turn,
				role: 'agent',
				text: '',
				cards: [this.#foldCard(`${turn}.fold`, [this.#row('hold')], false), this.#confirm('open')]
			});
		});
	}

	#confirmTap(id: string): void {
		const held = this.#holding;
		const h = this.host.household();
		if (!held || !h) return;
		if (id === 'confirm') {
			this.host.emit('card', { card: this.#confirm('saved') });
			h.add(held.asset, this.host.now(), 'added in the chat');
			this.host.emit('records.changed', { record_id: held.asset.id, reason: 'added' });
		} else if (id === 'cancel') {
			this.host.emit('card', { card: this.#confirm('cancelled') });
			this.#answers.set('hold', { id: 'later', value: 'Later' });
		} else {
			// Edit: the card goes, and step 2 is asked again with what was typed in mind.
			this.host.emit('card', { card: this.#confirm('cancelled') });
			this.#answers.delete('hold');
			this.host.after(`${held.card}.again`, () => {
				this.#ask('hold', `${held.turn}.again`);
			});
			this.#holding = undefined;
			return;
		}
		this.host.after(`${held.card}.next`, () => {
			this.#ask('often', `${held.turn}.often`);
		});
	}

	#confirm(state: ConfirmCard['body']['state']): ConfirmCard {
		const h = this.host.household();
		const held = this.#holding;
		const a = held?.asset;
		const money = (n: number) => formatMoney(String(n), a?.ccy ?? 'GBP', { whole: Number.isInteger(n) });
		const value = a ? money(a.value) : '';
		const after = held?.before === undefined ? (a?.value ?? 0) : held.before + (a?.value ?? 0);
		const was = held?.before === undefined ? 'nothing yet' : money(held.before);
		const kind = a ? kindWord(a.kind).toLowerCase() : 'holding';
		const open = state === 'open';
		const rows: CardRow[] = [
			{ label: 'Whose', value: `${h?.member(h.me)?.name ?? ''}, all of it` },
			{ label: 'Account', value: a?.account ?? '' },
			{ label: 'Value', value: open ? `${value}, from your message` : value },
			{ label: 'Where', value: a ? `${COUNTRY_WORD[a.country]} · ${CCY_WORD[a.ccy]}` : '' },
			{ label: 'Net worth', value: `${was} → ${money(after)}` }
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
					? { hint: 'Nothing is saved until you tap Confirm. The setup’s last question comes after this card.' }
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
				{ label: 'Portfolio', run: 'Portfolio', icon: 'chart', lead: true },
				{ label: 'Quiet hours', run: 'Quiet hours', icon: 'bell-off' }
			];
			this.host.after(id, () => {
				this.host.emit('message', {
					id,
					role: 'agent',
					text: [
						`You’re set up. ${told?.done ?? ''} Change it any time in You.`,
						'Ask me anything about the household’s money, in your own words. Portfolio shows every holding, the household’s or just yours. And your quiet hours are yours: say “no pings after 9 pm”.',
						`Adding and changing records is for an admin. ${listWords(admins)} ${admins.length === 1 ? 'is the household’s admin' : 'are the household’s admins'}.`
					].join('\n\n'),
					follow
				});
			});
			return;
		}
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
				text: `You’re set up. Totals are in ${ccy?.words ?? 'pounds'}.${first}`,
				meta: `Audit · Household made · ${me?.name ?? ''}, ${me?.role ?? 'owner'} · ${dayLabel(h.today)} ${timeOf(this.host.now())}`,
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
		const fold =
			rows.length > 0
				? [this.#foldCard(turn === this.#fold.turn ? this.#fold.card : `${turn}.fold`, rows, saving)]
				: [];
		this.host.emit('message', {
			id: turn,
			role: 'agent',
			text,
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

	#foldCard(id: string, rows: CardRow[], saving: boolean): QuestionCard {
		return this.#questionCard(id, {
			over: 'Setup',
			title: 'Setup · saved as you answered',
			state: 'folded',
			answers: [],
			fold: { head: 'Setup · saved as you answered', rows, ...(saving ? { saving: true } : {}) }
		});
	}

	#questionCard(id: string, body: QuestionBody): QuestionCard {
		const plain = (a: FlowAnswer) => a.label;
		const fallback =
			body.state === 'folded'
				? `${body.fold?.rows.map((r) => `${r.label}: ${r.value}`).join('. ') ?? ''}.`
				: `${body.over}: ${body.title} ${body.answers
						.filter((a) => !a.kind)
						.map(plain)
						.join(', ')}.`;
		return { type: 'question', version: CARD_SCHEMA_VERSION, id, fallback, body };
	}

	/** A typed answer to the currency or how-often question (a holding is read by `#typedHolding`). */
	#typedAnswer(step: Exclude<Step, 'hold'>, text: string): string | undefined {
		const answers = step === 'currency' ? CURRENCIES : step === 'often' ? OFTEN : TOLD;
		return answers.find((a) => a.typed.test(text))?.id;
	}
}

const CCY_WORD: Record<Currency, string> = { GBP: 'pounds', INR: 'rupees', EUR: 'euros', USD: 'dollars' };

function valueOf(step: Step, id: string): string | undefined {
	if (step === 'currency') return CURRENCIES.find((c) => c.id === id)?.label;
	if (step === 'hold') return id === 'later' ? 'Later' : undefined;
	if (step === 'often') return OFTEN.find((o) => o.id === id)?.fold;
	return TOLD.find((o) => o.id === id)?.label;
}

function typedNote(step: Step): string {
	if (step === 'currency') return 'Tap one, or type pounds, rupees, euros or dollars.';
	return 'Tap one, or say it in a few words, like “a daily summary”.';
}
