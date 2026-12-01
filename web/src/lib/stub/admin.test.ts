import { describe, expect, it } from 'vitest';
import { AdminRefused, type AdminAction, type Words } from '#lib/api/admin.ts';
import { StubAdminSource, scenariosOf, type AdminScenario } from './admin.ts';

function source(me = 'arun', ...scenarios: AdminScenario[]) {
	return new StubAdminSource({ me, scenarios });
}

/** The change, confirmed by a fresh sign-in of the member's own, made for it. */
async function confirm(s: StubAdminSource, action: AdminAction, way: 'apple' | 'google' = 'apple') {
	const c = await s.challenge(action);
	const account = s.accounts()[way] ?? 'none';
	return s.confirm(action, { way, account, nonce: c.nonce, at: s.now() });
}

const text = (w: Words) => w.map((p) => (typeof p === 'string' ? p : `[${p.amount}]`)).join('');

describe('MA-184 AC1: only an admin opens the Admin center, and People is the owner’s alone', () => {
	it('gives the owner People, Spend and Alerts', async () => {
		const a = await source().access();
		expect(a.pages).toEqual(['people', 'spend', 'alerts']);
		expect(a.role).toBe('owner');
		expect(a.day).toBe('Mon 26 Oct');
	});

	it('gives an admin who is not the owner Spend and Alerts only, and refuses her People', async () => {
		const s = source('asha', 'asha-admin');
		expect((await s.access()).pages).toEqual(['spend', 'alerts']);
		await expect(s.people()).rejects.toMatchObject({ reason: 'not-allowed' });
		await expect(s.devices('meera')).rejects.toBeInstanceOf(AdminRefused);
		await expect(s.spend()).resolves.toBeTruthy();
	});

	it('refuses a member and a viewer every page', async () => {
		for (const me of ['asha', 'meera', 'someone']) {
			const s = source(me);
			expect((await s.access()).pages).toEqual([]);
			await expect(s.spend()).rejects.toMatchObject({ reason: 'not-allowed' });
			await expect(s.alerts()).rejects.toBeInstanceOf(AdminRefused);
			await expect(s.challenge({ kind: 'replay', alert: 'x' })).rejects.toMatchObject({ reason: 'not-allowed' });
		}
	});
});

describe('MA-32 AC1: the owner alone invites, removes and signs members out', () => {
	it('refuses an admin who is not the owner every People action, before any check', async () => {
		const s = source('asha', 'asha-admin');
		const acts: AdminAction[] = [
			{ kind: 'invite', role: 'member' },
			{ kind: 'cancel-invite', invite: 'inv-1020' },
			{ kind: 'remove', member: 'meera' },
			{ kind: 'pause', member: 'meera' },
			{ kind: 'unlink', member: 'meera', way: 'google' }
		];
		for (const a of acts) await expect(s.challenge(a)).rejects.toMatchObject({ reason: 'not-allowed' });
		// and she may still move the ceiling
		await expect(confirm(s, { kind: 'ceiling', usd: 140, pastCredit: false })).resolves.toBeTruthy();
	});

	it('cannot pause, remove or unlink the owner', async () => {
		const s = source();
		await expect(confirm(s, { kind: 'pause', member: 'arun' })).rejects.toMatchObject({ reason: 'invalid' });
		await expect(confirm(s, { kind: 'remove', member: 'nobody' })).rejects.toMatchObject({ reason: 'invalid' });
	});
});

describe('MA-32 AC2: People, as the page draws it at 10:22', () => {
	it('lists the three members, the invite waiting and the log, newest first', async () => {
		const p = await source().people();
		expect(p.firstRun).toBe(false);
		expect(p.members.map((m) => [m.name, m.role, m.line])).toEqual([
			['Arun Dutta', 'owner', 'Since Fri 4 Sep · Apple and Google · 3 devices, 2 browsers'],
			['Asha Dutta', 'member', 'Joined Sun 6 Sep · Apple and Google · 2 devices'],
			['Meera Rao', 'viewer', 'Joined Sat 17 Oct · Google · 1 browser']
		]);
		expect(p.members[0]?.you).toBe(true);
		expect(p.invites).toEqual([
			{
				id: 'inv-1020',
				role: 'member',
				state: 'waiting',
				line: 'Made today at 10:20 · works once, until Tue 27 Oct 10:20 · not used yet'
			}
		]);
		expect(p.log.map((d) => d.day)).toEqual(['Today', 'Sat 17 Oct']);
		expect(p.log[0]?.rows.map((r) => `${r.time} ${r.what}`)).toEqual([
			'10:20 Arun · Invited a member',
			'10:14 Asha · Signed in again, with Apple',
			'10:07 Arun · Restored Asha',
			'10:07 Arun · Paused Asha',
			'09:40 Arun · Signed out Arun’s old iPhone',
			'09:30 Arun · Signed in to the web app, with Apple'
		]);
	});

	it('shows only the owner and the first-run row on the first run', async () => {
		const s = source('arun', 'first');
		const p = await s.people();
		expect(p.firstRun).toBe(true);
		expect(p.members.map((m) => m.line)).toEqual(['Since today at 19:29 · Apple · this browser']);
		expect(p.log).toEqual([
			{
				day: 'Today',
				rows: [
					{
						id: expect.any(String) as string,
						time: '19:29',
						what: 'Arun · First sign-in, with Apple',
						detail: 'The first person to sign in owns the household: you own the Dutta household.',
						fresh: false
					}
				]
			}
		]);
		expect((await s.access()).day).toBe('Fri 4 Sep');
	});

	it('marks an expired invite, its log row the system’s', async () => {
		const p = await source('arun', 'expired').people();
		expect(p.invites[0]).toMatchObject({
			state: 'expired',
			line: 'Made Mon 26 Oct at 10:20 · ended today at 10:20 · nobody used it'
		});
		expect(p.log[0]?.rows[0]).toMatchObject({ time: '10:20', what: 'An invite expired' });
	});

	it('draws long names whole', async () => {
		const s = source('arun', 'long');
		expect((await s.people()).members[1]?.name).toBe('Asha Dutta-Raghunathan Venkataraman');
		expect((await s.devices('asha')).devices[1]?.name).toMatch(/kitchen drawer/);
	});

	it('lists a member’s devices and ways in, the passkey not added', async () => {
		const d = await source().devices('asha');
		expect(d.devices.map((x) => x.line)).toEqual([
			'iPhone 16 · the app · last seen today 08:12',
			'iPad mini · the app · last seen Tue 20 Oct'
		]);
		expect(d.ways.map((w) => [w.title, w.linked])).toEqual([
			['Apple', true],
			['Google', true],
			['Passkey', false]
		]);
		const m = await source().devices('meera');
		expect(m.ways.map((w) => [w.title, w.linked, w.line])).toEqual([
			['Google', true, 'Since Sat 17 Oct, from Arun’s invite'],
			['Apple', false, 'Not added'],
			['Passkey', false, 'Not added. She adds one from You.']
		]);
	});
});

describe('MA-32 AC3: invite, cancel and remove, each behind its own check', () => {
	it('makes a one-time link for 24 hours, lists it and writes the log', async () => {
		const s = source('arun', 'early');
		const o = await confirm(s, { kind: 'invite', role: 'viewer' });
		expect(o.invite).toMatchObject({ role: 'viewer', until: 'Tue 27 Oct 10:01' });
		expect(o.invite?.checked).toBe('Checked with Apple at 10:01 · written to the audit log');
		const p = await s.people();
		expect(p.invites).toHaveLength(1);
		expect(p.log[0]?.rows[0]).toMatchObject({
			time: '10:01',
			what: 'Arun · Invited a viewer',
			detail: 'A link for the viewer role, until Tue 27 Oct 10:01. Checked with Apple, in Chrome.',
			fresh: true
		});
	});

	it('cancels an invite, with a toast and a log row; a second cancel is refused', async () => {
		const s = source();
		const o = await confirm(s, { kind: 'cancel-invite', invite: 'inv-1020' });
		expect(o.toast).toBe('Invite cancelled. The link no longer works.');
		expect((await s.people()).invites).toEqual([]);
		expect((await s.people()).log[0]?.rows[0]).toMatchObject({
			what: 'Arun · Cancelled an invite',
			detail: 'The member invite of 10:20; nobody had used it. Checked with Apple.'
		});
		await expect(confirm(s, { kind: 'cancel-invite', invite: 'inv-1020' })).rejects.toMatchObject({
			reason: 'invalid'
		});
	});

	it('removes Meera: her Google sign-in ends in every browser', async () => {
		const s = source();
		const o = await confirm(s, { kind: 'remove', member: 'meera' }, 'google');
		expect(o.toast).toBe('Meera removed. Her sign-in has ended.');
		const p = await s.people();
		expect(p.members.map((m) => m.id)).toEqual(['arun', 'asha']);
		expect(p.log[0]?.rows[0]).toMatchObject({
			what: 'Arun · Removed Meera',
			detail: 'Her Google sign-in ended in every browser. Checked with Google.'
		});
	});

	it('removes Asha: her Apple and Google sign-ins end on every device', async () => {
		const s = source();
		await confirm(s, { kind: 'remove', member: 'asha' });
		expect((await s.people()).log[0]?.rows[0]?.detail).toBe(
			'Her Apple and Google sign-ins ended on every device. Checked with Apple.'
		);
	});
});

describe('MA-102 AC1: pause, restore, sign out and unlink', () => {
	it('pauses Asha: her row says so, her devices sign out, and restore brings her back', async () => {
		const s = source('arun', 'early');
		await confirm(s, { kind: 'pause', member: 'asha' });
		let asha = (await s.people()).members[1];
		expect(asha).toMatchObject({ status: 'paused', line: 'Paused today at 10:01 · both devices signed out' });
		expect((await s.devices('asha')).devices).toEqual([]);
		expect((await s.people()).log[0]?.rows[0]?.detail).toBe(
			'Checked with Apple, in Chrome. Her sign-in is refused; both her devices signed out.'
		);
		await expect(confirm(s, { kind: 'pause', member: 'asha' })).rejects.toMatchObject({ reason: 'invalid' });
		await confirm(s, { kind: 'restore', member: 'asha' });
		asha = (await s.people()).members[1];
		expect(asha).toMatchObject({ status: 'active', line: 'Joined Sun 6 Sep · Apple and Google · signed in nowhere' });
		await expect(confirm(s, { kind: 'restore', member: 'asha' })).rejects.toMatchObject({ reason: 'invalid' });
	});

	it('signs out one device, then everywhere', async () => {
		const s = source();
		const o = await confirm(s, { kind: 'sign-out-device', member: 'asha', device: 'asha_ipad' });
		expect(o.said).toBe('Asha’s iPad signed out.');
		expect((await s.devices('asha')).devices.map((d) => d.id)).toEqual(['asha_iphone']);
		expect((await s.people()).members[1]?.line).toBe('Joined Sun 6 Sep · Apple and Google · 1 device');
		await expect(confirm(s, { kind: 'sign-out-device', member: 'asha', device: 'asha_ipad' })).rejects.toMatchObject({
			reason: 'invalid'
		});
		await confirm(s, { kind: 'sign-out-everywhere', member: 'asha' });
		expect((await s.devices('asha')).devices).toEqual([]);
	});

	it('unlinks a way in, but never the last one', async () => {
		const s = source();
		await confirm(s, { kind: 'unlink', member: 'asha', way: 'apple' });
		expect((await s.devices('asha')).ways.filter((w) => w.linked).map((w) => w.way)).toEqual(['google']);
		await expect(confirm(s, { kind: 'unlink', member: 'asha', way: 'google' })).rejects.toMatchObject({
			reason: 'invalid'
		});
		await expect(confirm(s, { kind: 'unlink', member: 'meera', way: 'google' })).rejects.toBeInstanceOf(AdminRefused);
		await expect(confirm(s, { kind: 'unlink', member: 'meera', way: 'apple' })).rejects.toBeInstanceOf(AdminRefused);
	});
});

describe('MA-116 AC1: Spend reads the figure set and moves within its limits', () => {
	it('reads $18 of the $160 ceiling, Normal, renewing Tue 3 Nov', async () => {
		const c = (await source().spend()).claude;
		expect([c.spent, c.ceiling, c.percent, c.step, c.renews, c.cycleDays]).toEqual([
			'18.02',
			'160',
			11,
			'Normal',
			'Tue 3 Nov',
			31
		]);
		expect(text(c.head)).toBe('of the [160] ceiling · about [14] of [123] at $1.30');
		expect(text(c.line)).toBe(
			'Normal, 11% · cycle Sat 3 Oct to Mon 2 Nov · renews Tue 3 Nov, 8 days left · today [0.13]'
		);
		expect(c.ladder.map((r) => [r.at, r.amount?.amount, r.now])).toEqual([
			['Under 70%', undefined, true],
			['70%', '112', false],
			['85%', '136', false],
			['95%', '152', false],
			['100%', '160', false]
		]);
		expect(c.guards.map((g) => text(g.value))).toEqual([
			'60% of the ceiling, [96] each',
			'3 × the daily average, about [15]',
			'8 model calls'
		]);
		expect(c.byMember.map((m) => [m.name, m.percent])).toEqual([
			['Arun', 52],
			['Asha', 23],
			['The household’s jobs', 25]
		]);
	});

	it('reads £3 of the £50 AWS cap, within it', async () => {
		const a = (await source().spend()).aws;
		expect([a.spent, a.cap, a.percent, a.chip.label]).toEqual(['3', '50', 6, 'Within the cap']);
		expect(a.steps.map((x) => x.amount.amount)).toEqual(['25', '40', '50']);
	});

	it('reads November at Claude’s 70% and AWS’s 80%, the flag set', async () => {
		const s = source('arun', 'nov');
		const { claude, aws } = await s.spend();
		expect([claude.percent, claude.step, claude.renews, claude.cycleDays]).toEqual([70, 'A heads-up', 'Thu 3 Dec', 30]);
		expect(text(claude.guards[1]?.value ?? [])).toBe('3 × the daily average, about [16]');
		expect([aws.percent, aws.chip.label, aws.steps[1]?.now]).toEqual([82, '80% step · flag set', true]);
		expect((await s.access()).alertCount).toBe('4 new');
	});

	it('moves the ceiling, refuses past the hard limit, and past the credit only with the yes', async () => {
		const s = source();
		await confirm(s, { kind: 'ceiling', usd: 140, pastCredit: false });
		expect((await s.spend()).claude.ceiling).toBe('140');
		await expect(confirm(s, { kind: 'ceiling', usd: 180, pastCredit: false })).rejects.toMatchObject({
			reason: 'invalid'
		});
		await confirm(s, { kind: 'hard-limit', usd: 200 });
		expect(text((await s.spend()).claude.behind[0]?.value ?? [])).toBe('[200] prod · [40] dev');
		await expect(confirm(s, { kind: 'ceiling', usd: 180, pastCredit: false })).rejects.toMatchObject({
			reason: 'invalid'
		});
		await confirm(s, { kind: 'ceiling', usd: 180, pastCredit: true });
		expect((await s.spend()).claude.ceiling).toBe('180');
		await confirm(s, { kind: 'ceiling', usd: 15, pastCredit: false });
		expect((await s.spend()).claude.step).toBe('Templates only');
		await expect(confirm(s, { kind: 'hard-limit', usd: 10 })).rejects.toMatchObject({ reason: 'invalid' });
	});

	it('changes the steps, the renewal day, the guards and the AWS cap, within their rules', async () => {
		const s = source();
		await confirm(s, { kind: 'steps', heads: 70, savers: 80, essentials: 95 });
		expect((await s.spend()).claude.ladder[2]).toMatchObject({ at: '80%', amount: { amount: '128' } });
		await expect(confirm(s, { kind: 'steps', heads: 70, savers: 72, essentials: 95 })).rejects.toMatchObject({
			reason: 'invalid'
		});
		await confirm(s, { kind: 'renewal', day: 1 });
		expect(text((await s.spend()).claude.line)).toContain(
			'cycle Sat 3 Oct to Sat 31 Oct · renews Sun 1 Nov, 6 days left'
		);
		await expect(confirm(s, { kind: 'renewal', day: 31 })).rejects.toMatchObject({ reason: 'invalid' });
		await confirm(s, { kind: 'guards', share: 50, dayTimes: 4, calls: 10 });
		const c = (await s.spend()).claude;
		expect([c.memberShare, c.dayTimes, c.calls]).toEqual([50, 4, 10]);
		await expect(confirm(s, { kind: 'guards', share: 5, dayTimes: 4, calls: 10 })).rejects.toMatchObject({
			reason: 'invalid'
		});
		await confirm(s, { kind: 'aws-cap', gbp: 60, pauseAt80: false, pauseAt100: true });
		const a = (await s.spend()).aws;
		expect([a.cap, a.pauseAt80, a.steps[1]?.words]).toEqual(['60', false, 'You are told; nothing pauses.']);
		await expect(confirm(s, { kind: 'aws-cap', gbp: 75, pauseAt80: true, pauseAt100: true })).rejects.toMatchObject({
			reason: 'invalid'
		});
		await confirm(s, { kind: 'aws-cap', gbp: 60, pauseAt80: true, pauseAt100: false });
		expect((await s.spend()).aws.steps[2]?.words).toBe('You are told; nothing pauses.');
	});

	it('clears the AWS flag when 80% stops pausing', async () => {
		const s = source('arun', 'nov');
		await confirm(s, { kind: 'aws-cap', gbp: 50, pauseAt80: false, pauseAt100: true });
		expect((await s.spend()).aws.chip.label).toBe('Within the cap');
	});
});

describe('MA-145 AC1: Replay, and Alerts in each state', () => {
	it('waits with one job at 10:00, and Replay runs it: the count goes', async () => {
		const s = source('arun', 'early');
		expect((await s.access()).alertCount).toBe('1 waiting');
		const a = await s.alerts();
		expect(a.items[0]).toMatchObject({ title: 'Failed work · Prices · Silver ETC', chip: 'Waiting for you' });
		expect(a.queues.map((q) => q.waiting)).toEqual([0, 0, 1]);
		const o = await confirm(s, { kind: 'replay', alert: 'failed-silver' });
		expect(o.toast).toBe('Silver ETC ran at 10:01:30');
		const b = await s.alerts();
		expect(b.items[0]).toMatchObject({
			chip: 'Ran 10:01:30',
			sub: 'Replayed by Arun at 10:01, from the work queue’s dead-letter queue'
		});
		expect((await s.access()).alertCount).toBe('');
		await expect(confirm(s, { kind: 'replay', alert: 'failed-silver' })).rejects.toMatchObject({ reason: 'invalid' });
	});

	it('shows the 10:12 replay as run by 10:22', async () => {
		const a = await source().alerts();
		expect(a.head).toBe('nothing waiting · newest first');
		expect(a.items[0]?.chip).toBe('Ran 10:12:30');
	});

	it('shows the replay that fails again, and replays it', async () => {
		const s = source('arun', 'again');
		const a = await s.alerts();
		expect(a.items[0]?.results?.map((r) => r.ok)).toEqual([true, true, false]);
		const o = await confirm(s, { kind: 'replay', alert: 'failed-again' });
		expect(o.toast).toBe('Parag Parikh Flexi Cap ran at 11:01:30');
		expect((await s.alerts()).items[0]?.title).toBe('Failed work · Prices · Parag Parikh Flexi Cap');
	});

	it('says nothing needs you when nothing fired', async () => {
		const a = await source('arun', 'empty').alerts();
		expect([a.empty, a.items.length, a.head]).toEqual([true, 0, 'none · newest first']);
	});

	it('lists November’s four alerts', async () => {
		const a = await source('arun', 'nov').alerts();
		expect(a.items.map((i) => i.id)).toEqual(['nov-claude', 'nov-aws80', 'nov-aws50', 'nov-forecast']);
	});

	it('changes where alerts go, and refuses what a channel cannot take', async () => {
		const s = source();
		const routes = (await s.alerts()).routes.map((r) => ({
			id: r.id,
			push: r.push,
			email: r.id === 'holding' ? ('Own' as const) : r.email
		}));
		await confirm(s, { kind: 'routing', routes, holdingValues: true });
		const a = await s.alerts();
		expect([a.routes.find((r) => r.id === 'holding')?.email, a.holdingValues]).toEqual(['Own', true]);
		await expect(
			confirm(s, { kind: 'routing', routes: [{ id: 'claude', push: 'Own', email: 'All' }], holdingValues: false })
		).rejects.toMatchObject({ reason: 'invalid' });
		await expect(
			confirm(s, { kind: 'routing', routes: [{ id: 'nope', push: 'All', email: 'All' }], holdingValues: false })
		).rejects.toMatchObject({ reason: 'invalid' });
	});
});

describe('MA-76 AC3: the check’s ways, and the api’s refusals end to end', () => {
	it('offers Apple and Google, a passkey first once there is one, Google alone for a Google-only owner', async () => {
		expect(await source().checkWays()).toEqual({ ways: ['apple', 'google'], account: 'ar•••@icloud.com' });
		expect((await source('arun', 'passkey').checkWays()).ways).toEqual(['passkey', 'apple', 'google']);
		expect((await source('arun', 'google').checkWays()).ways).toEqual(['google']);
		expect((await source('nobody').checkWays()).ways).toEqual([]);
	});

	it('refuses a sign-in made for one change sent with another, and nothing changes', async () => {
		const s = source('arun', 'early');
		const c = await s.challenge({ kind: 'pause', member: 'asha' });
		await expect(
			s.confirm(
				{ kind: 'remove', member: 'asha' },
				{ way: 'apple', account: 'apple:arun', nonce: c.nonce, at: s.now() }
			)
		).rejects.toMatchObject({ reason: 'not-this-change' });
		expect((await s.people()).members.map((m) => m.id)).toContain('asha');
	});

	it('refuses a stale sign-in, and nothing changes', async () => {
		const s = source('arun', 'early');
		const action: AdminAction = { kind: 'pause', member: 'asha' };
		const c = await s.challenge(action);
		await expect(
			s.confirm(action, { way: 'apple', account: 'apple:arun', nonce: c.nonce, at: '2026-10-26T09:50:00' })
		).rejects.toMatchObject({ reason: 'stale', madeAt: '09:50' });
		expect((await s.people()).members[1]?.status).toBe('active');
	});
});

describe('the review switches', () => {
	it('read ?admin= as a comma-separated list of the boards’ states', () => {
		expect([...scenariosOf('?admin=early,passkey,nonsense')]).toEqual(['early', 'passkey']);
		expect(scenariosOf('').size).toBe(0);
	});

	it('loading never answers; offline fails; the head still reads', async () => {
		const loading = source('arun', 'loading');
		const raced = await Promise.race([loading.spend().then(() => 'read'), Promise.resolve('waiting')]);
		expect(raced).toBe('waiting');
		expect((await loading.access()).alertCount).toBe('');
		await expect(source('arun', 'offline').people()).rejects.toThrow(/did not answer/);
	});
});
