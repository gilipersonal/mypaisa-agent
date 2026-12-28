import { describe, expect, it } from 'vitest';
import { isConfirmCard, isFigureCard } from './kinds.ts';
import type { CardEnvelope } from './types.ts';
import { adminOf } from '#lib/stub/oracle.ts';

/** A name from the figure set: its admin's. */
const A = adminOf();

const env = (type: string, body: unknown): CardEnvelope => ({ type, version: 1, id: 'c', fallback: 'x', body });
const confirm = {
	over: 'New savings account · check it',
	title: 'Instant access savings · Monzo',
	rows: [{ label: 'Whose', value: `${A.name}, all of it` }],
	hint: 'Nothing is saved until you tap Confirm.',
	state: 'open'
};
const figure = {
	over: 'Liquid now · household',
	value: { amount: '37596', currency: 'GBP' },
	was: { value: { amount: '32596', currency: 'GBP' }, why: 'before the new savings' },
	source: 'Figures: the engine'
};

describe('the chat boards’ cards', () => {
	it('reads a Confirm card in each of its states', () => {
		expect(isConfirmCard(env('confirm', confirm))).toBe(true);
		expect(isConfirmCard(env('confirm', { ...confirm, state: 'saved', saved_at: '2026-10-26T09:41:00Z' }))).toBe(true);
		expect(isConfirmCard(env('confirm', { ...confirm, state: 'cancelled', hint: undefined }))).toBe(true);
		// MA-35 (b1): the composer's words beside an open Confirm
		expect(isConfirmCard(env('confirm', { ...confirm, placeholder: 'Or say what to change' }))).toBe(true);
		expect(isConfirmCard(env('confirm', { ...confirm, placeholder: 3 }))).toBe(false);
	});

	it('MA-39 AC7: reads a guided flow’s Confirm: working, closed, its Technical fold, Open, privacy’s words, dimmed', () => {
		const guided = {
			...confirm,
			guided: true,
			dimmed: true,
			rows: [{ label: 'Change', value: '▲ £13,000', tone: 'up' }],
			tech: { open: false, rows: [{ label: 'Event', value: 'x' }] },
			link: { label: 'Open Home, Reading', page: 'assets/home' },
			masked: { title: 't', rows: [], hint: 'h', fallback: 'f' }
		};
		expect(isConfirmCard(env('confirm', guided))).toBe(true);
		expect(isConfirmCard(env('confirm', { ...confirm, state: 'working', rows: [] }))).toBe(true);
		expect(isConfirmCard(env('confirm', { ...confirm, state: 'closed', closed: { text: 'a', foot: 'b' } }))).toBe(true);
		expect(isConfirmCard(env('confirm', { ...guided, rows: [{ label: 'a', value: 'b', tone: 'down' }] }))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...guided, tech: { open: 'no', rows: [] } }))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...guided, link: { label: 'x' } }))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...guided, masked: { title: 't', rows: [], hint: 3 } }))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...guided, closed: { text: 'a' } }))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...guided, guided: 'yes' }))).toBe(false);
	});

	it('refuses a Confirm card it cannot draw', () => {
		expect(isConfirmCard(env('figure', confirm))).toBe(false);
		expect(isConfirmCard(env('confirm', null))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...confirm, state: 'maybe' }))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...confirm, rows: [{ label: 'Whose' }] }))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...confirm, hint: 3 }))).toBe(false);
		expect(isConfirmCard(env('confirm', { ...confirm, saved_at: 3 }))).toBe(false);
	});

	it('reads a figure only with a decimal amount in a known currency', () => {
		expect(isFigureCard(env('figure', figure))).toBe(true);
		expect(isFigureCard(env('figure', { ...figure, was: undefined }))).toBe(true);
		expect(isFigureCard(env('figure', { ...figure, value: { amount: 37596, currency: 'GBP' } }))).toBe(false);
		expect(isFigureCard(env('figure', { ...figure, value: { amount: '1,000', currency: 'GBP' } }))).toBe(false);
		expect(isFigureCard(env('figure', { ...figure, value: { amount: '1', currency: 'JPY' } }))).toBe(false);
		expect(isFigureCard(env('figure', { ...figure, was: { why: 'x' } }))).toBe(false);
		expect(isFigureCard(env('confirm', figure))).toBe(false);
	});

	it('MA-488: a figure may say itself in each currency, now and before; an older card without them is read as it was', () => {
		const each = [
			{ amount: '100', currency: 'GBP' },
			{ amount: '11018', currency: 'INR' }
		];
		const was = { ...figure.was, each };
		expect(isFigureCard(env('figure', { ...figure, each, was }))).toBe(true);
		expect(isFigureCard(env('figure', { ...figure, each: [] }))).toBe(true);
		for (const wrong of ['11018', { amount: '1', currency: 'INR' }, [{ amount: 11018, currency: 'INR' }]]) {
			expect(isFigureCard(env('figure', { ...figure, each: wrong }))).toBe(false);
			expect(isFigureCard(env('figure', { ...figure, was: { ...figure.was, each: wrong } }))).toBe(false);
		}
	});
});
