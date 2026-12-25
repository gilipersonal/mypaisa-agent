// MA-477: sliding along Home's line, by mouse, finger and key, with made-up presses over the page's own choice. The line
// is drawn 226 px wide from x = 100, a pixel a month on the board's household, so a press's x says its month.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Home } from '#lib/wealth/home.ts';
import { HomeChoice } from './choice.svelte.ts';
import { REST_MS, SIDEWAYS_PX, Slide, type Key, type Press } from './slide.ts';

const BOARD = fileURLToPath(new URL('../../../../../../backend/tests/golden/home-page/board.json', import.meta.url));
const LEFT = 100;

function line(width = 226) {
	const { page } = JSON.parse(readFileSync(BOARD, 'utf8')) as Home;
	if (!page) throw new Error('no page');
	const choice = new HomeChoice(() => page);
	const moved = vi.fn();
	const capture = vi.fn();
	const plot = {
		getBoundingClientRect: () => ({ left: LEFT, width }),
		setPointerCapture: capture
	} as unknown as EventTarget;
	const slide = new Slide(() => choice, moved);
	const press =
		(pointerType: string) =>
		(month: number, y = 50, more: Partial<Press> = {}): Press => ({
			pointerType,
			pointerId: 1,
			isPrimary: true,
			button: 0,
			clientX: LEFT + month,
			clientY: y,
			currentTarget: plot,
			...more
		});
	const type = (key: string, more: Partial<Key> = {}) => {
		const preventDefault = vi.fn();
		slide.key({ key, shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, preventDefault, ...more });
		return preventDefault;
	};
	return { choice, slide, moved, capture, mouse: press('mouse'), touch: press('touch'), type };
}

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	vi.useRealTimers();
});

describe('MA-477: a mouse on the line', () => {
	it('MA-477 AC3: moving reads each month and keeps none; leaving goes back to the one kept', () => {
		const { choice, slide, moved, mouse } = line();
		choice.pick(12);
		slide.move(mouse(40));
		expect([choice.at, choice.picked]).toEqual([40, 12]);
		slide.move(mouse(41));
		expect(choice.at).toBe(41);
		slide.leave(mouse(41));
		expect([choice.at, choice.reading]).toEqual([12, undefined]);
		expect(moved.mock.calls).toEqual([['mouse'], ['mouse'], ['mouse']]);
	});

	it('MA-477 AC3: a click keeps the month under it, and it stays when the mouse has gone', () => {
		const { choice, slide, mouse } = line();
		slide.move(mouse(43));
		slide.down(mouse(43));
		slide.up(mouse(43));
		slide.leave(mouse(43));
		expect([choice.at, choice.picked]).toEqual([43, 43]);
	});

	it('MA-477 AC3: a drag across keeps the month it is let go at, and holds the line while it strays off it', () => {
		const { choice, slide, mouse, capture } = line();
		slide.down(mouse(20));
		expect(capture).toHaveBeenCalledOnce();
		slide.move(mouse(90));
		expect([choice.at, choice.picked]).toEqual([90, 0]);
		slide.move(mouse(95, 400));
		slide.up(mouse(95, 400));
		expect([choice.at, choice.picked]).toEqual([95, 95]);
		slide.leave(mouse(95));
		expect(choice.at).toBe(95);
	});

	it('MA-477 AC3: another button, or one let go that was never pressed here, keeps nothing', () => {
		const { choice, slide, moved, mouse } = line();
		slide.down(mouse(20, 50, { button: 2 }));
		slide.up(mouse(20, 50, { button: 2 }));
		slide.up(mouse(20));
		expect(choice.picked).toBe(0);
		expect(moved).not.toHaveBeenCalled();
	});

	it('MA-477 AC3: past either end it holds to today and to the last month', () => {
		const { choice, slide, mouse } = line();
		slide.move(mouse(400));
		expect(choice.at).toBe(226);
		slide.move(mouse(-30));
		expect(choice.at).toBe(0);
	});

	it('MA-477 AC3: a line not laid out yet reads today', () => {
		const { choice, slide, mouse } = line(0);
		slide.move(mouse(40));
		expect(choice.at).toBe(0);
	});
});

describe('MA-477: a finger on the line', () => {
	it('MA-477 AC3: sliding sideways reads the month under it and keeps the one it is lifted at', () => {
		const { choice, slide, moved, capture, touch } = line();
		slide.down(touch(20));
		slide.move(touch(20 + SIDEWAYS_PX - 1));
		expect(choice.reading).toBeUndefined();
		slide.move(touch(20 + SIDEWAYS_PX));
		expect(choice.reading).toBe(28);
		expect(capture).toHaveBeenCalledExactlyOnceWith(1);
		slide.move(touch(80, 58));
		expect([choice.at, choice.picked]).toEqual([80, 0]);
		slide.up(touch(80, 58));
		expect([choice.picked, choice.reading]).toEqual([80, undefined]);
		expect(moved).toHaveBeenLastCalledWith('touch');
	});

	it('MA-477 AC7: moving up or down is the page scrolling: nothing is read, and nothing kept when it is lifted', () => {
		const { choice, slide, moved, capture, touch } = line();
		slide.down(touch(60));
		slide.move(touch(62, 70));
		slide.move(touch(69, 90));
		slide.up(touch(69, 90));
		expect([choice.at, choice.picked]).toEqual([0, 0]);
		expect(moved).not.toHaveBeenCalled();
		expect(capture).not.toHaveBeenCalled();
	});

	it('MA-477 AC7: a touch the browser takes to scroll goes back to the month kept, and its rest never answers', () => {
		const { choice, slide, moved, touch } = line();
		choice.pick(12);
		slide.down(touch(60));
		slide.cancel(touch(60));
		vi.advanceTimersByTime(REST_MS * 2);
		expect(choice.at).toBe(12);
		expect(moved).not.toHaveBeenCalled();
		slide.down(touch(60));
		slide.move(touch(90));
		expect(choice.at).toBe(90);
		slide.cancel(touch(90));
		expect([choice.at, choice.reading]).toEqual([12, undefined]);
	});

	it('MA-477 AC3: a finger resting on the line reads the month under it, then slides from there', () => {
		const { choice, slide, touch } = line();
		slide.down(touch(60));
		vi.advanceTimersByTime(REST_MS - 1);
		expect(choice.reading).toBeUndefined();
		vi.advanceTimersByTime(1);
		expect(choice.reading).toBe(60);
		slide.move(touch(61));
		expect(choice.reading).toBe(61);
		slide.up(touch(61));
		expect(choice.picked).toBe(61);
	});

	it('MA-477 AC3: one already sliding is not taken back to where it began by its rest', () => {
		const { choice, slide, touch } = line();
		slide.down(touch(20));
		slide.move(touch(90));
		vi.advanceTimersByTime(REST_MS * 2);
		expect(choice.at).toBe(90);
	});

	it('MA-477 AC3: a quick tap keeps the month under it', () => {
		const { choice, slide, touch } = line();
		slide.down(touch(26));
		slide.up(touch(27, 53));
		vi.advanceTimersByTime(REST_MS * 2);
		expect([choice.at, choice.picked, choice.reading]).toEqual([27, 27, undefined]);
	});

	it('MA-477 AC3: a second finger changes nothing', () => {
		const { choice, slide, touch } = line();
		slide.down(touch(20));
		slide.move(touch(60));
		const second = { pointerId: 2, isPrimary: false };
		slide.down(touch(200, 50, second));
		slide.move(touch(210, 50, second));
		slide.up(touch(210, 50, second));
		expect([choice.at, choice.picked]).toEqual([60, 0]);
		slide.cancel(touch(210, 50, second));
		expect(choice.at, 'the first still slides').toBe(60);
		slide.move(touch(70));
		slide.up(touch(70));
		expect(choice.picked).toBe(70);
	});

	it('MA-477 AC3: a mouse passing over while a finger slides changes nothing', () => {
		const { choice, slide, touch, mouse } = line();
		slide.down(touch(20));
		slide.move(touch(60));
		const other = { pointerId: 9 };
		slide.move(mouse(150, 50, other));
		slide.leave(mouse(150, 50, other));
		expect([choice.at, choice.picked]).toEqual([60, 0]);
		slide.up(touch(60));
		expect(choice.picked).toBe(60);
	});

	it('MA-477 AC3: one that rests is held to the line, so it may stray off it, as one that slides is', () => {
		const { slide, capture, touch } = line();
		slide.down(touch(60));
		expect(capture).not.toHaveBeenCalled();
		vi.advanceTimersByTime(REST_MS);
		expect(capture).toHaveBeenCalledExactlyOnceWith(1);
	});

	it('MA-477 AC3: a finger the browser will not hold to the line still slides along it', () => {
		const { choice, slide, capture, touch } = line();
		capture.mockImplementation(() => {
			throw new DOMException('gone', 'NotFoundError');
		});
		slide.down(touch(20));
		slide.move(touch(50));
		expect(choice.at).toBe(50);
	});

	it('MA-477 AC3: a finger leaving the line is not a mouse leaving it: the month it reads stays', () => {
		const { choice, slide, touch } = line();
		slide.down(touch(20));
		slide.move(touch(50));
		slide.leave(touch(50));
		expect(choice.at).toBe(50);
	});

	it('MA-477 AC3: once the line has gone from the page, a finger still on it does nothing', () => {
		const { choice, slide, touch } = line();
		slide.down(touch(20));
		slide.stop();
		vi.advanceTimersByTime(REST_MS * 2);
		slide.move(touch(60));
		slide.up(touch(60));
		expect([choice.at, choice.picked]).toEqual([0, 0]);
	});
});

describe('MA-477: the keys on the line', () => {
	it.each([
		['ArrowRight', {}, 41],
		['ArrowUp', {}, 41],
		['ArrowLeft', {}, 39],
		['ArrowDown', {}, 39],
		['ArrowRight', { shiftKey: true }, 52],
		['PageUp', {}, 52],
		['PageDown', {}, 28],
		['Home', {}, 0],
		['End', {}, 226],
		['Escape', {}, 0]
	])('MA-477 AC3: %s %o goes from month 40 to %i and keeps it', (key, more, to) => {
		const { choice, moved, type } = line();
		choice.pick(40);
		expect(type(key, more)).toHaveBeenCalledOnce();
		expect([choice.at, choice.picked]).toEqual([to, to]);
		expect(moved).toHaveBeenCalledExactlyOnceWith('key');
	});

	it('MA-477 AC7: any other key, one held with a modifier, and Escape at today are left to the browser', () => {
		const { choice, moved, type } = line();
		for (const prevented of [
			type('Tab'),
			type('a'),
			type('Escape'),
			type('ArrowLeft', { altKey: true }),
			type('ArrowRight', { metaKey: true }),
			type('End', { ctrlKey: true })
		])
			expect(prevented).not.toHaveBeenCalled();
		expect(choice.at).toBe(0);
		expect(moved).not.toHaveBeenCalled();
	});

	it('MA-477 AC3: a key goes on from the month a mouse is reading, and keeps where it lands', () => {
		const { choice, slide, mouse, type } = line();
		slide.move(mouse(70));
		type('ArrowRight');
		expect([choice.at, choice.picked, choice.reading]).toEqual([71, 71, undefined]);
	});

	it('MA-477 AC3: it needs no one listening', () => {
		const { choice } = line();
		const slide = new Slide(() => choice);
		slide.key({
			key: 'End',
			shiftKey: false,
			altKey: false,
			ctrlKey: false,
			metaKey: false,
			preventDefault: () => undefined
		});
		expect(choice.picked).toBe(226);
	});
});
