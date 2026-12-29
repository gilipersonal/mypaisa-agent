// MA-496: the card's page as it is drawn, in every state its document can be in, shown and hidden.
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
import { beside, own, tall } from './Card.svelte';
import CardCase from './CardCase.svelte';
import { CASES, type CaseName } from './made-up.ts';

const NAMES = Object.keys(CASES) as CaseName[];
const ROOMS = [
	{ wide: true, width: 1116, height: 624 },
	{ wide: true, width: 720, height: 420 },
	{ wide: false, width: 390, height: 560 },
	{ wide: false, width: 320, height: 300 }
];
const draw = (name: CaseName, more = {}): string => render(CardCase, { props: { sheet: CASES[name], ...more } }).body;

describe('MA-496: the credit card’s own page', () => {
	it.each(NAMES)('MA-496: %s is whole at every width, shown and hidden', (name) => {
		for (const room of ROOMS)
			for (const hidden of [false, true]) {
				const html = draw(name, { ...room, hidden });
				expect(html).not.toMatch(/NaN|undefined|Infinity|\[object/);
				expect(html, 'the raft and the card are always there').toContain('cd-bank');
				expect(html, 'no em dash is read').not.toContain('—');
			}
	});

	it('MA-496: hidden, no amount is in the page, and the wave is the same whatever is left', () => {
		for (const name of NAMES) expect(draw(name, { hidden: true }), name).not.toMatch(/1,?458|£458|£25\b|£40\b|£85\b/);
		const waves = (name: CaseName, hidden: boolean) =>
			[...draw(name, { hidden }).matchAll(/class="cd-wave"[^>]*style="[^"]*"/g)].map((m) => m[0]);
		expect(waves('part', true)).toHaveLength(3);
		expect(waves('part', true)).toEqual(waves('owed', true));
		expect(waves('part', false), 'shown, it is as high as what is left').not.toEqual(waves('owed', false));
	});

	it('MA-496: the boat is a slider with its day in words, and the wave’s height is said too', () => {
		const html = draw('part');
		expect(html).toMatch(/role="slider"/);
		expect(html).toContain('aria-valuetext="Wed 2 Dec. £458 of the £1,458 is left, by Sun 13 Dec."');
		expect(html).toContain('left of');
	});

	it('MA-496: the statements are tabs over one panel; one alone has none', () => {
		const html = draw('clear');
		expect(html.match(/role="tab"/g)).toHaveLength(2);
		expect(html).toContain('not in yet');
		expect(html).toMatch(/id="c-cd-days"[^>]*role="tabpanel"/);
		expect(draw('first')).not.toContain('role="tab"');
		expect(draw('noDue')).not.toContain('role="tabpanel"');
	});

	it('MA-496: "Paid in full" has a day only when one is sent', () => {
		expect(draw('paidDay')).toContain('Wed 18 Nov');
		expect(draw('clear')).toContain('was due Fri 20 Nov');
		expect(draw('credit')).toContain('Nothing to pay');
	});

	it('MA-496: a card in credit is so much in credit, never less than nothing owed', () => {
		const html = draw('credit');
		expect(html).not.toMatch(/[-−]£40|owed today/i);
		expect(html).toMatch(/£40[\s\S]*in credit/);
	});

	it('MA-496: paid, and spent since: the picture and its leaves say both, each of its own day', () => {
		for (const room of ROOMS.slice(0, 3)) {
			const html = draw('spentSince', room);
			const seen = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
			expect(seen).toContain('Paid in full Tue 24 Nov');
			expect(seen).toMatch(/£85 spent since/);
			expect(seen).not.toMatch(/days? left, due|from today/);
		}
		expect(draw('owed')).not.toContain('spent since');
	});

	it('MA-496: a figure an admin may correct keeps its row; otherwise the leaves say it once', () => {
		expect(draw('owed')).not.toContain('data-frame="stats"');
		const sheet = structuredClone(CASES.owed);
		for (const s of sheet.sections)
			if (s.kind === 'stats' && s.stats[0]) s.stats[0].edit = { field: 'balance' } as never;
		expect(render(CardCase, { props: { sheet } }).body).toContain('data-frame="stats"');
	});

	it('MA-496: what it asks of the frame, and samples that are the card’s own', () => {
		expect([beside, own, tall]).toEqual([[], ['stats'], 624]);
		for (const name of NAMES) expect((CASES[name].drawn.draw as CardDraw).kind).toBe('card');
	});
});
