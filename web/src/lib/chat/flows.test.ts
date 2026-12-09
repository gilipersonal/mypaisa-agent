import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import { isQuestionCard, type QuestionCard } from '#lib/cards/flow.ts';
import { foldRows, isConfirmCard, type ConfirmCard } from '#lib/cards/kinds.ts';
import type { CardEnvelope } from '#lib/cards/types.ts';
import { dayLabel, dayParts, shortDay } from '#lib/stub/dates.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { adminOf, assetOf, expectAt, nonAdmins } from '#lib/stub/oracle.ts';
import { FlowScript, amountOf, dateOf } from './flows.ts';
import FileCase from '#lib/components/chat/FileCase.svelte';
import { applyFrame, emptyTimeline, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

const DAY = 86_400_000;
/** The set's admin, signed in by default, and its first member who is not. */
const A = adminOf();
const [B = A] = nonAdmins();
/** The scenes' today, and a day from it, as the cards write them. */
const [Y = 0, M = 1, D = 1] = SCENES.clock.today.split('-').map(Number);
const dayOf = (offset: number) => new Date(Date.UTC(Y, M - 1, D + offset)).toISOString().slice(0, 10);
/** A value updated today is due again six months on; the scenes' correction moves the net worth by what it moves the
 * oracle's by. */
const NEXT_DUE = new Date(Date.UTC(Y, M - 1 + 6, D)).toISOString().slice(0, 10);
const MOVED = expectAt('after_correction').net_gbp - expectAt('after_first_record').net_gbp;
const TODAY = dayLabel(SCENES.clock.today);
const RATE_DAY = dayLabel(SCENES.clock.rate_day);
const PRICE_DAY = dayLabel(SCENES.clock.prices_as_of);
const WEEKDAY: Readonly<Record<string, string>> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday' };
const PRICE_WEEKDAY = WEEKDAY[dayParts(SCENES.clock.prices_as_of).weekday] ?? 'Friday';
/** An amount in pounds as a card writes it, whole. */
const pounds = (n: number) => formatMoney(String(n), 'GBP', { whole: true });
/** ₹20,000 in pounds at the scenes' rate, to the penny, and the units of Balanced it buys at its NAV. */
const ECB = (Math.round((20000 / SCENES.clock.gbp_inr) * 100) / 100).toFixed(2);
const ECB_UNITS = (Number(ECB) / 18.57).toFixed(1);

/** A flow script on a manual clock, its frames folded into a timeline as the chat does. */
function rig(
	options: { household?: StubHousehold; member?: string; scenario?: 'resumed' | 'expired' | 'expired-confirm' } = {}
) {
	const household = options.household ?? new StubHousehold();
	let now = new Date(Y, M - 1, D, 9, 30);
	let queue: (() => void)[] = [];
	let timeline: Timeline = emptyTimeline();
	const frames: StreamFrame[] = [];
	let seq = 0;
	const script = new FlowScript(
		{
			emit: (event, data) => {
				seq += 1;
				const frame = { id: seq, event, data };
				frames.push(frame);
				timeline = applyFrame(timeline, frame, () => now);
			},
			after: (_key, fn) => {
				queue.push(fn);
			},
			now: () => now,
			household: () => household,
			...(options.member ? { member: () => options.member ?? '' } : {})
		},
		options.scenario
	);
	let n = 0;
	const run = () => {
		for (let i = 0; i < 50 && queue.length > 0; i += 1) {
			const jobs = queue;
			queue = [];
			for (const job of jobs) job();
		}
	};
	const cards = (): CardEnvelope[] => timeline.messages.flatMap((m) => m.cards ?? []);
	const questions = () => cards().filter(isQuestionCard);
	const open = (): QuestionCard | undefined => questions().findLast((c) => c.body.state === 'open');
	const confirm = (): ConfirmCard | undefined => cards().filter(isConfirmCard).at(-1);
	return {
		household,
		script,
		frames,
		run,
		cards,
		questions,
		open,
		confirm,
		get timeline() {
			return timeline;
		},
		later(ms: number) {
			now = new Date(now.getTime() + ms);
		},
		/** The member types, as the fake hands it on after its pause. */
		say(text: string): boolean {
			n += 1;
			const id = `m${String(n)}`;
			timeline = applyFrame(timeline, {
				id: undefined,
				event: 'message',
				data: { id, role: 'member', text, at: now.toISOString() }
			});
			const taken = script.answer({ id, text });
			run();
			return taken;
		},
		/** Taps an answer on the open question. */
		tap(answer: string) {
			const card = open();
			if (!card) throw new Error('no open question');
			script.tap(card.id, `flow.${answer}` as CardAction);
			run();
		},
		tapCard(id: string, action: CardAction) {
			script.tap(id, action);
			run();
		}
	};
}

const rows = (c: { body: { rows: { label: string; value: string }[] } } | undefined) =>
	Object.fromEntries((c?.body.rows ?? []).map((r) => [r.label, r.value]));

describe('MA-39 the guided flows, 1a: a card per question', () => {
	it('MA-39 AC1: asks one question per card, folds each answer in place, and ends on a Confirm card', () => {
		const r = rig();
		expect(r.say('I want to log a transaction')).toBe(true);
		expect(r.open()?.body).toMatchObject({ over: 'Log a transaction · 1 of 4', title: 'What kind?', cancel: true });
		expect(r.open()?.fallback).toBe('Log a transaction, question 1 of 4: What kind? Bought, Sold, Dividend or Fee.');
		r.tap('bought');
		const [kind] = r.questions();
		expect(kind?.body).toMatchObject({
			state: 'folded',
			fold: { head: 'Log a transaction', rows: [{ label: 'Kind', value: 'Bought' }] }
		});
		expect(r.open()?.body).toMatchObject({ over: 'Log a transaction · 2 of 4', title: 'Into which holding?' });
		r.tap('balanced');
		expect(r.open()?.body).toMatchObject({ title: 'How much, in pounds?', text: 'Balanced is held in pounds.' });
		r.tap('amt:200');
		expect(r.open()?.body.title).toBe('When?');
		r.tap('today');
		// a tapped answer makes no bubble: every card is in the one agent message
		expect(r.timeline.messages.map((m) => m.role)).toEqual(['member', 'agent']);
		expect(r.questions().map((q) => q.body.fold?.rows[0]?.value)).toEqual([
			'Bought',
			'Balanced',
			'£200',
			`Today, ${TODAY}`
		]);
		const card = r.confirm();
		expect(card?.body).toMatchObject({
			state: 'open',
			over: 'Log a transaction · check it',
			title: 'Bought £200 of Balanced',
			guided: true
		});
		expect(rows(card)).toEqual({
			Holding: `Balanced (BlackRock MyMap 5), ${A.name}’s ISA`,
			Amount: '£200',
			On: TODAY,
			Units: `about 10.8, at ${PRICE_WEEKDAY}’s NAV of 18.57`,
			Balanced: '£22,925 → £23,125'
		});
		expect(card?.body.hint).toBe(
			'Nothing is saved until you tap Confirm. The exact units come with Monzo’s contract note.'
		);
		expect(card?.fallback).toBe(`Bought £200 of Balanced on ${TODAY}, about 10.8 units. Confirm, Edit or Cancel.`);
	});

	it('MA-39 AC1: Confirm is a separate tap: the record is kept, every door told, and the card edits to Saved with Open', () => {
		const r = rig();
		r.say('I put £200 into Balanced today');
		const id = r.confirm()?.id ?? '';
		expect(r.household.assets.find((a) => a.id === 'balanced')?.value).toBe(22925);
		r.tapCard(id, 'confirm');
		expect(r.household.assets.find((a) => a.id === 'balanced')?.value).toBe(23125);
		expect(r.frames.at(-2)).toMatchObject({ event: 'records.changed', data: { record_id: 'balanced' } });
		expect(r.confirm()?.body).toMatchObject({
			state: 'saved',
			over: 'Log a transaction · saved',
			rows: [
				{ label: 'Units', value: 'about 10.8' },
				{ label: 'Balanced', value: '£23,125' }
			],
			link: { label: 'Open it on Assets', page: 'assets/balanced' }
		});
		// a saved card is not saved twice, and Open is the door's (MA-80): nothing is said
		r.tapCard(id, 'confirm');
		r.tapCard(id, 'go.assets/balanced');
		expect(r.household.assets.find((a) => a.id === 'balanced')?.value).toBe(23125);
	});

	it('MA-39 AC2: skips what the message already said, in one folded card, and asks only what is left', () => {
		const r = rig();
		r.say('I put £200 into Balanced');
		const [given] = r.questions();
		expect(given?.body.fold).toEqual({
			head: 'Log a transaction · from your message',
			rows: [
				{ label: 'Kind', value: 'Bought' },
				{ label: 'Holding', value: 'Balanced' },
				{ label: 'Amount', value: '£200' }
			]
		});
		expect(r.open()?.body).toMatchObject({
			over: 'Log a transaction · one question',
			title: 'When?',
			placeholder: 'Or type a date'
		});
		// everything said: straight to the Confirm
		const all = rig();
		all.say('I put £200 into Balanced today');
		expect(all.open()).toBeUndefined();
		expect(all.confirm()?.body.state).toBe('open');
	});

	it('MA-39 AC3: a long list is the three most used, More with the rest, and Type the name', () => {
		const r = rig();
		r.say('I want to log a transaction');
		r.tap('bought');
		const body = r.open()?.body;
		expect(body?.answers.map((a) => a.label)).toEqual([
			'Balanced',
			'NASDAQ 100 ETF',
			'Parag Parikh Flexi Cap',
			'More (3)',
			'Type the name'
		]);
		expect(body?.more?.items.map((i) => `${i.tile} ${i.name} · ${i.note}`)).toEqual([
			`£ Balanced (BlackRock MyMap 5) · ${A.name} · ISA at Monzo`,
			`£ NASDAQ 100 ETF · ${B.name} · ISA`,
			`₹ Parag Parikh Flexi Cap · Direct Growth · ${B.name} · MF folio at CAMS`,
			`£ Robotics ETF · ${A.name} · GIA`,
			`£ Silver ETC · ${A.name} · GIA`,
			`₹ Infosys · ${A.name} · Demat at Zerodha`,
			'+ Something new · add it first, then log the money'
		]);
		expect(body?.placeholder).toBe('Or type the holding’s name');
		// a typed name is a bubble, and the question folds under it
		r.say('silver');
		const last = r.timeline.messages.at(-1);
		expect(last?.role).toBe('agent');
		expect(last?.cards?.[0]).toMatchObject({ body: { state: 'folded', fold: { rows: [{ value: 'Silver ETC' }] } } });
		expect(r.open()?.body.title).toBe('How much, in pounds?');
	});

	it('MA-39 AC3: Pick a date takes a day up to today, and refuses a day after it', () => {
		const r = rig();
		r.say('I put £200 into Balanced');
		expect(r.open()?.body.date).toEqual({ today: SCENES.clock.today });
		r.tap(`date:${dayOf(1)}`); // after today: not taken
		expect(r.open()?.body.title).toBe('When?');
		r.tap(`date:${dayOf(-4)}`);
		expect(r.questions().at(-1)?.body.fold?.rows[0]?.value).toBe(dayLabel(dayOf(-4)));
		expect(rows(r.confirm()).On).toBe(dayLabel(dayOf(-4)));
	});

	it('MA-39 AC4: a transaction typed in another currency is asked again in the holding’s, with the ECB estimate one tap', () => {
		const r = rig();
		r.say('I put ₹20,000 into Balanced today');
		const q = r.open();
		expect(q?.body).toMatchObject({
			over: 'Log a transaction · one question',
			title: 'Balanced is held in pounds. How many pounds arrived?',
			text: 'You typed ₹20,000. Type the pounds from Monzo’s statement, or send a screenshot of it.',
			placeholder: 'Or type the pounds that arrived'
		});
		expect(q?.body.answers.map((a) => a.label)).toEqual([
			`Use the ECB estimate: £${ECB}`,
			'A rupee holding instead',
			'Type the pounds'
		]);
		// privacy on (1b·4b): no amount and no rate on the card
		expect(q?.body.masked).toEqual({
			title: 'Balanced is held in pounds, and you typed rupees. How many pounds arrived?',
			text: 'Amounts are hidden. Type the pounds, or send a screenshot of the statement.',
			answers: { ecb: 'Use the ECB estimate' }
		});
		r.tap('ecb');
		expect(r.questions().at(-1)?.body.fold?.rows).toEqual([{ label: 'Recorded', value: 'the ECB estimate' }]);
		const c = r.confirm();
		expect(c?.body.title).toBe(`Bought £${ECB} of Balanced`);
		expect(rows(c)).toEqual({
			Recorded: `£${ECB}, the ECB estimate`,
			'You typed': '₹20,000',
			Rate: `£1 = ₹${SCENES.clock.gbp_inr.toFixed(2)} · ECB, ${RATE_DAY}`,
			On: TODAY,
			Units: `about ${ECB_UNITS}, at NAV 18.57`
		});
		expect(c?.fallback).toBe(
			`Bought £${ECB} of Balanced, the ECB estimate for the ₹20,000 you typed. Confirm, Edit or Cancel.`
		);
		expect(c?.body.masked?.title).toBe('Bought Balanced, in pounds');
		expect(c?.body.masked?.fallback).toBe(
			'Bought Balanced in pounds, from an amount typed in rupees; amounts hidden. Confirm, Edit or Cancel.'
		);
		expect(rows(c?.body.masked ? { body: c.body.masked } : undefined)).toMatchObject({
			Units: 'hidden',
			'You typed': 'in rupees'
		});
	});

	it('MA-39 AC4: the pounds typed are recorded as typed; a rupee holding instead keeps the rupees', () => {
		const typed = rig();
		typed.say('I put ₹20,000 into Balanced today');
		typed.say('£177.50');
		expect(typed.confirm()?.body.title).toBe('Bought £177.50 of Balanced');
		const rupee = rig();
		rupee.say('I put ₹10,000 into Balanced today');
		rupee.tap('rupee');
		expect(rupee.open()?.body.answers.map((a) => a.label)).toEqual([
			'Parag Parikh Flexi Cap',
			'Infosys',
			'Type the name'
		]);
		rupee.tap('ppfas');
		expect(rupee.confirm()?.body.title).toBe('Bought ₹10,000 of Parag Parikh Flexi Cap · Direct Growth');
	});

	it('MA-39 AC5: a page’s Update value starts the flow with the record given; the saved card opens its screen (MA-80)', () => {
		const r = rig();
		r.script.answer({ id: 'p1', text: 'Update Flat, Pune’s value', from: 'Flat, Pune' });
		r.run();
		expect(r.questions()[0]?.body.fold).toEqual({
			head: 'Update a value · from its page',
			rows: [{ label: 'Which', value: 'Flat, Pune' }]
		});
		expect(r.open()?.body).toMatchObject({
			over: 'Update a value · 1 of 2',
			title: 'What’s Flat, Pune worth now?',
			text: 'It was ₹1,10,00,000, valued on Thu 15 Jan; due since 15 Jul.'
		});
		expect(r.open()?.body.answers[0]?.label).toBe('Still ₹1,10,00,000');
	});

	it('MA-39 AC5: updates Home, Reading with the long list, the change, the next date and the net worth', () => {
		const r = rig();
		r.say('Update a value');
		expect(r.open()?.body.answers.map((a) => a.label)).toEqual([
			'Home, Reading',
			'Flat, Pune',
			'More (5)',
			'Type the name'
		]);
		expect(r.open()?.body.more?.items.map((i) => i.note)).toContain(`${A.name} and ${B.name} · overdue since 15 Jul`);
		r.tap('home');
		const home = assetOf('home');
		expect(r.open()?.body.text).toBe(
			`It was £415,000, valued on ${dayLabel(home.valued ?? '')}; due ${dayLabel(home.valuation_due ?? '')}.`
		);
		r.say('£428,000');
		r.tap('estimate');
		const c = r.confirm();
		expect(rows(c)).toEqual({
			Value: '£415,000 → £428,000',
			Change: '▲ £13,000',
			From: `your estimate, ${TODAY}`,
			'Next due': dayLabel(NEXT_DUE, true),
			'Net worth': `${pounds(expectAt('start').net_gbp)} → ${pounds(expectAt('start').net_gbp + MOVED)}`
		});
		expect(c?.body.rows[1]?.tone).toBe('up');
		expect(c?.body.hint).toBe('This answers today’s 09:00 check-in too. Nothing is saved until you tap Confirm.');
		r.tapCard(c?.id ?? '', 'confirm');
		expect(r.household.assets.find((a) => a.id === 'home')).toMatchObject({
			value: 428000,
			valued: SCENES.clock.today,
			valuation_due: NEXT_DUE
		});
		expect(r.confirm()?.body.link).toEqual({ label: 'Open it on Assets', page: 'assets/home' });
	});

	it('MA-39 AC6: the plain line names each question and its answers, and technical mode opens every Technical fold', () => {
		const r = rig();
		r.say('/technical');
		expect(r.timeline.messages.at(-1)?.text).toMatch(/^Technical mode is on/);
		r.say('I put £200 into Balanced today');
		expect(r.confirm()?.body.tech).toEqual({
			open: true,
			rows: [
				{ label: 'Event', value: 'transaction · buy · balanced' },
				{ label: 'Units', value: '£200 ÷ 18.57 = 10.77' },
				{ label: 'NAV', value: `18.57 · ${PRICE_DAY} close · registry ✓` },
				{ label: 'Checked', value: 'the fund kind’s spec: amount, date, account' },
				{ label: 'Writes', value: 'one event + its audit row · via chat' }
			],
			masked: [
				{ label: 'Event', value: 'transaction · buy · balanced' },
				{ label: 'Units', value: 'hidden, with the amount' },
				{ label: 'NAV', value: `18.57 · ${PRICE_DAY} close · registry ✓` },
				{ label: 'Checked', value: 'the fund kind’s spec: amount, date, account' },
				{ label: 'Writes', value: 'one event + its audit row · via chat' }
			]
		});
		r.say('/simple');
		r.say('I put £100 into Balanced today');
		expect(r.confirm()?.body.tech?.open).toBe(false);
	});

	it('MA-39 AC6: changes a setting: quiet hours from the message, then until and red alerts', () => {
		const r = rig();
		r.say('No pings after 9 pm');
		expect(r.questions()[0]?.body.fold?.rows).toEqual([
			{ label: 'Setting', value: 'Quiet hours' },
			{ label: 'From', value: '21:00' }
		]);
		expect(r.open()?.body).toMatchObject({
			over: 'Change a setting · 1 of 2',
			title: 'Quiet until when?',
			placeholder: 'Or type a time'
		});
		r.tap('t:07:00');
		r.tap('yes');
		const c = r.confirm();
		expect(c?.body).toMatchObject({
			over: 'Your setting · check it',
			title: 'Quiet hours',
			hint: 'Your own setting: anyone in the household can set theirs.'
		});
		expect(c?.fallback).toBe('Quiet hours 21:00 to 07:00, red alerts still come through. Confirm, Edit or Cancel.');
		r.tapCard(c?.id ?? '', 'confirm');
		expect(r.script.quietHours(A.id)).toEqual({ start: '21:00', until: '07:00', red: true });
	});

	it('MA-39 AC6: adds a holding from one line, straight to its Confirm with the net worth it moves', () => {
		const r = rig();
		r.say('Add £5,000 in Monzo savings');
		expect(r.questions()[0]?.body.fold?.head).toBe('Add a holding · from your message');
		expect(rows(r.confirm())).toEqual({
			Whose: `${A.name}, all of it`,
			Balance: '£5,000, from your message',
			Where: 'UK · pounds',
			'Get at it': 'any time, so it counts as liquid',
			'Net worth': `${pounds(expectAt('start').net_gbp)} → ${pounds(expectAt('after_first_record').net_gbp)}`
		});
		r.tapCard(r.confirm()?.id ?? '', 'confirm');
		expect(r.household.assets.at(-1)).toMatchObject({ id: 'monzo_savings', value: 5000 });
	});
});

describe('MA-39 AC7: the states the board draws', () => {
	it('MA-39 AC7: empty: a household with nothing to log against offers to add a holding first', () => {
		const r = rig({ household: new StubHousehold({ empty: true }) });
		r.say('I want to log a transaction');
		expect(r.open()?.body).toMatchObject({
			title: 'There’s nothing to log against yet',
			action: { id: 'add', label: 'Add a holding' }
		});
		expect(r.say('hello')).toBe(false); // nothing is asked, so nothing typed is taken as an answer
		r.tapCard(r.open()?.id ?? '', 'flow.add');
		expect(r.timeline.messages.at(-1)?.text).toMatch(/Add £5,000 in Monzo savings/);
	});

	it('MA-39 AC7: loading: the Confirm holds its place while the engine works, with no Confirm button', () => {
		const r = rig();
		r.say('I put £200 into Balanced');
		const id = r.open()?.id ?? '';
		r.script.tap(id, 'flow.today');
		// the fold is at once; the card comes after the pause, working first
		expect(r.cards().some((c) => isConfirmCard(c))).toBe(false);
		r.run();
		const working = r.frames
			.filter((f) => f.event === 'message')
			.map((f) => (f.data as { cards: CardEnvelope[] }).cards.at(-1));
		expect(working.some((c) => c?.type === 'confirm' && (c.body as ConfirmCard['body']).state === 'working')).toBe(
			true
		);
		expect(r.confirm()?.body.state).toBe('open');
	});

	it('MA-39 AC7: an answer it cannot use asks again under it, saying why in amber, with the answers kept', () => {
		const r = rig();
		r.say('I want to log a transaction');
		r.tap('bought');
		r.tap('balanced');
		r.say('about 200');
		expect(r.open()?.body).toMatchObject({
			over: 'Log a transaction · 3 of 4',
			title: 'How much, in pounds?',
			note: 'I need the exact amount that left your account, like £200 or £200.50.'
		});
		expect(r.questions().filter((q) => q.body.state === 'open')).toHaveLength(1);
		expect(r.questions().filter((q) => q.body.state === 'folded')).toHaveLength(2);
		r.say('£200.50');
		expect(r.open()?.body.title).toBe('When?');
	});

	it(`MA-39 AC7: long content: the longest name in rupees, logged by an admin for ${B.name}`, () => {
		const r = rig();
		r.say('I put ₹10,000 into Parag Parikh Flexi Cap today');
		const c = r.confirm();
		expect(c?.body.title).toBe('Bought ₹10,000 of Parag Parikh Flexi Cap · Direct Growth');
		expect(rows(c)).toMatchObject({
			Holding: `Parag Parikh Flexi Cap · Direct Growth, ${B.name}’s MF folio at CAMS`,
			Units: 'about 114.5, at NAV 87.30',
			'Parag Parikh': '₹5,61,995 → ₹5,71,995'
		});
		expect(c?.body.hint).toBe(
			`${B.name}’s holding, logged by you as an admin. Nothing is saved until you tap Confirm.`
		);
	});

	it(`MA-39 AC7: a member is refused before any question, with Tell ${A.name}; their own quiet hours are theirs`, () => {
		const r = rig({ household: new StubHousehold({ me: B.id }) });
		r.say('I put £200 into the NASDAQ ETF');
		const refused = r.questions().at(-1);
		expect(refused?.body).toMatchObject({
			over: 'Not saved',
			title: 'Records are an admin’s to change',
			text: '£200 into NASDAQ 100 ETF, your words.',
			lock: `${A.name} is the household’s admin. Nothing is saved, and nothing is asked.`,
			action: { label: `Tell ${A.name}` }
		});
		expect(r.open()?.body.answers ?? []).toEqual([]);
		r.tapCard(refused?.id ?? '', 'flow.tell');
		expect(r.questions().find((q) => q.id === refused?.id)?.body.action).toBeUndefined();
		r.say('Update a value');
		expect(r.questions().at(-1)?.body.title).toBe('Records are an admin’s to change');
		r.say('No pings after 9 pm');
		expect(r.open()?.body.title).toBe('Quiet until when?');
		expect(r.household.assets.find((a) => a.id === 'nasdaq')?.value).toBe(512);
	});

	it('MA-39 AC7: cancelled: the card stays in place, saying nothing was saved', () => {
		const r = rig();
		r.say('I put £200 into Balanced today');
		r.tapCard(r.confirm()?.id ?? '', 'cancel');
		expect(r.confirm()?.body).toMatchObject({ state: 'cancelled', over: 'Log a transaction · not saved', rows: [] });
		const q = rig();
		q.say('I want to log a transaction');
		q.tap('cancel');
		expect(q.questions()[0]?.body).toMatchObject({
			state: 'cancelled',
			over: 'Log a transaction · not saved',
			answers: []
		});
		expect(q.say('£200')).toBe(false);
	});

	it('MA-39 AC7: changing an answer: Edit asks which, dims the Confirm, and works it out again', () => {
		const r = rig();
		r.say('I put £200 into Balanced today');
		r.tapCard(r.confirm()?.id ?? '', 'edit');
		expect(r.confirm()?.body.dimmed).toBe(true);
		expect(r.open()?.body).toMatchObject({
			over: 'Log a transaction · change an answer',
			title: 'What would you like to change?'
		});
		expect(r.open()?.body.answers.map((a) => a.label)).toEqual([
			'Kind · Bought',
			'Holding · Balanced',
			'Amount · £200',
			'When · Today'
		]);
		r.tap('change:amount');
		expect(r.open()?.body.title).toBe('How much, in pounds?');
		r.tap('amt:500');
		expect(r.cards().filter(isConfirmCard)).toHaveLength(1);
		expect(r.confirm()?.body).toMatchObject({ state: 'open', title: 'Bought £500 of Balanced' });
		expect(r.confirm()?.body.dimmed).toBeUndefined();
		// a folded line reopens its question, and the answers after it are kept
		const holding = r
			.questions()
			.find((q) => q.body.fold?.rows.length === 1 && q.body.fold.rows[0]?.label === 'Amount');
		r.tapCard(holding?.id ?? '', 'flow.reopen');
		expect(r.open()?.body.title).toBe('How much, in pounds?');
		r.say('£300');
		expect(r.confirm()?.body.title).toBe('Bought £300 of Balanced');
	});

	it('MA-39 AC7: resumed the next morning: the question keeps its place and says until when it is open', () => {
		const r = rig({ scenario: 'resumed' });
		r.script.arrive();
		r.run();
		const [member] = r.timeline.messages;
		expect(member).toMatchObject({ role: 'member', text: 'I want to log a transaction', metaIcon: 'phone' });
		expect(member?.meta).toMatch(/^\d\d:\d\d · in the iPhone app$/);
		const q = r.open();
		expect(q?.body).toMatchObject({ over: 'Log a transaction · 3 of 4', title: 'How much, in pounds?' });
		expect(q?.fallback).toBe(
			'Log a transaction, question 3 of 4: How much, in pounds? £100, £200 or £500. Asked yesterday.'
		);
		const asked = new Date(q?.body.asked_at ?? '');
		expect(new Date(q?.body.expires_at ?? '').getTime() - asked.getTime()).toBe(DAY);
		r.tap('amt:200');
		// answered today: it folds where it is, and When? comes in a message of today's
		expect(r.questions().find((c) => c.id === q?.id)?.body.state).toBe('folded');
		expect(r.timeline.messages.at(-1)?.cards?.at(-1)).toMatchObject({ body: { title: 'When?' } });
		expect(r.timeline.messages.filter((m) => m.role === 'agent')).toHaveLength(2);
	});

	it('MA-39 AC7: expired: a question left for a day closes in place, quietly, and Start again asks from the first', () => {
		const r = rig();
		r.say('I want to log a transaction');
		r.tap('bought');
		const sent = r.frames.length;
		r.later(DAY + 60_000);
		r.script.arrive();
		r.run();
		const closed = r.questions().find((q) => q.body.state === 'closed');
		expect(closed?.body).toMatchObject({
			over: 'Log a transaction · closed',
			answers: [],
			closed: { foot: 'Closed after a day with no answer · nothing was saved' }
		});
		expect(closed?.body.closed?.text).toMatch(
			new RegExp(`^No answer came for a day, so this closed on ${TODAY} at 09:3\\d\\. Start again asks`)
		);
		expect(r.questions()[0]?.body.dim).toBe(true);
		// quietly: no message of its own, only the cards edited
		expect(
			r.frames.slice(sent).every((f) => {
				const d = f.data as { role: string; text: string };
				return f.event === 'message' && d.role === 'agent' && d.text === '';
			})
		).toBe(true);
		expect(r.say('£200')).toBe(false);
		r.tapCard(closed?.id ?? '', 'flow.again');
		expect(r.timeline.messages.filter((m) => m.role === 'member').at(-1)?.text).toBe('I want to log a transaction');
		expect(r.open()?.body).toMatchObject({ over: 'Log a transaction · 1 of 4', title: 'What kind?' });
	});

	// 24 hours after it was asked: yesterday, its figures the day before's
	it('MA-39 AC7: expired: a Confirm left for a day closes, so a stale one is never tappable', () => {
		const r = rig({ scenario: 'expired-confirm' });
		r.script.arrive();
		r.run();
		const c = r.confirm();
		expect(c?.body).toMatchObject({
			state: 'closed',
			over: 'Log a transaction · closed',
			closed: { foot: 'Closed after a day with no Confirm · nothing was saved' }
		});
		expect(c?.body.closed?.text).toMatch(
			new RegExp(
				`^Not confirmed for a day, so this closed on ${dayLabel(dayOf(-1))} at \\d\\d:15\\. Its figures were ${WEEKDAY[dayParts(dayOf(-2)).weekday] ?? ''}’s`
			)
		);
		r.tapCard(c?.id ?? '', 'confirm');
		expect(r.household.assets.find((a) => a.id === 'balanced')?.value).toBe(22925);
		const q = rig({ scenario: 'expired' });
		q.script.arrive();
		q.run();
		expect(q.questions().at(-1)?.body).toMatchObject({ state: 'closed', title: 'What’s Home, Reading worth now?' });
	});

	it(`MA-39 AC7: two members at once: each one’s flows are their own, and ${A.name}’s Confirm leaves ${B.name}’s open`, () => {
		const household = new StubHousehold();
		const admin = rig({ household, member: A.id });
		const member = rig({ household, member: B.id });
		member.say('No pings after 9 pm');
		admin.say('Update a value');
		admin.tap('home');
		admin.say('£428,000');
		admin.tap('estimate');
		// The member's typed answer is their own: it never answers the admin's question
		expect(member.open()?.body.title).toBe('Quiet until when?');
		admin.tapCard(admin.confirm()?.id ?? '', 'confirm');
		expect(household.assets.find((a) => a.id === 'home')?.value).toBe(428000);
		expect(member.open()?.body.title).toBe('Quiet until when?');
		member.tap('t:07:00');
		member.tap('yes');
		expect(member.confirm()?.body.title).toBe('Quiet hours');
		// and a record the member asks to change is refused, so two flows never change one record
		member.say('Update Home, Reading’s value');
		expect(member.questions().at(-1)?.body.title).toBe('Records are an admin’s to change');
	});

	it('MA-39 AC7: Something new leaves the list and asks for the holding first', () => {
		const r = rig();
		r.say('I want to log a transaction');
		r.tap('bought');
		r.tap('new');
		expect(r.questions().at(-1)?.body.state).toBe('cancelled');
		expect(r.timeline.messages.at(-1)?.text).toMatch(/^A new holding is added first/);
	});
});

describe('MA-39 every answer the flows take', () => {
	it('MA-39 AC1: logs a sale, a dividend and a fee, each in its own words, and a share at its price', () => {
		const sold = rig();
		sold.say('I want to log a transaction');
		sold.tap('sold');
		expect(sold.open()?.body.title).toBe('From which holding?');
		sold.tap('balanced');
		sold.tap('amt:100');
		sold.tap('yesterday');
		expect(sold.confirm()?.body.title).toBe('Sold £100 of Balanced');
		expect(rows(sold.confirm()).Balanced).toBe('£22,925 → £22,825');
		sold.tapCard(sold.confirm()?.id ?? '', 'confirm');
		expect(sold.household.assets.find((a) => a.id === 'balanced')?.value).toBe(22825);
		for (const [kind, title] of [
			['dividend', 'Dividend of £100 from NASDAQ 100 ETF'],
			['fee', 'Fee of £100 on NASDAQ 100 ETF']
		] as const) {
			const r = rig();
			r.say('I want to log a transaction');
			r.tap(kind);
			r.tap('nasdaq');
			r.tap('amt:100');
			r.tap('today');
			expect(r.confirm()?.body.title).toBe(title);
			expect(rows(r.confirm())).toEqual({ Holding: `NASDAQ 100 ETF, ${B.name}’s ISA`, Amount: '£100', On: TODAY });
			r.tapCard(r.confirm()?.id ?? '', 'confirm');
			expect(r.confirm()?.body.rows).toEqual([{ label: 'Amount', value: '£100' }]);
			expect(r.household.assets.find((a) => a.id === 'nasdaq')?.value).toBe(512);
		}
		const shares = rig();
		shares.say('I want to log a transaction');
		shares.tap('bought');
		shares.tap('infosys');
		expect(shares.open()?.body.answers.map((a) => a.label)).toEqual(['₹5,000', '₹10,000', '₹25,000', 'Type an amount']);
		shares.say('₹14,805');
		shares.tap('today');
		expect(rows(shares.confirm()).Units).toBe('about 10.0, at ₹1,480.50 a share');
		expect(shares.confirm()?.body.tech?.rows.find((t) => t.label === 'Price')?.value).toBe(
			`1,480.50 · ${PRICE_DAY} close · registry ✓`
		);
	});

	it('MA-39 AC6: changes a setting from the start: which, from, until and red alerts, typed or tapped', () => {
		const r = rig();
		r.say('Change a setting');
		expect(r.open()?.body).toMatchObject({ over: 'Change a setting · 1 of 4', title: 'Which setting?' });
		r.say('Quiet hours');
		expect(r.open()?.body.title).toBe('Quiet from when?');
		r.say('soon');
		expect(r.open()?.body.note).toBe('I need a time, like 07:00.');
		r.say('10pm');
		r.say('7am');
		expect(r.open()?.body.title).toBe('Let red alerts through?');
		r.say('maybe');
		expect(r.open()?.body.note).toBe('Tap one of the answers, or say it as it is written.');
		r.say('No, hold them too');
		expect(rows(r.confirm())).toMatchObject({
			Quiet: '22:00 to 07:00, UK time, every day',
			'Red alerts': 'held too',
			'Held until 07:00': 'every alert and push'
		});
		r.tapCard(r.confirm()?.id ?? '', 'confirm');
		expect(r.script.quietHours(A.id)).toEqual({ start: '22:00', until: '07:00', red: false });
		expect(r.confirm()?.body.over).toBe('Your setting · saved');
	});

	it('MA-39 AC7: refuses typed answers it cannot use, each saying why', () => {
		const r = rig();
		r.say('I want to log a transaction');
		r.say('Bought');
		r.say('the blue one');
		expect(r.open()?.body.note).toBe('I can’t find that one. Pick it from the list, or type more of its name.');
		r.say('Parag Parikh');
		expect(r.open()?.body.title).toBe('How much, in rupees?');
		r.say('lots');
		expect(r.open()?.body.note).toBe('I need the exact amount that left your account, like ₹10,000 or ₹10,000.50.');
		r.say('₹5,000');
		r.say('next week');
		expect(r.open()?.body.note).toBe(`I need a day, like today, yesterday or ${shortDay(dayOf(-4))}.`);
		r.say(shortDay(dayOf(4)));
		expect(r.open()?.body.note).toBe(`Days after today can’t be picked: a day up to ${TODAY}.`);
		r.say('What is the NAV?'); // a question is not an answer
		expect(r.open()?.body.note).toBe(`Days after today can’t be picked: a day up to ${TODAY}.`);
		r.say('yesterday');
		expect(rows(r.confirm()).On).toBe(dayLabel(dayOf(-1)));
	});

	it('MA-39 AC5: a value that falls, one that stays, and a record with no due date', () => {
		const down = rig();
		down.say('Update a value');
		down.say('the pension');
		expect(down.open()?.body.text).toBe('It was £86,400, valued on Wed 30 Sep.');
		down.say('£80,000');
		down.say('A statement');
		expect(rows(down.confirm())).toMatchObject({ Change: '▼ £6,400', From: `a statement, ${TODAY}` });
		expect(rows(down.confirm())).not.toHaveProperty('Next due');
		expect(down.confirm()?.body.tech?.rows[1]?.value).toBe('£80,000 − £86,400 = −£6,400');
		const still = rig();
		still.say('Update a value');
		still.tap('more');
		still.tap('lic');
		expect(still.open()?.body.text).toBe('It was ₹3,40,000, its surrender value.');
		expect(still.open()?.body.masked?.answers).toEqual({ still: 'Still the same' });
		still.tap('still');
		still.say('nothing');
		expect(still.open()?.body.note).toBe('Tap one of the answers, or say it as it is written.');
		still.tap('valuer');
		expect(rows(still.confirm()).Change).toBe('no change');
		expect(still.confirm()?.body.hint).toBe('Nothing is saved until you tap Confirm.');
		const bad = rig();
		bad.say('Update a value');
		bad.tap('pot');
		bad.say('some');
		expect(bad.open()?.body.note).toBe('I need the amount itself, like £200 or £200.50.');
	});

	it(`MA-39 AC7: Edit on an added holding asks whose, and the Confirm comes back for ${B.name}`, () => {
		const r = rig();
		r.say('Add £5,000 in Monzo savings');
		r.tapCard(r.confirm()?.id ?? '', 'edit');
		expect(r.open()?.body.answers.map((a) => a.label)).toEqual(['Balance · £5,000', `Whose · ${A.name}`]);
		r.say('whose');
		expect(r.open()?.body.title).toBe('Whose is it?');
		r.tap(B.id);
		expect(rows(r.confirm()).Whose).toBe(`${B.name}, all of it`);
		r.tapCard(r.confirm()?.id ?? '', 'confirm');
		expect(r.household.assets.at(-1)?.owners).toEqual([[B.id, 100]]);
		const typed = rig();
		typed.say('Add £5,000 in Monzo savings');
		typed.tapCard(typed.confirm()?.id ?? '', 'edit');
		typed.say('the colour');
		expect(typed.open()?.body.title).toBe('What would you like to change?');
		typed.tap('change:balance');
		typed.say('£6,000');
		expect(rows(typed.confirm()).Balance).toBe('£6,000, from your message');
		typed.tapCard(typed.confirm()?.id ?? '', 'edit');
		typed.tap('cancel');
		expect(typed.confirm()?.body.state).toBe('cancelled');
	});

	it('MA-39 AC7: a folded line tapped while asking reopens its question; one tapped on a finished flow does nothing', () => {
		const r = rig();
		r.say('I want to log a transaction');
		r.tap('bought');
		r.tap('balanced');
		const kind = r.questions()[0];
		r.tapCard(kind?.id ?? '', 'flow.reopen');
		expect(r.open()?.body.title).toBe('What kind?');
		r.tap('sold');
		expect(r.open()?.body.title).toBe('How much, in pounds?');
		expect(r.questions().filter((q) => q.body.state === 'open')).toHaveLength(1);
		// the given fold, tapped at the Confirm, asks which answer to change
		const all = rig();
		all.say('I put £200 into Balanced today');
		all.tapCard(all.questions()[0]?.id ?? '', 'flow.reopen');
		expect(all.open()?.body.title).toBe('What would you like to change?');
		const done = rig();
		done.say('I put £200 into Balanced today');
		done.tapCard(done.confirm()?.id ?? '', 'confirm');
		const before = done.frames.length;
		done.tapCard(done.questions()[0]?.id ?? '', 'flow.reopen');
		done.tapCard('unknown', 'flow.today');
		done.tapCard(done.confirm()?.id ?? '', 'edit');
		expect(done.frames).toHaveLength(before);
	});

	it('MA-39 AC5: a folded line tapped at the Confirm reopens just that question, the Confirm dimmed', () => {
		const r = rig();
		r.say('I want to log a transaction');
		r.tap('bought');
		r.tap('balanced');
		r.tap('amt:200');
		r.tap('today');
		const amount = r.questions().find((q) => q.body.fold?.rows[0]?.label === 'Amount');
		r.tapCard(amount?.id ?? '', 'flow.reopen');
		expect(r.confirm()?.body.dimmed).toBe(true);
		expect(r.open()?.body.title).toBe('How much, in pounds?');
		r.tap('cancel');
		expect(r.confirm()?.body.state).toBe('cancelled');
	});
});

describe('MA-39 reading what was typed', () => {
	it('MA-39 AC3: reads an exact amount in its currency, and not an estimate', () => {
		expect(amountOf('£200')).toEqual({ amount: 200, ccy: 'GBP' });
		expect(amountOf('₹20,000')).toEqual({ amount: 20000, ccy: 'INR' });
		expect(amountOf('200.50', 'INR')).toEqual({ amount: 200.5, ccy: 'INR' });
		expect(amountOf('10000 rupees')).toEqual({ amount: 10000, ccy: 'INR' });
		expect(amountOf('about 200')).toBeUndefined();
		expect(amountOf('£0')).toBeUndefined();
		expect(amountOf('25 pounds', 'INR')).toEqual({ amount: 25, ccy: 'GBP' });
	});

	it('MA-39 AC3: reads a day the way it is typed', () => {
		const h = new StubHousehold();
		expect(dateOf('today', h)).toBe(SCENES.clock.today);
		expect(dateOf('Yesterday', h)).toBe(dayOf(-1));
		expect(dateOf('22 Oct', h)).toBe('2026-10-22');
		expect(dateOf('Thu 22 October', h)).toBe('2026-10-22');
		expect(dateOf('22/10', h)).toBe('2026-10-22');
		expect(dateOf('2026-09-30', h)).toBe('2026-09-30');
		expect(dateOf('soon', h)).toBeUndefined();
		expect(dateOf('40/13', h)).toBeUndefined();
	});
});

/** The Technical fold as the chat draws it, open (technical mode), Hide amounts on or off: its words, tags stripped. */
/** Removes every match, again and again until none is left (one pattern per loop, as message.test.ts does). */
function stripAll(s: string, pattern: RegExp, by = ''): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, by);
	}
	return out;
}
function foldWords(r: ReturnType<typeof rig>, hidden: boolean): string {
	const html = stripAll(render(FileCase, { props: { messages: r.timeline.messages, hidden } }).body, /<!--[^>]*-->/g);
	const at = html.lastIndexOf('class="gf-tech');
	if (at < 0) return '';
	const fold = html.slice(html.indexOf('>', at) + 1, html.indexOf('</div></div>', at));
	return stripAll(fold, /<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}
/** A figure: a number with a point or a thousands comma, or three digits or more. A day of the month and a time
 * ("22:00") are not figures. */
const FIGURE = /\d+\.\d+|\d{1,3}(?:,\d{3})+|\d{3,}/;

/** Every guided flow that ends on a Confirm with a Technical fold, in technical mode so the fold is drawn open. */
const GUIDED: Readonly<Record<string, (r: ReturnType<typeof rig>) => void>> = {
	'a fund bought in pounds': (r) => {
		r.say('I put £200 into Balanced today');
	},
	'a fund bought from rupees, at the ECB estimate': (r) => {
		r.say('I put ₹20,000 into Balanced today');
		r.tap('ecb');
	},
	'shares bought': (r) => {
		r.say('I want to log a transaction');
		r.tap('bought');
		r.tap('infosys');
		r.say('₹14,805');
		r.tap('today');
	},
	'a new savings account': (r) => {
		r.say('Add £5,000 in Monzo savings');
	},
	'a value updated': (r) => {
		r.say('Update a value');
		r.tap('home');
		r.say('£428,000');
		r.tap('estimate');
	},
	'a setting changed': (r) => {
		r.say('No pings after 9 pm');
		r.say('7am');
		r.say('No, hold them too');
	}
};

describe('MA-372 AC1: with Hide amounts on, the Technical fold names its sources and the public price, not its figures (h1, board 4)', () => {
	/** The fold's words once the public price's row is taken out: the NAV or a share's price, with its day and source. */
	const PRICE_ROW = new RegExp(`(?:NAV|Price) [\\d,]+\\.\\d\\d · ${PRICE_DAY}(?: close)? · registry ✓`);

	it('MA-372 AC1: the ECB estimate’s fold hides the units, the rate and the sum and keeps the NAV, as h1 board 4 words it (R1-f1)', () => {
		const r = rig();
		r.say('/technical');
		GUIDED['a fund bought from rupees, at the ECB estimate']?.(r);
		expect(r.confirm()?.body.tech?.masked).toEqual([
			{ label: 'Event', value: 'transaction · buy · balanced' },
			{ label: 'Units', value: 'hidden, with the amount' },
			{ label: 'NAV', value: `18.57 · ${PRICE_DAY} close · registry ✓` },
			{ label: 'Rate', value: `ECB reference rate, ${RATE_DAY}` },
			{ label: 'Sum', value: 'worked out by the engine · hidden' },
			{ label: 'Checked', value: 'the fund kind’s spec: amount, date, account' },
			{ label: 'Writes', value: 'one event + its audit row · via chat' }
		]);
		// board 4, word for word, the scenes’ day for the board’s: the NAV, a public price, stays with its day and source
		expect(foldWords(r, true)).toBe(
			`Event transaction · buy · balanced Units hidden, with the amount NAV 18.57 · ${PRICE_DAY} close · registry ✓ Rate ECB reference rate, ${RATE_DAY} Sum worked out by the engine · hidden Checked the fund kind’s spec: amount, date, account Writes one event + its audit row · via chat`
		);
		// privacy off, the same fold shows the working (the board's comparison)
		expect(foldWords(r, false)).toContain(`£${ECB} ÷ 18.57 = `);
	});

	it('MA-372 AC1: a fund bought in pounds: the Units row is hidden with the amount, the NAV keeps its figure, day and source (R1-f1)', () => {
		const r = rig();
		r.say('/technical');
		GUIDED['a fund bought in pounds']?.(r);
		const shown = foldWords(r, true);
		expect(shown).toContain('Units hidden, with the amount');
		expect(shown).toContain(`NAV 18.57 · ${PRICE_DAY} close · registry ✓`);
		expect(shown).not.toMatch(/÷|10\.77|£/);
	});

	it('MA-372 AC1: shares bought: the fold keeps the share’s price, a public price too, and hides the units (R1-f1)', () => {
		const r = rig();
		r.say('/technical');
		GUIDED['shares bought']?.(r);
		const price = assetOf('infosys').price ?? 0;
		const shown = foldWords(r, true);
		expect(shown).toContain(
			`Price ${formatMoney(price.toFixed(2), 'INR').replace(/^[^\d]+/, '')} · ${PRICE_DAY} close`
		);
		expect(shown).toContain('Units hidden, with the amount');
		expect(shown).not.toMatch(/÷|₹/);
	});

	for (const [name, drive] of Object.entries(GUIDED))
		it(`MA-372 AC1: ${name}: the open fold shows no amount, no units, no rate; only a public price stays`, () => {
			const r = rig();
			r.say('/technical');
			drive(r);
			expect(r.confirm()?.body.tech?.open).toBe(true);
			const off = foldWords(r, false);
			const on = foldWords(r, true);
			expect(on).not.toBe('');
			const rest = on.replace(PRICE_ROW, '');
			expect(rest, `the fold with Hide amounts on: ${on}`).not.toMatch(FIGURE);
			expect(on).not.toMatch(/÷/);
			// the fold with privacy off has the figures this hides, so the check above is not empty-handed
			if (!name.startsWith('a setting')) expect(off.replace(PRICE_ROW, '')).toMatch(FIGURE);
		});
});

describe('MA-372 AC1: Show amounts opens the Technical fold’s figures with the card’s (h1, board 4)', () => {
	it('MA-372 AC1: privacy on, the masked rows; Show amounts tapped, or privacy off, the full working (R1-f5)', () => {
		const r = rig();
		r.say('/technical');
		GUIDED['a fund bought from rupees, at the ECB estimate']?.(r);
		const tech = r.confirm()?.body.tech;
		expect(tech?.masked).toBeDefined();
		expect(foldRows(tech, true, false)).toEqual(tech?.masked);
		expect(foldRows(tech, true, true)).toEqual(tech?.rows);
		expect(foldRows(tech, false, false)).toEqual(tech?.rows);
		expect(foldRows(tech, true, true).find((row) => row.label === 'Units')?.value).toMatch(/÷ 18\.57 = /);
		// a fold with no masked rows shows its rows, and no fold none
		expect(foldRows({ open: false, rows: [{ label: 'Writes', value: 'x' }] }, true, false)).toEqual([
			{ label: 'Writes', value: 'x' }
		]);
		expect(foldRows(undefined, true, false)).toEqual([]);
	});
});
