/** The scripted chat's delete and restore (MA-309; board Web v4 · Delete and restore, g1, gclose and gs, the pick of
 * Tue 1 Dec 2026). "delete the car loan" drafts nothing for a debt until it is answered: paid off, or added by mistake?
 * Added by mistake drafts the delete card: what goes with the record, every figure that moves as before → after, what
 * is kept, and the red Confirm, which the door puts behind the second check. Paid off drafts the close card instead,
 * with the coral Confirm, Edit and no check, and Undo until the loan next changes. An asset or a plan item goes straight
 * to its delete card. "restore the car loan" brings it back the same way. A member who is not an admin is refused
 * before anything is drafted. Deleting is a status: the record leaves every view, total and Projection run, and its
 * events, audit rows and files are kept (ARCHITECTURE §4.10). Every figure is worked out from the stub household. */
import type { DeleteBody, DeleteCard, DeleteLine, DeleteMode, MoveLine } from '#lib/cards/delete.ts';
import { CARD_SCHEMA_VERSION } from '#lib/cards/types.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import type { HouseholdClock } from '#lib/stub/clock.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import {
	debtWords,
	investedGap,
	middlePath,
	monthlyPayments,
	paymentsLeft,
	shiftFor,
	totalsLess,
	totalsWith
} from '#lib/stub/deleted.ts';
import type { StubAsset, StubDebt, StubDeleted, StubHousehold } from '#lib/stub/household.ts';
import { adminOf } from '#lib/stub/plan-state.ts';
import { kindWord } from '#lib/stub/record-parts.ts';
import { HOUSEHOLD, toGbp, totals, type Totals } from '#lib/stub/sums.ts';
import { monthLabel } from '#lib/wealth/correct.ts';
import type { CardAction, OpenAsk, Outgoing } from './transport.ts';

/** What the script needs from the transport it runs in. */
export interface DeleteHost {
	emit(event: string, data: Record<string, unknown>): void;
	later(fn: () => void, ms: number): () => void;
	now(): Date;
	household(): StubHousehold | undefined;
	days: HouseholdClock;
	/** The audit row a delete, a restore, a close or its Undo writes, in the ledger Audit reads. */
	record?: (what: RecordedWhat, id: string, name: string, by: string, at: string) => void;
}

export type RecordedWhat = 'deleted' | 'restored' | 'closed' | 'reopened';

/** How the engine's dry run goes in the preview: `?delete=fail` makes its first attempt fail (g1, could not). */
export type DeleteRun = 'pass' | 'fail';
export function deleteRunOf(search: string): DeleteRun {
	return new URLSearchParams(search).get('delete') === 'fail' ? 'fail' : 'pass';
}

/** How long the engine takes to work out what moves. */
export const WORK_MS = 900;
export const READ_MS = 500;
/** The Projection year the cards show: five years on, the first horizon. */
const YEARS_ON = 5;

const DELETE = /^(?:please\s+)?delete\s+(.+?)[.!]?$/i;
const RESTORE = /^(?:please\s+)?restore\s+(.+?)[.!]?$/i;
const PAID = /^(.+?)\s+(?:is|was|has been)\s+(?:paid off|closed)[.!]?$/i;
const MISTAKE = /^(?:it was )?(?:added )?by mistake[.!]?$|^a mistake[.!]?$/i;
const PAID_OFF = /^(?:it(?:’|')?s |it was )?paid off(?:: close it)?[.!]?$/i;
const CANCEL = /^cancel[.!]?$/i;
const STOP = new Set(['the', 'our', 'my', 'plan', 'item', 'a', 'an']);

export const ANSWER_MISTAKE = 'Added by mistake';
export const ANSWER_PAID = 'Paid off: close it';
export const CHECK_ASKS = 'Confirm asks you to sign in again: a passkey, or Apple once more';
export const CLOSE_ASKS = 'Confirm closes it at once: a close is not a delete, so no sign-in again';
export const WORKING = 'Working out what moves, with the engine…';

/** A record or a plan item the words can name. */
interface Target {
	id: string;
	kind: 'asset' | 'debt' | 'plan';
	name: string;
	record?: StubAsset | StubDebt;
	/** A plan item's amount (signed, in its currency) and its month. */
	plan?: { amount?: number; ccy: StubAsset['ccy']; when: string };
}

interface Flow {
	h: StubHousehold;
	cardId: string;
	turn: string;
	mode: DeleteMode | 'ask';
	target: Target;
	/** The member's words for it ("the car loan"), as every line that names it again says them. */
	words: string;
	state: DeleteBody['state'];
	attempt: number;
	asked: string;
	/** Filled when the card is worked out, so the card is what Confirm commits. */
	body?: Omit<DeleteBody, 'state' | 'over' | 'done'>;
	done?: DeleteBody['done'];
	at?: string;
	answered?: string;
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pounds = (n: number) => formatMoney(String(Math.round(n)), 'GBP', { whole: true });
const signed = (n: number) => `${n >= 0 ? '▲' : '▼'} ${pounds(Math.abs(n))}`;
const plain = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();

function ordinal(n: number): string {
	const t = n % 100;
	const suffix =
		t >= 11 && t <= 13 ? 'th' : (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th');
	return `${String(n)}${suffix}`;
}

/** An amount in the record's own currency, whole. */
function own(n: number, ccy: StubAsset['ccy']): string {
	return formatMoney(String(Math.round(n)), ccy, { whole: true });
}

/** An amount in its own currency, with pounds beside a foreign one: "₹14,84,587 (£13,196)". */
function both(h: StubHousehold, n: number, ccy: StubAsset['ccy']): string {
	return ccy === 'GBP' ? own(n, ccy) : `${own(n, ccy)} (${pounds(toGbp(n, ccy, h.rates))})`;
}

export class DeleteScript {
	readonly #flows = new Map<string, Flow>();
	readonly #refusals = new Map<string, { words: string; h: StubHousehold }>();
	#n = 0;

	constructor(
		private readonly host: DeleteHost,
		private readonly run: DeleteRun = 'pass'
	) {}

	owns(cardId: string): boolean {
		return this.#flows.has(cardId) || this.#refusals.has(cardId);
	}

	/** The newest of this script's cards that takes typed words: a debt's question (paid off, or added by mistake?), and a
	 * close card waiting, which "added by mistake" turns into the delete card (gclose's line for a change of mind). */
	open(): OpenAsk | undefined {
		const f = [...this.#flows.values()].findLast(
			(x) => x.state === 'asking' || (x.mode === 'close' && x.state === 'open')
		);
		if (!f) return undefined;
		return {
			id: f.cardId,
			take: (message) => {
				const text = message.text.trim();
				if (MISTAKE.test(text)) this.#answer(f, 'mistake', false);
				else if (f.state === 'asking' && PAID_OFF.test(text)) this.#answer(f, 'paid', false);
				else if (f.state === 'asking' && CANCEL.test(text)) this.#end(f);
				else return false;
				return true;
			}
		};
	}

	/** "delete …", "restore …" and "… is paid off", in their own words whatever card is open; false leaves them. */
	start(message: Outgoing): boolean {
		const h = this.host.household();
		if (!h) return false;
		const text = message.text.trim().replace(/[“”]/g, '');
		const del = DELETE.exec(text)?.[1];
		const back = RESTORE.exec(text)?.[1];
		const paid = PAID.exec(text)?.[1];
		const words = del ?? back ?? paid;
		if (words === undefined) return false;
		const found = back ? find(deletedTargets(h), words) : find(liveTargets(h), words);
		if (paid && found?.kind !== 'debt') return false;
		const id = message.id;
		if (!found) {
			this.#say(
				id,
				back
					? `Nothing deleted is called “${words}”, so nothing was restored.`
					: `MyPaisa has no record called “${words}”. Nothing was deleted.`
			);
			return true;
		}
		// gs: a member who is not an admin is refused before any card, a question or a figure
		if (h.member(h.me)?.admin !== true) {
			this.#refuse(id, h, found, words, back ? 'restore' : paid ? 'close' : 'delete');
			return true;
		}
		const asked = `you, ${dayLabel(h.today)}, ${this.host.days.time(this.host.now())}`;
		const base = { h, turn: id, target: found, words, attempt: 1, asked };
		if (back) this.#draft({ ...base, cardId: `${id}.restore`, mode: 'restore', state: 'working' });
		else if (paid) this.#draft({ ...base, cardId: `${id}.close`, mode: 'close', state: 'working' });
		else if (found.kind === 'debt') this.#ask({ ...base, cardId: `${id}.ask`, mode: 'ask', state: 'asking' });
		else this.#draft({ ...base, cardId: `${id}.delete`, mode: 'delete', state: 'working' });
		return true;
	}

	tap(cardId: string, action: CardAction): void {
		const refused = this.#refusals.get(cardId);
		if (refused) {
			if (action === 'ask.tell')
				this.#say(
					`${cardId}.told`,
					`This is a preview: ${adminOf(refused.h)} hears “${refused.words}” once MyPaisa is connected. Nothing changed.`
				);
			return;
		}
		const f = this.#flows.get(cardId);
		if (!f) return;
		if (f.state === 'asking') {
			if (action === 'delete.mistake') this.#answer(f, 'mistake', true);
			else if (action === 'delete.paid') this.#answer(f, 'paid', true);
			else if (action === 'cancel') this.#end(f);
		} else if (f.state === 'failed') {
			if (action === 'delete.again') {
				f.attempt += 1;
				f.state = 'working';
				this.#show(f);
				this.#work(f);
			} else if (action === 'cancel') this.#end(f);
		} else if (f.state === 'open') {
			this.#tapOpen(f, action);
		} else if (f.state === 'done') {
			if (action === 'delete.restore' && f.mode === 'delete') this.#restoreFrom(f);
			else if (action === 'delete.undo' && f.mode === 'close') this.#undoClose(f);
		}
	}

	#tapOpen(f: Flow, action: CardAction): void {
		if (action === 'cancel') this.#end(f);
		else if (f.mode === 'close' && action === 'confirm') this.#close(f);
		else if (f.mode === 'close' && action === 'edit')
			this.#say(
				`${f.cardId}.edit.${this.#next()}`,
				'In this preview a close is paid off today, from the account that pays it, so there is nothing to change yet. The card waits for Confirm or Cancel.'
			);
		// the second check is the door's; only a check that passed deletes or restores (§4.5)
		else if (f.mode !== 'close' && /^delete\.check\.(?:passkey|apple)$/.test(action)) this.#commit(f, action);
		else if (f.mode === 'delete' && action === 'delete.pause' && f.target.kind === 'plan') this.#pauseInstead(f);
	}

	// ── the debt's question ──

	#ask(f: Flow): void {
		this.#flows.set(f.cardId, f);
		this.host.later(() => {
			this.host.emit('message', { id: f.turn, role: 'agent', text: '', cards: [this.#card(f)] });
		}, READ_MS);
	}

	/** The question answered, by a tap or in words: the answer is the member's message, then its card. */
	#answer(f: Flow, answer: 'mistake' | 'paid', tapped: boolean): void {
		const label = answer === 'mistake' ? ANSWER_MISTAKE : ANSWER_PAID;
		if (f.state === 'asking') {
			f.state = 'done';
			f.answered = label;
			this.#show(f);
		} else {
			// a close card waiting, and "added by mistake after all": it is cancelled for the delete card
			f.state = 'cancelled';
			f.at = this.host.now().toISOString();
			this.#show(f);
		}
		const turn = `${f.cardId}.${answer}.${this.#next()}`;
		if (tapped) this.host.emit('message', { id: turn, role: 'member', text: label, at: this.host.now().toISOString() });
		const mode = answer === 'mistake' ? 'delete' : 'close';
		this.#draft({
			h: f.h,
			turn,
			target: f.target,
			words: f.words,
			attempt: 1,
			asked: f.asked,
			cardId: `${turn}.${mode}`,
			mode,
			state: 'working'
		});
	}

	// ── the card, worked out ──

	#draft(f: Flow): void {
		this.#flows.set(f.cardId, f);
		this.host.later(() => {
			this.host.emit('message', { id: f.turn, role: 'agent', text: '', cards: [this.#card(f)] });
			this.#work(f);
		}, READ_MS);
	}

	#work(f: Flow): void {
		const attempt = f.attempt;
		this.host.later(() => {
			if (f.state !== 'working' || f.attempt !== attempt) return;
			if (this.run === 'fail' && attempt === 1) {
				f.state = 'failed';
			} else {
				f.body = this.#worked(f);
				f.state = 'open';
			}
			this.#show(f);
		}, WORK_MS);
	}

	#show(f: Flow): void {
		this.host.emit('card', { card: this.#card(f) });
	}

	#end(f: Flow): void {
		f.state = 'cancelled';
		f.at = this.host.now().toISOString();
		this.#show(f);
	}

	#say(id: string, text: string): void {
		this.host.later(() => {
			this.host.emit('message', { id, role: 'agent', text });
		}, READ_MS);
	}

	#next(): string {
		this.#n += 1;
		return String(this.#n);
	}

	// ── who may delete ──

	#refuse(id: string, h: StubHousehold, t: Target, words: string, mode: DeleteMode): void {
		const cardId = `${id}.refused`;
		this.#refusals.set(cardId, {
			words: `${{ delete: 'delete', restore: 'restore', close: 'close' }[mode]} ${words}`,
			h
		});
		const admin = adminOf(h);
		const verb = { delete: 'delete', restore: 'restore', close: 'close' }[mode];
		const page = t.kind === 'asset' ? `assets/${t.id}` : t.kind === 'debt' ? `debts/${t.id}` : 'projection';
		const card: DeleteCard = {
			type: 'delete',
			version: CARD_SCHEMA_VERSION,
			id: cardId,
			fallback: `Not ${verb}d: only an admin can ${verb} a record. ${admin} is one. Nothing changed.`,
			body: {
				mode,
				state: 'refused',
				over: `Not ${verb}d`,
				title: `${upper(verb === 'close' ? 'closing' : `${verb.slice(0, -1)}ing`)} is an admin’s`,
				sub: `${t.name}${t.record ? `, ${whose(h, t.record)}` : ''}`,
				lead: `${upper(words)} stays on every page, as it was.`,
				info: `Only an admin can ${verb} a record; ${admin} is one. Nothing changed.`,
				goes: [],
				moves: [],
				tech: [{ label: 'Refused', value: `the api checked the member’s role before drafting · no ${verb}_record` }],
				refusal: { admin, ...(t.kind === 'plan' ? {} : { show: { label: `Show ${words}`, page } }) }
			}
		};
		this.host.later(() => {
			this.host.emit('message', { id, role: 'agent', text: '', cards: [card] });
		}, READ_MS);
	}

	// ── the figures ──

	#worked(f: Flow): NonNullable<Flow['body']> {
		const { h, target: t } = f;
		if (f.mode === 'restore') return this.#restoreBody(f);
		if (t.kind === 'plan') return this.#planBody(f);
		const debt = t.kind === 'debt' ? (t.record as StubDebt) : undefined;
		const before = totals(h, HOUSEHOLD);
		const after = totalsLess(h, t.id);
		const close = f.mode === 'close';
		const moves: MoveLine[] = [];
		if (close && debt)
			moves.push({
				label: 'Its balance',
				before: own(debt.balance, debt.ccy),
				after: own(0, debt.ccy),
				sub: `from ${dayLabel(h.today)}, the day it was paid off`
			});
		moves.push(...this.#figures(f, before, after, false));
		if (close) {
			const last = (debts: readonly StubDebt[]) => debts.map((d) => d.ends ?? '').reduce((a, b) => (b > a ? b : a), '');
			const was = last(h.debts);
			const now = last(h.debts.filter((d) => d.id !== t.id));
			if (was)
				moves.push(
					now === was
						? { label: 'Debt-free', before: '', after: monthLabel(was.slice(0, 7)), sub: 'as before' }
						: { label: 'Debt-free', before: monthLabel(was.slice(0, 7)), after: monthLabel(now.slice(0, 7)) }
				);
		}
		const goes = close ? this.#closes(f) : this.#goes(f);
		const depends = this.#paying(f);
		const linked = this.#linked(f);
		const n = debt?.payments_made;
		const kind = debt ? 'loan' : lower(kindWord(t.record?.kind ?? ''));
		return {
			mode: f.mode as DeleteMode,
			tag: close ? 'close' : 'delete',
			title: t.name,
			sub: this.#sub(f),
			goesTitle: close ? 'What closes' : 'What goes',
			goes,
			...(depends && !close
				? {
						depends: `A plan item pays this loan: ${depends.join(', ')}. With nothing to pay, it is paused with the loan, and comes back with it on a restore.`
					}
				: {}),
			...(linked ? { stays: linked } : {}),
			moves,
			kept: close
				? `Its ${n ? `${String(n)} payments, ` : ''}the payoff and every audit row stay in its history and in Audit; past months still count what it owed.`
				: `Its ${n ? `${String(n)} payments` : 'history'} and every audit row stay for good; any files stay too. “Restore ${f.words}” brings it all back.`,
			info: close
				? 'Paid off, as you said, so it is closed, not deleted. Added by mistake after all? Say so, and the delete card comes instead.'
				: debt
					? `Added by mistake, as you said. Paid off after all? Say “${f.words} is paid off”, and it is closed instead, keeping its place in the history.`
					: `Sold or ended rather than added by mistake? Say so, and its ${kind} is closed instead, keeping its history.`,
			asks: close ? CLOSE_ASKS : CHECK_ASKS,
			...(close
				? {}
				: {
						check: {
							change: `Delete: ${t.name}`,
							...(debt?.payment
								? { goes: `its ${own(debt.payment, debt.ccy)} ${debt.autopay ? 'autopay' : 'EMI'}` }
								: {}),
							asked: f.asked,
							thing: f.words
						}
					}),
			tech: [
				{ label: 'Tool', value: close ? 'propose_change → close_record' : 'propose_change → delete_record' },
				{ label: 'Record', value: `${t.id} · status open → ${close ? 'closed' : 'deleted'}` },
				{ label: 'Figures', value: 'the engine’s dry run of the change' }
			]
		};
	}

	/** Net worth, what we owe, the EMIs, India where the record is, invested against owed, and the Projection. `back`: a
	 * restore, the figures reversed. */
	#figures(f: Flow, before: Totals, after: Totals, back: boolean): MoveLine[] {
		const { h, target: t } = f;
		const debt = t.kind === 'debt' ? (t.record as StubDebt) : undefined;
		const moves: MoveLine[] = [];
		const net = after.net - before.net;
		const why = back
			? `${debt ? 'the loan' : 'it'} counts again`
			: f.mode === 'close'
				? 'the account that paid it is not counted'
				: `${debt ? 'the loan' : 'it'} stops counting${debt ? ', it is not paid' : ''}`;
		moves.push({
			label: 'Net worth',
			before: pounds(before.net),
			after: pounds(after.net),
			sub: `${signed(net)}: ${why}`
		});
		if (debt) {
			const kinds = [...h.debts.filter((d) => d.id !== t.id), ...(back ? [debt] : [])];
			moves.push({
				label: 'We owe',
				before: pounds(before.owe),
				after: pounds(after.owe),
				sub: `${signed(after.owe - before.owe)} · ${debtWords(kinds)}`
			});
			if (debt.payment) {
				const now = monthlyPayments(h);
				const then = back
					? monthlyPayments(h, [...h.debts, debt])
					: monthlyPayments(
							h,
							h.debts.filter((d) => d.id !== t.id)
						);
				moves.push({
					label: 'EMIs a month',
					before: pounds(now),
					after: pounds(then),
					sub: `its ${own(debt.payment, debt.ccy)} ${back ? 'is back' : f.mode === 'close' ? 'ends from next month' : 'leaves'}`
				});
			}
		} else {
			moves.push({ label: 'We own', before: pounds(before.own), after: pounds(after.own) });
		}
		if (t.record?.country === 'IN')
			moves.push({
				label: 'In India',
				before: pounds(before.ind),
				after: pounds(after.ind),
				sub: 'by country, in pounds'
			});
		const gap = (g: number) => `${pounds(Math.abs(g))} ${g >= 0 ? 'ahead' : 'behind'}`;
		const assets =
			back && t.kind === 'asset' ? [...h.assets, t.record as StubAsset] : h.assets.filter((a) => a.id !== t.id);
		const debts = back && debt ? [...h.debts, debt] : h.debts.filter((d) => d.id !== t.id);
		moves.push({
			label: 'Invested against owed',
			before: gap(investedGap(h)),
			after: gap(investedGap(h, assets, debts)),
			sub: 'today: everything but property, less what we owe'
		});
		moves.push(this.#projection(f, back));
		return moves;
	}

	#projection(f: Flow, back: boolean): MoveLine {
		const { h, target: t } = f;
		const year = Number(h.today.slice(0, 4)) + YEARS_ON;
		const shift = shiftFor(h, { id: t.id, kind: t.kind, ...(t.record ? { record: t.record } : {}) }, year);
		const now = middlePath(h, year);
		const then = middlePath(h, year, back ? -shift : shift);
		const debt = t.kind === 'debt' ? (t.record as StubDebt) : undefined;
		const left = debt ? paymentsLeft(h, debt) : undefined;
		const sub = back
			? 'the middle path, as the run had it'
			: t.kind === 'plan'
				? `${signed(then - now)}: the middle path, without ${t.name}`
				: left && debt?.payment
					? `the middle path: ${String(left)} payments, ${both(h, debt.payment * left, debt.ccy)}, kept as cash`
					: 'the middle path';
		return { label: `Projection, ${String(year)}`, before: pounds(now), after: pounds(then), sub };
	}

	/** "Akash’s · £8,644 owed, 21 of 48 paid, ends Feb 2029". */
	#sub(f: Flow): string {
		const { h, target: t } = f;
		if (t.kind === 'plan') {
			const p = t.plan;
			const amount =
				p?.amount === undefined ? '' : ` · ${own(Math.abs(p.amount), p.ccy)} in ${monthLabel(p.when.slice(0, 7))}`;
			return `Plan item${amount}`;
		}
		const r = t.record;
		if (!r) return '';
		if (t.kind === 'asset') return `${whose(h, r)} · worth ${both(h, (r as StubAsset).value, r.ccy)}`;
		const d = r as StubDebt;
		const paid =
			d.payments_made && d.term_months ? `, ${String(d.payments_made)} of ${String(d.term_months)} paid` : '';
		const ends = d.ends ? `, ends ${monthLabel(d.ends.slice(0, 7))}` : '';
		return `${whose(h, d)} · ${both(h, d.balance, d.ccy)} owed${paid}${ends}`;
	}

	/** What goes with a deleted record: the record off its pages and totals, and its payment off What's due. */
	#goes(f: Flow): DeleteLine[] {
		const t = f.target;
		if (t.kind === 'asset')
			return [{ label: `The ${lower(kindWord(t.record?.kind ?? ''))}`, value: 'off Assets, Home and every total' }];
		const lines: DeleteLine[] = [{ label: 'The loan', value: 'off Debts, Home and every total' }];
		const pay = this.#payment(f);
		if (pay) lines.push(pay);
		return lines;
	}

	/** What closes: the loan, its payment, the payoff and the plan items that pay it (gclose). */
	#closes(f: Flow): DeleteLine[] {
		const { h, target: t } = f;
		const d = t.record as StubDebt;
		const lines: DeleteLine[] = [{ label: 'The loan', value: 'closed: off Home, every total and the live views' }];
		const pay = this.#payment(f, true);
		if (pay) lines.push(pay);
		const interest = Math.round(
			d.rate && d.payment_day ? (d.balance * d.rate * this.#daysSincePayment(h, d.payment_day)) / 365 : 0
		);
		const owed = Math.round(d.balance);
		lines.push({
			label: 'Paid off',
			value: `${own(owed + interest, d.ccy)} on ${dayLabel(h.today)}${interest > 0 ? `: ${own(owed, d.ccy)} owed and ${own(interest, d.ccy)} of interest` : ''}`
		});
		const paying = this.#paying(f);
		lines.push({ label: 'Plan items', value: paying ? `${paying.join(', ')} ends with it` : 'none pays it' });
		return lines;
	}

	#daysSincePayment(h: StubHousehold, day: number): number {
		const [y = 0, m = 1, d = 1] = h.today.split('-').map(Number);
		const last = d >= day ? Date.UTC(y, m - 1, day) : Date.UTC(y, m - 2, day);
		return Math.round((Date.UTC(y, m - 1, d) - last) / 86_400_000);
	}

	/** Its payment: an autopay leaves What's due, an EMI's check-in stops. */
	#payment(f: Flow, closing = false): DeleteLine | undefined {
		const { h, target: t } = f;
		const d = t.record as StubDebt;
		if (!d.payment || !d.payment_day) return undefined;
		const [y = 0, m = 1, day = 1] = h.today.split('-').map(Number);
		const next = new Date(Date.UTC(y, day < d.payment_day ? m - 1 : m, d.payment_day)).toISOString().slice(0, 10);
		const when = `${own(d.payment, d.ccy)} on the ${ordinal(d.payment_day)}`;
		return d.autopay
			? { label: 'Its autopay', value: `${when}${closing ? ' ends' : ''}; ${dayLabel(next)} leaves What’s due` }
			: { label: 'Its EMI check-in', value: `${when}; ${dayLabel(next)}’s stops` };
	}

	/** The plan items the chat made that pay this record (§4.1 `target_ref`). */
	#paying(f: Flow): string[] | undefined {
		const names = f.h.plans.filter((p) => p.target === f.target.id).map((p) => p.what);
		return names.length > 0 ? names : undefined;
	}

	/** A record linked to it stays, without the link. */
	#linked(f: Flow): string | undefined {
		const { h, target: t } = f;
		if (t.kind === 'debt') {
			const asset = h.assets.find((a) => a.id === (t.record as StubDebt).linked);
			return asset ? `${asset.name} stays, without its link to this loan.` : undefined;
		}
		const loans = h.debts.filter((d) => d.linked === t.id).map((d) => d.name);
		return loans.length > 0 ? `${loans.join(', ')} stays, without its link to this one.` : undefined;
	}

	#planBody(f: Flow): NonNullable<Flow['body']> {
		const t = f.target;
		return {
			mode: 'delete',
			tag: 'plan',
			title: t.name,
			sub: this.#sub(f),
			goesTitle: 'What goes',
			goes: [{ label: 'The plan item', value: 'off Plans and every Projection run' }],
			moves: [this.#projection(f, false)],
			kept: `Its version and audit rows stay; “restore ${t.name}” brings it back.`,
			asks: CHECK_ASKS,
			pause: true,
			check: { change: `Delete: ${t.name}`, asked: f.asked, thing: t.name },
			tech: [
				{ label: 'Tool', value: 'propose_change → delete_plan_item' },
				{ label: 'Plan item', value: `${t.id} · status active → deleted` }
			]
		};
	}

	#restoreBody(f: Flow): NonNullable<Flow['body']> {
		const { h, target: t } = f;
		const gone = h.deleted.find((d) => d.id === t.id);
		const by = gone
			? `deleted by ${gone.by === h.me ? 'you' : (h.member(gone.by)?.name ?? gone.by)} at ${this.host.days.time(gone.at)}`
			: 'deleted';
		const back = t.record ? totalsWith(h, t.record, t.kind === 'asset' ? 'asset' : 'debt') : totals(h, HOUSEHOLD);
		const d = t.kind === 'debt' ? (t.record as StubDebt) : undefined;
		const goes: DeleteLine[] =
			t.kind === 'plan'
				? [{ label: 'Comes back', value: 'on Plans and every Projection run' }]
				: [{ label: 'Comes back', value: `on ${d ? 'Debts' : 'Assets'}, Home and every total` }];
		if (d?.payment && d.payment_day)
			goes.push({
				label: d.autopay ? 'Its autopay' : 'Its EMI check-in',
				value: `${own(d.payment, d.ccy)} on the ${ordinal(d.payment_day)}, back on What’s due`
			});
		const paused = gone?.paused.map((id) => h.plans.find((p) => p.id === id)?.what ?? id) ?? [];
		return {
			mode: 'restore',
			tag: 'restore',
			title: t.name,
			sub: `${by}; kept as it was${t.kind === 'plan' ? '' : `: ${this.#sub(f).split(' · ').slice(1).join(' · ')}`}`,
			goesTitle: 'What goes',
			goes,
			...(paused.length > 0
				? { depends: `${paused.join(', ')} comes back with it, as it was before the delete.` }
				: {}),
			moves: t.kind === 'plan' ? [this.#projection(f, true)] : this.#figures(f, totals(h, HOUSEHOLD), back, true),
			kept: 'Nothing was lost while it was deleted: the same history and audit rows return, with a row for the restore.',
			asks: CHECK_ASKS,
			check: { change: `Restore: ${t.name}`, asked: f.asked, thing: f.words },
			tech: [
				{ label: 'Tool', value: 'propose_change → restore_record' },
				{ label: 'Record', value: `${t.id} · status deleted → open` }
			]
		};
	}

	// ── Confirm ──

	/** After Confirm and the second check: the delete or the restore is written, the audit row with it, every open door is
	 * told, and the card edits in place (g1: "Deleted is a state of the card"). */
	#commit(f: Flow, action: CardAction): void {
		const { h, target: t } = f;
		const at = this.host.now();
		const how = action === 'delete.check.apple' ? 'Apple, signed in again' : 'a passkey check';
		const before = totals(h, HOUSEHOLD).net;
		try {
			if (f.mode === 'delete') h.deleteRecord(t.id, h.me, at);
			else h.restoreRecord(t.id, h.me, at);
		} catch (error) {
			f.state = 'cancelled';
			f.at = at.toISOString();
			f.done = {
				rows: [],
				foot: `Not ${f.mode === 'delete' ? 'deleted' : 'restored'} · ${error instanceof Error ? error.message : 'refused'}`
			};
			this.#show(f);
			return;
		}
		const after = totals(h, HOUSEHOLD).net;
		const deleted = f.mode === 'delete';
		h.lastChange = {
			recordId: t.id,
			at,
			how: deleted ? 'deleted in the chat' : 'restored in the chat',
			moved: after - before,
			line: `${t.name} ${deleted ? 'deleted' : 'restored'}`
		};
		const net = `Net worth ${pounds(before)} → ${pounds(after)}, on every open door.`;
		const d = t.kind === 'debt' ? (t.record as StubDebt) : undefined;
		f.done = deleted
			? {
					rows: [
						{ label: 'Status', value: 'deleted, restorable' },
						{
							label: 'Hidden',
							value:
								t.kind === 'plan' ? 'from Plans and every Projection run' : 'from every view, total and Projection run'
						},
						{
							label: 'Kept',
							value: d?.payments_made
								? `${String(d.payments_made)} payments, every audit row`
								: 'its history, every audit row'
						}
					],
					...(t.kind === 'plan' ? {} : { note: net }),
					foot: 'Deleted · in the audit log',
					restore: 'asks you to sign in again'
				}
			: {
					rows: [
						{ label: 'Status', value: t.kind === 'plan' ? 'active, as before' : 'open, as before' },
						...(d ? [{ label: 'Owed', value: both(h, d.balance, d.ccy) }] : []),
						...(d?.payments_made && d.term_months
							? [
									{
										label: 'Payments',
										value: `${String(d.payments_made)} of ${String(d.term_months)}${d.autopay && d.payment_day ? `, autopay on the ${ordinal(d.payment_day)}` : ''}`
									}
								]
							: [])
					],
					...(t.kind === 'plan' ? {} : { note: net }),
					foot: 'Restored · in the audit log'
				};
		f.state = 'done';
		f.at = at.toISOString();
		f.answered = `by you, after ${how}`;
		this.#show(f);
		// a restore ends the Restore on the card that deleted it: the record is no longer deleted
		if (!deleted)
			for (const other of this.#flows.values())
				if (other.mode === 'delete' && other.state === 'done' && other.target.id === t.id && other.done?.restore) {
					const { restore: _restore, ...rest } = other.done;
					other.done = rest;
					this.#show(other);
				}
		this.#audit(deleted ? 'deleted' : 'restored', t, at);
		this.host.emit('records.changed', { record_id: t.id, reason: deleted ? 'deleted' : 'restored' });
	}

	/** A close: the loan leaves what is owed and is kept in its history; no second check (gclose). */
	#close(f: Flow): void {
		const { h, target: t } = f;
		const at = this.host.now();
		const d = t.record as StubDebt;
		const before = totals(h, HOUSEHOLD).net;
		h.closeDebt(t.id);
		const after = totals(h, HOUSEHOLD).net;
		h.lastChange = {
			recordId: t.id,
			at,
			how: 'closed in the chat',
			moved: after - before,
			line: `${t.name} closed, paid off`
		};
		f.state = 'done';
		f.at = at.toISOString();
		f.answered = `by you, ${dayLabel(h.today)}`;
		f.done = {
			rows: [
				{ label: 'Status', value: `closed, paid off ${dayLabel(h.today)}` },
				{ label: 'Balance', value: `${own(0, d.ccy)}, after ${own(d.balance, d.ccy)}` },
				{ label: 'Off', value: 'Home, What’s due and every total' },
				{
					label: 'Kept',
					value: `${d.payments_made ? `${String(d.payments_made)} payments, ` : ''}the payoff, every audit row`
				}
			],
			note: `Net worth ${pounds(before)} → ${pounds(after)}, on every open door.`,
			foot: 'Closed · in the audit log',
			undo: 'until the loan next changes'
		};
		this.#show(f);
		this.#audit('closed', t, at);
		this.host.emit('records.changed', { record_id: t.id, reason: 'closed' });
	}

	/** Undo on a close (MA-34 e1), while the loan has not changed since: it counts again, and a row says so. */
	#undoClose(f: Flow): void {
		const { h, target: t } = f;
		const at = this.host.now();
		const before = totals(h, HOUSEHOLD).net;
		if (!h.reopenDebt(t.id)) return;
		const after = totals(h, HOUSEHOLD).net;
		h.lastChange = {
			recordId: t.id,
			at,
			how: 'reopened in the chat',
			moved: after - before,
			line: `${t.name}, its close undone`
		};
		f.state = 'undone';
		f.at = at.toISOString();
		this.#show(f);
		this.#audit('reopened', t, at);
		this.host.emit('records.changed', { record_id: t.id, reason: 'reopened' });
	}

	/** A plan item's Pause it instead: nothing is deleted, and the plan item stops counting until it is resumed. */
	#pauseInstead(f: Flow): void {
		const { h, target: t } = f;
		const at = this.host.now();
		h.changePlan({
			id: t.id,
			field: 'status',
			value: 'paused',
			by: h.me,
			at,
			audit: 'paused in the chat, instead of deleted'
		});
		f.state = 'cancelled';
		f.at = at.toISOString();
		f.done = { rows: [], foot: 'Paused instead · nothing deleted' };
		this.#show(f);
		this.host.emit('records.changed', { record_id: t.id, reason: 'paused' });
	}

	/** Restore on a deleted card: the restore card, in the same chat, as if "restore …" were said. */
	#restoreFrom(f: Flow): void {
		const turn = `${f.cardId}.back.${this.#next()}`;
		const text = `restore ${f.words}`;
		this.host.emit('message', { id: turn, role: 'member', text, at: this.host.now().toISOString() });
		this.start({ id: turn, text });
	}

	#audit(what: RecordedWhat, t: Target, at: Date): void {
		const w = this.host.days.wall(at);
		this.host.record?.(what, t.id, t.name, this.host.household()?.me ?? '', `${w.date}T${w.time}`);
	}

	#card(f: Flow): DeleteCard {
		const t = f.target;
		const verb = { ask: 'Delete', delete: 'Delete', restore: 'Restore', close: 'Close' }[f.mode];
		const mode: DeleteMode = f.mode === 'ask' ? 'delete' : f.mode;
		const sub = this.#sub(f);
		if (f.mode === 'ask') {
			const d = t.record as StubDebt;
			const body: DeleteBody = {
				mode,
				state: f.state,
				over: 'Delete · one question first',
				title: `${t.name}: paid off, or added by mistake?`,
				sub,
				lead: `A delete takes the loan out of every total as if it had never been owed, so net worth goes up by what it owes. A loan that was paid off is closed instead: it leaves what we owe and keeps ${d.payments_made ? `its ${String(d.payments_made)} payments` : 'its payments'} in the history. Nothing is drafted until you answer.`,
				goes: [],
				moves: [],
				tech: [
					{ label: 'Asked first', value: 'a debt’s delete raises net worth, so it is asked before anything is drafted' }
				],
				...(f.state === 'done' && f.answered ? { done: { rows: [], foot: `Answered · ${f.answered}` } } : {}),
				...(f.state === 'cancelled' ? { done: { rows: [], foot: 'Cancelled · nothing drafted' } } : {})
			};
			return this.#envelope(f, body, `${t.name}: paid off, or added by mistake? Nothing is drafted until you answer.`);
		}
		const working = f.state === 'working' || f.state === 'failed';
		const over = {
			asking: `${verb} · one question first`,
			working: `${verb} · not done yet`,
			failed: `${verb} · not done yet`,
			open: `${verb} · not done yet`,
			done: { delete: 'Deleted · not erased', restore: 'Restored', close: 'Closed · paid off' }[mode],
			cancelled: `${verb} · cancelled`,
			undone: 'Closed · undone',
			refused: `Not ${verb.toLowerCase()}d`
		}[f.state];
		const body: DeleteBody = working
			? {
					mode,
					state: f.state,
					over,
					tag: t.kind === 'plan' ? 'plan' : mode,
					title: t.name,
					sub,
					...(f.state === 'failed'
						? {
								lead: `The engine didn’t answer, so MyPaisa can’t say what the ${verb.toLowerCase()} would move. Nothing was ${mode === 'close' ? 'closed' : `${verb.toLowerCase()}d`}; ${f.words} is as it was.`
							}
						: { lead: WORKING }),
					goes: [],
					moves: [],
					tech: []
				}
			: {
					...(f.body ?? { mode, title: t.name, goes: [], moves: [], tech: [] }),
					state: f.state,
					over,
					...(f.state === 'done' || f.state === 'cancelled' || f.state === 'undone'
						? { sub: f.state === 'done' ? (f.answered ?? sub) : sub }
						: {}),
					...(f.done ? { done: f.done } : {}),
					...(f.at ? { at: f.at } : {})
				};
		const said = {
			asking: '',
			working: 'working out what it moves',
			failed: 'the engine could not work out what it moves; nothing changed',
			open: 'not done yet. Confirm?',
			done: { delete: 'deleted, not erased; restorable', restore: 'restored', close: 'closed, paid off' }[mode],
			cancelled: 'cancelled; nothing changed',
			undone: 'its close undone; it counts again',
			refused: 'refused'
		}[f.state];
		return this.#envelope(f, body, `${verb} ${t.name}: ${said}.`);
	}

	#envelope(f: Flow, body: DeleteBody, fallback: string): DeleteCard {
		return { type: 'delete', version: CARD_SCHEMA_VERSION, id: f.cardId, fallback, body };
	}
}

/** "Akash’s", or the owners' split. */
function whose(h: StubHousehold, r: StubAsset | StubDebt): string {
	const names = r.owners.map(([id]) => h.member(id)?.name ?? id);
	return names.length === 1 ? `${names[0] ?? ''}’s` : `${names.join(' and ')}’s, joint`;
}

/** Every record and plan item the household holds now, by the names a member uses. */
function liveTargets(h: StubHousehold): Target[] {
	return [
		...h.debts.map((d): Target => ({ id: d.id, kind: 'debt', name: d.name, record: d })),
		...h.assets.map((a): Target => ({ id: a.id, kind: 'asset', name: a.name, record: a })),
		...h.plansSet.plan_items
			.filter((p) => !h.isDeleted(p.id))
			.map((p): Target => ({
				id: p.id,
				kind: 'plan',
				name: p.what,
				plan: { amount: p.amount, ccy: p.ccy, when: p.when }
			})),
		...h.plans
			.filter((p) => !h.isDeleted(p.id))
			.map((p): Target => ({ id: p.id, kind: 'plan', name: p.what, plan: { ccy: p.ccy, when: p.start } }))
	];
}

/** Everything deleted and not restored. */
function deletedTargets(h: StubHousehold): Target[] {
	return h.deleted.map((g: StubDeleted): Target => {
		if (g.record) return { id: g.id, kind: g.kind, name: g.record.name, record: g.record };
		const set = h.plansSet.plan_items.find((p) => p.id === g.id);
		const made = h.plans.find((p) => p.id === g.id);
		return {
			id: g.id,
			kind: 'plan',
			name: set?.what ?? made?.what ?? g.id,
			...(set ? { plan: { amount: set.amount, ccy: set.ccy, when: set.when } } : {})
		};
	});
}

/** The one target the words name: its whole name, the part before " · " ("car loan"), else the one whose name holds
 * every word ("HDFC loan"); none when no one, or more than one, does. */
function find(list: readonly Target[], words: string): Target | undefined {
	const said = plain(words).replace(/^(?:the|our|my)\s+/, '');
	const bare = said.replace(/\s+plan(?:\s+item)?$/, '');
	const named = list.find((t) => [said, bare].includes(plain(t.name)));
	if (named) return named;
	const head = list.filter((t) => plain(t.name.split(' · ')[0] ?? '') === bare);
	if (head.length === 1) return head[0];
	const keys = bare.split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));
	if (keys.length === 0) return undefined;
	const all = list.filter((t) => keys.every((k) => plain(t.name).includes(k)));
	return all.length === 1 ? all[0] : undefined;
}
