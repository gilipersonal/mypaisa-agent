/** MA-35 (b1; board Web v4 · Chat basics): a folded setup line as the chat draws it. One that can reopen is a button
 * saying "Change"; one that cannot (the owner's lines once the setup ends, a holding's line) is no button and says no
 * "Change" (review round 2, R2-f10); each answer reads "label: value" (R2-f56). */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { QuestionCard as Card } from '#lib/cards/flow.ts';
import QuestionCard from './QuestionCard.svelte';
import { foldLabel } from './fold.ts';

const folded = (fixed: boolean): Card => ({
	type: 'question',
	version: 1,
	id: 'setup.fold',
	fallback: 'f',
	body: {
		over: 'Setup',
		title: 'Setup · saved as you answered',
		state: 'folded',
		answers: [],
		fold: {
			head: 'Setup · saved as you answered',
			rows: [
				{ label: 'Base currency', value: 'Pounds (GBP)' },
				{ label: 'What you hold', value: 'Later' }
			],
			...(fixed ? { fixed: true } : {})
		}
	}
});
const draw = (card: Card) => render(QuestionCard, { props: { card, onTap: () => undefined } }).body;

describe('MA-35 AC1: a folded setup line', () => {
	it('MA-35 AC1: a line that reopens is a button named by its answers and “Change” (R2-f56: label, colon, value)', () => {
		const html = draw(folded(false));
		expect(html).toMatch(/<button[^>]*class="cc gf-fold/);
		expect(html).toContain('aria-label="Base currency: Pounds (GBP), What you hold: Later. Change"');
	});

	it('MA-35 AC1: a line that cannot reopen is no button and says no “Change” (R2-f10)', () => {
		const html = draw(folded(true));
		expect(html).not.toContain('<button');
		expect(html).not.toContain('Change');
		expect(html).toMatch(/<div[^>]*class="cc gf-fold[^"]*"[^>]*role="group"/);
		expect(html).toContain('aria-label="Base currency: Pounds (GBP), What you hold: Later."');
	});

	it('MA-35 AC1: while it saves, the line says so in place of Change', () => {
		const fold = { rows: [{ label: 'How often', value: 'A daily summary' }], saving: true };
		expect(foldLabel(fold)).toBe('How often: A daily summary. Saving your answer…');
		expect(foldLabel({ ...fold, saving: false, fixed: true })).toBe('How often: A daily summary.');
	});
});
