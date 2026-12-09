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

const member = (text: string, amounts?: ChatMessage['amounts']): ChatMessage => ({
	id: 'm',
	role: 'member',
	at: '2026-12-02T19:32:00Z',
	text,
	...(amounts ? { amounts } : {})
});
const bubble = (m: ChatMessage, hidden: boolean) =>
	/<div class="me">(.*?)<\/div>/s.exec(render(MessageCase, { props: { message: m, hidden } }).body)?.[1] ?? '';
/** The member's bubble as it reads: tags and comments taken out. */
const said = (m: ChatMessage, hidden: boolean) =>
	stripAll(stripAll(bubble(m, hidden), /<!--[^>]*-->/g), /<[^>]+>/g).trim();

describe('MA-372 AC2: the member’s own message hides a bare amount', () => {
	it('MA-372 AC2: “I put 200 into Balanced” reads “I put •••• into Balanced” with Hide amounts on (h1, board 3)', () => {
		expect(said(member('I put 200 into Balanced today'), true)).toBe('I put •••• into Balanced today');
		expect(said(member('paid 1,450 on the mortgage'), true)).toBe('paid •••• on the mortgage');
		expect(said(member('I put 200 into Balanced today'), false)).toBe('I put 200 into Balanced today');
	});

	it('MA-372 AC2: an answer the chat read as an amount is hidden where it stands; one it did not read stays (R1-f2)', () => {
		expect(said(member('200', [{ from: 0, to: 3 }]), true)).toBe('••••');
		expect(said(member('it is 2600', [{ from: 6, to: 10 }]), true)).toBe('it is ••••');
		expect(said(member('5'), true)).toBe('5');
		expect(said(member('200', [{ from: 0, to: 3 }]), false)).toBe('200');
	});

	it('MA-372 AC2: words that are not money stay in the member’s message', () => {
		expect(said(member('I have 2 holdings, due on the 20th of 2026 at 09:30'), true)).toBe(
			'I have 2 holdings, due on the 20th of 2026 at 09:30'
		);
	});

	it('MA-372 AC2: a hidden figure is drawn so a screen reader hears “hidden”, as the boards draw it (R1-f6)', () => {
		expect(stripAll(bubble(member('I put 200 into Balanced today'), true), /<!--[^>]*-->/g)).toMatch(
			/I put <span role="img" aria-label="hidden">••••<\/span> into Balanced today/
		);
		expect(bubble(member('I put 200 into Balanced today'), false)).not.toContain('role="img"');
	});

	it('MA-372 AC2: a reply that repeats a bare amount hides it too', () => {
		expect(words(agent('You put 200 into Balanced: about 10.8 units.'), true)).toBe(
			'You put •••• into Balanced: about •••• units.'
		);
	});
});
