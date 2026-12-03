import { describe, expect, it } from 'vitest';
import { isQuestionCard, monthDays, monthLabel, shiftMonth } from './flow.ts';
import type { CardEnvelope } from './types.ts';
import { adminOf } from '#lib/stub/oracle.ts';

/** A name from the figure set: its admin's. */
const A = adminOf();

const env = (body: unknown, type = 'question'): CardEnvelope => ({ type, version: 1, id: 'q', fallback: 'x', body });
const question = {
	over: 'Log a transaction · 2 of 4',
	title: 'Into which holding?',
	label: 'Holding',
	text: 'Your three most used come first.',
	state: 'open',
	cancel: true,
	answers: [
		{ id: 'balanced', label: 'Balanced' },
		{ id: 'more', label: 'More (3)', kind: 'more' },
		{ id: 'type', label: 'Type the name', kind: 'type' }
	],
	more: { less: 'Fewer', items: [{ id: 'robotics', name: 'Robotics ETF', note: `${A.name} · GIA`, tile: '£' }] },
	date: { today: '2026-10-26' },
	placeholder: 'Or type the holding’s name',
	asked_at: '2026-10-25T20:41:00Z',
	expires_at: '2026-10-26T20:41:00Z',
	masked: { title: 'x', text: 'y', answers: { balanced: 'z' } }
};

describe('MA-39 the question card', () => {
	it('MA-39 AC1: reads a question in each of its states, folded and closed included', () => {
		expect(isQuestionCard(env(question))).toBe(true);
		expect(
			isQuestionCard(
				env({
					...question,
					state: 'folded',
					dim: true,
					fold: { head: 'Log a transaction', rows: [{ label: 'Kind', value: 'Bought' }] }
				})
			)
		).toBe(true);
		expect(isQuestionCard(env({ ...question, state: 'closed', closed: { text: 'a', foot: 'b' } }))).toBe(true);
		expect(
			isQuestionCard(
				env({ ...question, state: 'cancelled', action: { id: 'tell', label: `Tell ${A.name}` }, lock: 'l', note: 'n' })
			)
		).toBe(true);
	});

	it('MA-39 AC1: refuses a question it cannot draw', () => {
		expect(isQuestionCard(env(question, 'confirm'))).toBe(false);
		expect(isQuestionCard(env(null))).toBe(false);
		expect(isQuestionCard(env({ ...question, state: 'maybe' }))).toBe(false);
		expect(isQuestionCard(env({ ...question, answers: [{ id: 'a', label: 'A', kind: 'slider' }] }))).toBe(false);
		expect(
			isQuestionCard(
				env({ ...question, more: { less: 'Fewer', items: [{ id: 'a', name: 'A', note: '', tile: 'X' }] } })
			)
		).toBe(false);
		expect(isQuestionCard(env({ ...question, fold: { rows: [{ label: 'Kind' }] } }))).toBe(false);
		expect(isQuestionCard(env({ ...question, cancel: 'yes' }))).toBe(false);
		expect(isQuestionCard(env({ ...question, masked: { answers: { a: 1 } } }))).toBe(false);
		expect(isQuestionCard(env({ ...question, text: 3 }))).toBe(false);
	});

	it('MA-39 AC3: lays out the month Pick a date opens, Monday first, with the days after today off', () => {
		const days = monthDays('2026-10', '2026-10-26');
		expect(days.slice(0, 3)).toEqual([null, null, null]); // Thu 1 Oct
		expect(days[3]).toEqual({ iso: '2026-10-01', day: 1, today: false, off: false });
		expect(days.find((d) => d?.today)?.iso).toBe('2026-10-26');
		expect(days.filter((d) => d?.off).map((d) => d?.day)).toEqual([27, 28, 29, 30, 31]);
		expect(monthDays('2026-02', '2026-10-26').filter(Boolean)).toHaveLength(28);
		expect(monthLabel('2026-10')).toBe('October 2026');
		expect(shiftMonth('2026-01', -1)).toBe('2025-12');
		expect(shiftMonth('2026-12', 1)).toBe('2027-01');
	});
});
