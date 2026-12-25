// MA-484 (2a, Follow the money): the pieces a kind's bar goes off in, and where they are drawn: under the record each
// stands for, never with amounts hidden or in a copy with no shares.
import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { ListGroup, ListRow } from '#lib/wealth/records.ts';
import type { KindTrail } from '#lib/wealth/trail.ts';
import { pieceTone, piecesOf } from './kind-pieces.ts';
import TrailCases from './TrailCases.svelte';

const money = (amount: string) => ({ amount, currency: 'GBP' as const });
const row = (id: string, part?: number): ListRow => ({
	...{ id, href: `/assets/${id}`, lead: 'AA', name: `Record ${id}`, note: 'Akash', fig: money('10') },
	...(part === undefined ? {} : { part })
});
const kind = (parts: (number | undefined)[], more: Partial<ListGroup> = {}): ListGroup => ({
	...{ id: 'deposits', label: `Deposits · ${String(parts.length)}`, tone: 'c5', total: money('100'), share: 0.4 },
	rows: parts.map((part, i) => row(`r${String(i)}`, part)),
	...more
});
const rest = (part?: number) => ({
	...{ label: 'The other 4 deposits', total: money('30') },
	...(part === undefined ? {} : { part })
});
const all = { href: '/assets/kind/deposits', label: 'Show all 7 deposits' };
const SEVEN = kind([0.4, 0.2, 0.1, 0.1, 0.1, 0.05, 0.05], { rest: rest(0.3), all });
const BAR: KindTrail = { kept: 0.3, up: 0.1, down: 0.05, rest: 0.1 };

describe('which pieces a kind has', () => {
	it('MA-484: one for each record shown, as long as its part, end to end along the bar, the last for the rest', () => {
		const pieces = piecesOf(SEVEN, 3, false);
		expect(Object.keys(pieces?.rows ?? {})).toEqual(['r0', 'r1', 'r2']);
		const drawn = [...Object.values(pieces?.rows ?? {}), pieces?.rest];
		expect(drawn.map((p) => p?.part)).toEqual([0.4, 0.2, 0.1, 0.3]);
		[0, 0.4, 0.6, 0.7].forEach((at, i) => {
			expect(drawn[i]?.at).toBeCloseTo(at);
		});
	});

	it('MA-484: every row shown means no rest piece, and a record worth nothing has none', () => {
		const pieces = piecesOf(kind([0.6, 0, 0.4]), 3, false);
		expect(pieces).toEqual({ rows: { r0: { at: 0, part: 0.6 }, r2: { at: 0.6, part: 0.4 } } });
		expect(piecesOf(kind([0]), 1, false)).toBeUndefined();
	});

	it('MA-484: none with amounts hidden, or with a share missing from a row shown or from the rest', () => {
		expect(piecesOf(SEVEN, 3, true)).toBeUndefined();
		expect(piecesOf(kind([0.6, undefined]), 2, false)).toBeUndefined();
		expect(piecesOf({ ...SEVEN, rest: rest() }, 3, false)).toBeUndefined();
	});

	it('MA-484: a piece is the colour of the bar it leaves, never of a rise or a fall', () => {
		expect(pieceTone(SEVEN)).toBe('tone-c5');
		expect(pieceTone({ ...SEVEN, bar: BAR })).toBe('b-in');
		expect(pieceTone({ ...SEVEN, bar: { ...BAR, kept: 0 } })).toBe('b-rest');
	});
});

describe('where they are drawn', () => {
	const html = (g: ListGroup, open?: string, hidden = false) =>
		render(TrailCases, { props: { c: { kind: 'kinds', groups: [g], ...(open ? { open } : {}) }, on: hidden } }).body;
	const count = (h: string, what: string) => h.split(what).length - 1;

	it('MA-484: under each record of an open kind and in its rest line, leaving the bar’s outline', () => {
		const h = html(SEVEN, 'deposits');
		expect([count(h, 'class="kp-row'), count(h, 'class="kp '), count(h, 'kp-out')]).toEqual([3, 4, 1]);
		expect(h).toMatch(/data-at="0" data-part="0.4"/);
		expect(h).toContain('--part: 0.3');
		expect(count(html({ ...SEVEN, bar: BAR }, 'deposits'), 'class="kp b-in')).toBe(4);
	});

	it('MA-484: a closed kind, amounts hidden and a viewer’s copy have none, and the list is as it was', () => {
		const viewer = kind([undefined, undefined, undefined, undefined, undefined, undefined], { rest: rest(), all });
		for (const h of [html(SEVEN), html(SEVEN, 'deposits', true), html(viewer, 'deposits')])
			expect(h).not.toMatch(/class="[^"]*\bkp/);
		expect(html(viewer, 'deposits')).toMatch(/style="--i: 0/);
	});

	it('MA-484: the pieces and the outline take their colours from the tokens', () => {
		const css = readFileSync(new URL('../../styles/kind-pieces.css', import.meta.url), 'utf8');
		expect(css.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi)).toBeNull();
		expect(css).toContain('.kp-out');
	});
});
