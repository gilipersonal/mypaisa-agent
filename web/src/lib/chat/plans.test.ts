import { describe, expect, it } from 'vitest';
import type { StreamFrame } from '#lib/api/stream.ts';
import type { DraftBody } from '#lib/cards/draft.ts';
import type { PlanBlock, PlanBody } from '#lib/cards/plan.ts';
import { formatMoney } from '#lib/formatting/money.ts';
import { dayLabel } from '#lib/stub/dates.ts';
import { PLANS, type ByYear } from '#lib/stub/figures-v5.ts';
import { StubHousehold } from '#lib/stub/household.ts';
import { V5, adminOf, nonAdmins } from '#lib/stub/oracle.ts';
import { monthLabel } from '#lib/wealth/correct.ts';
import { FakeTransport, PREVIEW_REPLY, type Clock } from './fake.ts';
import { applyFrame, emptyTimeline, type ChatMessage, type Timeline } from './timeline.ts';

/** A clock that runs only when told. */
function manual(): Clock & { run(): void } {
	let queue: { fn: () => void; live: boolean }[] = [];
	return {
		now: () => new Date(`${V5.clock.today}T10:05:00`),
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

function rig(given: StubHousehold | null = new StubHousehold()) {
	const household = given ?? undefined;
	const clock = manual();
	const fake = new FakeTransport(clock, 1, 1, household);
	const frames: StreamFrame[] = [];
	let timeline: Timeline = emptyTimeline();
	fake.connect((f) => {
		frames.push(f);
		timeline = applyFrame(timeline, f, () => clock.now());
	});
	let n = 0;
	const say = async (text: string) => {
		n += 1;
		await fake.send({ id: `m${String(n)}`, text });
		clock.run();
		return `m${String(n)}`;
	};
	const tapChip = async (turn: string, chip: string) => {
		await fake.choose(turn, chip);
		clock.run();
	};
	const tap = async (cardId: string, action: 'confirm' | 'edit' | 'cancel') => {
		await fake.tap(cardId, action);
		clock.run();
	};
	return {
		household,
		frames,
		say,
		tapChip,
		tap,
		get timeline() {
			return timeline;
		}
	};
}

const bodyOf = (m: ChatMessage | undefined): PlanBody => m?.cards?.[0]?.body as PlanBody;
const agent = (t: Timeline) => t.messages.filter((m) => m.role === 'agent');
const block = <K extends PlanBlock['kind']>(b: PlanBody, kind: K) =>
	b.blocks.filter((x): x is Extract<PlanBlock, { kind: K }> => x.kind === kind);
const DAY = dayLabel(V5.clock.today);
const ADMIN = adminOf().name;
const OTHER = nonAdmins()[0]?.id ?? '';
const { schooling: FEES, salary_step: STEP_PLAN } = PLANS.plans;
const { impact: IMPACT, rearrange: GAP } = PLANS;
const STEP = PLANS.later.salary_step;
const CLOSE = PLANS.later.hdfc_close;
const FLOOR = PLANS.settings.floor_gbp_month;
const RETIRES = PLANS.settings.retire[STEP_PLAN.member_id] ?? '';
const ENDS = IMPACT.new_milestones.find((m) => m.frees !== undefined);
const gbp = (n: number) => `${n < 0 ? '−' : ''}${formatMoney(String(Math.abs(n)), 'GBP', { whole: true })}`;
const inr = (n: number) => formatMoney(String(n), 'INR', { whole: true });
const pct = (r: number | undefined) => String(Number(((r ?? 0) * 100).toFixed(2)));
const curly = (t: string) => t.replace(/'/g, '’');
/** The set's sentence for the schooling, as the evening's conversation has it. */
const SCHOOL = FEES.source_text;
const FEE = gbp(FEES.amount ?? 0);
const GROWS = pct(FEES.growth?.pct);
const STEP_GROWS = pct(STEP_PLAN.growth?.pct);
const chipsOf = (slot: string) => PLANS.conversation.flatMap((t) => t.asks ?? []).find((a) => a.slot === slot)?.chips;
/** The middle path in 2031, 2036 and 2046 before and after, as the impact card's three rows say them. */
const rows3 = (before: ByYear, after: ByYear) =>
	['2031', '2036', '2046'].map((y) => {
		const d = (after[y] ?? 0) - (before[y] ?? 0);
		return {
			y,
			v: gbp(after[y] ?? 0),
			chg: d === 0 ? 'unchanged' : `${d > 0 ? '▲' : '▼'} ${gbp(Math.abs(d))}`,
			dir: d === 0 ? 'same' : d > 0 ? 'up' : 'down'
		};
	});

async function feesAsBoard(r: ReturnType<typeof rig>) {
	const turn = await r.say(SCHOOL);
	await r.tapChip(turn, 'end:jul2041');
	await r.tapChip(turn, 'growth:prior');
	await r.tapChip(turn, 'paid:budget');
	return turn;
}

describe('a plan item made by talking (board 2a)', () => {
	it('asks the three things the sentence left out, in one card with chips', async () => {
		const r = rig();
		await r.say(SCHOOL);
		const first = agent(r.timeline)[0];
		expect(first?.text).toBe('I’ll set that up as a plan item. Three things first.');
		const card = bodyOf(first);
		expect(card).toMatchObject({
			over: 'New plan item',
			title: curly(FEES.what),
			sub: `${FEE} a month from ${monthLabel(FEES.start)}, for ${FEES.for_note ?? ''}`
		});
		expect(block(card, 'q').map((q) => [q.q, q.chips.map((c) => c.label)])).toEqual([
			['Until when?', chipsOf('until when')],
			['How do the fees grow?', chipsOf('how it grows')],
			['Paid from where?', chipsOf('paid from where')]
		]);
		expect(block(card, 'foot')[0]?.t).toBe('Tap an answer, or type it. Nothing is saved yet.');
	});

	it('shows the engine’s impact from the stored run, then keeps the plan on Confirm', async () => {
		const r = rig();
		const turn = await r.say(SCHOOL);
		await r.tapChip(turn, 'end:jul2041');
		expect(block(bodyOf(agent(r.timeline)[0]), 'q')[0]?.chosen).toBe('jul2041');
		await r.tapChip(turn, 'growth:prior');
		await r.tapChip(turn, 'paid:budget');
		const answered = bodyOf(agent(r.timeline)[0]);
		expect(answered.over).toBe('Answered');
		expect(block(answered, 'kv').map((kv) => kv.v)).toEqual(
			PLANS.conversation.flatMap((t) => t.asks ?? []).map((a) => a.answer)
		);
		const impact = agent(r.timeline).at(-1);
		const body = bodyOf(impact);
		const span = `${monthLabel(FEES.start)} to ${monthLabel(FEES.end ?? '')}`;
		expect(body).toMatchObject({
			over: 'Not saved yet',
			title: curly(FEES.what),
			sub: `${FEE} a month, ${span}, rising ${GROWS}% a year`,
			acts: ['confirm', 'edit', 'cancel']
		});
		expect(block(body, 'mp3')[0]?.rows).toEqual(rows3(IMPACT.middle_path_before, IMPACT.middle_path_after));
		expect(block(body, 'foot').map((f) => f.t)).toEqual([
			`Was ${Object.values(IMPACT.middle_path_before).map(gbp).join(' · ')}`,
			`${IMPACT.cash_negative ? `Cash goes below zero in ${IMPACT.cash_negative}.` : 'Cash stays above zero.'} It ends in ${monthLabel(ENDS?.when ?? '')}, freeing ${ENDS?.frees ?? ''}.`
		]);
		expect(block(body, 'flag')[0]?.t).toBe(
			`▼ Under your £${String(FLOOR)} floor in ${String(IMPACT.below_floor_months)} months, ${GAP.first} to ${GAP.last}`
		);
		const chart = block(body, 'bars')[0];
		const after = Object.entries(IMPACT.surplus_by_year_after);
		expect(chart?.values).toEqual(after.map(([, v]) => String(v)));
		expect(chart?.before).toEqual(Object.values(IMPACT.surplus_by_year_before).map(String));
		expect(chart?.flagged).toEqual(after.map(([y]) => y in GAP.gap_by_year));
		expect(Number(chart?.max)).toBeGreaterThan(Math.max(...after.map(([, v]) => v)));
		expect(Number(chart?.min)).toBeLessThan(Math.min(...after.map(([, v]) => v)));
		const lowest = after.reduce((a, b) => (b[1] < a[1] ? b : a));
		expect(chart?.aria).toContain(`With the schooling it is lowest at ${gbp(lowest[1])} in ${lowest[0]}`);
		expect(body.tech?.lines.at(-1)).toMatch(/stored run, not a new calculation/);

		await r.tap(impact?.cards?.[0]?.id ?? '', 'confirm');
		const saved = bodyOf(agent(r.timeline).find((m) => m.id === impact?.id));
		expect(saved).toMatchObject({
			over: 'Added to the plan',
			done: true,
			sub: `${FEE} a month, ${span}, ${GROWS}% a year · 2046 middle path ▼ ${gbp(Math.abs(IMPACT.change['2046'] ?? 0))}`,
			audit: `Audit · Plan item added · ${ADMIN} · ${DAY} 10:05 · in the chat`
		});
		// MA-263: the reply goes on to the ways to cover the gap, as the 2a board's 20:43 says.
		expect(agent(r.timeline).at(-1)?.text).toBe(
			`Saved, with its audit row. It leaves you ${gbp(GAP.gap_total)} short over ${String(GAP.months)} months; code found three ways to cover it.`
		);
		expect(agent(r.timeline).at(-1)?.cards?.[0]?.type).toBe('ways');
		expect(r.household?.plans.map((p) => [p.id, p.asSet])).toEqual([[FEES.id, true]]);
		expect(r.frames.some((f) => f.event === 'records.changed')).toBe(true);
		// a second tap does nothing more
		await r.tap(impact?.cards?.[0]?.id ?? '', 'confirm');
		expect(r.household?.plans).toHaveLength(1);
	});

	it('goes on to the salary step and the HDFC closure, each on its stored run', async () => {
		const r = rig();
		const fees = await feesAsBoard(r);
		await r.tap(`${fees}.impact.0.card`, 'confirm');
		const salary = await r.say(STEP_PLAN.source_text);
		const from = monthLabel(STEP_PLAN.start);
		expect(agent(r.timeline).at(-1)?.text).toBe(`I’ll change your salary from ${from}. Two things first.`);
		expect(bodyOf(agent(r.timeline).at(-1)).sub).toBe(
			`Set to ${gbp(STEP.set_to)} a month from ${from}; it would be ${gbp(STEP.take_home_aug_2028)} by then. Take-home, as every amount is.`
		);
		await r.tapChip(salary, 'growth:own');
		await r.tapChip(salary, 'end:retire');
		const imp = bodyOf(agent(r.timeline).at(-1));
		expect(imp.title).toBe(`${curly(STEP_PLAN.what)}, ${gbp(STEP.set_to)} a month from ${from}`);
		expect(imp.sub).toBe(
			`+${gbp(STEP.set_to - STEP.take_home_aug_2028)} a month on Aug 2028’s ${gbp(STEP.take_home_aug_2028)}, then your own ${STEP_GROWS}% each April, until ${monthLabel(RETIRES)}`
		);
		expect(block(imp, 'mp3')[0]?.rows).toEqual(rows3(STEP.middle_path_before, STEP.middle_path_after));
		await r.tap(`${salary}.impact.0.card`, 'confirm');
		expect(agent(r.timeline).at(-1)?.text).toBe('Saved, with its audit row. The Projection has run again with it.');
		const savedSalary = bodyOf(agent(r.timeline).find((m) => m.id === `${salary}.impact.0`));
		const gain = (STEP.middle_path_after['2046'] ?? 0) - (STEP.middle_path_before['2046'] ?? 0);
		expect(savedSalary.sub).toBe(`Then ${STEP_GROWS}% each April, until you retire · 2046 middle path ▲ ${gbp(gain)}`);
		expect(savedSalary.tech?.open).toBe(true);

		const hdfc = await r.say('close my HDFC loan with the SBI FD when it matures');
		expect(agent(r.timeline).at(-1)?.text).toBe('That’s 10 Mar 2029. One thing first.');
		await r.tapChip(hdfc, 'leftover:cash');
		const close = bodyOf(agent(r.timeline).at(-1));
		expect(block(close, 'kv').map((kv) => [kv.k, kv.v])).toEqual([
			['Left over, into cash', inr(CLOSE.left_over_inr)],
			['The EMI stops after', monthLabel(PLANS.plans.hdfc_close.start)],
			['EMIs not paid', `${String(CLOSE.emis_saved)} × ${inr(CLOSE.frees_inr_a_month)}`]
		]);
		expect(block(close, 'mp3')[0]?.rows.map((x) => x.chg)).toEqual(['unchanged', 'unchanged', 'unchanged']);
		await r.tap(`${hdfc}.impact.0.card`, 'confirm');
		expect(agent(r.timeline).at(-1)?.text).toBe(
			'Saved. The loan closes in Mar 2029 and its EMI stops; the Projection has run again.'
		);
		expect(r.household?.plans.map((p) => p.id)).toEqual([FEES.id, STEP_PLAN.id, PLANS.plans.hdfc_close.id]);
		expect(bodyOf(agent(r.timeline).find((m) => m.id === `${hdfc}.impact.0`)).tech?.lines).toContain(
			`Projection run R3 → R4 · 2046 middle path ${gbp(CLOSE.middle_path_after['2046'] ?? 0)}, unchanged`
		);
	});

	it('says plainly that the preview holds no run for answers the board did not give', async () => {
		const r = rig();
		const turn = await r.say(SCHOOL);
		await r.tapChip(turn, 'end:ten');
		await r.tapChip(turn, 'growth:none');
		await r.tapChip(turn, 'paid:budget');
		const body = bodyOf(agent(r.timeline).at(-1));
		expect(body.sub).toBe(`${FEE} a month, ${monthLabel(FEES.start)} to Dec 2038, no growth`);
		expect(block(body, 'mp3')).toEqual([]);
		expect(block(body, 'foot')[0]?.t).toMatch(/^The preview’s figure set holds no engine run for this plan/);
		await r.tap(`${turn}.impact.0.card`, 'confirm');
		expect(agent(r.timeline).at(-1)?.text).toBe('Saved, with its audit row.');
		expect(r.household?.plans[0]).toMatchObject({ end: '2038-12', growth: '0', asSet: false });
	});

	it('takes a typed rate and a named pool after their chips, and asks again for words it cannot read', async () => {
		const r = rig();
		const turn = await r.say(SCHOOL);
		await r.tapChip(turn, 'growth:other');
		expect(agent(r.timeline).at(-1)?.text).toBe('Type the rate, as “3.5% a year”.');
		await r.say('quickly please');
		expect(agent(r.timeline).at(-1)?.text).toBe('Type the rate, as “3.5% a year”.');
		await r.say('3% a year');
		await r.tapChip(turn, 'paid:pool');
		expect(agent(r.timeline).at(-1)?.text).toBe('Name the pool it is paid from, as “the ISA”.');
		await r.say("the kids' ISA");
		await r.say('Jul 2041');
		const answered = bodyOf(agent(r.timeline)[0]);
		expect(block(answered, 'kv').map((kv) => kv.v)).toEqual(['Jul 2041', '3% a year', 'The kids’ ISA']);
		expect(bodyOf(agent(r.timeline).at(-1)).sub).toBe(
			`${FEE} a month, ${monthLabel(FEES.start)} to ${monthLabel(FEES.end ?? '')}, rising 3% a year`
		);
	});

	it('asks nothing when the sentence says it all, and leaves other messages to the rest of the script', async () => {
		const r = rig();
		await r.say(
			`${FEE} a month from Jan 2029 to Jul 2041 for my kid’s schooling, growing ${GROWS}% a year, from the monthly budget`
		);
		// the sentence must begin as the board's does; this one does not, so the rest of the script answers
		expect(agent(r.timeline).at(-1)?.text).toBe(PREVIEW_REPLY);
		await r.say(
			`${FEE} a month from Jan 2029 for my kid's schooling to Jul 2041, ${GROWS}% a year, from the monthly budget`
		);
		const body = bodyOf(agent(r.timeline).at(-1));
		expect(body.over).toBe('Not saved yet');
		expect(block(body, 'mp3')).toHaveLength(1);
		const open = rig();
		await open.say(SCHOOL);
		await open.say('What’s due this week?');
		expect(agent(open.timeline).at(-1)?.text).toMatch(/^[A-Z][a-z]+ things? this week/);
	});

	it('MA-37 AC3: a newer draft asking takes the words typed for it, and the plan card takes its own once it is the newest (R2-f1)', async () => {
		const r = rig();
		const turn = await r.say(SCHOOL);
		await r.tapChip(turn, 'growth:other');
		const asked = agent(r.timeline).length;
		const monzo = await r.say('£5,000 in Monzo savings');
		const draft = () => agent(r.timeline).find((m) => m.id === monzo)?.cards?.[0]?.body as DraftBody;
		expect(draft().question?.key).toBe('whose');
		const joint = await r.say('Joint');
		// the draft took it; the plan card said nothing to it
		expect(draft().question?.key).toBe('shares');
		expect(agent(r.timeline).some((m) => m.id === joint)).toBe(false);
		await r.tap(`${monzo}.draft`, 'cancel');
		await r.say('3% a year');
		expect(agent(r.timeline)).toHaveLength(asked + 1);
		await r.tapChip(turn, 'paid:pool');
		await r.say("the kids' ISA");
		await r.say('Jul 2041');
		expect(block(bodyOf(agent(r.timeline)[0]), 'kv').map((kv) => kv.v)).toEqual([
			'Jul 2041',
			'3% a year',
			'The kids’ ISA'
		]);
	});

	it('Change asks again and Cancel keeps nothing', async () => {
		const r = rig();
		const turn = await feesAsBoard(r);
		await r.tap(`${turn}.impact.0.card`, 'edit');
		expect(bodyOf(agent(r.timeline).find((m) => m.id === `${turn}.impact.0`))).toMatchObject({
			over: 'Not saved',
			blocks: [{ kind: 'foot', t: 'Changing it · nothing was saved' }]
		});
		const again = agent(r.timeline).at(-1);
		expect(again?.text).toBe('Tap a new answer for each.');
		expect(block(bodyOf(again), 'q')).toHaveLength(3);
		const id = again?.id ?? '';
		await r.tapChip(id, 'end:none');
		await r.tapChip(id, 'growth:prior');
		await r.tapChip(id, 'paid:budget');
		const impact = agent(r.timeline).at(-1);
		expect(bodyOf(impact).sub).toBe(`${FEE} a month, ${monthLabel(FEES.start)}, no end date, rising ${GROWS}% a year`);
		await r.tap(impact?.cards?.[0]?.id ?? '', 'cancel');
		expect(block(bodyOf(agent(r.timeline).find((m) => m.id === impact?.id)), 'foot')[0]?.t).toBe(
			'Cancelled · nothing was saved'
		);
		expect(r.household?.plans).toEqual([]);
		// a chip on a card that is no longer asking does nothing
		await r.tapChip(id, 'end:jul2041');
		expect(r.household?.plans).toEqual([]);
	});

	it('takes a salary step for a number of years, and a closure into the NRE savings, without the set’s figures', async () => {
		const r = rig();
		const salary = await r.say('my salary goes to £6,000 a month from Sep 2028');
		expect(bodyOf(agent(r.timeline).at(-1)).sub).toBe(
			'Set to £6,000 a month from Sep 2028. Take-home, as every amount is.'
		);
		await r.tapChip(salary, 'growth:none');
		await r.tapChip(salary, 'end:years');
		expect(agent(r.timeline).at(-1)?.text).toBe('Type how many years, as “8 years”.');
		await r.say('8 years');
		const imp = bodyOf(agent(r.timeline).at(-1));
		expect(imp.sub).toBe('Then no growth, until Aug 2036');
		await r.tap(`${salary}.impact.0.card`, 'confirm');
		expect(r.household?.plans[0]).toMatchObject({ id: STEP_PLAN.id, end: '2036-08', growth: '0', asSet: false });
		const hdfc = await r.say('close my HDFC loan with the SBI FD when it matures');
		await r.say('into the NRE please');
		const close = bodyOf(agent(r.timeline).at(-1));
		expect(block(close, 'kv')[0]?.k).toBe('Left over, into the NRE savings');
		expect(block(close, 'mp3')).toEqual([]);
		await r.tap(`${hdfc}.impact.0.card`, 'confirm');
		expect(r.household?.plans.at(-1)).toMatchObject({ id: PLANS.plans.hdfc_close.id, asSet: false });
	});

	it('takes a salary step whose sentence says its growth and end, and typed answers for no growth and no end', async () => {
		const r = rig();
		const said = await r.say('my salary goes to £6,000 a month from Sep 2028, growing 3% a year until I retire');
		await r.tap(`${said}.impact.0.card`, 'confirm');
		const saved = (turn: string) => bodyOf(agent(r.timeline).find((m) => m.id === `${turn}.impact.0`)).sub;
		expect(saved(said)).toBe('Then 3% each April, until you retire');
		expect(r.household?.plans[0]).toMatchObject({ id: STEP_PLAN.id, end: RETIRES, growth: '3' });
		const typed = await r.say('my salary goes to £6,000 a month from Sep 2028');
		await r.say('no growth');
		await r.say('no end');
		await r.tap(`${typed}.impact.0.card`, 'confirm');
		expect(saved(typed)).toBe('Then no growth, with no end');
		await r.say('close my HDFC loan with the SBI FD when it matures');
		await r.say('into cash');
		expect(block(bodyOf(agent(r.timeline).at(-1)), 'kv')[0]?.k).toBe('Left over, into cash');
	});

	it('Change on a salary step asks its two things again, and on the HDFC closure its one', async () => {
		const r = rig();
		const salary = await r.say('my salary goes to £6,000 a month from Sep 2028');
		await r.tapChip(salary, 'growth:none');
		await r.tapChip(salary, 'end:retire');
		await r.tap(`${salary}.impact.0.card`, 'edit');
		expect(agent(r.timeline).at(-1)?.text).toBe('Tap a new answer for each.');
		expect(block(bodyOf(agent(r.timeline).at(-1)), 'q')).toHaveLength(2);
		const hdfc = await r.say('close my HDFC loan with the SBI FD when it matures');
		await r.tapChip(hdfc, 'leftover:cash');
		await r.tap(`${hdfc}.impact.0.card`, 'edit');
		expect(block(bodyOf(agent(r.timeline).at(-1)), 'q')).toHaveLength(1);
	});

	it('works without a household behind it', async () => {
		const r = rig(null);
		const turn = await feesAsBoard(r);
		await r.tap(`${turn}.impact.0.card`, 'confirm');
		expect(bodyOf(agent(r.timeline).find((m) => m.id === `${turn}.impact.0`)).audit).toBe(
			`Audit · Plan item added · ${ADMIN} · Today 10:05 · in the chat`
		);
	});
});

describe('a member who is not an admin (board 2a states, another member asks)', () => {
	it('is refused a plan item and a saved assumption, politely, with nothing saved', async () => {
		const r = rig(new StubHousehold({ me: OTHER }));
		await r.say('Add £300 a month for my gym from January');
		expect(bodyOf(agent(r.timeline).at(-1))).toEqual({
			over: 'Not saved',
			title: `Plans are ${ADMIN}’s`,
			sub: '£300 a month for your gym from January, your words',
			blocks: [
				{ kind: 'lock', t: `Plan items are an admin’s to add; ${ADMIN} is one. Nothing is saved.` },
				{ kind: 'foot', t: 'I can show it as a what-if instead: the engine runs it, and nothing in the plan moves.' }
			]
		});
		await r.say('Make UK inflation 3%');
		expect(bodyOf(agent(r.timeline).at(-1))).toMatchObject({
			title: `The saved assumptions are ${ADMIN}’s`,
			sub: `UK inflation is ${pct(PLANS.settings.inflation_keys.UK)}% a year, the prior ${ADMIN} keeps`,
			blocks: [
				{ kind: 'lock', t: `Only ${ADMIN} can change a saved assumption. Nothing is saved.` },
				{ kind: 'foot', t: 'I can run a what-if at 3% for you; nothing in the plan moves.' }
			]
		});
		await r.say(SCHOOL);
		expect(bodyOf(agent(r.timeline).at(-1)).sub).toBe(`“${curly(SCHOOL)}”, your words`);
		expect(r.household?.plans).toEqual([]);
	});
});
