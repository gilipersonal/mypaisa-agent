/** MA-35 AC1 (b1, boards 3 and 13): the welcome's and "You’re set up."'s opening words are drawn in bold. */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '#lib/chat/timeline.ts';
import MessageCase from './MessageCase.svelte';

const agent = (text: string, lead?: string): ChatMessage => ({
	id: 'a',
	role: 'agent',
	at: '2026-12-02T19:32:00Z',
	text,
	phase: 'done',
	...(lead ? { lead } : {})
});
/** Removes every match, again and again until none is left. */
function stripAll(s: string, pattern: RegExp): string {
	let out = s;
	for (let before = ''; before !== out;) {
		before = out;
		out = out.replace(pattern, '');
	}
	return out;
}
const words = (m: ChatMessage, hidden = false) =>
	stripAll(
		/<div class="ait">(.*?)<\/div>/s.exec(render(MessageCase, { props: { message: m, hidden } }).body)?.[1] ?? '',
		/<!--[^>]*-->/g
	).trim();

describe('MA-35 AC1: a reply’s opening words in bold', () => {
	it('MA-35 AC1: “Welcome to MyPaisa.” bold, the rest as it was', () => {
		expect(words(agent('Welcome to MyPaisa. You’re the first one here.', 'Welcome to MyPaisa.'))).toBe(
			'<b>Welcome to MyPaisa.</b> You’re the first one here.'
		);
		expect(words(agent('Hello.'))).toBe('Hello.');
	});

	it('MA-35 AC1: Hide amounts still masks the words after the bold ones', () => {
		expect(words(agent('You’re set up. Balanced, £22,925.', 'You’re set up.'), true)).not.toContain('22,925');
	});
});
