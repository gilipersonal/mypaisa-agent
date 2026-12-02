import { describe, expect, it } from 'vitest';
import { ChatDraft } from '#lib/components/chat/draft.svelte.ts';
import { provideShell, shellActions, useShell, type ShellParts } from './actions.ts';

describe('the shell’s actions', () => {
	it('are provided only inside the shell', () => {
		expect(() => useShell()).toThrow();
		expect(() => {
			provideShell({ openChat: () => undefined, compose: () => undefined, attachFile: () => undefined });
		}).toThrow();
	});
});

/** The shell's parts as a log of what happened, with a real draft in the composer. */
function harness() {
	const log: string[] = [];
	const draft = new ChatDraft();
	const parts: ShellParts = {
		show: (fromPage) => {
			log.push(`show ${String(fromPage)} with "${draft.text}"`);
			return Promise.resolve();
		},
		send: (question, from) => {
			log.push(`send ${question}${from ? ` from ${from}` : ''}`);
			return Promise.resolve();
		},
		put: (question, from) => {
			draft.put(question, from);
		},
		composed: (from) => log.push(`caret at the end, from ${from}`),
		pick: () => log.push('pick')
	};
	return { log, draft, actions: shellActions(parts) };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe('MA-80 AC1: a page’s Ask fills the composer and never sends', () => {
	it('puts the question in the composer before the chat shows, with the page it came from, and sends nothing', async () => {
		const { log, draft, actions } = harness();
		actions.compose('How is Parag Parikh Flexi Cap doing?', 'Parag Parikh Flexi Cap');
		await settle();
		expect(draft.text).toBe('How is Parag Parikh Flexi Cap doing?');
		expect(draft.from).toBe('Parag Parikh Flexi Cap');
		expect(log).toEqual([
			'show false with "How is Parag Parikh Flexi Cap doing?"',
			'caret at the end, from Parag Parikh Flexi Cap'
		]);
		expect(log.some((l) => l.startsWith('send'))).toBe(false);
	});

	it('replaces what was half typed, and a second Ask replaces the first', () => {
		const { draft, actions } = harness();
		draft.text = 'half a thought';
		actions.compose('What moved our net worth today?', 'Home');
		actions.compose('How did October go against the plan?', 'October');
		expect(draft.text).toBe('How did October go against the plan?');
		expect(draft.from).toBe('October');
	});

	it('a shortcut chip still asks at once, as before; with nothing to ask the chat only shows', async () => {
		const { log, actions } = harness();
		actions.openChat('What’s due this week?', 'Home');
		actions.openChat();
		actions.attachFile();
		await settle();
		expect(log).toEqual([
			'show false with ""',
			'show true with ""',
			'show false with ""',
			'send What’s due this week? from Home',
			'pick'
		]);
	});
});

describe('the composer’s draft (MA-80)', () => {
	it('keeps the page while its words are there, edited or not, and forgets it once they are cleared', () => {
		const draft = new ChatDraft();
		draft.put('What moved our net worth today?', 'Home');
		draft.text = 'What moved our net worth this week?';
		expect(draft.from).toBe('Home');
		draft.text = '   ';
		expect(draft.from).toBeUndefined();
		expect(draft.text).toBe('   ');
	});

	it('says the page once, when the words are sent, and not for a command typed over them', () => {
		const draft = new ChatDraft();
		draft.put('How is Parag Parikh Flexi Cap doing?', 'Parag Parikh Flexi Cap');
		expect(draft.sent('How is Parag Parikh Flexi Cap doing this year?')).toBe('Parag Parikh Flexi Cap');
		expect(draft.sent('And the SIP?')).toBeUndefined();
		draft.put('How did October go against the plan?', 'Budget');
		expect(draft.sent(' /web')).toBeUndefined();
		expect(draft.from).toBeUndefined();
	});
});
