import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isCheckInCard, type CheckInBody } from '#lib/cards/checkin.ts';
import { isConfirmCard, type ConfirmBody } from '#lib/cards/kinds.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { EMI_NOV, CARD_NOV, monthBefore, monthOf, nextMonday } from '#lib/stub/checkins.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { nonAdmins } from '#lib/stub/oracle.ts';
import { CARD_FLOW_REPLY, CheckInScript, PAID_OFF_SAID, checkInScenario, type CheckInScenario } from './checkins.ts';
import { FakeTransport, PREVIEW_REPLY, type Clock } from './fake.ts';
import { applyFrame, emptyTimeline, type Timeline } from './timeline.ts';

/** The scenes' EMI and card bill (MA-380): every figure and day on the cards is theirs, in the cards' words. */
const E = SCENES.emi;
const B = SCENES.card_bill;
const NOW = new Date(`${E.due}T09:12:00Z`);
const inr = (n: number) => formatMoney(String(n), 'INR', { whole: true });
const gbp = (n: number) => formatMoney(String(n), 'GBP', { whole: true });
const PAY = inr(E.payment);
const DUE = dayLabel(E.due);
const EMI = `${monthOf(E.due)}’s EMI`;
const ASKED = `Was ${EMI} of ${PAY} paid?`;
const AGAIN = `I’ll ask again on ${dayLabel(nextMonday(E.due))}`;
const BILL = gbp(B.balance);
/** What ₹30,000 on the due day leaves: the balance with the month's interest, less it, to the paisa. */
const LEFT_30K = Math.round((E.before + E.interest - 30000) * 100) / 100;
const MEMBER = nonAdmins()[0]?.id ?? '';

function manual(): Clock & { run(): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => NOW,
		later(fn) {
			const job = { fn, live: true };
			queue.push(job);
			return () => (job.live = false);
		},
		run() {
			while (queue.length > 0) {
				const jobs = queue;
				queue = [];
				for (const job of jobs) if (job.live) job.fn();
			}
		}
	};
}

function rig(scenario: CheckInScenario, me?: string) {
	const clock = manual();
	const household = new StubHousehold(me ? { me } : {});
	const script = new CheckInScript(household, scenario);
	const fake = new FakeTransport(clock, 1, 1, household, script);
	const frames: StreamFrame[] = [];
	let timeline: Timeline = emptyTimeline();
	fake.connect((f) => {
		frames.push(f);
		timeline = applyFrame(timeline, f, () => clock.now());
	});
	clock.run();
	const cards = () => timeline.messages.flatMap((m) => m.cards ?? []);
	const body = (id: string): CheckInBody => {
		const c = cards().find((x) => x.id === id);
		if (!c || !isCheckInCard(c)) throw new Error(`no check-in card ${id}`);
		return c.body;
	};
	const confirm = (): { id: string; body: ConfirmBody } => {
		const c = cards().findLast((x) => isConfirmCard(x));
		if (!c || !isConfirmCard(c)) throw new Error('no Confirm card');
		return c;
	};
	const tap = async (id: string, action: Parameters<FakeTransport['tap']>[1]) => {
		await fake.tap(id, action);
		clock.run();
	};
	const send = async (text: string) => {
		await fake.send({ id: `m${String(frames.length)}`, text });
		clock.run();
	};
	const question = () => cards().findLast((x) => x.id.startsWith('checkin.q.'))?.id ?? '';
	const changed = () => frames.filter((f) => f.event === 'records.changed').length;
	const hdfc = () => household.debts.find((d) => d.id === E.record)?.balance;
	return {
		clock,
		household,
		script,
		fake,
		frames,
		body,
		confirm,
		tap,
		send,
		question,
		changed,
		hdfc,
		timeline: () => timeline
	};
}

describe('which check-in the address asks for', () => {
	it('reads ?checkin=emi or ?checkin=several, and nothing else', () => {
		expect(checkInScenario('?local&checkin=emi')).toBe('emi');
		expect(checkInScenario('?checkin=several')).toBe('several');
		expect(checkInScenario('?checkin=maybe')).toBeUndefined();
		expect(checkInScenario('')).toBeUndefined();
	});
});

describe('MA-380 AC3: the scenes’ EMI (Web v4 · Check-ins, K2): Paid is the Confirm, with Undo', () => {
	it('arrives once, with exactly what Paid saves, Paid and Something else', () => {
		const r = rig('emi');
		r.fake.connect(() => undefined); // a second connect does not ask again
		r.clock.run();
		expect(r.body('checkin.emi')).toMatchObject({
			chip: 'Check-in',
			right: 'due today',
			title: ASKED,
			rows: [
				{ label: 'Loan', value: 'HDFC home loan · Pune flat' },
				{ label: 'Paid saves', value: `${PAY} on ${DUE}` }
			],
			hint: 'One tap on Paid saves exactly this, with Undo.',
			actions: [{ id: 'checkin.paid', label: 'Paid', style: 'primary' }],
			options: [
				{ label: 'Not yet', note: AGAIN },
				{ label: 'Different amount', note: 'Tell me what was paid' },
				{ label: 'Paid off in full', note: 'Closes the loan, after a Confirm' }
			]
		});
		expect(r.timeline().messages).toHaveLength(1);
	});

	it('Paid saves in place, moves the loan and tells every door; Undo opens it again', async () => {
		const r = rig('emi');
		await r.tap('checkin.emi', 'checkin.paid');
		expect(r.body('checkin.emi')).toMatchObject({
			right: 'answered',
			right_at: NOW.toISOString(),
			saved: true,
			title: `Paid · ${EMI}`,
			rows: [{ value: `${PAY} on ${DUE}` }, {}, { label: 'Left to pay', value: inr(E.after) }],
			hint: 'Left to pay is the engine’s schedule after this EMI.',
			actions: [{ id: 'checkin.undo', label: 'Undo', icon: 'undo' }],
			fold: { text: 'Saved · in the audit log', icon: 'saved' }
		});
		expect(r.hdfc()).toBe(E.after);
		expect(r.changed()).toBe(1);
		await r.tap('checkin.emi', 'checkin.paid'); // twice counts once
		expect(r.changed()).toBe(1);

		await r.tap('checkin.emi', 'checkin.undo');
		const open = r.body('checkin.emi');
		expect(open).toMatchObject({ right: 'open again', title: ASKED });
		expect(open.undone?.text).toBe('The payment is reversed by a new event; both stay in the audit log.');
		expect(open.hint).toBeUndefined();
		expect(r.hdfc()).toBe(E.before);
		expect(r.household.answerOf(EMI_NOV)?.answer).toBe('undone');
		expect(r.changed()).toBe(2);
	});

	it('Not yet saves nothing to the loan', async () => {
		const r = rig('emi');
		await r.tap('checkin.emi', 'checkin.not_yet');
		expect(r.body('checkin.emi')).toMatchObject({
			title: `Not yet · ${EMI}`,
			text: `${AGAIN}. If it’s still open then, it shows as overdue on Home.`,
			rows: [{}, { label: 'Due', value: `${DUE} · ${PAY}` }],
			fold: { text: 'Noted · nothing saved to the loan', icon: 'noted' }
		});
		expect(r.hdfc()).toBe(E.before);
	});
});

describe('Something else: the short flows (K3, K4)', () => {
	it('Different amount folds the answer, asks how much, then a Confirm card saves it', async () => {
		const r = rig('emi');
		await r.tap('checkin.emi', 'checkin.different');
		expect(r.body('checkin.emi')).toEqual({
			over: `Check-in · ${EMI}`,
			answers: [{ label: 'Answer', value: 'Different amount' }]
		});
		expect(r.body(r.question())).toMatchObject({
			over: 'Different amount · one question',
			cancel: 'Cancel',
			title: `How much went to HDFC on ${DUE}?`,
			hint: 'Then a Confirm card shows what will be saved.'
		});
		await r.send('no amount here');
		expect(r.timeline().messages.at(-1)?.text).toBe(PREVIEW_REPLY);
		await r.send('₹30,000');
		expect(r.body(r.question()).answers).toEqual([
			{ label: 'Amount paid', value: '₹30,000' },
			{ label: 'Paid on', value: DUE }
		]);
		const c = r.confirm();
		expect(c.body).toMatchObject({
			over: 'Different amount · check it',
			rows: [{ value: `₹30,000 on ${DUE}` }, {}, { label: 'Left to pay', value: inr(LEFT_30K) }],
			hint: 'Nothing is saved until you tap Confirm.',
			state: 'open'
		});
		expect(r.hdfc()).toBe(E.before); // nothing until Confirm
		await r.tap(c.id, 'confirm');
		expect(r.confirm().body).toMatchObject({ over: 'Different amount · saved', state: 'saved' });
		expect(r.hdfc()).toBe(LEFT_30K);
		expect(r.changed()).toBe(1);
	});

	it('Paid off in full: the engine’s figure, the Confirm, the loan closed and the agent’s words', async () => {
		const r = rig('emi');
		await r.tap('checkin.emi', 'checkin.paid_off');
		const q = r.question();
		expect(r.body(q)).toMatchObject({
			over: 'Paid off in full · 1 of 2',
			title: 'What was the final amount?',
			text: `Use HDFC’s closing figure, or the engine’s for ${DUE}.`,
			picks: [
				{ id: 'checkin.engine', label: `${inr(E.payoff)} · the engine’s figure` },
				{ id: 'checkin.type', label: 'Type HDFC’s figure' }
			],
			hint: `The engine’s figure: the balance after ${monthBefore(E.due)}’s EMI, with ${monthOf(E.due)}’s interest.`
		});
		await r.tap(q, 'checkin.type'); // the composer takes it from here
		await r.tap(q, 'checkin.engine');
		expect(r.body(q)).toEqual({
			over: 'Paid off in full',
			answers: [
				{ label: 'Final amount', value: inr(E.payoff) },
				{ label: 'Paid on', value: DUE }
			]
		});
		const c = r.confirm();
		expect(c.body).toMatchObject({
			over: 'Close the loan · check it',
			title: 'HDFC home loan, paid off in full',
			rows: [
				{ label: 'Final payment', value: inr(E.payoff) },
				{ label: 'Paid on', value: DUE },
				{ label: 'The loan', value: 'closes; kept in the history' },
				{ label: 'Its check-ins', value: 'end with this one' },
				{ label: 'Then', value: 'the projection runs again' }
			]
		});
		await r.tap(c.id, 'confirm');
		expect(r.confirm().body).toMatchObject({
			over: 'Loan closed · saved',
			title: 'HDFC home loan · closed',
			rows: [
				{ label: 'Paid off', value: `${inr(E.payoff)}, ${DUE}` },
				{ label: 'Its check-ins', value: 'ended' }
			],
			state: 'saved'
		});
		expect(r.household.closed.map((d) => d.id)).toEqual([E.record]);
		expect(PAID_OFF_SAID).toBe(
			`The Pune flat has no loan on it now. The projection ran again, with ${PAY} a month freed from ${monthOf(E.next)}.`
		);
		expect(r.timeline().messages.at(-1)).toMatchObject({
			text: PAID_OFF_SAID,
			meta: 'Figures: the engine’s schedule and projection'
		});
		await r.tap('checkin.emi', 'checkin.paid'); // closed: nothing more to answer
		expect(r.changed()).toBe(1);
	});

	it('a typed figure answers the payoff; Edit asks again; Cancel leaves nothing saved and opens the check-in', async () => {
		const r = rig('emi');
		await r.tap('checkin.emi', 'checkin.paid_off');
		await r.send('15,20,000');
		const first = r.confirm();
		expect(first.body.rows[0]).toEqual({ label: 'Final payment', value: '₹15,20,000' });
		expect(r.script.takeText('15,00,000')).toBe(false); // a Confirm card is waiting
		await r.tap(first.id, 'edit');
		expect(r.confirm().body.state).toBe('cancelled');
		expect(r.body(r.question()).title).toBe('What was the final amount?');
		await r.tap(r.question(), 'checkin.engine');
		await r.tap(r.confirm().id, 'cancel');
		expect(r.confirm().body.state).toBe('cancelled');
		expect(r.body('checkin.emi')).toMatchObject({ right: 'due today', actions: [{ id: 'checkin.paid' }] });
		expect(r.household.debts.some((d) => d.id === E.record)).toBe(true);
		expect(r.changed()).toBe(0);
	});

	it('MA-37 AC3: an amount typed for a newer card from a file goes to that card, and to the question once it is the newest (R2-f1)', async () => {
		const r = rig('emi');
		await r.tap('checkin.emi', 'checkin.different');
		const q = r.question();
		await r.fake.send({
			id: 'f1',
			text: 'Add this one to my holdings',
			file: { name: 'Balanced-factsheet.pdf', meta: 'PDF · 486 KB' },
			upload: new File([new Uint8Array(486 * 1024)], 'Balanced-factsheet.pdf', { type: 'application/pdf' })
		});
		r.clock.run();
		await r.fake.choose('f1', 'keep');
		await r.fake.choose('f1', 'ISA');
		const file = () => r.timeline().messages.find((m) => m.id === 'f1' && m.role === 'agent')?.cards?.[0];
		expect(file()?.body).toMatchObject({ question: { key: 'value' } });
		await r.send('30000');
		expect(file()?.body).toMatchObject({ state: 'ready' });
		expect(
			r
				.timeline()
				.messages.flatMap((m) => m.cards ?? [])
				.some((c) => isConfirmCard(c))
		).toBe(false);
		expect(r.question()).toBe(q);
		await r.tap('f1.file', 'cancel');
		await r.send('₹30,000');
		expect(r.confirm().body.rows[0]).toMatchObject({ value: `₹30,000 on ${DUE}` });
	});

	it('Cancel on the question folds it and opens the check-in again', async () => {
		const r = rig('emi');
		await r.tap('checkin.emi', 'checkin.different');
		const q = r.question();
		await r.tap(q, 'checkin.cancel');
		expect(r.body(q)).toEqual({ over: 'Different amount · one question', title: 'Cancelled · nothing was saved' });
		expect(r.body('checkin.emi').actions?.[0]?.id).toBe('checkin.paid');
		await r.tap(q, 'checkin.cancel'); // a stale card does nothing
		await r.tap('checkin.q.99', 'confirm');
		expect(r.changed()).toBe(0);
	});
});

describe('several due at once (K5): one card, All paid', () => {
	it('shows both in compact rows, the EMI overdue; All paid saves both; Undo both reverses both', async () => {
		const r = rig('several');
		expect(r.body('checkin.several')).toMatchObject({
			chip: 'Check-ins',
			right: '2 due',
			title: 'Two payments to tick off',
			items: [
				{ tile: '₹', name: 'HDFC home loan', note: `EMI due ${DUE}`, value: PAY, chip: 'Overdue' },
				{ tile: '£', name: 'Barclaycard', note: 'The bill in full · due today', value: BILL }
			],
			hint: 'All paid saves both, exactly as shown, each with its audit row.',
			actions: [{ label: 'All paid' }, { label: 'One by one' }]
		});
		await r.tap('checkin.several', 'checkin.all_paid');
		expect(r.body('checkin.several')).toMatchObject({
			saved: true,
			title: 'Both paid',
			items: [
				{ note: EMI, done: true },
				{ note: 'The bill in full', done: true }
			],
			actions: [{ label: 'Undo both', icon: 'undo' }]
		});
		expect(r.hdfc()).toBe(E.after);
		expect(r.household.answerOf(CARD_NOV)?.answer).toBe('paid');
		expect(r.household.lastChange?.line).toBe('two payments saved in the chat');
		await r.tap('checkin.several', 'checkin.undo');
		expect(r.body('checkin.several')).toMatchObject({ right: 'open again', undone: { at: NOW.toISOString() } });
		expect(r.hdfc()).toBe(E.before);
		expect(r.household.answerOf(CARD_NOV)?.answer).toBe('undone');
	});

	it('One by one opens each row’s own card; the card bill has Paid in full, Undo, Not yet and its own flow', async () => {
		const r = rig('several');
		await r.tap('checkin.several', 'checkin.one_by_one');
		expect(r.body('checkin.several').actions).toBeUndefined();
		expect(r.body('checkin.card')).toMatchObject({
			title: `Was the ${BILL} Barclaycard bill paid in full?`,
			rows: [
				{ label: 'Statement', value: dayLabel(B.statement) },
				{ label: 'Minimum', value: gbp(B.minimum) },
				{ label: 'Paid in full saves', value: `${BILL} on ${dayLabel(B.due)}` }
			],
			actions: [{ label: 'Paid in full' }],
			options: [
				{
					label: `The minimum, ${gbp(B.minimum)}`,
					note: `${gbp(B.balance - B.minimum)} carries over; its interest counts as spending`
				},
				{ label: 'Part of it' },
				{ label: 'Not yet', note: `I’ll ask again on ${dayLabel(nextMonday(B.due))}` }
			]
		});
		expect(r.body('checkin.emi').title).toBe(ASKED);
		await r.tap('checkin.card', 'checkin.minimum');
		expect(r.timeline().messages.at(-1)?.text).toBe(CARD_FLOW_REPLY);
		await r.tap('checkin.card', 'checkin.paid');
		expect(r.body('checkin.card')).toMatchObject({ saved: true, title: 'Paid in full · the Barclaycard bill' });
		await r.tap('checkin.card', 'checkin.undo');
		expect(r.body('checkin.card')).toMatchObject({ right: 'open again' });
		await r.tap('checkin.card', 'checkin.not_yet');
		expect(r.body('checkin.card')).toMatchObject({ title: 'Not yet · the Barclaycard bill' });
		expect(r.household.answerOf(CARD_NOV)?.answer).toBe('not_yet');
		await r.tap('checkin.several', 'checkin.all_paid'); // split: the shared card no longer answers
		expect(r.hdfc()).toBe(E.before);
	});
});

describe('check-ins go to the admins', () => {
	it('a member who is not an admin sees the card with no buttons, and their taps and typed amounts are refused', async () => {
		const r = rig('emi', MEMBER);
		const body = r.body('checkin.emi');
		expect(body.title).toBe(ASKED);
		expect(body.actions).toBeUndefined();
		expect(body.options).toBeUndefined();
		expect(body.hint).toBeUndefined();
		await r.tap('checkin.emi', 'checkin.paid');
		expect(r.hdfc()).toBe(E.before);
		expect(r.script.takeText('30000')).toBe(false);
		const several = rig('several', MEMBER);
		expect(several.body('checkin.several').actions).toBeUndefined();
	});

	it('a script with no transport says nothing', () => {
		const script = new CheckInScript(new StubHousehold(), 'emi');
		script.arrive();
		script.tap('checkin.emi', 'checkin.paid');
		expect(script.owns('checkin.emi')).toBe(true);
		expect(script.owns('monzo')).toBe(false);
	});
});
