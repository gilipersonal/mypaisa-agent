import { describe, expect, it } from 'vitest';
import { isQuestionCard } from './flow.ts';
import { isConfirmCard } from './kinds.ts';
import type { CardEnvelope } from './types.ts';

const env = (type: string, body: unknown): CardEnvelope => ({ type, version: 1, id: 'c', fallback: 'x', body });
const open = {
	over: 'Log a transaction · check it',
	title: 'Bought £200 of Balanced',
	rows: [
		{
			label: 'Units',
			value: 'about 10.8, at Friday’s NAV of 18.57',
			unsure: { mark: 'not exact yet', reason: 'Exact with Monzo’s contract note' }
		}
	],
	state: 'open',
	guided: true
};

describe('MA-34 the Confirm card’s e1 additions, as both doors read them', () => {
	it('MA-34 AC1: reads the one unsure field, and refuses one with no reason', () => {
		expect(isConfirmCard(env('confirm', open))).toBe(true);
		expect(
			isConfirmCard(env('confirm', { ...open, rows: [{ label: 'Units', value: 'x', unsure: { mark: 'm' } }] }))
		).toBe(false);
		expect(isConfirmCard(env('confirm', { ...open, rows: [{ label: 'Units', value: 'x', unsure: 'yes' }] }))).toBe(
			false
		);
	});

	it('MA-34 AC2: reads a saved card with Undo, and one undone with when and what it wrote', () => {
		const saved = { ...open, rows: [], state: 'saved', undo: { until: 'Until Balanced next changes · admins only' } };
		expect(isConfirmCard(env('confirm', saved))).toBe(true);
		const undone = {
			...open,
			rows: [],
			state: 'undone',
			undone: { at: '2026-12-02T09:33:00Z', text: 'The purchase is reversed by a new event.' }
		};
		expect(isConfirmCard(env('confirm', undone))).toBe(true);
		expect(isConfirmCard(env('confirm', { ...saved, undo: { until: 3 } }))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...undone, undone: { at: '2026-12-02T09:33:00Z' } }))).toBe(false);
	});

	it('MA-34 AC3: reads the refusal’s lead line, and refuses one that is not words', () => {
		const refused = {
			over: 'Not saved',
			title: 'Records are an admin’s to change',
			state: 'open',
			answers: [],
			lock_head: 'Only an admin confirms.',
			lock: 'Akash is the household’s admin. Nothing is saved, and nothing is asked.'
		};
		expect(isQuestionCard(env('question', refused))).toBe(true);
		expect(isQuestionCard(env('question', { ...refused, lock_head: 1 }))).toBe(false);
	});
});
