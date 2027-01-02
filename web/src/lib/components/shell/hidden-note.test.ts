// QA2-h6: a viewer who presses Show amounts is told why nothing changes.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import HiddenNoteCase from './HiddenNoteCase.svelte';
import { PrivacyMode } from './privacy.svelte.ts';

const drawn = (mode: PrivacyMode): string => render(HiddenNoteCase, { props: { mode } }).body;
const WORDS = 'Amounts stay hidden for viewers.';

describe('the eye, pressed by a viewer', () => {
	it('QA2-h6: it says in a few words that amounts stay hidden, to an eye and a screen reader', () => {
		const mode = new PrivacyMode(undefined);
		mode.hold();
		// the line is there, empty, before there is anything to say: a screen reader hears what is then written in it
		expect(drawn(mode)).toMatch(/<p[^>]* role="status"/);
		expect(drawn(mode)).not.toContain(WORDS);
		mode.toggle();
		expect(drawn(mode)).toContain(WORDS);
	});
	it('QA2-h6: nobody else is told it, nor a viewer once the page that hid them has gone', () => {
		const mode = new PrivacyMode(undefined);
		mode.toggle();
		expect(drawn(mode)).not.toContain(WORDS);
		const release = mode.hold();
		mode.toggle();
		release();
		expect(drawn(mode)).not.toContain(WORDS);
	});
	it('QA2-h6: the shell has it, for the eye is on every page', () => {
		expect(readFileSync(new URL('AppShell.svelte', import.meta.url), 'utf8')).toContain('<HiddenNote />');
	});
});
