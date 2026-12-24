import { describe, expect, it } from 'vitest';
import { Places, screenOf } from './places.ts';

const at = (path: string) => new URL(path, 'http://app.test');

describe('MA-473 AC2: a page opens at its top, and one gone back to where it was left', () => {
	it('MA-473 AC2: a filter, a file over the page and a kind’s list over it are the same screen; a chosen row is another', () => {
		expect(screenOf(at('/assets/kind/deposits'))).toBe('/assets');
		expect(screenOf(at('/assets/a1'))).toBe('/assets/a1');
		expect(screenOf(at('/audit?who=arun&range=all'))).toBe('/audit');
		expect(screenOf(at('/audit?row=12&open=f1'))).toBe('/audit?row=12');
		expect(screenOf(at('/audit?tab=files&file=f1'))).toBe('/audit?file=f1');
		expect(screenOf(at('/activity?run=r1'))).toBe('/activity?run=r1');
	});

	it('MA-473 AC2: the page’s own way back finds the list where it was left, and what opened the record', () => {
		const p = new Places<string>();
		p.leave(at('/assets'), { top: 1400, opener: 'the deposit’s row' });
		expect(p.arrive(at('/assets'), at('/assets/a1'), false)).toEqual({ top: 0 });
		p.leave(at('/assets/a1'), { top: 300, opener: 'All assets' });
		expect(p.arrive(at('/assets/a1'), at('/assets'), false)).toEqual({ top: 1400, opener: 'the deposit’s row' });
		// opened again, the record starts at its top, not where it was left
		p.leave(at('/assets'), { top: 1500 });
		expect(p.arrive(at('/assets'), at('/assets/a1'), false)).toEqual({ top: 0 });
	});

	it('MA-473 AC2: the browser’s Back and Forward do the same', () => {
		const p = new Places();
		p.leave(at('/debts'), { top: 640 });
		p.arrive(at('/debts'), at('/debts/car'), false);
		p.leave(at('/debts/car'), { top: 220 });
		expect(p.arrive(at('/debts/car'), at('/debts'), true)).toEqual({ top: 640 });
		p.leave(at('/debts'), { top: 640 });
		expect(p.arrive(at('/debts'), at('/debts/car'), true)).toEqual({ top: 220 });
	});

	it('MA-473 AC2: an account opened from every investment goes back there, then to the list', () => {
		const p = new Places();
		p.leave(at('/assets'), { top: 900 });
		p.arrive(at('/assets'), at('/assets/investments'), false);
		p.leave(at('/assets/investments'), { top: 500 });
		p.arrive(at('/assets/investments'), at('/assets/isa'), false);
		p.leave(at('/assets/isa'), { top: 80 });
		expect(p.arrive(at('/assets/isa'), at('/assets/investments'), false)?.top).toBe(500);
		p.leave(at('/assets/investments'), { top: 510 });
		expect(p.arrive(at('/assets/investments'), at('/assets'), false)?.top).toBe(900);
	});

	it('MA-473 AC2: nothing moves while the screen stays: a filter, a kind’s list or a file opened over it', () => {
		const p = new Places();
		expect(p.arrive(at('/audit'), at('/audit?who=arun'), false)).toBeUndefined();
		expect(p.arrive(at('/assets'), at('/assets/kind/cash'), false)).toBeUndefined();
		expect(p.arrive(at('/audit?row=3'), at('/audit?row=3&open=f1'), false)).toBeUndefined();
	});

	it('MA-473 AC2: a page chosen in the sidebar starts at its top, even the one before this', () => {
		const p = new Places();
		p.leave(at('/assets'), { top: 700 });
		expect(p.arrive(at('/assets'), at('/debts'), false)).toEqual({ top: 0 });
		p.leave(at('/debts'), { top: 100 });
		expect(p.arrive(at('/debts'), at('/assets'), false)).toEqual({ top: 0 });
	});

	it('MA-473 AC2: the first page, and one gone back to that was never left here, start at the top', () => {
		const p = new Places();
		expect(p.arrive(undefined, at('/assets/a1'), false)).toEqual({ top: 0 });
		expect(p.arrive(at('/assets/a1'), at('/assets'), true)).toEqual({ top: 0 });
	});
});
