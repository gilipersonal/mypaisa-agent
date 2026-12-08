/** MA-35: the Help card's and the notice's schema guards: a door draws only what it can read. */
import { describe, expect, it } from 'vitest';
import { isHelpCard, isNoticeCard } from './basics.ts';
import type { CardEnvelope } from './types.ts';

const env = (type: string, body: unknown): CardEnvelope => ({ type, version: 1, id: 'c', fallback: 'x', body });
const help = {
	over: 'Help',
	title: 'What MyPaisa does',
	text: 'Tap one.',
	foot: 'f',
	groups: [
		{
			head: 'Ask · everyone',
			rows: [{ id: 'n', label: 'Net worth', icon: 'chart', run: 'x', note: 'n', command: '/x' }]
		}
	]
};
const notice = {
	over: 'Paused · at once',
	icon: 'pause',
	title: 'Paused',
	text: 't',
	lines: [{ icon: 'pause', text: 'l' }],
	actions: [{ id: 'resume', label: 'Resume', icon: 'play' }],
	audit: 'Audit',
	bare: false
};

describe('MA-35 AC6: the Help card', () => {
	it('MA-35 AC6: reads a whole card, and refuses a wrong field or glyph', () => {
		expect(isHelpCard(env('help', help))).toBe(true);
		expect(isHelpCard(env('help', { ...help, others: 'o' }))).toBe(true);
		expect(isHelpCard(env('notice', help))).toBe(false);
		expect(isHelpCard(env('help', null))).toBe(false);
		expect(isHelpCard(env('help', { ...help, others: 1 }))).toBe(false);
		expect(
			isHelpCard(
				env('help', { ...help, groups: [{ head: 'h', rows: [{ id: 'n', label: 'l', icon: 'nope', run: 'x' }] }] })
			)
		).toBe(false);
		expect(isHelpCard(env('help', { ...help, groups: 'x' }))).toBe(false);
	});
});

describe('MA-35 AC5: the notice', () => {
	it('MA-35 AC5: reads a notice in each of its forms, and refuses a wrong field', () => {
		expect(isNoticeCard(env('notice', notice))).toBe(true);
		expect(isNoticeCard(env('notice', { over: 'o', icon: 'lock', title: 't' }))).toBe(true);
		expect(isNoticeCard(env('help', notice))).toBe(false);
		expect(isNoticeCard(env('notice', 'x'))).toBe(false);
		expect(isNoticeCard(env('notice', { ...notice, icon: 'nope' }))).toBe(false);
		expect(isNoticeCard(env('notice', { ...notice, actions: [{ id: 1 }] }))).toBe(false);
		expect(isNoticeCard(env('notice', { ...notice, bare: 'yes' }))).toBe(false);
		// b1: a plain text button, and the rotate and trending glyphs
		expect(isNoticeCard(env('notice', { ...notice, actions: [{ id: 'q', label: 'Q', plain: true }] }))).toBe(true);
		expect(isNoticeCard(env('notice', { ...notice, actions: [{ id: 'q', label: 'Q', plain: 'yes' }] }))).toBe(false);
		expect(isNoticeCard(env('notice', { ...notice, actions: [{ id: 'a', label: 'A', icon: 'rotate' }] }))).toBe(true);
		expect(isNoticeCard(env('notice', { ...notice, icon: 'trending' }))).toBe(true);
		expect(isNoticeCard(env('notice', { ...notice, lines: [{ icon: 'pause' }] }))).toBe(false);
	});
});
