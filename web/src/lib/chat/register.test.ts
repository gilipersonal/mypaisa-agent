import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { DraftBody, DraftCard } from '#lib/cards/draft.ts';
import type { KindBody } from '#lib/cards/kind-approval.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { MEMBERS, V5, adminOf, assetOf, expectAt, nonAdmins } from '#lib/stub/oracle.ts';
import { FakeTransport, PREVIEW_REPLY, type Clock } from './fake.ts';
import { ADD_ANYTHING_REPLY, DRAFT_TTL_MS, KIND_INTRO, NOTHING_SAVED, RegisterScript } from './register.ts';
import FileCase from '#lib/components/chat/FileCase.svelte';
import { applyFrame, emptyTimeline, type ChatMessage, type Timeline } from './timeline.ts';
import type { CardAction } from './transport.ts';

/** The set's admin, signed in by default, and its first member who is not: Joint is the two of them, the owners of the
 * household's shared home (held so in the first test). */
const A = adminOf();
const [B = A] = nonAdmins();
/** Today and tomorrow as the cards write them, the rates' and the prices' days, and the records counted at the start. */
const TODAY = dayLabel(SCENES.clock.today);
const TOMORROW = dayLabel(new Date(Date.parse(SCENES.clock.today) + 86_400_000).toISOString().slice(0, 10));
const RATE_DAY = dayLabel(SCENES.clock.rate_day);
const PRICE_DAY = dayLabel(SCENES.clock.prices_as_of);
const START = V5.assets.filter((a) => a.stale !== true).length;
/** An amount in pounds as a card writes it, whole. */
const pounds = (n: number) => formatMoney(String(n), 'GBP', { whole: true });
/** A rupee figure of the set in pounds at the scenes' rate, rounded once. */
const inPounds = (inr: number) => pounds(Math.round(inr / SCENES.clock.gbp_inr));
/** When the SIP's check-in asks next: the scenes' own check-in for the fund. */
const NEXT_SIP = dayLabel(SCENES.check_ins.find((c) => c.record === 'ppfas')?.when ?? '');

/** A clock that moves only when told: `flush` lets the short waits pass (a read, a step of the checks), never a day. */
function clock(start = `${SCENES.clock.today}T09:40:00Z`): Clock & { flush(): void; advance(ms: number): void } {
	let now = Date.parse(start);
	let jobs: { at: number; fn: () => void; live: boolean }[] = [];
	const runDue = (until: number, move: boolean) => {
		for (;;) {
			const due = jobs.filter((j) => j.live && j.at <= until).sort((a, b) => a.at - b.at)[0];
			if (!due) break;
			due.live = false;
			now = Math.max(now, due.at);
			due.fn();
		}
		jobs = jobs.filter((j) => j.live);
		if (move) now = Math.max(now, until);
	};
	return {
		now: () => new Date(now),
		later(fn, ms) {
			const job = { at: now + ms, fn, live: true };
			jobs.push(job);
			return () => (job.live = false);
		},
		flush() {
			runDue(now + 60_000, false);
		},
		advance(ms) {
			runDue(now + ms, true);
		}
	};
}

function rig(me?: string) {
	const household = new StubHousehold(me ? { me } : {});
	const c = clock();
	const fake = new FakeTransport(c, 1, 1, household);
	let timeline: Timeline = emptyTimeline();
	const events: string[] = [];
	fake.connect((f) => {
		events.push(f.event);
		timeline = applyFrame(timeline, f, () => c.now());
	});
	let n = 0;
	return {
		household,
		clock: c,
		events,
		get timeline() {
			return timeline;
		},
		async say(text: string, flush = true) {
			n += 1;
			await fake.send({ id: `m${String(n)}`, text });
			if (flush) c.flush();
			return `m${String(n)}`;
		},
		async chip(turn: string, chip: string) {
			await fake.choose(turn, chip);
			c.flush();
		},
		async tap(cardId: string, action: CardAction) {
			await fake.tap(cardId, action);
			c.flush();
		}
	};
}

type Rig = ReturnType<typeof rig>;
const agent = (t: Timeline) => t.messages.filter((m) => m.role === 'agent');
const cardIn = (m: ChatMessage | undefined) => m?.cards?.[0];
const draftOf = (r: Rig, turn: string) => cardIn(agent(r.timeline).find((m) => m.id === turn)) as DraftCard;
const draft = (r: Rig, turn: string): DraftBody => draftOf(r, turn).body;
const kind = (r: Rig, turn: string) => cardIn(agent(r.timeline).find((m) => m.id === turn))?.body as KindBody;
const line = (b: DraftBody, key: string) => b.lines.find((l) => l.key === key);
const values = (b: DraftBody) => Object.fromEntries(b.lines.map((l) => [l.key, `${l.value} [${l.mark}]`]));

const MONZO = '£5,000 in Monzo savings';
const PUNE =
	'Our flat in Pune, half each. Valued at 1.1 crore in January, bought July 2015 for 65 lakh, rented at 18k a month.';
const SBI = 'SBI FD, 5 lakh at 7.1% for 3 years from 10 March';
const FUND = `${B.name}’s Parag Parikh Flexi Cap, direct growth: 6,437.512 units in their CAMS folio, with a SIP of 10k on the 10th`;
const BONDS = `${B.name} has NS&I Premium Bonds. Add them for them`;

describe('MA-197 AC1: the first reply is the draft, every line marked where it came from', () => {
	it('arrives as the kind’s lines while the engine reads, then fills in place (board: loading, the draft asks whose)', async () => {
		const r = rig();
		const turn = await r.say(MONZO, false);
		r.clock.advance(1);
		expect(draft(r, turn)).toMatchObject({ state: 'reading', lines: [], over: 'New savings' });
		expect(draftOf(r, turn).fallback).toBe('Reading it: instant access savings at Monzo, £5,000, as of today.');
		r.clock.flush();
		const b = draft(r, turn);
		expect(agent(r.timeline)).toHaveLength(1);
		expect(b.state).toBe('asking');
		expect(b.title).toBe('Instant access savings · Monzo');
		expect(values(b)).toEqual({
			balance: '£5,000 [said]',
			bank: 'Monzo [said]',
			asof: `today, ${TODAY} [worked]`,
			where: 'UK, in pounds [worked]',
			counts: 'liquid: you can take it out any time [worked]'
		});
		expect(draftOf(r, turn).fallback).toBe(
			`Not saved yet: instant access savings at Monzo, £5,000, as of today. Whose is it? ${MEMBERS.map((m) => m.name).join(', ')} or Joint.`
		);
	});

	it('names the technical lines: the kind, the tool, the words parsed, and the draft’s flow and hash', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		const tech = Object.fromEntries(draft(r, turn).tech.map((t) => [t.label, t.value]));
		expect(tech).toMatchObject({
			Kind: 'savings_account · v1',
			Tool: 'draft_record',
			'“£5,000”': '5000.00 GBP · parsed',
			'“Monzo”': 'institution monzo · parsed',
			'As of': `${SCENES.clock.today} · default: today`,
			Owner: 'not given yet'
		});
		expect(tech.Draft).toMatch(/^flow f-[0-9a-f]{4} · hash [0-9a-f]{4}…[0-9a-f]{4}$/);
	});
});

describe('MA-197 AC2: one question at a time, on its own line with chips, answers filling the card in place', () => {
	it('asks whose under the last line, with the composer’s prompt; an answer makes it ready, the same card', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		expect(draft(r, turn).question).toMatchObject({
			key: 'whose',
			after: 'counts',
			q: 'Whose is it?',
			chips: [...MEMBERS.map((m) => ({ id: m.id, label: m.name })), { id: 'joint', label: 'Joint' }],
			prompt: 'Or type whose',
			optional: false
		});
		await r.chip(turn, A.id);
		const b = draft(r, turn);
		expect(b.state).toBe('ready');
		expect(b.question).toBeUndefined();
		expect(line(b, 'whose')).toMatchObject({ value: `${A.name}, all of it`, mark: 'answer' });
		expect(b.hint).toBe('Nothing is saved until you tap Confirm. Confirm saves exactly these lines.');
		expect(agent(r.timeline)).toHaveLength(1);
	});

	it('Joint asks the shares next; Half each, or another split typed that must add up to 100%', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		// Joint is the two who share the household's home: the admin and the first member who is not.
		expect(assetOf('home').owners.map(([id]) => id)).toEqual([A.id, B.id]);
		await r.chip(turn, 'joint');
		expect(line(draft(r, turn), 'whose')).toMatchObject({ value: `Joint, ${A.name} and ${B.name}`, mark: 'answer' });
		expect(draft(r, turn).question).toMatchObject({ key: 'shares', after: 'whose', prompt: 'Or type the shares' });
		await r.chip(turn, 'split');
		expect(draft(r, turn).question).toMatchObject({ chips: [], prompt: 'Type the shares' });
		await r.say(`${A.name} 60, ${B.name} 30`);
		expect(draft(r, turn).question?.hint).toBe('Those add up to 90%. They must add up to 100%: type them again.');
		await r.say(`${B.name} 30, ${A.name} 70`);
		expect(line(draft(r, turn), 'whose')?.value).toBe(`${A.name} 70% · ${B.name} 30%`);
		expect(draft(r, turn).state).toBe('ready');

		const half = rig();
		const t2 = await half.say(MONZO);
		await half.chip(t2, 'joint');
		await half.chip(t2, 'half');
		expect(line(draft(half, t2), 'whose')?.value).toBe(`${A.name} and ${B.name}, half each`);
	});

	it('takes a typed answer when it reads as one, and leaves other words to the rest of the chat', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		await r.say('something else entirely');
		expect(agent(r.timeline).at(-1)?.text).toBe(PREVIEW_REPLY);
		await r.say('it is mine');
		expect(line(draft(r, turn), 'whose')?.value).toBe(`${A.name}, all of it`);
		const s = rig();
		const t2 = await s.say(MONZO);
		await s.say(`${B.name}’s`);
		expect(line(draft(s, t2), 'whose')?.value).toBe(`${B.name}, all of it`);
		await s.say('£5 extra'); // nothing is asked now
		expect(agent(s.timeline).at(-1)?.text).toBe(PREVIEW_REPLY);
	});

	it('ignores a chip the open question does not offer, or one on a turn it has no draft for', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		await r.chip(turn, 'half');
		await r.chip('nope', A.id);
		expect(draft(r, turn).state).toBe('asking');
	});

	it('asks a second question after the first, each in turn, and works out what follows (board: the SBI deposit)', async () => {
		const r = rig();
		const turn = await r.say(SBI);
		expect(draft(r, turn).question).toMatchObject({ key: 'whose', after: 'matures' });
		expect(values(draft(r, turn))).toMatchObject({
			principal: '₹5,00,000 [said]',
			rate: '7.1% a year [said]',
			opened: 'Tue 10 Mar 2026 [worked]',
			matures: 'Sat 10 Mar 2029 [worked]',
			interest: 'not given [needed]',
			worth: 'once the interest is known [worked]'
		});
		await r.chip(turn, A.id);
		expect(draft(r, turn).question).toMatchObject({
			key: 'interest',
			after: 'interest',
			prompt: 'Or type how the interest is paid'
		});
		expect(draft(r, turn).question?.chips.map((c) => c.label)).toEqual([
			'Added to it, every quarter',
			'Paid out, every quarter',
			'All at maturity'
		]);
		await r.chip(turn, 'added');
		expect(values(draft(r, turn))).toMatchObject({
			interest: 'added to it, every quarter [answer]',
			worth: '₹5,17,908 [worked]',
			gbp: `${inPounds(assetOf('sbi_fd').value)} [worked]`,
			maturity: '₹6,17,538 [worked]'
		});
		expect(
			draft(r, turn)
				.lines.map((l) => l.key)
				.slice(-3)
		).toEqual(['gbp', 'maturity', 'counts']);
	});

	it('reads how the interest is paid in words, and a paid-out deposit stays its principal', async () => {
		for (const [words, worth] of [
			['paid out monthly', '₹5,00,000'],
			['all at the end, at maturity', '₹5,17,908'],
			['compounded', '₹5,17,908']
		] as const) {
			const r = rig();
			const turn = await r.say(SBI);
			await r.say(A.name);
			await r.say(words);
			expect(line(draft(r, turn), 'worth')?.value).toBe(worth);
		}
	});
});

describe('MA-197 AC3: the foot turns to Confirm, and Confirm saves exactly the draft, in place', () => {
	it('writes the record into the household, tells every door, and edits the card to Saved (board: saved in place)', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		await r.tap(draftOf(r, turn).id, 'confirm'); // nothing to confirm yet
		expect(r.household.assets).toHaveLength(START);
		await r.chip(turn, A.id);
		const ready = draft(r, turn);
		await r.tap(draftOf(r, turn).id, 'confirm');
		const saved = draft(r, turn);
		expect(saved.state).toBe('saved');
		expect(saved.hash).toBe(ready.hash);
		// MA-40 (doffer): then the reply a confirmed change gets, which offers What changed
		expect(r.events.slice(-3)).toEqual(['card', 'records.changed', 'message']);
		expect(r.household.assets.at(-1)).toMatchObject({
			id: 'monzo_savings',
			value: 5000,
			ccy: 'GBP',
			owners: [[A.id, 100]],
			liquidity: 'liquid'
		});
		expect(values(saved)).toEqual({
			balance: '£5,000 [said]',
			bank: 'Monzo [said]',
			asof: `${TODAY} [said]`,
			where: 'UK, in pounds [said]',
			counts: 'liquid [said]',
			whose: `${A.name}, all of it [said]`
		});
		expect(saved.note).toBe(
			`Net worth ${pounds(expectAt('start').net_gbp)} → ${pounds(expectAt('after_first_record').net_gbp)}, on every open door.`
		);
		expect(saved.at).toBe(r.clock.now().toISOString());
		expect(draftOf(r, turn).fallback).toBe('Saved: instant access savings at Monzo, £5,000, as of today.');
		await r.tap(draftOf(r, turn).id, 'confirm');
		expect(r.events.filter((e) => e === 'records.changed')).toHaveLength(1);
	});

	it('saves the shares as answered', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		await r.chip(turn, 'joint');
		await r.say(`${A.name} 70`);
		expect(draft(r, turn).question?.key).toBe('shares');
		await r.say(`${A.name} 70, ${B.name} 30`);
		await r.tap(draftOf(r, turn).id, 'confirm');
		expect(r.household.assets.at(-1)?.owners).toEqual([
			[A.id, 70],
			[B.id, 30]
		]);
	});

	it('a record the household already holds is replaced, not counted twice, and its card names no new total', async () => {
		const r = rig();
		const turn = await r.say(PUNE);
		await r.tap(draftOf(r, turn).id, 'confirm');
		expect(r.household.assets).toHaveLength(START);
		expect(draft(r, turn).note).toBeUndefined();
	});
});

describe('MA-197 AC4: Edit, Cancel, a day of silence, and the error at Confirm', () => {
	it('Edit makes the lines that can change buttons, never a worked-out one; Done goes back (board: Edit tapped)', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		await r.chip(turn, A.id);
		const id = draftOf(r, turn).id;
		await r.tap(id, 'edit');
		const b = draft(r, turn);
		expect(b.state).toBe('editing');
		expect(b.lines.filter((l) => l.edit).map((l) => l.key)).toEqual(['balance', 'bank', 'whose']);
		await r.tap(id, 'draft.done');
		expect(draft(r, turn).state).toBe('ready');
	});

	it('a line reopened asks again with the old answer chosen, and nothing else changes (board: a line reopened)', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		await r.chip(turn, A.id);
		const id = draftOf(r, turn).id;
		await r.tap(id, 'edit');
		await r.tap(id, 'draft.line.whose');
		const b = draft(r, turn);
		expect(b.state).toBe('asking');
		expect(line(b, 'whose')).toBeUndefined();
		expect(b.question).toMatchObject({
			key: 'whose',
			again: true,
			chosen: A.id,
			hint: `It was ${A.name}, all of it. Pick again or type it below; nothing else changes.`
		});
		await r.chip(turn, B.id);
		expect(line(draft(r, turn), 'whose')?.value).toBe(`${B.name}, all of it`);
		expect(draft(r, turn).state).toBe('ready');
		await r.tap(id, 'draft.line.whose'); // only in Edit
		expect(draft(r, turn).state).toBe('ready');
	});

	it('edits the balance and the bank the message gave, typed under their own lines', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		await r.chip(turn, A.id);
		const id = draftOf(r, turn).id;
		await r.tap(id, 'edit');
		await r.tap(id, 'draft.line.balance');
		expect(draft(r, turn).question).toMatchObject({
			after: 'balance',
			hint: 'It was £5,000. Type it below; nothing else changes.',
			prompt: 'Type the balance'
		});
		await r.say('$6,000');
		expect(draft(r, turn).question?.hint).toBe('It is held in pounds: type the balance in pounds, like “£5,000”.');
		await r.say('£6,000');
		expect(line(draft(r, turn), 'balance')).toMatchObject({ value: '£6,000', mark: 'answer' });
		await r.tap(id, 'edit');
		await r.tap(id, 'draft.line.bank');
		await r.say('Barclays');
		expect(draft(r, turn).title).toBe('Instant access savings · Barclays');
		await r.tap(id, 'edit');
		await r.tap(id, 'draft.line.nothing');
		expect(draft(r, turn).state).toBe('editing');
		await r.tap(id, 'draft.done');
		await r.tap(id, 'confirm');
		expect(r.household.assets.at(-1)).toMatchObject({ id: 'savings_barclays', value: 6000 });
		expect(draft(r, turn).tech.find((t) => t.label === '“Monzo”')?.value).toBe('institution barclays · your answer');
	});

	it('Cancel in Edit leaves nothing saved too', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		await r.chip(turn, A.id);
		await r.tap(draftOf(r, turn).id, 'edit');
		await r.tap(draftOf(r, turn).id, 'cancel');
		expect(draft(r, turn).state).toBe('cancelled');
	});

	it('Cancel leaves the card with nothing saved (board: cancelled)', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		await r.tap(draftOf(r, turn).id, 'cancel');
		expect(draft(r, turn).state).toBe('cancelled');
		expect(draftOf(r, turn).fallback).toMatch(/^Cancelled, nothing was saved/);
		expect(r.household.assets).toHaveLength(START);
		await r.tap(draftOf(r, turn).id, 'edit');
		expect(draft(r, turn).state).toBe('cancelled');
	});

	it('a day with no answer clears the draft: two lines, nothing saved, Start again (board: the draft expired)', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		r.clock.advance(DRAFT_TTL_MS - 1000);
		expect(draft(r, turn).state).toBe('asking');
		r.clock.advance(1000);
		const b = draft(r, turn);
		expect(b.state).toBe('expired');
		expect(b.lines.map((l) => l.key)).toEqual(['balance', 'bank']);
		expect(b.note).toBe(
			'This draft waited a day with no answer, so it was cleared. Nothing was saved, and nothing else changed.'
		);
		expect(b.day).toBe(TOMORROW);
		await r.chip(turn, A.id);
		expect(draft(r, turn).state).toBe('expired');
		await r.tap(draftOf(r, turn).id, 'draft.again');
		const again = agent(r.timeline).at(-1);
		expect(again?.id).toBe(`${turn}.1`);
		expect(cardIn(again)?.body).toMatchObject({ state: 'asking' });
	});

	it('an answer restarts the day', async () => {
		const r = rig();
		const turn = await r.say(MONZO);
		r.clock.advance(DRAFT_TTL_MS / 2);
		await r.chip(turn, A.id);
		r.clock.advance(DRAFT_TTL_MS / 2 + 1000);
		expect(draft(r, turn).state).toBe('ready');
		r.clock.advance(DRAFT_TTL_MS);
		expect(draft(r, turn).state).toBe('expired');
	});
});

describe('MA-197 AC5: registering for another member, a looked-up value, and a SIP as a commitment', () => {
	it(`names the owner twice, the NAV looked up with its day, the worth worked out (board: ${B.name}’s fund)`, async () => {
		const r = rig();
		const turn = await r.say(FUND);
		const b = draft(r, turn);
		expect(b.over).toBe(`New mutual fund · for ${B.name}`);
		expect(b.state).toBe('ready');
		expect(values(b)).toEqual({
			whose: `${B.name}, all of it [said]`,
			folio: 'MF folio · CAMS [said]',
			units: '6,437.512 [said]',
			nav: '₹87.30 [looked]',
			worth: '₹5,61,995 [worked]',
			gbp: `${inPounds(assetOf('ppfas').value)} [worked]`,
			counts: 'India, in rupees; liquid [worked]',
			sip: '₹10,000 on the 10th, monthly [said]',
			nextsip: `${NEXT_SIP} [worked]`,
			stepup: 'not given [optional]'
		});
		expect(line(b, 'nav')?.note).toBe(`AMFI, ${PRICE_DAY}`);
		expect(line(b, 'worth')?.note).toBe('6,437.512 units × ₹87.30');
		expect(line(b, 'nextsip')?.note).toBe('a commitment: each buy is recorded when you say it went through');
		expect(b.hint).toBe(
			`Confirm saves it as ${B.name}’s, registered by you, ${A.name}. ${B.name} sees it in their view; only an admin can change it.`
		);
		expect(b.question).toMatchObject({ key: 'stepup', optional: true });
		expect(b.legend).toEqual(['looked']);
	});

	it('saves with its SIP and says when the SIP asks next (board: saved with its SIP)', async () => {
		const r = rig();
		const turn = await r.say(FUND);
		await r.chip(turn, 'none');
		expect(line(draft(r, turn), 'stepup')).toMatchObject({ value: 'no step-up', mark: 'answer' });
		await r.tap(draftOf(r, turn).id, 'confirm');
		const b = draft(r, turn);
		expect(values(b)).toEqual({
			whose: `${B.name}, all of it [said]`,
			folio: 'MF folio · CAMS [said]',
			units: '6,437.512 [said]',
			nav: `₹87.30, ${PRICE_DAY} [said]`,
			worth: '₹5,61,995 [said]',
			sip: '₹10,000 on the 10th, monthly, no step-up [said]',
			nextsip: `${NEXT_SIP} [said]`
		});
		expect(b.note).toBe(
			`${B.name}’s now, registered by you. On ${NEXT_SIP} the SIP asks whether it went through, and its buy is recorded at that day’s NAV.`
		);
		expect(r.household.assets.find((a) => a.id === 'ppfas')?.owners).toEqual([[B.id, 100]]);
	});

	it('takes a step-up by an amount or a percentage, typed after its chip', async () => {
		const r = rig();
		const turn = await r.say(FUND);
		await r.chip(turn, 'amount');
		expect(draft(r, turn).question).toMatchObject({ q: 'By how much each year?', prompt: 'Type the step-up' });
		expect(draft(r, turn).state).toBe('asking');
		await r.say('a bit');
		expect(draft(r, turn).question?.hint).toMatch(/^That didn’t read as an answer\./);
		await r.say('₹1,000');
		expect(line(draft(r, turn), 'stepup')?.value).toBe('steps up ₹1,000 a year');
		const p = rig();
		const t2 = await p.say(FUND);
		await p.chip(t2, 'pct');
		await p.say('10');
		expect(line(draft(p, t2), 'stepup')?.value).toBe('steps up 10% a year');
		const t = rig();
		const t3 = await t.say(FUND);
		await t.say('no step-up');
		expect(line(draft(t, t3), 'stepup')?.value).toBe('no step-up');
		await t.tap(draftOf(t, t3).id, 'edit');
		await t.tap(draftOf(t, t3).id, 'draft.line.stepup');
		await t.say('5%');
		expect(line(draft(t, t3), 'stepup')?.value).toBe('steps up 5% a year');
		await t.tap(draftOf(t, t3).id, 'confirm');
		expect(line(draft(t, t3), 'sip')?.value).toBe('₹10,000 on the 10th, monthly, steps up 5% a year');
	});

	it('marks the long property card’s one optional line, Skip for now leaves it, and a day typed fills it', async () => {
		const r = rig();
		const turn = await r.say(PUNE);
		const b = draft(r, turn);
		expect(b.state).toBe('ready');
		expect(values(b)).toMatchObject({
			owners: `${A.name} 50% · ${B.name} 50% [said]`,
			valued: '₹1,10,00,000, Jan 2026 [said]',
			bought: '₹65,00,000, Jul 2015 [said]',
			rent: '₹18,000 a month, shared [said]',
			gbp: `${inPounds(assetOf('pune').value)} [worked]`,
			counts: 'India, in rupees; locked [worked]',
			nextval: 'was due Jul 2026 [worked]',
			rentday: 'not given [optional]'
		});
		expect(line(b, 'gbp')?.note).toBe(`at ₹${SCENES.clock.gbp_inr.toFixed(2)} per £, ECB, ${RATE_DAY}`);
		expect(line(b, 'nextval')?.note).toBe(`six months on, so it asks you ${TODAY}`);
		expect(b.question).toMatchObject({ q: 'Which day of the month does the rent arrive?', optional: true });
		await r.chip(turn, 'skip');
		expect(draft(r, turn).question).toBeUndefined();
		expect(line(draft(r, turn), 'rentday')?.mark).toBe('optional');
		for (const [typed, said] of [
			['the 1st', 'the 1st of each month'],
			['2', 'the 2nd of each month'],
			['on the 23rd', 'the 23rd of each month'],
			['the 15th', 'the 15th of each month']
		] as const) {
			const s = rig();
			const t = await s.say(PUNE);
			await s.say(typed);
			expect(line(draft(s, t), 'rentday')).toMatchObject({ value: said, mark: 'answer' });
		}
		const bad = rig();
		await bad.say(PUNE);
		await bad.say('the 40th');
		expect(agent(bad.timeline).at(-1)?.text).toBe(PREVIEW_REPLY);
	});
});

describe('MA-197 AC6: a member’s own estimate, and a record held in dollars', () => {
	it('asks for past buys or an estimate, and keeps an estimate marked as the member’s (board: no history)', async () => {
		const r = rig();
		const turn = await r.say('My 120 Infosys shares in Zerodha');
		const b = draft(r, turn);
		expect(values(b)).toMatchObject({
			shares: '120 [said]',
			whose: `${A.name}, all of it [said]`,
			price: '₹1,480.50 [looked]',
			worth: '₹1,77,660 [worked]',
			gbp: `${inPounds(assetOf('infosys').value)} [worked]`,
			cost: 'no history yet [optional]'
		});
		expect(b.legend).toEqual(['looked', 'estimate']);
		await r.chip(turn, 'estimate');
		expect(draft(r, turn).question).toMatchObject({ q: 'What did they cost in all?', prompt: 'Type what they cost' });
		await r.say('₹1,20,000');
		expect(line(draft(r, turn), 'cost')).toMatchObject({ label: 'Cost', value: '₹1,20,000', mark: 'estimate' });
		expect(draft(r, turn).legend).toBeUndefined();
		await r.tap(draftOf(r, turn).id, 'confirm');
		expect(values(draft(r, turn))).toMatchObject({
			price: `₹1,480.50, ${PRICE_DAY} [said]`,
			cost: '₹1,20,000 [estimate]'
		});
	});

	it('takes past buys in the member’s words, or skips', async () => {
		const r = rig();
		const turn = await r.say('My 120 Infosys shares in Zerodha');
		await r.chip(turn, 'buys');
		await r.say('60 in Mar 2021 at ₹1,350');
		expect(line(draft(r, turn), 'cost')).toMatchObject({
			label: 'Past buys',
			value: '“60 in Mar 2021 at ₹1,350”',
			mark: 'answer'
		});
		const s = rig();
		const t = await s.say('My 120 Infosys shares in Zerodha');
		await s.say('about 1.2 lakh');
		expect(line(draft(s, t), 'cost')?.value).toBe('₹1,20,000');
		await s.chip(t, 'skip'); // nothing is asked any more
		const k = rig();
		const t2 = await k.say('My 120 Infosys shares in Zerodha');
		await k.chip(t2, 'skip');
		await k.tap(draftOf(k, t2).id, 'confirm');
		expect(draft(k, t2).lines.map((l) => l.key)).not.toContain('cost');
	});

	it('a dollar account asks its balance in dollars; the pounds line follows at the day’s rate (board: held in dollars)', async () => {
		const r = rig();
		const turn = await r.say('My dollar account at Wise');
		const b = draft(r, turn);
		expect(b.title).toBe('Dollar account · Wise');
		expect(values(b)).toMatchObject({
			held: 'US dollars [said]',
			whose: `${A.name}, all of it [said]`,
			where: 'UK [worked]',
			balance: 'not given [needed]',
			gbp: 'once the balance is given [worked]'
		});
		expect(line(b, 'gbp')?.note).toBe(`at $${String(SCENES.clock.usd_per_gbp)} per £, ECB, ${RATE_DAY}`);
		expect(b.question).toMatchObject({
			q: 'How much is in it, in dollars?',
			chips: [],
			prompt: 'Type the balance in dollars'
		});
		expect(draftOf(r, turn).fallback).toBe('Not saved yet: a dollar account at Wise. How much is in it, in dollars?');
		await r.say('£500');
		expect(draft(r, turn).question?.hint).toBe('It is held in dollars: type the balance in dollars, like “$2,600”.');
		await r.say('$2,600');
		expect(values(draft(r, turn))).toMatchObject({
			balance: '$2,600 [answer]',
			gbp: `${pounds(Math.round(2600 / SCENES.clock.usd_per_gbp))} [worked]`
		});
		await r.tap(draftOf(r, turn).id, 'confirm');
		expect(r.household.assets.at(-1)).toMatchObject({ id: 'wise_usd', ccy: 'USD', value: 2600 });
		const start = expectAt('start').net_gbp;
		// The dollars at the day's rate, added before the total is rounded once: within a pound of it.
		const note = /^Net worth (£[\d,]+) → £([\d,]+), on every open door\.$/.exec(draft(r, turn).note ?? '');
		expect(note?.[1]).toBe(pounds(start));
		const after = Number((note?.[2] ?? '').replaceAll(',', ''));
		expect(Math.abs(after - start - 2600 / SCENES.clock.usd_per_gbp)).toBeLessThan(1);
	});

	it('a euro account is the same card at the euro’s rate', async () => {
		const r = rig();
		const turn = await r.say('My euro account at Wise');
		expect(draft(r, turn).title).toBe('Euro account · Wise');
		await r.say('1,170');
		expect(values(draft(r, turn))).toMatchObject({ balance: '€1,170 [answer]', gbp: '£1,000 [worked]' });
	});
});

describe('MA-197 AC7: a new kind is approved on its card, its checks first, then the second check', () => {
	it('proposes the kind from the templates and runs its 24 checks in place (board: its checks running, passed)', async () => {
		const r = rig();
		const turn = await r.say(BONDS, false);
		r.clock.advance(601);
		const first = agent(r.timeline).at(-1);
		expect(first?.text).toBe(KIND_INTRO);
		expect(kind(r, turn)).toMatchObject({ state: 'open', title: 'NS&I Premium Bonds', checks: { state: 'running' } });
		r.clock.advance(450 * 3);
		expect(kind(r, turn).checks.groups.map((g) => g.run)).toEqual([8, 1, 0, 0]);
		await r.tap(`${turn}.kind`, 'kind.approve.passkey'); // not before all 24 pass
		expect(kind(r, turn).state).toBe('open');
		r.clock.flush();
		expect(kind(r, turn).checks).toMatchObject({ state: 'passed', fails: [] });
		expect(kind(r, turn).checks.at).toBeDefined();
		expect(cardIn(agent(r.timeline).at(-1))?.fallback).toBe('New kind, NS&I Premium Bonds: its checks passed.');
	});

	it('approved in place, says how it was checked, then drafts their bonds with the one question (board: approved)', async () => {
		const r = rig();
		const turn = await r.say(BONDS);
		await r.tap(`${turn}.kind`, 'kind.approve.passkey');
		expect(kind(r, turn)).toMatchObject({
			state: 'approved',
			title: 'NS&I Premium Bonds is a kind now',
			checked_with: 'your passkey, Face ID',
			note: `Now you can register ${B.name}’s bonds for them, with your Confirm.`
		});
		const bonds = `${turn}.bonds`;
		expect(draft(r, bonds)).toMatchObject({ over: `New Premium Bonds · for ${B.name}`, state: 'asking' });
		expect(draft(r, bonds).question).toMatchObject({
			q: `How much does ${B.name} hold?`,
			prompt: `Type how much ${B.name} holds`
		});
		await r.say('$1,300');
		expect(draft(r, bonds).question?.hint).toBe(
			'Premium Bonds are held in pounds only: type it in pounds, like “£2,000”.'
		);
		await r.say('£2,000');
		await r.tap(draftOf(r, bonds).id, 'confirm');
		expect(r.household.assets.at(-1)).toMatchObject({ id: 'premium_bonds', owners: [[B.id, 100]], value: 2000 });
		await r.tap(`${turn}.kind`, 'kind.reject'); // approved stays approved
		expect(kind(r, turn).state).toBe('approved');
		const next = await r.say(`Premium Bonds for ${B.name}`);
		expect(draft(r, next).title).toBe('NS&I Premium Bonds');
	});

	it('Apple again approves too, and Reject adds nothing', async () => {
		const r = rig();
		const turn = await r.say('Add NS&I Premium Bonds');
		await r.tap(`${turn}.kind`, 'kind.approve.apple');
		expect(kind(r, turn)).toMatchObject({ state: 'approved', checked_with: 'Apple, signed in again' });
		expect(kind(r, turn).note).toBeUndefined();
		expect(agent(r.timeline)).toHaveLength(1);
		const q = rig();
		const t3 = await q.say(BONDS, false);
		q.clock.advance(601 + 450);
		await q.tap(`${t3}.kind`, 'kind.reject'); // rejected while its checks run: they stop
		expect(kind(q, t3).checks.state).toBe('running');
		const s = rig();
		const t2 = await s.say(BONDS);
		await s.tap(`${t2}.kind`, 'kind.change'); // only after a failure
		await s.tap(`${t2}.kind`, 'kind.reject');
		expect(kind(s, t2).state).toBe('rejected');
		expect(cardIn(agent(s.timeline).at(-1))?.fallback).toBe(
			'New kind, NS&I Premium Bonds: rejected, nothing was added.'
		);
	});

	it('a failing run names each case and cannot be approved; Change it runs the 24 again (board: its checks failed)', () => {
		const household = new StubHousehold();
		const c = clock();
		const cards: KindBody[] = [];
		const script = new RegisterScript(
			{
				emit: (event, data) => {
					const card = (event === 'card' ? data.card : (data.cards as unknown[] | undefined)?.[0]) as
						{ body: KindBody } | undefined;
					if (card) cards.push(card.body);
				},
				later: (fn, ms) => c.later(fn, ms),
				now: () => c.now(),
				household: () => household
			},
			'fail'
		);
		expect(script.answer({ id: 'k', text: BONDS })).toBe(true);
		c.flush();
		const failed = cards.at(-1);
		expect(failed?.checks.state).toBe('failed');
		expect(failed?.checks.fails.map((f) => f.group)).toEqual(['Currencies', 'Dates', 'A missing field']);
		expect(failed?.checks.fails[1]).toEqual({
			group: 'Dates',
			words: '“£2,000 as of 03/04/26”',
			did: 'read as Wed 4 Mar 2026; it should be Fri 3 Apr 2026'
		});
		expect(failed?.checks.groups.map((g) => g.passed)).toEqual([8, 3, 5, 5]);
		const running = cards.find((b) => b.checks.state === 'running' && b.checks.fails.length > 0);
		expect(running?.checks.fails).toHaveLength(1);
		script.tap('k.kind', 'kind.approve.passkey');
		expect(cards.at(-1)?.state).toBe('open');
		script.tap('k.kind', 'kind.change');
		c.flush();
		expect(cards.at(-1)?.checks.state).toBe('passed');
		expect(script.owns('k.kind')).toBe(true);
		expect(script.owns('nope')).toBe(false);
		script.tap('nope', 'confirm');
	});
});

describe('MA-197 AC8: a member who is not an admin is refused politely, and nothing is drafted', () => {
	it(`names the admin, claims nothing was sent, and offers what is registered for them (board: ${B.name})`, async () => {
		const r = rig(B.id);
		const turn = await r.say('Add my NS&I Premium Bonds');
		const reply = agent(r.timeline).at(-1);
		expect(reply).toMatchObject({
			id: turn,
			text: `Only an admin can add records here, and Premium Bonds aren’t a kind MyPaisa knows yet. ${A.name} is the household’s admin: they can add the kind and register your bonds from their own chat.`,
			meta: NOTHING_SAVED,
			chips: [{ id: 'mine', label: 'What’s registered for me' }]
		});
		expect(reply?.cards).toBeUndefined();
		await r.chip(turn, 'mine');
		expect(agent(r.timeline).find((m) => m.id === turn)?.chosen).toBe('mine');
		const mine = agent(r.timeline).at(-1)?.text ?? '';
		expect(mine).toMatch(/^Registered for you: /);
		expect(mine).toContain('Flat, Pune (joint)');
		expect(mine).toContain('Parag Parikh Flexi Cap · Direct Growth');
	});

	it('refuses a record of a known kind, and Add anything, the same way', async () => {
		const r = rig(B.id);
		await r.say(MONZO);
		expect(agent(r.timeline).at(-1)?.text).toBe(
			`Only an admin can add records here. ${A.name} is the household’s admin: they can register it from their own chat.`
		);
		await r.say('Add anything');
		expect(agent(r.timeline).at(-1)?.meta).toBe(NOTHING_SAVED);
		expect(r.household.assets).toHaveLength(START);
		await r.chip('m1', 'other');
		expect(agent(r.timeline)).toHaveLength(2);
	});

	it('an empty household has nothing registered for them yet', async () => {
		const household = new StubHousehold({ empty: true, me: B.id });
		const c = clock();
		const fake = new FakeTransport(c, 1, 1, household);
		let t: Timeline = emptyTimeline();
		fake.connect((f) => (t = applyFrame(t, f, () => c.now())));
		await fake.send({ id: 'a', text: MONZO });
		c.flush();
		await fake.choose('a', 'mine');
		expect(agent(t).at(-1)?.text).toBe('Nothing is registered for you yet.');
	});
});

describe('MA-197 AC9: Add anything, and the chat without a household', () => {
	it('Add anything asks for the sentence, as the board’s frame does', async () => {
		const r = rig();
		await r.say('Add anything');
		expect(agent(r.timeline).at(-1)?.text).toBe(ADD_ANYTHING_REPLY);
	});

	it('leaves everything to the rest of the chat when there is no stub household', () => {
		const c = clock();
		const script = new RegisterScript({
			emit: () => undefined,
			later: (fn, ms) => c.later(fn, ms),
			now: () => c.now(),
			household: () => undefined
		});
		expect(script.answer({ id: 'x', text: MONZO })).toBe(false);
		expect(script.choose('x', A.id)).toBe(false);
	});
});

/** Removes every match, again and again until none is left (one pattern per loop, as message.test.ts does). */
function stripAll(s: string, pattern: RegExp, by = ''): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, by);
	}
	return out;
}
/** The draft card's Details and technical fold as the chat draws it, Hide amounts on or off: its words, tags stripped. */
function techWords(r: Rig, hidden: boolean): string {
	// a hidden figure is its own element, for a screen reader (R1-f6): its mask is read in line with the words around it
	const html = stripAll(
		render(FileCase, { props: { messages: r.timeline.messages, hidden } }).body,
		/<!--[^>]*-->/g
	).replace(/<span role="img" aria-label="hidden">([^<]*)<\/span>/g, '$1');
	const at = html.lastIndexOf('Details and technical');
	if (at < 0) return '';
	const fold = html.slice(at, html.indexOf('</details>', at));
	return stripAll(fold, /<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}
/** A figure: a number with a point or a thousands comma, or three digits or more, once dates, an interest rate (not
 * money: "7.1%", "0.071 a year") and the draft's flow and hash (a check on the draft, not a figure) are taken out. */
const figureIn = (words: string) =>
	/\d+\.\d+|\d{1,3}(?:,\d{3})+|\d{3,}/.exec(
		words
			.replace(/\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w* \d{4}/g, '')
			.replace(/\d+(?:\.\d+)?(?:%| a year)/g, '')
			.replace(/flow f-[0-9a-f]+ · hash [0-9a-f]+…[0-9a-f]+/g, '')
	)?.[0];

/** Says the words, then answers each question the draft asks with its first chip, or the words given, until it is ready. */
async function ready(words: string, typed = ''): Promise<Rig> {
	const r = rig();
	const turn = await r.say(words);
	for (let i = 0; i < 6 && draft(r, turn).state === 'asking'; i += 1) {
		const chip = draft(r, turn).question?.chips[0];
		if (chip) await r.chip(turn, chip.id);
		else await r.say(typed);
	}
	expect(draft(r, turn).state).toBe('ready');
	return r;
}

describe('MA-372 AC1: with Hide amounts on, the draft card’s Details and technical names no figure', () => {
	for (const [name, words, typed] of [
		['savings', MONZO, ''],
		['a flat valued in crore and lakh', PUNE, ''],
		['a fixed deposit', SBI, ''],
		['a fund’s units and its NAV', FUND, ''],
		['shares and their price', 'My 120 Infosys shares in Zerodha', ''],
		['a dollar account’s rate', 'My dollar account at Wise', '$2,600']
	] as const)
		it(`MA-372 AC1: ${name}: the member’s quoted words and the parsed values hide every amount, unit count and rate`, async () => {
			const r = await ready(words, typed);
			const off = techWords(r, false);
			const on = techWords(r, true);
			expect(on).toContain('Kind');
			expect(figureIn(off), `privacy off shows a figure: ${off}`).toBeDefined();
			expect(figureIn(on), `the fold with Hide amounts on: ${on}`).toBeUndefined();
		});

	it('MA-372 AC1: the masked fold keeps the currency, the source and the date: “•••• GBP · parsed”', async () => {
		const r = await ready(MONZO);
		const on = techWords(r, true);
		expect(on).toContain('“£••••” •••• GBP · parsed');
		expect(on).toContain(`As of ${SCENES.clock.today} · default: today`);
	});
});
