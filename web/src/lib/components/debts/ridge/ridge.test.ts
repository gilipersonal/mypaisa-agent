// MA-496: what the range is without a mouse, a screen or an eye on it.
import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { cutSheet } from './cut.ts';
import { layOut } from './lay.ts';
import { household, payoffs, TODAY } from './made.ts';
import Mark from './Mark.svelte';
import type { RangeProps } from './props.ts';
import Ridge from './Ridge.svelte';
import Sheet from './Sheet.svelte';
import Small from './Small.svelte';

const { t, sheets, marks = [] } = household();
const props: RangeProps = {
	t,
	sheets,
	marks,
	now: TODAY,
	at: TODAY + 9,
	hidden: false,
	label: 'Walk through the months',
	valuetext: (m) => `${String(m - TODAY)} months from now`
};

describe('MA-496: the range for a keyboard and a screen reader', () => {
	it('MA-496: the walk is a slider that says its month in words, before any picture is drawn', () => {
		const { body } = render(Ridge, { props });
		expect(body).toMatch(/role="slider"/);
		expect(body).toContain('tabindex="0"');
		expect(body).toContain('aria-label="Walk through the months"');
		expect(body).toContain('aria-valuemin="0"');
		expect(body).toContain(`aria-valuemax="${String(t.length - 1)}"`);
		expect(body).toContain('aria-valuenow="9"');
		expect(body).toContain('aria-valuetext="9 months from now"');
	});

	it('MA-496: a picture for reading alone has no slider and no walker', () => {
		const { body } = render(Ridge, { props: { ...props, walker: false } });
		expect(body).not.toContain('slider');
		expect(body).toContain('still');
	});

	it('MA-496: a mark that can be pressed is a button with its own words; one that cannot is no button', () => {
		const press = render(Ridge, { props: { ...props, onmark: vi.fn() } }).body;
		expect(press.match(/<button/g)).toHaveLength(marks.length);
		expect(press).toContain('aria-label="mortgage ends"');
		expect(render(Ridge, { props }).body).not.toContain('<button');
		const notches = Array.from({ length: 60 }, (_, i) => ({
			id: `n${String(i)}`,
			t: TODAY + i,
			kind: 'notch' as const,
			say: ''
		}));
		expect(render(Ridge, { props: { ...props, marks: notches, onmark: vi.fn() } }).body).not.toContain('<button');
	});

	it.each(['end', 'flag', 'lamp', 'notch'] as const)('MA-496: a mark of the kind %s has its own look', (kind) => {
		const mark = { id: 'a', t: TODAY, kind, tone: 'c2' as const, say: 'Overpaid' };
		for (const up of [0, 2, null]) {
			const { body } = render(Mark, { props: { mark, nth: 1, up, big: true, press: () => undefined } });
			expect(body).toContain(kind);
			expect(body).toContain('aria-label="Overpaid"');
		}
	});
});

describe('MA-496: a sheet of the range', () => {
	const lay = layOut(payoffs({ width: 1156, height: 632 }));
	const drawn = (j: number, nth: number): string => {
		const cut = cutSheet(lay, j);
		if (!cut) throw new Error('no sheet');
		return render(Sheet, { props: { id: 's', cut, nth, ground: lay.ground, shared: 'x', on: j > 0 } }).body;
	};

	it('MA-496: its land and its torn leaves are drawn inside its own edge, and its edge over them', () => {
		const body = drawn(1, 0);
		const inside = body.indexOf('<g clip-path="url(#s-in)">');
		expect(inside).toBeGreaterThan(0);
		expect(body.indexOf('rz-fold')).toBeGreaterThan(inside);
		expect(body.match(/rz-leaf\d/g)).toHaveLength(3);
		expect(body.indexOf('rz-edge')).toBeGreaterThan(body.lastIndexOf('rz-leaf'));
	});

	it('MA-496: a print is only for one with no land to tell it by', () => {
		expect(drawn(2, 1)).not.toContain('x-print');
		const thin = layOut(household());
		const j = thin.sheets.findIndex((s, i) => i > 0 && s.nth > 0 && cutSheet(thin, i)?.inside === null);
		const cut = cutSheet(thin, j);
		if (!cut) throw new Error('none is thin');
		const props = { id: 's', cut, nth: 1, ground: thin.ground, shared: 'x', on: true };
		expect(render(Sheet, { props }).body).toContain('x-print-1');
	});
});

describe('MA-496: the range in small', () => {
	it('MA-496: it is a picture with nothing in it to read out, and no two on a page share an id', () => {
		const one = { t, sheets, width: 164, height: 78, most: 1.25, hidden: false };
		const { body } = render(Small, { props: one });
		expect(body).toContain('aria-hidden="true"');
		expect(body).not.toMatch(/NaN|undefined|<button|role=/);
		const ids = [...body.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
		expect(new Set(ids).size).toBe(ids.length);
	});
});
