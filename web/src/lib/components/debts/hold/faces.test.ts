import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CardDraw } from '#lib/wealth/debt-drawn.ts';
import {
	canvasPaper,
	cardWords,
	carve,
	fontsIn,
	inkPaper,
	printBack,
	printFront,
	shapePaper,
	type CardWords
} from './faces.ts';
import { drawable, written } from './letters.ts';
import { allOf, cardOf, ink, pageOf } from './testing.ts';

const wordsOf = (state: string, hidden = false): CardWords => {
	const d = cardOf(state);
	return cardWords(d, d.draw, hidden);
};
const changed = (statement: Partial<NonNullable<CardDraw['statement']>>, state: CardDraw['state']): CardWords => {
	const d = cardOf('part');
	if (!d.draw.statement) throw new Error('no statement');
	return cardWords(d, { ...d.draw, state, statement: { ...d.draw.statement, ...statement } }, false);
};

describe('what a card says', () => {
	it('MA-505: its front is what is owed today, its back the statement and what became of it', () => {
		expect(wordsOf('part')).toEqual({
			title: 'Travel card',
			front: { head: 'Owed today', figure: '£900' },
			back: { head: 'Statement · Fri 4 Dec', figure: '£1,300', foot: '£900 left, due Tue 29 Dec' }
		});
	});
	it('MA-505: in credit and owing nothing have a tick', () => {
		expect(wordsOf('credit').front).toMatchObject({ head: 'In credit', tick: true });
		expect(wordsOf('cleared_on_a_day').back?.foot).toMatch(/^Paid in full \w{3} \d/);
		expect(wordsOf('cleared_on_a_day').front).toEqual({ head: 'Owed today', figure: '£0', tick: true });
	});
	it('MA-505: with no currency on record nothing is a word', () => {
		expect(wordsOf('no_statement')).toMatchObject({ front: { figure: 'Nothing', word: true }, back: null });
	});
	it('MA-505: a statement says whether it is due, was due or is paid', () => {
		expect(wordsOf('owed').back?.foot).toMatch(/^Due /);
		expect(changed({ due: '2026-12-01' }, 'owed').back?.foot).toBe('Was due Tue 1 Dec');
		expect(changed({ leftY: 0 }, 'owed').back).toMatchObject({ foot: 'Paid in full', tick: true });
		const d = cardOf('part');
		const bare = { ...d.draw, state: 'owed', statement: { day: '2026-12-04', fig: d.draw.statement?.fig } };
		expect(cardWords(d, bare as CardDraw, false).back?.foot).toBeUndefined();
	});
	it('MA-505: hidden, no amount is on either side', () => {
		const { front, back } = wordsOf('part', true);
		expect([front.figure, back?.figure, back?.foot].join(' ')).not.toMatch(/900|1,300|1300/);
	});
	it('MA-505: every letter it can be asked for is drawn, hidden or not', () => {
		for (const state of ['part', 'owed', 'credit', 'cleared_on_a_day', 'no_statement', 'spent_since'])
			for (const hidden of [false, true]) {
				const { title, front, back } = wordsOf(state, hidden);
				const all = [title, front.head, front.figure, back?.head, back?.figure, back?.foot].map((one) => one ?? '');
				for (const text of all) expect(drawable(text), text).toBe(true);
			}
		expect(drawable('₹1,20,000.50 · $5 €9')).toBe(true);
		expect(drawable('日')).toBe(false);
	});
});

describe('what they are written on', () => {
	it('MA-505: both sides and the stone are put on a canvas', () => {
		const { c, said } = ink();
		const paper = inkPaper(c, ({ size }) => `${String(size)}px x`);
		printFront(paper, wordsOf('credit'), false);
		printBack(paper, wordsOf('part'), true);
		carve(paper, '1 Aug 2026', false);
		const text = said.filter((one) => one.startsWith('fillText')).join('\n');
		for (const word of ['Lotus card', 'In credit', 'Statement · Fri 4 Dec', '£1,300', '1 Aug 2026'])
			expect(text).toContain(word);
		expect(said.some((one) => one.startsWith('arc'))).toBe(true);
	});
	it('MA-505: the same are shapes where nothing can be written on a canvas', () => {
		const sheet = shapePaper();
		printFront(sheet.paper, wordsOf('no_statement'), true);
		printBack(sheet.paper, wordsOf('no_statement'), true);
		printBack(sheet.paper, wordsOf('owed'), false);
		const all = allOf(sheet.shapes);
		expect(all.length).toBeGreaterThan(40);
		expect(all.some(({ at }) => Object.values(at).join(' ').includes('NaN'))).toBe(false);
	});
	it('MA-505: a word too long for its place is narrowed, never cut', () => {
		const look = { x: 0, y: 100, size: 60, colour: 'red' };
		const long = written('A long name', look);
		const tight = written('A long name', { ...look, max: 100 });
		expect(tight.kids.length).toBe(long.kids.length);
		const scale = (at: unknown): number => Number(/scale\((\S+)/.exec(String(at))?.[1]);
		expect(scale(tight.at.transform)).toBeLessThan(scale(long.at.transform));
		expect(String(written('1 Aug', { ...look, to: 'center' }).at.transform)).toMatch(/translate\(-/);
		expect(written('', look).kids).toEqual([]);
	});
});

describe('where there is a page', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});
	it('MA-505: without one there is no canvas and nothing waits', () => {
		const then = vi.fn();
		fontsIn(then);
		expect(canvasPaper(10, 10)).toBeNull();
		expect(then).not.toHaveBeenCalled();
	});
	it('MA-505: with one the letters are waited for, and a canvas with no pen is none', async () => {
		const { c, said } = ink();
		const page = pageOf(c);
		vi.stubGlobal('getComputedStyle', page.getComputedStyle);
		vi.stubGlobal('document', page.document);
		const then = vi.fn();
		fontsIn(then);
		await vi.waitFor(() => {
			expect(then).toHaveBeenCalledOnce();
		});
		const sheet = canvasPaper(10, 20);
		sheet?.clear();
		sheet?.paper.write('1', { x: 0, y: 0, size: 10, colour: 'red' });
		expect(said).toEqual(['clearRect 0 0 10 20', 'fillText 1 0 0 ']);
		expect(sheet?.canvas).toMatchObject({ width: 10, height: 20 });
		vi.stubGlobal('document', pageOf(null).document);
		expect(canvasPaper(10, 20)).toBeNull();
	});
});
