import { describe, expect, it } from 'vitest';
import type { Rich } from './rich.ts';
import { plain } from './rich.ts';
import { StubAdminSource } from '#lib/stub/admin.ts';
import { SCENES } from '#lib/stub/figures-v5.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';
import { awsPreview, ceilingPreview, guardsPreview, hardLimitPreview, renewalPreview, stepsPreview } from './spend.ts';

const spend = async () => new StubAdminSource().spend();
/** The boards' day, and the household's members as the guards name them: the admin first. */
const TODAY = SCENES.clock.today;
const ADMIN = adminOf();
const [MEMBER, THIRD] = nonAdmins();
if (!MEMBER || !THIRD) throw new Error('household-v5 has two members who are not the admin');
const say = (w: Rich | undefined) => plain(w ?? [], false);

describe('MA-116 AC2: moving the ceiling says what happens before the check', () => {
	it('$140 passes: before and after, the step it stays on, and the steps at $140', async () => {
		const { claude } = await spend();
		const p = ceilingPreview(140, claude, false, false);
		expect(p.state).toBe('ok');
		expect(p.off).toBeUndefined();
		expect(p.what).toBe('move the prod ceiling to $140');
		expect(say(p.cons[0])).toBe('$18 of $140 is 13%: MyPaisa stays on Normal, as now.');
		expect(say(p.cons[1])).toBe('From the next model call, to the renewal on Thu 10 Dec; then it stays.');
		expect(p.ladder.map((r) => r.usd)).toEqual([98, 119, 133, 140]);
	});

	it('$180 is refused above the $160 hard limit, with the way round, and the check stays off', async () => {
		const { claude } = await spend();
		const p = ceilingPreview(180, claude, false, false);
		expect(p.state).toBe('err');
		expect(say(p.refusal)).toBe('Above prod’s hard limit, $160. Nothing has changed.');
		expect(say(p.wayRound?.[2])).toBe(
			'Move the ceiling again. With dev at $40, $180 is $20 past the $200 credit, about £15: it asks for your yes, and the extra needs a card on the Console.'
		);
		expect(p.off).toBe('Nothing to confirm while the value is refused.');
	});

	it('refuses under the floor and part dollars, and has nothing to confirm while unchanged', async () => {
		const { claude } = await spend();
		expect(say(ceilingPreview(5, claude, false, false).refusal)).toBe('Below the $10 floor. Nothing has changed.');
		expect(ceilingPreview(140.5, claude, false, false).state).toBe('err');
		expect(ceilingPreview(160, claude, false, false)).toMatchObject({
			state: 'same',
			off: expect.any(String) as string
		});
	});

	it('past the credit asks for the yes first, then the check names it', async () => {
		const { claude } = await spend();
		const wide = { ...claude, hard: '200' };
		const before = ceilingPreview(180, wide, false, false);
		expect(before.pastCredit).toBe(20);
		expect(before.off).toBe('Tick the yes above first: it is past the credit.');
		expect(before.yes?.title).toBe('Yes, let prod go up to $20 past the credit this cycle');
		expect(say(before.pastWords)).toBe(
			'$180 here and dev’s $40 is $220 a month: $20 past the credit, about £15. The extra is billed to the card on the Claude Console; auto-reload stays off.'
		);
		expect(say(before.cons[0])).toBe(
			'$18 of $180 is 10%: MyPaisa stays on Normal. The steps move to $126, $153, $171 and $180.'
		);
		const after = ceilingPreview(180, wide, false, true);
		expect(after.off).toBeUndefined();
		expect(after.what).toBe('move the prod ceiling to $180, $20 past the credit');
		expect(ceilingPreview(180, wide, true, true).what).toBe('move the prod ceiling past the credit');
	});

	it('below what is spent says Claude stops at once', async () => {
		const { claude } = await spend();
		const p = ceilingPreview(15, claude, false, false);
		expect(say(p.stops)).toBe(
			'$18.02 is already spent this cycle, more than $15. From the next call MyPaisa is on Templates only until Thu 10 Dec, or until the ceiling is above $18.02.'
		);
		expect(p.what).toBe('set the ceiling to $15 and stop Claude now');
		expect(ceilingPreview(15, claude, true, false).what).toBe(
			'set the ceiling below what is spent and stop Claude now'
		);
	});

	it('with amounts hidden, names no figure in the check', async () => {
		const { claude } = await spend();
		expect(ceilingPreview(140, claude, true, false).what).toBe('move the prod ceiling');
		expect(plain(ceilingPreview(140, claude, true, false).cons[0] ?? [], true)).toBe(
			'hidden of hidden is 13%: MyPaisa stays on Normal, as now.'
		);
	});

	it('says when a new ceiling moves MyPaisa to another step', async () => {
		const { claude } = await spend();
		expect(say(ceilingPreview(20, claude, false, false).cons[0])).toBe('$18 of $20 is 90%: MyPaisa moves to Savers.');
	});
});

describe('MA-116 AC3: the hard limit, the steps, the renewal day and the guards', () => {
	it('types the hard limit, said past the credit when it is', async () => {
		const { claude } = await spend();
		const p = hardLimitPreview(200, claude);
		expect(p.what).toBe('set prod’s hard limit to $200');
		expect(p.pastCredit).toBe(true);
		expect(say(p.cons[2])).toBe(
			'With dev’s $40, a prod ceiling over $160 is past the $200 credit. Moving it there asks for your yes.'
		);
		expect(hardLimitPreview(150, claude).cons).toHaveLength(0);
		expect(hardLimitPreview(150, claude).state).toBe('err');
		expect(say(hardLimitPreview(100, claude).refusal)).toContain('Under the $160 ceiling');
		expect(hardLimitPreview(160, claude).state).toBe('same');
	});

	it('moves Savers to 80%: $136 to $128, nothing changes today', async () => {
		const { claude } = await spend();
		const p = stepsPreview({ heads: 70, savers: 80, essentials: 95 }, claude);
		expect(p.what).toBe('move Savers to 80%');
		expect(p.ba.map((b) => `${say(b.was)} > ${say(b.now)}`)).toEqual(['Savers at 85%, $136 > Savers at 80%, $128']);
		expect(say(p.cons[0])).toBe('$18 of $160 is 11%: nothing changes today.');
		expect(stepsPreview({ heads: 70, savers: 72, essentials: 95 }, claude).off).toMatch(/5 points apart/);
		expect(stepsPreview(claude.steps, claude).off).toMatch(/until a step changes/);
		expect(stepsPreview({ heads: 10, savers: 80, essentials: 90 }, claude).what).toBe('change the steps');
		expect(say(stepsPreview({ heads: 5, savers: 10, essentials: 90 }, claude).cons[0])).toContain(
			'MyPaisa moves to Savers from the next call.'
		);
	});

	it('renews on the 8th: this cycle ends two days early', async () => {
		const { claude } = await spend();
		const p = renewalPreview(8, claude, TODAY);
		expect(p.cons.map(say)).toEqual([
			'This cycle ends Mon 7 Dec, two days early; its $160 ceiling holds to then.',
			'From Tue 8 Dec the meter starts again at $0 on the 8th of each month.',
			'Change it only when the Console’s day has changed too, or the meter and the bill disagree for those days.'
		]);
		expect(p.what).toBe('renew the cycle on the 8th');
		expect(say(renewalPreview(11, claude, TODAY).cons[0])).toContain('one day late');
		expect(say(renewalPreview(4, claude, TODAY).cons[0])).toContain('Thu 3 Dec, six days early');
		expect(renewalPreview(10, claude, TODAY).off).toBeDefined();
	});

	it('sets each member’s share to 50%: $96 to $80, both under it', async () => {
		const { claude } = await spend();
		const p = guardsPreview({ share: 50, dayTimes: 3, calls: 8 }, claude);
		expect(p.what).toBe('set each member’s share to 50%');
		expect(p.ba.map((b) => `${say(b.was)} > ${say(b.now)}`)).toEqual(['$96 each > $80 each']);
		expect(say(p.cons[0])).toBe(
			`${ADMIN.name} has used $9.42, ${MEMBER.name} $2.85 and ${THIRD.name} $1.25 this cycle, all under $80: nothing changes today.`
		);
		expect(say(p.cons[1])).toBe('Past $80, that member’s chat runs at the 95% step to the renewal.');
		expect(guardsPreview({ share: 60, dayTimes: 4, calls: 8 }, claude).what).toBe(
			'set the day guard to 4 × the daily average'
		);
		expect(guardsPreview({ share: 60, dayTimes: 3, calls: 10 }, claude).what).toBe('stop a run at 10 model calls');
		expect(guardsPreview({ share: 50, dayTimes: 4, calls: 10 }, claude).ba).toHaveLength(3);
		expect(guardsPreview({ share: 60, dayTimes: 3, calls: 8 }, claude).off).toBeDefined();
	});

	it('says who is past a lower share', async () => {
		const { claude } = await new StubAdminSource({ scenarios: ['month'] }).spend();
		const p = guardsPreview({ share: 30, dayTimes: 3, calls: 8 }, claude);
		expect(say(p.cons[0])).toBe(
			`${ADMIN.name} has used more than $48: that chat runs at the 95% step from the next call.`
		);
		const q = guardsPreview({ share: 10, dayTimes: 3, calls: 8 }, claude);
		expect(say(q.cons[0])).toContain(`${ADMIN.name} and ${MEMBER.name} have used more than $16`);
	});
});

describe('MA-137 AC1: the AWS cap and its steps', () => {
	it('£60 moves the steps to £30, £48 and £60, and no step is reached', async () => {
		const { aws } = await spend();
		const p = awsPreview(60, true, true, aws);
		expect(p.steps.map((s) => say(s.at))).toEqual(['at £30, and when the forecast passes the cap', 'at £48', 'at £60']);
		expect(p.cons.map(say)).toEqual([
			'£3 of £60 is 5%: no step is reached.',
			'AWS Budgets’ backstop stays £75, made by Terraform: keep the cap under it.'
		]);
		expect(p.what).toBe('set the AWS cap to £60');
	});

	it('switching off the 80% step warns that dev keeps running', async () => {
		const { aws } = await spend();
		const p = awsPreview(50, false, true, aws);
		expect([say(p.switchBa?.was), say(p.switchBa?.now)]).toEqual(['80%: pause dev’s schedules', '80%: tell only']);
		expect(say(p.warn?.title)).toBe('Dev keeps running past £40');
		expect(p.what).toBe('stop pausing dev at 80%');
		expect(awsPreview(50, true, false, aws).what).toBe('stop pausing at 100%');
		expect(say(awsPreview(50, true, false, aws).warn?.title)).toBe('Nothing pauses past £50');
		expect(awsPreview(60, false, true, aws).what).toBe('change the AWS cap and its steps');
	});

	it('switching a step back on needs no warning', async () => {
		const { aws } = await new StubAdminSource()
			.spend()

			.then((x) => ({ ...x, aws: { ...x.aws, pauseAt80: false, pauseAt100: false } }));
		const on = awsPreview(50, true, false, aws);
		expect(on.what).toBe('pause dev at 80% again');
		expect(on.warn).toBeUndefined();
		expect(awsPreview(50, false, true, aws).what).toBe('pause at 100% again');
	});

	it('refuses a cap at the backstop, and has nothing to confirm unchanged', async () => {
		const { aws } = await spend();
		expect(awsPreview(75, true, true, aws).state).toBe('err');
		expect(awsPreview(50, true, true, aws).off).toBeDefined();
		const later = (await new StubAdminSource({ scenarios: ['month'] }).spend()).aws;
		expect(say(awsPreview(50, true, true, { ...later, cap: '45' }).cons[0])).toContain('the 80% step is reached');
		expect(say(awsPreview(40, true, true, later).cons[0])).toContain('the 100% step is reached');
		expect(say(awsPreview(70, true, true, later).cons[0])).toContain('the 50% step is reached');
	});
});
