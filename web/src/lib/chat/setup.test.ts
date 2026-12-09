/** MA-35 (picked b1; board Web v4 · Chat basics): the first-run setup in the chat. AC1 the owner's three questions,
 * a card each, saved as given with no Confirm, and a holding named at step 2 with its own Confirm; AC7 an invited
 * member's one question. Names come from the figure set, never written here. */
import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import type { QuestionCard } from '#lib/cards/flow.ts';
import { isConfirmCard, type ConfirmCard } from '#lib/cards/kinds.ts';
import type { CardEnvelope } from '#lib/cards/types.ts';
import { HouseholdClock } from '#lib/stub/clock.ts';
import { DEFAULT_MEMBERS, StubHousehold } from '#lib/stub/household.ts';
import { adminOf, assetOf, figuresWith, nonAdmins } from '#lib/stub/oracle.ts';
import { StubPause } from '#lib/stub/pause.ts';
import { waitingFor } from '#lib/components/chat/thread.ts';
import { foldLabel } from '#lib/components/chat/fold.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { inCurrency } from '#lib/stub/rates.ts';
import { FakeTransport, type Clock } from './fake.ts';
import { ADD_ANYTHING_REPLY } from './register.ts';
import { NEVER, SAVING, setupMember, setupScenarioOf, type SetupScenario } from './setup.ts';
import { suggestionsFor } from './chips.ts';
import { applyFrame, emptyTimeline, type ChatMessage, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

const OWNER = adminOf();
const INVITED = nonAdmins()[0] ?? OWNER;
const BALANCED = assetOf('balanced');

function manual(at = '2026-12-02T19:32:00Z'): Clock & { run(): void; pending(): number } {
	let queue: { fn: () => void; live: boolean; ms: number }[] = [];
	return {
		now: () => new Date(at),
		later(fn, ms) {
			const job = { fn, live: true, ms };
			queue.push(job);
			return () => (job.live = false);
		},
		run() {
			while (queue.length > 0) {
				const jobs = queue;
				queue = [];
				for (const job of jobs) if (job.live) job.fn();
			}
		},
		pending: () => queue.filter((j) => j.live).length
	};
}

function rig(
	scenario: SetupScenario,
	me?: string,
	options: { at?: string; figures?: ReturnType<typeof figuresWith> } = {}
) {
	const clock = manual(options.at);
	const h = new StubHousehold({
		empty: scenario.kind === 'owner',
		...(me ? { me } : {}),
		...(options.figures ? { figures: options.figures } : {})
	});
	let arrived = 0;
	const checkIns = {
		attach: () => undefined,
		arrive: () => (arrived += 1),
		takeText: () => false,
		open: () => undefined,
		owns: () => false
	};
	const fake = new FakeTransport(clock, 1, 1, h, checkIns as never, undefined, {
		setup: scenario,
		pause: new StubPause()
	});
	const frames: StreamFrame[] = [];
	let timeline: Timeline = emptyTimeline();
	fake.connect((f) => {
		frames.push(f);
		timeline = applyFrame(timeline, f, () => clock.now());
	});
	let n = 0;
	/** Every card on the conversation, in order. */
	const cards = (): CardEnvelope[] => timeline.messages.flatMap((m) => m.cards ?? []);
	/** The question waiting, open. */
	const open = (): QuestionCard | undefined =>
		cards().findLast((c): c is QuestionCard => c.type === 'question' && (c as QuestionCard).body.state === 'open');
	return {
		clock,
		fake,
		h,
		frames,
		get arrived() {
			return arrived;
		},
		get timeline() {
			return timeline;
		},
		cards,
		open,
		folds(): string[] {
			return cards()
				.filter((c): c is QuestionCard => c.type === 'question' && (c as QuestionCard).body.state === 'folded')
				.flatMap((c) => c.body.fold?.rows.map((r) => `${r.label}: ${r.value}`) ?? []);
		},
		async tap(action: CardAction, card = open()?.id ?? '') {
			await fake.tap(card, action);
		},
		async say(text: string) {
			n += 1;
			await fake.send({ id: `m${String(n)}`, text });
		},
		last(): ChatMessage | undefined {
			return timeline.messages.findLast((m) => m.role === 'agent');
		}
	};
}

describe('MA-35 AC1: the owner’s first sign-in opens on the setup, a card per step', () => {
	it('MA-35 AC1: the onboarding message, then 1 of 3, the currency', () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		const first = r.timeline.messages[0];
		expect(first?.text.split('\n\n')).toEqual([
			'Welcome to MyPaisa. You’re the first one here, so this household is yours: you’re its owner and its first admin.',
			'Three questions to set up. Each answer is saved as you give it, and you can change any of them later in You.',
			NEVER
		]);
		const q = r.open();
		expect(q?.body).toMatchObject({
			over: 'Setup · 1 of 3',
			title: 'Which currency should totals be in?',
			placeholder: 'Or type a currency'
		});
		expect(q?.body.cancel).toBeUndefined();
		expect(q?.body.answers.map((a) => a.label)).toEqual([
			'Pounds (GBP)',
			'Rupees (INR)',
			'Euros (EUR)',
			'Dollars (USD)'
		]);
		// told nothing unasked before the setup ends: the check-ins wait
		expect(r.arrived).toBe(0);
	});

	it('MA-35 AC1: each answer is saved as given, no Confirm: it folds with a spinner, then the next question', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		// saving: the answer is folded at once, the spinner on it, and nothing asks until it is saved
		const saving = r.cards().find((c) => c.id === 'setup.fold') as QuestionCard;
		expect(saving.body.fold).toMatchObject({ rows: [{ label: 'Base currency', value: 'Pounds (GBP)' }], saving: true });
		expect(r.open()).toBeUndefined();
		r.clock.run();
		expect(r.frames.filter((f) => f.event === 'settings.currency').map((f) => f.data)).toEqual([{ currency: 'GBP' }]);
		expect(r.folds()).toEqual(['Base currency: Pounds (GBP)']);
		expect(r.cards().some((c) => isConfirmCard(c))).toBe(false);
		const q = r.open();
		expect(q?.body.over).toBe('Setup · 2 of 3');
		expect(q?.body.answers.map((a) => [a.label, a.kind])).toEqual([
			['Send a file', 'file'],
			['Type it', 'type'],
			['Later', undefined]
		]);
		await r.tap('flow.later');
		r.clock.run();
		expect(r.open()?.body).toMatchObject({
			over: 'Setup · 3 of 3',
			title: 'How often should MyPaisa tell you things?'
		});
		await r.tap('flow.all');
		r.clock.run();
		expect(r.folds()).toEqual([
			'Base currency: Pounds (GBP)',
			'What you hold: Later',
			'How often: Alerts, check-ins and the digest'
		]);
		expect(r.h.toldHow(OWNER.id)).toBe('all');
		const done = r.last();
		expect(done?.text).toBe(
			'You’re set up. Totals are in pounds. Add what you hold whenever you’re ready: send a factsheet or a screenshot, or type it.'
		);
		expect(done?.meta).toMatch(new RegExp(`^Audit · Household made · ${OWNER.name}, owner · Wed 2 Dec \\d\\d:\\d\\d$`));
		// the chips now follow the setup: what you hold first, Help last
		expect(suggestionsFor(r.timeline.messages, { admin: true, paused: false }).map((s) => s.label)).toEqual([
			'Add a holding',
			'Send a factsheet',
			'Invite someone',
			'Help'
		]);
	});

	it('MA-35 AC1: an answer may be typed, and a word it cannot use asks again with a line', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.say('purple');
		r.clock.run();
		expect(r.open()?.body.note).toBe('Tap one, or type pounds, rupees, euros or dollars.');
		await r.say('rupees please');
		r.clock.run();
		expect(r.folds()).toEqual(['Base currency: Rupees (INR)']);
		await r.say('later');
		r.clock.run();
		expect(r.open()?.body.note).toMatch(/^I couldn’t tell the holding/);
		await r.tap('flow.later');
		r.clock.run();
		await r.say('a question?');
		r.clock.run();
		expect(r.open()?.body.over).toBe('Setup · 3 of 3');
		await r.say('only alerts');
		r.clock.run();
		expect(r.last()?.text).toMatch(/^You’re set up. Totals are in rupees./);
	});

	it('MA-35 AC1: a folded line tapped while the setup goes on asks its question again', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		expect(r.open()?.body.over).toBe('Setup · 1 of 3');
		await r.tap('flow.EUR');
		r.clock.run();
		expect(r.folds()).toEqual(['Base currency: Euros (EUR)']);
		expect(r.open()?.body.over).toBe('Setup · 2 of 3');
	});

	it('MA-35 AC1: a holding named at step 2 gets its own card and Confirm, then the last question', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		const confirm = r.cards().find((c): c is ConfirmCard => isConfirmCard(c));
		expect(confirm?.body.over).toBe('New fund · check it');
		expect(confirm?.body.title).toBe(BALANCED.name);
		expect(confirm?.body.rows).toEqual([
			{ label: 'Whose', value: `${OWNER.name}, all of it` },
			{ label: 'Account', value: BALANCED.account },
			{ label: 'Value', value: '£22,925, from your message' },
			{ label: 'Where', value: 'UK · pounds' },
			{ label: 'Net worth', value: 'nothing yet → £22,925' }
		]);
		expect(confirm?.body.hint).toBe(
			'Nothing is saved until you tap Confirm. The setup’s last question comes after this card.'
		);
		// Hide amounts on: every figure on the card is the fixed mask
		expect(confirm?.body.masked?.rows.map((x) => x.value)).toContain('£••••, from your message');
		expect(r.folds()).toEqual(['Base currency: Pounds (GBP)', 'What you hold: Balanced, on its card']);
		expect(r.open()).toBeUndefined();
		await r.fake.tap(confirm?.id ?? '', 'confirm');
		r.clock.run();
		expect(r.h.assets.map((a) => a.id)).toEqual(['balanced']);
		expect(r.frames.some((f) => f.event === 'records.changed')).toBe(true);
		expect(r.open()?.body.over).toBe('Setup · 3 of 3');
		await r.tap('flow.alerts');
		r.clock.run();
		expect(r.last()?.text).toMatch(/Balanced is your first record/);
	});

	it('MA-35 AC1: the holding’s Cancel leaves it for later; Edit asks step 2 again', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		const id = r.cards().find((c) => isConfirmCard(c))?.id ?? '';
		await r.fake.tap(id, 'edit');
		r.clock.run();
		expect(r.open()?.body.over).toBe('Setup · 2 of 3');
		await r.say('Balanced in my Monzo ISA, £20,000');
		r.clock.run();
		const again = r.cards().findLast((c) => isConfirmCard(c) && c.body.state === 'open')?.id ?? '';
		await r.fake.tap(again, 'cancel');
		r.clock.run();
		expect(r.h.assets).toEqual([]);
		expect(r.open()?.body.over).toBe('Setup · 3 of 3');
	});

	it('MA-35 AC1: an answer not saved: the card stays open, the tapped answer ringed, nothing changed', async () => {
		const r = rig({ kind: 'owner', save: 'fail' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		const q = r.open();
		expect(q?.body.ring).toBe('GBP');
		expect(q?.body.note).toBe('Pounds (GBP) was not saved: MyPaisa did not answer. Nothing changed. Tap it again.');
		expect(r.folds()).toEqual([]);
		expect(r.frames.some((f) => f.event === 'settings.currency')).toBe(false);
		await r.tap('flow.GBP');
		r.clock.run();
		expect(r.folds()).toEqual(['Base currency: Pounds (GBP)']);
	});

	it('MA-35 AC1: ?save=slow holds each save, the spinner showing, until it is saved', async () => {
		const r = rig({ kind: 'owner', save: 'slow' });
		r.clock.run();
		await r.tap('flow.GBP');
		expect(r.clock.pending()).toBeGreaterThan(0);
		r.clock.run();
		expect(r.open()?.body.over).toBe('Setup · 2 of 3');
	});

	it('MA-35 AC1: offline, a tapped answer waits in the outbox and is sent once, as a flow’s answer', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		const card = r.open()?.id ?? '';
		// the session sends a waited answer as a message with `answer`, which goes to the card it answers
		await r.fake.send({ id: 'w1', text: '', answer: { card, action: 'flow.USD' } });
		r.clock.run();
		expect(r.folds()).toEqual(['Base currency: Dollars (USD)']);
	});

	it('MA-35 AC1: the address opens a setup only for ?setup=owner or ?setup=invited', () => {
		expect(setupScenarioOf('?setup=owner')).toEqual({ kind: 'owner' });
		expect(setupScenarioOf('?setup=invited&save=fail')).toEqual({ kind: 'invited', save: 'fail' });
		expect(setupScenarioOf('?setup=other')).toBeUndefined();
		expect(setupScenarioOf('')).toBeUndefined();
		expect(setupMember('invited', DEFAULT_MEMBERS)).toBe(INVITED.id);
	});

	it('MA-35 AC1: no setup, no welcome: the chat opens as it was', () => {
		const clock = manual();
		const fake = new FakeTransport(clock, 1, 1, new StubHousehold(), undefined, undefined, {});
		const frames: StreamFrame[] = [];
		fake.connect((f) => frames.push(f));
		clock.run();
		expect(frames.filter((f) => f.event === 'message')).toEqual([]);
	});
});

describe('MA-35 AC7: an invited member’s first sign-in asks one question, how often', () => {
	it('MA-35 AC7: the welcome names who invited her, and one card with four answers', () => {
		const r = rig({ kind: 'invited' }, INVITED.id);
		r.clock.run();
		expect(r.timeline.messages[0]?.text.split('\n\n')).toEqual([
			`Welcome to MyPaisa, ${INVITED.name}. ${OWNER.name} invited you to the household. You’re a member: you see the household’s figures and ask about them, and an admin adds and changes them.`,
			'One question to set up. Your answer is saved as you give it, and you can change it later in You.',
			NEVER
		]);
		const q = r.open();
		expect(q?.body).toMatchObject({
			over: 'Setup · one question',
			title: 'How often should MyPaisa tell you things?',
			text: 'What an admin adds or changes, and how the household’s total moves. Nothing will ask you to act, and quiet hours are yours to set.',
			placeholder: 'Or say how often'
		});
		expect(q?.body.answers.map((a) => a.label)).toEqual([
			'As it happens',
			'A daily summary',
			'A weekly summary',
			'Only when I ask'
		]);
		// until an answer is saved she is told nothing unasked
		expect(r.arrived).toBe(0);
	});

	it('MA-35 AC7: saved as given to her own preferences, no Confirm and no audit row; the welcome and chips follow', async () => {
		const r = rig({ kind: 'invited' }, INVITED.id);
		r.clock.run();
		await r.tap('flow.daily');
		r.clock.run();
		expect(r.folds()).toEqual(['How often: A daily summary']);
		expect(r.h.toldHow(INVITED.id)).toBe('daily');
		expect(r.cards().some((c) => isConfirmCard(c))).toBe(false);
		expect(r.frames.some((f) => f.event === 'records.changed' || f.event === 'settings.currency')).toBe(false);
		const done = r.last();
		expect(done?.meta).toBeUndefined();
		expect(done?.text.split('\n\n')).toEqual([
			'You’re set up. One summary a day, and nothing more unless you ask. Change it any time in You.',
			'Ask me anything about the household’s money, in your own words. Portfolio shows every holding, the household’s or just yours. And your quiet hours are yours: say “no pings after 9 pm”.',
			`Adding and changing records is for an admin. ${OWNER.name} is the household’s admin.`
		]);
		const chips = suggestionsFor(r.timeline.messages, { admin: false, paused: false });
		expect(chips.map((s) => [s.label, s.lead ?? false])).toEqual([
			['Portfolio', true],
			['Quiet hours', false],
			['Help', false]
		]);
	});

	it('MA-35 AC7: an answer not saved stays ringed, with one line saying nothing changed', async () => {
		const r = rig({ kind: 'invited', save: 'fail' }, INVITED.id);
		r.clock.run();
		await r.tap('flow.daily');
		r.clock.run();
		const q = r.open();
		expect(q?.body.ring).toBe('daily');
		expect(q?.body.note).toBe('A daily summary was not saved: MyPaisa did not answer. Nothing changed. Tap it again.');
		expect(r.h.toldHow(INVITED.id)).toBeUndefined();
		await r.say('weekly, please');
		r.clock.run();
		expect(r.h.toldHow(INVITED.id)).toBe('weekly');
	});

	it('MA-35 AC7: a word it cannot use asks again; a tap on a card it did not ask does nothing', async () => {
		const r = rig({ kind: 'invited' }, INVITED.id);
		r.clock.run();
		await r.say('hmm');
		r.clock.run();
		expect(r.open()?.body.note).toBe('Tap one, or say it in a few words, like “a daily summary”.');
		await r.fake.tap('setup.told.99', 'flow.daily');
		r.clock.run();
		expect(r.h.toldHow(INVITED.id)).toBeUndefined();
	});
});

describe('MA-35 AC1: the setup’s edges', () => {
	it('MA-35 AC1: Send a file and Type it are the door’s own; a holding it cannot read asks again', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.say('£');
		r.clock.run();
		expect(r.folds()).toEqual(['Base currency: Pounds (GBP)']);
		const hold = r.open()?.id ?? '';
		await r.tap('flow.file', hold);
		await r.tap('flow.type', hold);
		r.clock.run();
		expect(r.open()?.id).toBe(hold);
		for (const words of ['Balanced in my ISA', 'Something in my ISA, £500']) {
			await r.say(words);
			r.clock.run();
			expect(r.open()?.body.note).toMatch(/^I couldn’t tell the holding/);
		}
		// the folded currency, tapped while step 2 waits in the same turn, asks the currency again
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		expect(r.open()?.body.over).toBe('Setup · 1 of 3');
	});

	it('MA-35 AC1: a holding typed on a household that has records says what net worth was', async () => {
		const clock = manual();
		const h = new StubHousehold();
		const fake = new FakeTransport(clock, 1, 1, h, undefined, undefined, { setup: { kind: 'owner' } });
		let timeline: Timeline = emptyTimeline();
		fake.connect((f) => (timeline = applyFrame(timeline, f, () => clock.now())));
		clock.run();
		const q = timeline.messages.flatMap((m) => m.cards ?? []).at(-1)?.id ?? '';
		await fake.tap(q, 'flow.GBP');
		clock.run();
		await fake.send({ id: 'm', text: 'Balanced in my Monzo ISA, £100' });
		clock.run();
		const confirm = timeline.messages.flatMap((m) => m.cards ?? []).find((c): c is ConfirmCard => isConfirmCard(c));
		expect(confirm?.body.rows.at(-1)?.value).toMatch(/^£[\d,]+ → £[\d,]+$/);
		const before = h.assets.length;
		await fake.tap(confirm?.id ?? '', 'cancel');
		clock.run();
		// R1-f8: Cancel then Confirm saves nothing: the card is closed once Cancel is tapped
		await fake.tap(confirm?.id ?? '', 'confirm');
		clock.run();
		expect(h.assets).toHaveLength(before);
		expect(h.lastChange).toBeUndefined();
		const after = timeline.messages.flatMap((m) => m.cards ?? []).find((c): c is ConfirmCard => isConfirmCard(c));
		expect(after?.body.state).toBe('cancelled');
	});

	it('MA-35 AC1: after the setup ends, its words are left to the rest of the chat', async () => {
		const r = rig({ kind: 'invited' }, INVITED.id);
		r.clock.run();
		await r.tap('flow.ask');
		r.clock.run();
		await r.say('daily');
		r.clock.run();
		expect(r.h.toldHow(INVITED.id)).toBe('ask');
		expect(r.last()?.text).not.toMatch(/^You’re set up/);
	});
});

describe('MA-35 AC1: a folded line can be tapped to change it (review round 1)', () => {
	it('MA-35 AC7: an invited member’s one line, tapped after her setup ends, asks again and saves her new answer', async () => {
		const r = rig({ kind: 'invited' }, INVITED.id);
		r.clock.run();
		await r.tap('flow.ask');
		r.clock.run();
		expect(r.h.toldHow(INVITED.id)).toBe('ask');
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		const q = r.open();
		expect(q?.body.over).toBe('Setup · one question');
		expect(q?.body.title).toBe('How often should MyPaisa tell you things?');
		await r.say('daily');
		r.clock.run();
		expect(r.h.toldHow(INVITED.id)).toBe('daily');
		expect(r.folds()).toEqual(['How often: A daily summary']);
		expect(r.last()?.text).toMatch(/^You’re set up\. One summary a day, and nothing more unless you ask\./);
		expect(r.open()).toBeUndefined();
	});

	it('MA-35 AC1: after a typed holding, the folded currency asks again though the last question waits in another turn', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		await r.fake.tap(r.cards().find((c) => isConfirmCard(c))?.id ?? '', 'confirm');
		r.clock.run();
		expect(r.open()?.body.over).toBe('Setup · 3 of 3');
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		// the currency is asked again, and the last question leaves its turn until the currency is saved
		const open = r.cards().filter((c) => c.type === 'question' && (c as QuestionCard).body.state === 'open');
		expect(open.map((c) => (c as QuestionCard).body.over)).toEqual(['Setup · 1 of 3']);
		await r.tap('flow.EUR');
		r.clock.run();
		expect(r.frames.filter((f) => f.event === 'settings.currency').map((f) => f.data)).toEqual([
			{ currency: 'GBP' },
			{ currency: 'EUR' }
		]);
		expect(r.open()?.body.over).toBe('Setup · 3 of 3');
		await r.tap('flow.all');
		r.clock.run();
		expect(r.last()?.text).toMatch(/^You’re set up\. Totals are in euros\. Balanced is your first record/);
	});

	it('MA-35 AC1: the owner’s lines change only until the setup ends, and none while an answer saves', async () => {
		const r = rig({ kind: 'owner', save: 'slow' });
		r.clock.run();
		await r.tap('flow.GBP');
		// saving: a tap on the line changes nothing
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		expect(r.open()?.body.over).toBe('Setup · 2 of 3');
		await r.tap('flow.later');
		r.clock.run();
		await r.tap('flow.alerts');
		r.clock.run();
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		expect(r.open()).toBeUndefined();
	});
});

describe('MA-35 AC1: the setup’s words, read with care (review round 1)', () => {
	it('MA-35 AC2: /add typed during the setup points to step 2 and starts nothing; /update goes to the rest of the chat (R2-f6)', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		const asked = r.open()?.id;
		await r.say('/add');
		r.clock.run();
		// not Add anything: its next words would have gone to the setup's question
		expect(r.timeline.messages.some((m) => m.role === 'agent' && m.text === ADD_ANYTHING_REPLY)).toBe(false);
		expect(r.last()?.text).toMatch(/^Adding what you hold is step 2 of the setup/);
		expect(r.open()?.id).toBe(asked);
		expect(r.open()?.body.note).toBeUndefined();
		expect(r.folds()).toEqual([]);
		await r.tap('flow.GBP');
		r.clock.run();
		// at step 2, /add points to the question waiting there
		await r.say('/add');
		r.clock.run();
		expect(r.open()?.body.over).toBe('Setup · 2 of 3');
		expect(r.open()?.body.note).toMatch(/^Add it here, at step 2: type it, like “/);
		expect(r.timeline.messages.some((m) => m.role === 'agent' && m.text === ADD_ANYTHING_REPLY)).toBe(false);
		// and what is typed next is read as the holding, as step 2 asks
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		expect(r.cards().some((c) => isConfirmCard(c) && c.body.state === 'open')).toBe(true);
		const hold = rig({ kind: 'owner' });
		hold.clock.run();
		await hold.tap('flow.GBP');
		hold.clock.run();
		const holdId = hold.open()?.id;
		await hold.say('/update');
		hold.clock.run();
		// not read as a holding: step 2 is not asked again with a line
		expect(hold.cards().find((c) => c.id === holdId && (c as QuestionCard).body.note !== undefined)).toBeUndefined();
		expect(hold.folds()).toEqual(['Base currency: Pounds (GBP)']);
		// after the setup, /add is Add anything again
		const done = rig({ kind: 'owner' });
		done.clock.run();
		await done.tap('flow.GBP');
		done.clock.run();
		await done.tap('flow.later');
		done.clock.run();
		await done.tap('flow.all');
		done.clock.run();
		await done.say('/add');
		done.clock.run();
		expect(done.timeline.messages.some((m) => m.role === 'agent' && m.text === ADD_ANYTHING_REPLY)).toBe(true);
		// an invited member's /add is not the setup's to answer
		const m = rig({ kind: 'invited' }, INVITED.id);
		m.clock.run();
		await m.say('/add');
		m.clock.run();
		expect(m.last()?.text).not.toMatch(/step 2/);
	});

	it('MA-35 AC1: loose words are asked again: a small number, not every day, weekdays only', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.say('not pounds');
		r.clock.run();
		expect(r.open()?.body.note).toBe('Tap one, or type pounds, rupees, euros or dollars.');
		await r.say('pounds');
		r.clock.run();
		await r.tap('flow.later');
		r.clock.run();
		await r.say('a small number please');
		r.clock.run();
		expect(r.open()?.body.note).toBe('Tap one, or say it in a few words, like “a daily summary”.');
		expect(r.h.toldHow(OWNER.id)).toBeUndefined();
		await r.say('Alerts, check-ins and the Monday digest');
		r.clock.run();
		expect(r.h.toldHow(OWNER.id)).toBe('all');

		const m = rig({ kind: 'invited' }, INVITED.id);
		m.clock.run();
		for (const words of ['not every day', 'weekdays only', 'no pings']) {
			await m.say(words);
			m.clock.run();
			expect(m.open()?.body.note).toBe('Tap one, or say it in a few words, like “a daily summary”.');
			expect(m.h.toldHow(INVITED.id)).toBeUndefined();
		}
		await m.say('once a day');
		m.clock.run();
		expect(m.h.toldHow(INVITED.id)).toBe('daily');
	});

	it('MA-35 AC1: a holding keeps the currency it was typed in; another than the holding’s is asked again', async () => {
		const ppfas = assetOf('ppfas');
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		// pounds typed for a rupee holding
		await r.say('Parag Parikh Flexi Cap, £5,000');
		r.clock.run();
		expect(r.open()?.body.note).toMatch(
			/^Parag Parikh Flexi Cap is held in rupees, and you typed pounds\. Type its value in rupees, like “Parag Parikh Flexi Cap.*, ₹[\d,]+”, or send a file\.$/
		);
		expect(r.cards().some((c) => isConfirmCard(c))).toBe(false);
		// rupees typed for a pound holding
		await r.say('Balanced, ₹5,000');
		r.clock.run();
		expect(r.open()?.body.note).toMatch(/^Balanced is held in pounds, and you typed rupees\./);
		// rupees for the rupee holding: the card says rupees
		await r.say('Parag Parikh, ₹5,000');
		r.clock.run();
		const card = r.cards().find((c): c is ConfirmCard => isConfirmCard(c));
		expect(card?.body.title).toBe(ppfas.name);
		expect(card?.body.rows.find((x) => x.label === 'Value')?.value).toBe('₹5,000, from your message');
		expect(card?.body.rows.find((x) => x.label === 'Where')?.value).toBe('India · rupees');
		expect(card?.body.rows.find((x) => x.label === 'Net worth')?.value).toMatch(/^nothing yet → £\d+$/);
	});

	it('MA-35 AC1: the example is the stub’s own record, not words written here', () => {
		const figures = figuresWith((set) => {
			const a = set.assets.find((x) => x.id === 'balanced');
			if (a) {
				a.value = 31_000;
				a.account = 'ISA · Starling';
			}
		});
		const r = rig({ kind: 'owner' }, undefined, { figures });
		r.clock.run();
		void r.tap('flow.GBP');
		r.clock.run();
		expect(r.open()?.body.text).toBe(
			'Send a factsheet or a screenshot of your valuations, or type it, such as “Balanced in my Starling ISA, £31,000”. Each holding gets its own card to confirm.'
		);
	});
});

describe('MA-35 AC1: the holding’s card, and who the setup is for (review round 1)', () => {
	it('MA-35 AC1: Confirm tapped twice saves once; Cancel then Confirm saves nothing', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		const id = r.cards().find((c) => isConfirmCard(c))?.id ?? '';
		await r.fake.tap(id, 'confirm');
		await r.fake.tap(id, 'confirm');
		r.clock.run();
		expect(r.frames.filter((f) => f.event === 'records.changed')).toHaveLength(1);
		expect(r.h.assets.map((a) => a.id)).toEqual(['balanced']);

		const c = rig({ kind: 'owner' });
		c.clock.run();
		await c.tap('flow.GBP');
		c.clock.run();
		await c.say('Balanced in my Monzo ISA, £22,925');
		c.clock.run();
		const card = c.cards().find((x) => isConfirmCard(x))?.id ?? '';
		await c.fake.tap(card, 'cancel');
		await c.fake.tap(card, 'confirm');
		c.clock.run();
		expect(c.h.assets).toEqual([]);
		expect(c.frames.some((f) => f.event === 'records.changed')).toBe(false);
	});

	it('MA-35 AC1: the owner’s setup opens only as the household’s owner; a member is never told she owns it', () => {
		expect(setupMember('owner', DEFAULT_MEMBERS)).toBe(OWNER.id);
		expect(setupMember('invited', DEFAULT_MEMBERS, OWNER.id)).toBe(INVITED.id);
		const second = nonAdmins()[1];
		if (second) expect(setupMember('invited', DEFAULT_MEMBERS, second.id)).toBe(second.id);
		const r = rig({ kind: 'owner' }, INVITED.id);
		r.clock.run();
		expect(r.timeline.messages).toEqual([]);
		expect(r.arrived).toBe(1);
	});

	it('MA-35 AC7: the invited member is picked from the household in use', () => {
		const figures = figuresWith((set) => {
			set.members = [...set.members].reverse();
		});
		const h = new StubHousehold({ figures });
		const first = h.members.find((m) => !m.admin);
		expect(setupMember('invited', h.members)).toBe(first?.id);
	});

	it('MA-35 AC1: a member who is not an admin cannot Confirm the setup’s holding', async () => {
		const figures = figuresWith((set) => {
			const owner = set.members.find((m) => m.id === OWNER.id);
			if (owner) owner.admin = false;
		});
		const r = rig({ kind: 'owner' }, OWNER.id, { figures });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		await r.fake.tap(r.cards().find((c) => isConfirmCard(c))?.id ?? '', 'confirm');
		r.clock.run();
		expect(r.h.assets).toEqual([]);
		expect(r.frames.some((f) => f.event === 'records.changed')).toBe(false);
		expect(r.timeline.messages.some((m) => m.text === 'Adding a record is for an admin, so nothing was saved.')).toBe(
			true
		);
	});
});

describe('MA-35 AC1: the setup as the board draws it (review round 1)', () => {
	it('MA-35 AC1: an answer saving: no chips, the composer says so, and its line says it is saving', async () => {
		const r = rig({ kind: 'owner', save: 'slow' });
		r.clock.run();
		await r.tap('flow.GBP');
		expect(waitingFor(r.timeline.messages)).toBe(SAVING);
		const fold = r.cards().find((c) => c.id === 'setup.fold') as QuestionCard;
		expect(fold.fallback).toBe('Base currency: Pounds (GBP). Saving your answer…');
		expect(foldLabel(fold.body.fold ?? { rows: [] })).toBe('Base currency: Pounds (GBP). Saving your answer…');
		r.clock.run();
		expect(waitingFor(r.timeline.messages)).toBe('Or type what you hold');
		const saved = r.cards().find((c) => c.id === 'setup.fold') as QuestionCard;
		expect(foldLabel(saved.body.fold ?? { rows: [] })).toBe('Base currency: Pounds (GBP). Change');
	});

	it('MA-35 AC1: beside the holding’s open Confirm the chips step aside: “Or say what to change”', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		expect(waitingFor(r.timeline.messages)).toBe('Or say what to change');
		await r.fake.tap(r.cards().find((c) => isConfirmCard(c))?.id ?? '', 'confirm');
		r.clock.run();
		expect(waitingFor(r.timeline.messages)).toBe('Or say how often');
	});

	it('MA-35 AC1: the welcome and “You’re set up.” open in bold; an invited member’s Portfolio chip trends up', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		expect(r.timeline.messages[0]?.lead).toBe('Welcome to MyPaisa.');
		await r.tap('flow.GBP');
		r.clock.run();
		await r.tap('flow.later');
		r.clock.run();
		await r.tap('flow.all');
		r.clock.run();
		expect(r.last()?.lead).toBe('You’re set up.');
		const m = rig({ kind: 'invited' }, INVITED.id);
		m.clock.run();
		expect(m.timeline.messages[0]?.lead).toBe(`Welcome to MyPaisa, ${INVITED.name}.`);
		await m.tap('flow.daily');
		m.clock.run();
		expect(m.last()?.lead).toBe('You’re set up.');
		expect(m.last()?.follow?.[0]).toMatchObject({ label: 'Portfolio', icon: 'trending' });
	});

	it('MA-35 AC1: the audit line takes its day and its time from the household’s clock, in London', async () => {
		// a week after the figure set's day, at 21:10 in London: the household's day, the real time
		const r = rig({ kind: 'owner' }, undefined, { at: '2026-12-09T21:10:00Z' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.tap('flow.later');
		r.clock.run();
		await r.tap('flow.all');
		r.clock.run();
		expect(r.last()?.meta).toBe(`Audit · Household made · ${OWNER.name}, owner · Wed 2 Dec 21:10`);
		expect(new HouseholdClock('2026-12-02', new Date('2026-12-09T21:10:00Z')).shift).toBe(-7);
	});
});

describe('MA-35 AC1: the setup after review round 2', () => {
	it('MA-35 AC1: after Cancel on a typed holding, the line it drew says Later and a tap on it reopens step 2 (R2-f3)', async () => {
		for (const who of ['cancel', 'member confirm'] as const) {
			const r =
				who === 'cancel'
					? rig({ kind: 'owner' })
					: rig({ kind: 'owner' }, undefined, { figures: figuresWith(() => undefined) });
			r.clock.run();
			await r.tap('flow.GBP');
			r.clock.run();
			await r.say('Balanced in my Monzo ISA, £22,925');
			r.clock.run();
			await r.fake.tap(r.cards().find((c) => isConfirmCard(c))?.id ?? '', 'cancel');
			r.clock.run();
			const setup = r.cards().find((c) => c.id === 'setup.fold') as QuestionCard;
			expect(setup.body.fold?.rows.map((x) => `${x.label}: ${x.value}`)).toEqual([
				'Base currency: Pounds (GBP)',
				'What you hold: Later'
			]);
			expect(r.open()?.body.over).toBe('Setup · 3 of 3');
			await r.fake.tap('setup.fold', 'flow.reopen');
			r.clock.run();
			// the line drawn last on that card is What you hold, and that is what is asked again
			const open = r.cards().filter((c) => c.type === 'question' && (c as QuestionCard).body.state === 'open');
			expect(open.map((c) => (c as QuestionCard).body.over)).toEqual(['Setup · 2 of 3']);
		}
	});

	it('MA-35 AC1: Edit then a tap on the currency line before step 2 comes back leaves one open question (R2-f4)', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		await r.fake.tap(r.cards().find((c) => isConfirmCard(c))?.id ?? '', 'edit');
		// before Edit's step 2 is asked again, the currency line is tapped
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		const open = () => r.cards().filter((c) => c.type === 'question' && (c as QuestionCard).body.state === 'open');
		expect(open().map((c) => (c as QuestionCard).body.over)).toEqual(['Setup · 1 of 3']);
		await r.tap('flow.EUR');
		r.clock.run();
		// step 2 follows once the currency is saved, one question at a time
		expect(open().map((c) => (c as QuestionCard).body.over)).toEqual(['Setup · 2 of 3']);
	});

	it('MA-35 AC7: her line reopened after her setup ends: words it cannot read go to the rest of the chat, and it closes (R2-f5)', async () => {
		const r = rig({ kind: 'invited' }, INVITED.id);
		r.clock.run();
		await r.tap('flow.ask');
		r.clock.run();
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		expect(r.open()?.body.over).toBe('Setup · one question');
		await r.say('Portfolio');
		r.clock.run();
		// the Portfolio card answers, the question has closed, and her answer stands as it was
		expect(r.cards().some((c) => c.type === 'portfolio')).toBe(true);
		expect(r.open()).toBeUndefined();
		expect(r.folds()).toEqual(['How often: Only when I ask']);
		expect(r.h.toldHow(INVITED.id)).toBe('ask');
		// reopened again, a readable answer is still saved
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		await r.say('no pings after 9 pm');
		r.clock.run();
		// her words go on to quiet hours; the setup's question is not left open to swallow them
		const setupOpen = r
			.cards()
			.filter((c): c is QuestionCard => c.type === 'question' && (c as QuestionCard).body.state === 'open')
			.filter((c) => c.id.startsWith('setup.'));
		expect(setupOpen).toEqual([]);
		const line = r.cards().find((c) => c.id === 'setup.fold') as QuestionCard;
		expect(line.body.fold?.rows).toEqual([{ label: 'How often', value: 'Only when I ask' }]);
		await r.fake.tap('setup.fold', 'flow.reopen');
		r.clock.run();
		await r.say('weekly');
		r.clock.run();
		expect(r.h.toldHow(INVITED.id)).toBe('weekly');
	});

	it('MA-35 AC1: with Euros chosen, the holding card’s net worth is in euros, at the day’s rate (R2-f7)', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.EUR');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		const confirm = r.cards().find((c): c is ConfirmCard => isConfirmCard(c));
		const euros = Math.round(inCurrency(22925, 'GBP', 'EUR', r.h.rates));
		expect(confirm?.body.rows.at(-1)).toEqual({
			label: 'Net worth',
			value: `nothing yet → ${formatMoney(String(euros), 'EUR', { whole: true })}`
		});
		expect(confirm?.body.rows.at(-1)?.value).toMatch(/→ €/);
	});

	it('MA-35 AC1: an amount typed beside the open holding card changes its value there (R2-f8)', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		const card = () => r.cards().find((c): c is ConfirmCard => isConfirmCard(c));
		expect(card()?.body.placeholder).toBe('Or say what to change');
		await r.say('make it £20,000');
		r.clock.run();
		expect(card()?.body.rows.find((x) => x.label === 'Value')?.value).toBe('£20,000, from your message');
		expect(card()?.body.rows.at(-1)?.value).toBe('nothing yet → £20,000');
		expect(r.last()?.text).toMatch(/^Changed on its card: the value is now £20,000\./);
		// in another currency: said, and nothing changes
		await r.say('₹5,00,000');
		r.clock.run();
		expect(card()?.body.rows.find((x) => x.label === 'Value')?.value).toBe('£20,000, from your message');
		expect(r.last()?.text).toMatch(/Nothing changed\.$/);
		await r.fake.tap(card()?.id ?? '', 'confirm');
		r.clock.run();
		expect(r.h.assets.find((a) => a.id === 'balanced')?.value).toBe(20000);
	});

	it('MA-35 AC1: a bare number or “pounds” and “rupees” in words is read in the holding’s currency (R2-f9)', async () => {
		for (const [typed, value] of [
			['Balanced in my Monzo ISA 22925', '£22,925'],
			['Balanced in my Monzo ISA, 22,925 pounds', '£22,925'],
			['Balanced, 22925.50', '£22,925.50']
		] as const) {
			const r = rig({ kind: 'owner' });
			r.clock.run();
			await r.tap('flow.GBP');
			r.clock.run();
			await r.say(typed);
			r.clock.run();
			const confirm = r.cards().find((c): c is ConfirmCard => isConfirmCard(c));
			expect(confirm?.body.rows.find((x) => x.label === 'Value')?.value).toBe(`${value}, from your message`);
		}
		// rupees in words, for a pound holding: asked again in pounds, as a ₹ figure is
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced, 500000 rupees');
		r.clock.run();
		expect(r.open()?.body.note).toMatch(/is held in pounds, and you typed rupees/);
		// a number in a name is not its value: NASDAQ 100 with its figure later
		const n = rig({ kind: 'owner' });
		n.clock.run();
		await n.tap('flow.GBP');
		n.clock.run();
		await n.say('NASDAQ 100 ETF 5000');
		n.clock.run();
		const nasdaq = n.cards().find((c): c is ConfirmCard => isConfirmCard(c));
		expect(nasdaq?.body.rows.find((x) => x.label === 'Value')?.value).toMatch(/5,000, from your message$/);
	});

	it('MA-35 AC1: lines that cannot reopen are drawn fixed: the holding’s, and the owner’s once the setup ends (R2-f10)', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		await r.say('Balanced in my Monzo ISA, £22,925');
		r.clock.run();
		const fixed = () =>
			r
				.cards()
				.filter((c): c is QuestionCard => c.type === 'question' && (c as QuestionCard).body.state === 'folded')
				.map((c) => [c.id, c.body.fold?.fixed === true]);
		// the holding's line is its card's; the setup's own line still changes
		expect(fixed()).toEqual([
			['setup.fold', false],
			['m1.fold', true]
		]);
		await r.fake.tap(r.cards().find((c) => isConfirmCard(c))?.id ?? '', 'confirm');
		r.clock.run();
		await r.tap('flow.all');
		r.clock.run();
		expect(fixed().every(([, f]) => f)).toBe(true);
		const label = r.cards().find((c) => c.id === 'setup.fold') as QuestionCard;
		expect(foldLabel(label.body.fold ?? { rows: [] })).toBe('Base currency: Pounds (GBP).');
		// an invited member's line still changes after her setup ends
		const m = rig({ kind: 'invited' }, INVITED.id);
		m.clock.run();
		await m.tap('flow.ask');
		m.clock.run();
		const hers = m.cards().find((c) => c.id === 'setup.fold') as QuestionCard;
		expect(hers.body.fold?.fixed).toBeUndefined();
		expect(foldLabel(hers.body.fold ?? { rows: [] })).toBe('How often: Only when I ask. Change');
	});

	it('MA-35 AC1: a question’s spoken summary names every answer, Send a file and Type it too (R2-f51)', async () => {
		const r = rig({ kind: 'owner' });
		r.clock.run();
		await r.tap('flow.GBP');
		r.clock.run();
		expect(r.open()?.fallback).toBe('Setup · 2 of 3: What do you hold? Send a file, Type it, Later.');
	});
});
