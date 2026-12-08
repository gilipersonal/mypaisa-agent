import { describe, expect, it } from 'vitest';
import {
	canApprove,
	checksTitle,
	groupCounts,
	groupLine,
	isKindCard,
	passedOf,
	runOf,
	soFar,
	stepCheck,
	totalOf,
	type CheckState,
	type KindBody,
	type KindCard,
	type KindChecks
} from './kind-approval.ts';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';

/** Names from the figure set: its admin and its first member who is not. */
const A = adminOf();
const [B = A] = nonAdmins();

const running: KindChecks = {
	state: 'running',
	groups: [
		{ name: 'Phrasings', total: 8, run: 8, passed: 8 },
		{ name: 'Currencies', total: 4, run: 1, passed: 1 },
		{ name: 'Dates', total: 6, run: 0, passed: 0 },
		{ name: 'A missing field', total: 6, run: 0, passed: 0 }
	],
	fails: []
};
const passed: KindChecks = {
	state: 'passed',
	groups: running.groups.map((g) => ({ ...g, run: g.total, passed: g.total })),
	fails: []
};
const failed: KindChecks = {
	state: 'failed',
	groups: [
		{ name: 'Phrasings', total: 8, run: 8, passed: 8 },
		{ name: 'Currencies', total: 4, run: 4, passed: 3 },
		{ name: 'Dates', total: 6, run: 6, passed: 5 },
		{ name: 'A missing field', total: 6, run: 6, passed: 5 }
	],
	fails: [
		{ group: 'Currencies', words: '“$1,300 in Premium Bonds”', did: 'drafted in dollars' },
		{ group: 'Dates', words: '“£2,000 as of 03/04/26”', did: 'read as Wed 4 Mar 2026' },
		{ group: 'A missing field', words: `“Premium Bonds for ${B.name}”`, did: 'drafted at £0' }
	]
};

function body(checks: KindChecks, state: KindBody['state'] = 'open'): KindBody {
	return {
		over: 'New kind',
		title: 'NS&I Premium Bonds',
		about: 'A kind is data.',
		lines: [{ label: 'Built from', value: 'Cash' }],
		checks,
		state,
		change: 'Add a kind: NS&I Premium Bonds',
		asked: 'you, Mon 26 Oct, 10:20',
		tech: []
	};
}

describe('MA-197 AC7: a new kind’s checks on its card, running, passed or failed with the cases named', () => {
	it('runs with a meter and the four groups, Approve not yet live (board: its checks running)', () => {
		expect(totalOf(running)).toBe(24);
		expect(runOf(running)).toBe(9);
		expect(checksTitle(running)).toBe('Its checks · 9 of 24 run');
		expect(soFar(running)).toBe('all 9 passed so far');
		expect(running.groups.map(groupLine)).toEqual([
			{ state: 'done', text: '8 of 8 passed' },
			{ state: 'run', text: '1 of 4 run, passed' },
			{ state: 'wait', text: 'waiting' },
			{ state: 'wait', text: 'waiting' }
		]);
		expect(canApprove(body(running))).toBe(false);
	});

	it('says a failure while it runs, in the group and so far', () => {
		const mid: KindChecks = { ...running, groups: [{ name: 'Currencies', total: 4, run: 3, passed: 2 }] };
		expect(soFar(mid)).toBe('1 failed so far');
		expect(groupLine({ name: 'Dates', total: 6, run: 6, passed: 5 })).toEqual({
			state: 'done',
			text: '5 of 6 passed, 1 failed'
		});
		expect(groupLine({ name: 'Dates', total: 6, run: 2, passed: 1 })).toEqual({
			state: 'run',
			text: '2 of 6 run, 1 failed'
		});
	});

	it('passed: every group’s count, and Approve live (board: its checks passed)', () => {
		expect(checksTitle(passed)).toBe('Its checks · 24 of 24 passed');
		expect(groupCounts(passed)).toBe('Phrasings 8 of 8 · Currencies 4 of 4 · Dates 6 of 6 · A missing field 6 of 6');
		expect(canApprove(body(passed))).toBe(true);
	});

	it('failed: never Approve, and the passed ones counted in a sentence (board: its checks failed)', () => {
		expect(checksTitle(failed)).toBe('Its checks · 3 of 24 failed');
		expect(passedOf(failed)).toBe(21);
		expect(groupCounts(failed, true)).toBe('phrasings 8 of 8, currencies 3 of 4, dates 5 of 6, a missing field 5 of 6');
		expect(canApprove(body(failed))).toBe(false);
		expect(canApprove(body(passed, 'approved'))).toBe(false);
	});

	it('refuses a card it cannot read', () => {
		const card: KindCard = { type: 'kind', version: 1, id: 'k', fallback: 'x', body: body(running) };
		expect(isKindCard(card)).toBe(true);
		expect(isKindCard({ ...card, type: 'draft' })).toBe(false);
		expect(isKindCard({ ...card, body: { ...body(running), state: 'maybe' } })).toBe(false);
		expect(isKindCard({ ...card, body: { ...body(running), checks: { ...running, state: 'odd' } } })).toBe(false);
		expect(isKindCard({ ...card, body: { ...body(running), checks: { ...running, groups: [{ name: 'x' }] } } })).toBe(
			false
		);
		expect(isKindCard({ ...card, body: { ...body(running), lines: [{ label: 1 }] } })).toBe(false);
		expect(isKindCard({ ...card, body: 'x' })).toBe(false);
		expect(isKindCard({ ...card, body: body(failed) })).toBe(true);
		expect(isKindCard({ ...card, body: { ...body(failed), checks: { ...failed, fails: [{ group: 'Dates' }] } } })).toBe(
			false
		);
	});
});

describe('MA-197 AC7: the second check, the passkey first, then Apple again, for five minutes', () => {
	const ask: CheckState = { step: 'ask', tries: 0 };

	it('passes with the passkey or Apple, and says which', () => {
		expect(stepCheck(ask, 'passkey')).toEqual({ step: 'passed', tries: 1, way: 'passkey' });
		expect(stepCheck(ask, 'apple')).toEqual({ step: 'passed', tries: 0, way: 'apple' });
	});

	it('a failed passkey offers it again and Apple instead, and approves nothing (board: the second check failed)', () => {
		const once = stepCheck(ask, 'passkey', true);
		expect(once).toEqual({ step: 'failed', tries: 1 });
		expect(stepCheck(once, 'passkey', true)).toEqual({ step: 'passed', tries: 2, way: 'passkey' });
		expect(stepCheck(once, 'apple', true).way).toBe('apple');
	});

	it('a check left five minutes is spent; only Start the check again binds a new one (board: timed out)', () => {
		const spent = stepCheck(ask, 'timeout');
		expect(spent.step).toBe('timedout');
		expect(stepCheck(spent, 'passkey')).toBe(spent);
		expect(stepCheck(spent, 'apple')).toBe(spent);
		expect(stepCheck(spent, 'timeout')).toBe(spent);
		expect(stepCheck(stepCheck(ask, 'passkey', true), 'timeout').step).toBe('timedout');
		expect(stepCheck(spent, 'again').step).toBe('ask');
	});

	it('Cancel approves nothing, and a finished check takes no more steps', () => {
		const closed = stepCheck(ask, 'cancel');
		expect(closed.step).toBe('closed');
		expect(stepCheck(closed, 'passkey')).toBe(closed);
		const done = stepCheck(ask, 'apple');
		expect(stepCheck(done, 'cancel')).toBe(done);
	});
});
