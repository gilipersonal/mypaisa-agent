import { describe, expect, it } from 'vitest';
import { isDeleteCard, isRed, needsCheck, type DeleteBody } from '#lib/cards/delete.ts';
import type { AuditFilters } from '#lib/api/audit.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { StubAuditSource } from '#lib/stub/audit.ts';
import { HouseholdClock } from '#lib/stub/clock.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { StubHousehold, type StubDebt } from '#lib/stub/household.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';
import { statusOf } from '#lib/stub/plan-state.ts';
import { buildProjection } from '#lib/stub/projection.ts';
import { HOUSEHOLD, totals } from '#lib/stub/sums.ts';
import { FakeTransport, type Clock } from './fake.ts';
import { ANSWER_MISTAKE, ANSWER_PAID, CHECK_ASKS, CLOSE_ASKS, DeleteScript, WORKING, deleteRunOf } from './delete.ts';
import { applyFrame, emptyTimeline, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

const ALL: AuditFilters = { who: null, record: null, range: { kind: 'all' } };
const A = adminOf();
const [B = A] = nonAdmins();
const pounds = (n: number) => formatMoney(String(Math.round(n)), 'GBP', { whole: true });
/** The household's car loan and its home loan in India, found by kind and country, never by a name written here. */
function found<T>(x: T | undefined, what: string): T {
	if (x === undefined) throw new Error(`no ${what}`);
	return x;
}
const carOf = (h: StubHousehold) =>
	found(
		h.debts.find((d) => d.kind === 'car_loan' && d.payment_day !== undefined),
		'car loan'
	);
const indiaLoanOf = (h: StubHousehold) =>
	found(
		h.debts.find((d) => d.country === 'IN' && d.payment_day !== undefined),
		'loan in India'
	);
/** The words a member uses for it: the part of its name before " · " ("car loan"). */
const wordsFor = (d: StubDebt) => `the ${(d.name.split(' · ')[0] ?? '').toLowerCase()}`;

/** A clock that moves only when told. */
function clock(start = `${SCENES.clock.today}T10:31:00Z`): Clock & { flush(): void } {
	let now = Date.parse(start);
	let jobs: { at: number; fn: () => void; live: boolean }[] = [];
	return {
		now: () => new Date(now),
		later(fn, ms) {
			const job = { at: now + ms, fn, live: true };
			jobs.push(job);
			return () => (job.live = false);
		},
		flush() {
			for (;;) {
				const due = jobs.filter((j) => j.live && j.at <= now + 60_000).sort((a, b) => a.at - b.at)[0];
				if (!due) break;
				due.live = false;
				now = Math.max(now, due.at);
				due.fn();
			}
			jobs = jobs.filter((j) => j.live);
		}
	};
}

function rig(me?: string) {
	const household = new StubHousehold(me ? { me } : {});
	const c = clock();
	const days = new HouseholdClock(household.today, c.now());
	const audit = new StubAuditSource({ me: household.me, household, days });
	const fake = new FakeTransport(c, 1, 1, household, undefined, undefined, {
		days,
		files: audit,
		records: (what, id, name, by, at) => {
			audit.recorded(what, id, name, by, at);
		}
	});
	let timeline: Timeline = emptyTimeline();
	const events: string[] = [];
	fake.connect((f) => {
		events.push(f.event);
		timeline = applyFrame(timeline, f, () => c.now());
	});
	let n = 0;
	return {
		household,
		audit,
		events,
		get timeline() {
			return timeline;
		},
		async say(text: string) {
			n += 1;
			await fake.send({ id: `m${String(n)}`, text });
			c.flush();
			return `m${String(n)}`;
		},
		async tap(cardId: string, action: CardAction) {
			await fake.tap(cardId, action);
			c.flush();
		}
	};
}

type Rig = ReturnType<typeof rig>;
/** Every delete card in the conversation, newest last. */
function cards(r: Rig) {
	return r.timeline.messages.flatMap((m) => (m.cards ?? []).filter(isDeleteCard));
}
const last = (r: Rig) => {
	const all = cards(r);
	const card = all[all.length - 1];
	if (!card) throw new Error('no delete card');
	return card;
};
const lineOf = (b: DeleteBody, label: string) => b.moves.find((x) => x.label === label);

/** "delete the car loan", answered "Added by mistake": the delete card, worked out. */
async function deleteCard(r: Rig) {
	const car = carOf(r.household);
	await r.say(`delete ${wordsFor(car)}`);
	await r.tap(last(r).id, 'delete.mistake');
	return { car, card: last(r) };
}

describe('MA-309 AC1: a delete only from the chat, only for an admin, only after Confirm and the second check', () => {
	it('MA-309 AC1: a debt asks first, paid off or added by mistake, with nothing drafted (g1, the question)', async () => {
		const r = rig();
		const car = carOf(r.household);
		await r.say(`delete ${wordsFor(car)}`);
		const q = last(r);
		expect(q.body).toMatchObject({
			state: 'asking',
			over: 'Delete · one question first',
			title: `${car.name}: paid off, or added by mistake?`,
			moves: []
		});
		expect(q.body.sub).toContain(`${A.name}’s · ${pounds(car.balance)} owed`);
		expect(q.body.lead).toContain('Nothing is drafted until you answer.');
		expect(r.household.statusOf(car.id)).toBe('open');
	});

	it('MA-309 AC1: Added by mistake drafts the delete card: what goes, what moves before → after, a red Confirm that asks for the check', async () => {
		const r = rig();
		const before = totals(r.household, HOUSEHOLD);
		const { car, card } = await deleteCard(r);
		// the answer is the member's message, above the card
		expect(r.timeline.messages.some((m) => m.role === 'member' && m.text === ANSWER_MISTAKE)).toBe(true);
		const b = card.body;
		expect(b).toMatchObject({
			mode: 'delete',
			state: 'open',
			over: 'Delete · not done yet',
			tag: 'delete',
			title: car.name
		});
		expect(b.goes.map((g) => g.label)).toEqual(['The loan', 'Its autopay']);
		expect(b.goes[0]?.value).toBe('off Debts, Home and every total');
		expect(lineOf(b, 'Net worth')).toMatchObject({
			before: pounds(before.net),
			after: pounds(before.net + Math.round(car.balance))
		});
		expect(lineOf(b, 'Net worth')?.sub).toContain(': the loan stops counting, it is not paid');
		expect(lineOf(b, 'We owe')?.before).toBe(pounds(before.owe));
		expect(lineOf(b, 'EMIs a month')).toBeDefined();
		expect(lineOf(b, 'Projection, 2031')?.sub).toMatch(/^the middle path: \d+ payments, £[\d,]+, kept as cash$/);
		expect(b.info).toContain(`Say “${wordsFor(car)} is paid off”`);
		expect(isRed(b) && needsCheck(b)).toBe(true);
		expect(b.asks).toBe(CHECK_ASKS);
		expect(b.check).toMatchObject({
			change: `Delete: ${car.name}`,
			goes: `its ${pounds(car.payment ?? 0)} autopay`,
			thing: wordsFor(car)
		});
		expect(r.household.statusOf(car.id)).toBe('open');
	});

	it('MA-309 AC1: the card holds its place while the engine works, and Try again after it could not (?delete=fail)', () => {
		const c = clock();
		const h = new StubHousehold();
		const emitted: { event: string; data: Record<string, unknown> }[] = [];
		const s = new DeleteScript(
			{
				emit: (event, data) => emitted.push({ event, data }),
				later: (fn, ms) => c.later(fn, ms),
				now: () => c.now(),
				household: () => h,
				days: new HouseholdClock(h.today, c.now())
			},
			deleteRunOf('?delete=fail')
		);
		const asset = h.assets[0];
		if (!asset) throw new Error('no asset');
		expect(s.start({ id: 't1', text: `delete ${asset.name}` })).toBe(true);
		const bodies = () =>
			emitted.flatMap((e) => {
				const card = e.event === 'card' ? e.data.card : (e.data.cards as unknown[] | undefined)?.[0];
				return card && typeof card === 'object' && 'body' in card ? [card.body as DeleteBody] : [];
			});
		c.flush();
		expect(bodies().map((b) => b.state)).toEqual(['working', 'failed']);
		expect(bodies()[0]?.lead).toBe(WORKING);
		expect(bodies()[1]?.lead).toContain('Nothing was deleted');
		s.tap('t1.delete', 'delete.again');
		c.flush();
		expect(bodies().at(-1)?.state).toBe('open');
		expect(deleteRunOf('')).toBe('pass');
		expect(h.statusOf(asset.id)).toBe('open');
	});

	it('MA-309 AC1: Confirm alone deletes nothing; only the second check that passed deletes, and Cancel never does', async () => {
		const r = rig();
		const { car, card } = await deleteCard(r);
		await r.tap(card.id, 'confirm');
		expect(r.household.statusOf(car.id)).toBe('open');
		expect(last(r).body.state).toBe('open');
		await r.tap(card.id, 'delete.check.passkey');
		expect(r.household.statusOf(car.id)).toBe('deleted');
		expect(last(r).body).toMatchObject({
			state: 'done',
			over: 'Deleted · not erased',
			sub: 'by you, after a passkey check'
		});
		expect(last(r).body.done?.restore).toBe('asks you to sign in again');
		expect(r.events).toContain('records.changed');

		const other = rig();
		const again = await deleteCard(other);
		await other.tap(again.card.id, 'cancel');
		expect(last(other).body.state).toBe('cancelled');
		await other.tap(again.card.id, 'delete.check.apple');
		expect(other.household.statusOf(again.car.id)).toBe('open');
	});

	it('MA-309 AC1: typed words answer the question it asks, and only while it asks (lesson 59)', async () => {
		const r = rig();
		const car = carOf(r.household);
		await r.say(`delete ${wordsFor(car)}`);
		await r.say('added by mistake');
		expect(last(r).body.state).toBe('open');
		expect(last(r).body.mode).toBe('delete');
		const s = rig();
		await s.say(`delete ${wordsFor(car)}`);
		await s.say('cancel');
		expect(last(s).body.state).toBe('cancelled');
	});

	it('MA-309 AC1: an asset goes straight to its delete card, with no question', async () => {
		const r = rig();
		const asset = r.household.assets.find((a) => !r.household.debts.some((d) => d.linked === a.id));
		if (!asset) throw new Error('no asset');
		await r.say(`delete ${asset.name}`);
		expect(cards(r).map((c) => c.body.state)).toEqual(['open']);
		expect(last(r).body.goes[0]?.value).toBe('off Assets, Home and every total');
	});

	it('MA-309 AC1: a member who is not an admin is refused before any question, card or figure (gs)', async () => {
		const r = rig(B.id);
		const car = carOf(r.household);
		await r.say(`delete ${wordsFor(car)}`);
		expect(last(r).body).toMatchObject({
			state: 'refused',
			over: 'Not deleted',
			title: 'Deleting is an admin’s',
			moves: [],
			refusal: { admin: A.name, show: { page: `debts/${car.id}` } }
		});
		expect(last(r).body.info).toBe(`Only an admin can delete a record; ${A.name} is one. Nothing changed.`);
		await r.tap(last(r).id, 'delete.check.passkey');
		expect(r.household.statusOf(car.id)).toBe('open');
		await r.tap(last(r).id, 'ask.tell');
		expect(r.timeline.messages.at(-1)?.text).toContain(`${A.name} hears “delete ${wordsFor(car)}”`);
		// and the restore, and the close, the same way
		await r.say(`${wordsFor(car)} is paid off`);
		expect(last(r).body.over).toBe('Not closed');
	});

	it('MA-309 AC1: Paid off drafts a close, with the coral Confirm, Edit and no second check; Undo counts it again (gclose)', async () => {
		const r = rig();
		const car = carOf(r.household);
		const before = totals(r.household, HOUSEHOLD).net;
		await r.say(`delete ${wordsFor(car)}`);
		await r.tap(last(r).id, 'delete.paid');
		expect(r.timeline.messages.some((m) => m.role === 'member' && m.text === ANSWER_PAID)).toBe(true);
		const b = last(r).body;
		expect(b).toMatchObject({ mode: 'close', state: 'open', over: 'Close · not done yet', goesTitle: 'What closes' });
		expect(isRed(b) || needsCheck(b)).toBe(false);
		expect(b.asks).toBe(CLOSE_ASKS);
		expect(b.goes.map((g) => g.label)).toEqual(['The loan', 'Its autopay', 'Paid off', 'Plan items']);
		expect(lineOf(b, 'Its balance')?.after).toBe('£0');
		// the payoff adds up: what was owed and its interest, each whole
		const paid = /^£([\d,]+) on .*: £([\d,]+) owed and £([\d,]+) of interest$/.exec(b.goes[2]?.value ?? '');
		const n = (i: number) => Number((paid?.[i] ?? '').replaceAll(',', ''));
		expect(paid).not.toBeNull();
		expect(n(1)).toBe(n(2) + n(3));
		expect(lineOf(b, 'Debt-free')?.sub).toBe('as before');
		await r.tap(last(r).id, 'edit');
		expect(r.household.statusOf(car.id)).toBe('open');
		await r.tap(last(r).id, 'confirm');
		expect(r.household.statusOf(car.id)).toBe('closed');
		expect(last(r).body).toMatchObject({ state: 'done', over: 'Closed · paid off' });
		expect(last(r).body.done?.undo).toBe('until the loan next changes');
		expect(totals(r.household, HOUSEHOLD).net).toBe(before + Math.round(car.balance));
		await r.tap(last(r).id, 'delete.undo');
		expect(r.household.statusOf(car.id)).toBe('open');
		expect(r.household.debts.findIndex((d) => d.id === car.id)).toBe(
			new StubHousehold().debts.findIndex((d) => d.id === car.id)
		);
		expect(last(r).body.state).toBe('undone');
		// "the car loan is paid off" said in words drafts the close too; "added by mistake" then swaps it for the delete
		await r.say(`${wordsFor(car)} is paid off`);
		expect(last(r).body.mode).toBe('close');
		await r.say('added by mistake');
		expect(last(r).body.mode).toBe('delete');
	});

	it('MA-309 AC1: words that name nothing delete nothing, and say so', async () => {
		const r = rig();
		await r.say('delete the yacht');
		expect(r.timeline.messages.at(-1)?.text).toBe('MyPaisa has no record called “the yacht”. Nothing was deleted.');
		await r.say('restore the yacht');
		expect(r.timeline.messages.at(-1)?.text).toBe('Nothing deleted is called “the yacht”, so nothing was restored.');
	});
});

describe('MA-309 AC1: each kind of record’s card, worded from its own record', () => {
	it('MA-309 AC1: a home with its loan, deleted and restored: the loan stays, without its link', async () => {
		const r = rig();
		const h = r.household;
		const loan = found(
			h.debts.find((d) => d.linked !== undefined && h.assets.some((a) => a.id === d.linked)),
			'linked loan'
		);
		const home = found(
			h.assets.find((a) => a.id === loan.linked),
			'home'
		);
		await r.say(`delete ${home.name}`);
		const b = last(r).body;
		expect(b.stays).toBe(`${loan.name} stays, without its link to this one.`);
		expect(b.moves.map((x) => x.label)).toEqual(
			expect.arrayContaining(['Net worth', 'We own', 'Invested against owed'])
		);
		await r.tap(last(r).id, 'delete.check.passkey');
		await r.say(`restore ${home.name}`);
		expect(last(r).body.goes[0]).toEqual({ label: 'Comes back', value: 'on Assets, Home and every total' });
		await r.tap(last(r).id, 'delete.check.apple');
		expect(h.statusOf(home.id)).toBe('open');
		// a loan with a linked home names the home that stays
		await r.say(`delete ${loan.name}`);
		await r.say('paid off');
		expect(last(r).body.mode).toBe('close');
	});

	it('MA-309 AC1: the loan that ends last, closed, moves when the household is debt-free', async () => {
		const r = rig();
		const h = r.household;
		const lastToEnd = found([...h.debts].sort((a, b) => (b.ends ?? '').localeCompare(a.ends ?? ''))[0], 'debt');
		await r.say(`${lastToEnd.name} is paid off`);
		const debtFree = lineOf(last(r).body, 'Debt-free');
		expect(debtFree?.before).not.toBe('');
		expect(debtFree?.before).not.toBe(debtFree?.after);
		await r.tap(last(r).id, 'cancel');
		expect(last(r).body.state).toBe('cancelled');
	});

	it('MA-309 AC1: a loan with no schedule, a chat-made plan item, and words that fit no single record', async () => {
		const r = rig();
		const h = r.household;
		const plain = found(
			h.debts.find((d) => d.payment === undefined && d.kind !== 'credit_card'),
			'loan with no schedule'
		);
		await r.say(`delete ${plain.name}`);
		await r.say('it was paid off');
		const b = last(r).body;
		expect(b.goes.map((g) => g.label)).toEqual(['The loan', 'Paid off', 'Plan items']);
		expect(lineOf(b, 'EMIs a month')).toBeUndefined();
		// "… is paid off" about an asset is not a close, and is left to the rest of the chat
		const asset = found(h.assets[0], 'asset');
		await r.say(`${asset.name} is paid off`);
		expect(cards(r).at(-1)?.body.title).not.toBe(asset.name);
		// words that fit more than one record name none
		await r.say('delete loan');
		expect(r.timeline.messages.at(-1)?.text).toContain('MyPaisa has no record called');
		h.addPlan({
			id: 'made',
			effect: 'new_flow',
			what: 'A made plan',
			type: 'spend',
			ccy: 'GBP',
			amount: '100',
			start: '2027-01',
			words: 'a made plan',
			by: h.me,
			at: new Date(Date.UTC(2026, 11, 2)),
			asSet: false
		});
		await r.say('delete the A made plan plan');
		expect(last(r).body.sub).toBe('Plan item');
		await r.tap(last(r).id, 'delete.check.passkey');
		await r.say('restore A made plan');
		expect(last(r).body.mode).toBe('restore');
	});

	it('MA-309 AC1: a member is refused a plan item’s delete, with no page to show', async () => {
		const r = rig(B.id);
		const item = found(r.household.plansSet.plan_items[0], 'plan item');
		await r.say(`delete ${item.what}`);
		expect(last(r).body.refusal).toEqual({ admin: A.name });
		await r.say(`restore ${item.what}`);
		expect(r.timeline.messages.at(-1)?.text).toContain('Nothing deleted is called');
	});
});

describe('MA-309 AC2: every figure that depended on the record moves', () => {
	it('MA-309 AC2: the totals, Home, Debts and the Projection move at once, and its milestone leaves', async () => {
		const r = rig();
		const h = r.household;
		const projection = () => buildProjection(h, 5, 'nominal', 'GBP');
		const mid = projection().hero.mid.amount;
		const { car, card } = await deleteCard(r);
		const after = lineOf(card.body, 'Projection, 2031')?.after;
		expect(projection().milestones.some((m) => m.title.startsWith(car.name))).toBe(true);
		await r.tap(card.id, 'delete.check.apple');
		expect(h.debts.some((d) => d.id === car.id)).toBe(false);
		expect(pounds(Number(projection().hero.mid.amount))).toBe(after);
		expect(Number(projection().hero.mid.amount)).toBeGreaterThan(Number(mid));
		expect(projection().milestones.some((m) => m.title.startsWith(car.name))).toBe(false);
		expect(h.lastChange).toMatchObject({ recordId: car.id, line: `${car.name} deleted` });
		expect(last(r).body.sub).toBe('by you, after Apple, signed in again');
	});

	it('MA-309 AC2: a plan item that pays the deleted loan is paused with it, and comes back with it (g1, the HDFC frame)', async () => {
		const r = rig();
		const h = r.household;
		const loan = indiaLoanOf(h);
		h.addPlan({
			id: 'pays',
			effect: 'record_event',
			what: 'Close it early',
			type: 'spend',
			ccy: loan.ccy,
			start: '2029-03',
			words: 'close it early',
			by: h.me,
			at: new Date(Date.UTC(2026, 11, 2)),
			asSet: false,
			target: loan.id
		});
		await r.say(`delete ${loan.name}`);
		await r.tap(last(r).id, 'delete.mistake');
		const b = last(r).body;
		expect(b.depends).toContain('A plan item pays this loan: Close it early.');
		expect(b.moves.map((x) => x.label)).toContain('In India');
		await r.tap(last(r).id, 'delete.check.passkey');
		expect(statusOf(h, 'pays')).toBe('paused');
		await r.say(`restore ${loan.name}`);
		expect(last(r).body.depends).toContain('Close it early comes back with it');
		await r.tap(last(r).id, 'delete.check.passkey');
		expect(statusOf(h, 'pays')).toBe('active');
		expect(h.statusOf(loan.id)).toBe('open');
	});

	it('MA-309 AC2: a plan item deleted leaves Plans and the run; Pause it instead deletes nothing (g1, Replace the car)', async () => {
		const r = rig();
		const h = r.household;
		const item = h.plansSet.plan_items.find((p) => p.repeat === null && p.amount < 0 && p.when >= '2031');
		if (!item) throw new Error('no plan item');
		await r.say(`delete the ${item.what} plan`);
		const b = last(r).body;
		expect(b).toMatchObject({ tag: 'plan', pause: true, title: item.what });
		expect(lineOf(b, 'Projection, 2031')?.sub).toContain(`the middle path, without ${item.what}`);
		await r.tap(last(r).id, 'delete.check.passkey');
		expect(h.isDeleted(item.id)).toBe(true);
		expect(buildProjection(h, 10, 'nominal', 'GBP').plan.items.some((p) => p.id === item.id)).toBe(false);
		await r.say(`restore ${item.what}`);
		await r.tap(last(r).id, 'delete.check.passkey');
		expect(h.isDeleted(item.id)).toBe(false);
		await r.say(`delete the ${item.what} plan`);
		await r.tap(last(r).id, 'delete.pause');
		expect(h.isDeleted(item.id)).toBe(false);
		expect(statusOf(h, item.id)).toBe('paused');
	});
});

describe('MA-309 AC3: a restore brings the record back with its history', () => {
	it('MA-309 AC3: Restore on the deleted card drafts the restore card, and its check brings the loan back where it was', async () => {
		const r = rig();
		const h = r.household;
		const net = totals(h, HOUSEHOLD).net;
		const order = h.debts.map((d) => d.id);
		const { car, card } = await deleteCard(r);
		await r.tap(card.id, 'delete.check.passkey');
		await r.tap(card.id, 'delete.restore');
		expect(r.timeline.messages.some((m) => m.role === 'member' && m.text === `restore ${wordsFor(car)}`)).toBe(true);
		const b = last(r).body;
		expect(b).toMatchObject({ mode: 'restore', state: 'open', over: 'Restore · not done yet', tag: 'restore' });
		expect(isRed(b)).toBe(false);
		expect(needsCheck(b)).toBe(true);
		expect(lineOf(b, 'Net worth')).toMatchObject({ before: pounds(net + Math.round(car.balance)), after: pounds(net) });
		await r.tap(last(r).id, 'confirm');
		expect(h.statusOf(car.id)).toBe('deleted');
		await r.tap(last(r).id, 'delete.check.passkey');
		expect(h.debts.map((d) => d.id)).toEqual(order);
		expect(totals(h, HOUSEHOLD).net).toBe(net);
		expect(last(r).body).toMatchObject({ state: 'done', over: 'Restored' });
		// the card that deleted it no longer offers Restore
		expect(cards(r).find((c) => c.id === card.id)?.body.done?.restore).toBeUndefined();
		expect(cards(r).find((c) => c.id === card.id)?.body.done?.foot).toBe('Deleted · in the audit log');
	});

	it('MA-309 AC3: Audit keeps the deleted loan’s rows, and offers an admin alone “Restore it in the chat”', async () => {
		const r = rig();
		const { car, card } = await deleteCard(r);
		await r.tap(card.id, 'delete.check.passkey');
		const list = await r.audit.changes('household', ALL);
		const rows = list.days.flatMap((d) => d.items);
		const gone = rows.find((x) => x.title === `${car.name} · deleted`);
		expect(gone).toBeDefined();
		const detail = await r.audit.row(Number(gone?.id));
		expect(detail).toMatchObject({ heading: 'Record deleted', restore: `restore ${car.name}` });
		expect(detail.fields).toEqual([
			{ field: 'Status', before: 'Open', after: 'Deleted' },
			{ field: 'Counted in the totals', before: 'Yes', after: 'No' }
		]);
		expect(list.menus.everything.some((m) => m.label === `${car.name} · deleted`)).toBe(true);
		// a member who is not an admin sees the row of a record of theirs deleted, and no Restore it in the chat
		const theirs = r.household.debts.find((d) => d.owners.some(([id]) => id === B.id));
		if (!theirs) throw new Error('no debt of the member’s');
		r.household.deleteRecord(theirs.id, A.id, new Date(Date.UTC(2026, 11, 2, 10, 40)));
		const member = new StubAuditSource({ me: B.id, household: r.household });
		member.recorded('deleted', theirs.id, theirs.name, A.id, `${r.household.today}T10:40`);
		const seen = (await member.changes('household', ALL)).days.flatMap((d) => d.items);
		const row = seen.find((x) => x.title === `${theirs.name} · deleted`);
		expect(row).toBeDefined();
		const theirsRow = await member.row(Number(row?.id));
		expect(theirsRow.heading).toBe('Record deleted');
		expect(theirsRow.restore).toBeUndefined();
		// “Restore it in the chat”'s words draft the restore card
		await r.say(`restore ${car.name}`);
		expect(last(r).body.mode).toBe('restore');
		await r.tap(last(r).id, 'delete.check.passkey');
		const after = (await r.audit.changes('household', ALL)).days.flatMap((d) => d.items);
		expect(after.some((x) => x.title === `${car.name} · restored`)).toBe(true);
		expect(after.some((x) => x.title === `${car.name} · deleted`)).toBe(true);
	});
});
