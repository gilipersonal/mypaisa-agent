import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { Fig } from '#lib/wealth/overview.ts';
import type { ListGroup, ListRow } from '#lib/wealth/records.ts';
import { KEY_STOPS, stepTo } from './keys.ts';
import {
	ORDER_TITLE,
	groupOf,
	inOrder,
	isAssetKind,
	isDebtKind,
	kindCount,
	kindName,
	kindNoun,
	ordersFor,
	restOf,
	rowText
} from './kinds.ts';
import { pieces } from './mask.ts';

const gbp = (amount: string): Fig => ({ amount, currency: 'GBP' });
const row = (id: string, name: string, when?: string): ListRow => ({
	id,
	href: `/assets/${id}`,
	lead: id.slice(0, 2).toUpperCase(),
	name,
	note: `${name} note`,
	fig: gbp('100'),
	...(when ? { when } : {})
});
const deposits: ListGroup = {
	id: 'deposits',
	label: 'Deposits · 3',
	name: 'Deposits',
	noun: { one: 'deposit', many: 'deposits' },
	tone: 'c5',
	total: gbp('300'),
	count: 3,
	share: 0.107,
	shareText: '10.7%',
	line: '1 matures this month',
	rows: [row('sbi', 'SBI', '2027-02-09'), row('hdfc', 'HDFC', '2026-12-18'), row('cash', 'Axis')]
};

describe('MA-217 S14, MA-465: the rest line with a record chosen past the first rows', () => {
	const rest = (label: string, amount: string) => ({ label, total: gbp(amount) });
	// Ten investments: three show, and the ninth carries what its kind leaves once it is shown after them.
	const rows = Array.from({ length: 10 }, (_, i) => row(`r${String(i)}`, `R${String(i)}`));
	const ninth = { ...(rows[8] ?? row('r8', 'R8')), restIf: rest('The other 6 investments', '460') };
	const group: ListGroup = {
		...deposits,
		id: 'investments',
		rows: [...rows.slice(0, 8), ninth, ...rows.slice(9)],
		rest: rest('The other 7 investments', '500')
	};

	it('MA-217 AC9: the group’s own line while nothing, or one of the first three, is chosen', () => {
		expect(restOf(group, undefined)).toEqual(rest('The other 7 investments', '500'));
		expect(restOf(group, 'r2')).toEqual(rest('The other 7 investments', '500'));
		expect(restOf(group, 'nowhere')).toEqual(rest('The other 7 investments', '500'));
	});

	it('MA-217 AC9: the chosen row’s own line when it sits past them', () => {
		expect(restOf(group, 'r8')).toEqual(rest('The other 6 investments', '460'));
		expect(restOf(deposits, 'cash')).toBeUndefined();
	});
});

describe('a kind’s orders and words', () => {
	it('MA-381 AC2: an order only reorders: largest first as given, matures soonest with the undated last, by name', () => {
		expect(ordersFor(deposits.rows)).toEqual(['largest', 'soonest', 'name']);
		expect(ordersFor([row('a', 'A')])).toEqual(['largest', 'name']);
		expect(inOrder(deposits.rows, 'largest').map((r) => r.id)).toEqual(['sbi', 'hdfc', 'cash']);
		expect(inOrder(deposits.rows, 'soonest').map((r) => r.id)).toEqual(['hdfc', 'sbi', 'cash']);
		expect(inOrder([row('u', 'U'), ...deposits.rows], 'soonest').map((r) => r.id)).toEqual([
			'hdfc',
			'sbi',
			'u',
			'cash'
		]);
		expect(inOrder(deposits.rows, 'name').map((r) => r.id)).toEqual(['cash', 'hdfc', 'sbi']);
		expect(inOrder(deposits.rows, 'soonest')).toHaveLength(deposits.rows.length);
		expect(ORDER_TITLE.soonest).toBe('Matures soonest');
	});

	it('MA-381 AC3: a kind’s list names it and counts it', () => {
		expect([kindName(deposits), kindCount(deposits), kindNoun(deposits).many]).toEqual(['Deposits', 3, 'deposits']);
		const bare: ListGroup = { id: 'loans', label: 'Loans · 2', tone: 'owed', total: gbp('1'), rows: [row('a', 'A')] };
		expect([kindName(bare), kindCount(bare), kindNoun(bare)]).toEqual(['Loans', 1, { one: 'record', many: 'records' }]);
		expect(rowText(deposits.rows[0] ?? row('x', 'X'))).toBe('SBI SBI note');
		expect([isAssetKind('deposits'), isAssetKind('loans'), isDebtKind('cards'), isDebtKind('cash')]).toEqual([
			true,
			false,
			true,
			false
		]);
		expect([groupOf([deposits], 'hdfc'), groupOf([deposits], 'nowhere'), groupOf([deposits], undefined)]).toEqual([
			'deposits',
			undefined,
			undefined
		]);
	});

	it('MA-381 AC2: the arrows, Home and End move between kinds and records, and stop at the ends', () => {
		expect([stepTo('ArrowDown', 0, 3), stepTo('ArrowDown', 2, 3), stepTo('ArrowUp', 0, 3)]).toEqual([1, 2, 0]);
		expect([stepTo('Home', 2, 3), stepTo('End', 0, 3), stepTo('Enter', 0, 3)]).toEqual([0, 2, undefined]);
		expect(KEY_STOPS).toContain('button.l5-kth');
	});

	it('MA-381 AC6: with amounts hidden a kind keeps its share and its bar; only its amounts hide', () => {
		// The share is a number and its words carry no amount, so the mask leaves them; the total is a figure, so it hides.
		expect(pieces(`${deposits.shareText ?? ''} of all`, true).every((p) => !p.hide)).toBe(true);
		expect(typeof deposits.share).toBe('number');
		expect(pieces('£156,220', true).every((p) => p.hide)).toBe(true);
	});
});

const here = (file: string) => fileURLToPath(new URL(file, import.meta.url));

describe('nothing scrolls inside its own box, and nothing is created in place', () => {
	it('MA-381 AC1: no list on the Assets or Debts page has a scroll box of its own: the page scrolls', () => {
		const css = readFileSync(here('../../styles/records.css'), 'utf8');
		// Every rule's body, with what it selects: none may set overflow (or overflow-x/-y) to auto or scroll, nor cap a
		// column's height to the window.
		const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
			sel: (m[1] ?? '').trim(),
			body: m[2] ?? ''
		}));
		expect(rules.length).toBeGreaterThan(100);
		const scrolls = rules.filter((r) => /overflow(-[xy])?\s*:\s*(auto|scroll)/.test(r.body)).map((r) => r.sel);
		// The XIRR's pop-up floats over the page and scrolls as one when it is taller than the window (MA-462); its list
		// of payments has no box of its own.
		expect(scrolls).toEqual(['.xw-pop']);
		const capped = rules.filter((r) => /max-height\s*:\s*calc\(100d?vh/.test(r.body)).map((r) => r.sel);
		expect(capped).toEqual([]);
		const stuck = rules.filter((r) => /position\s*:\s*sticky/.test(r.body) && /\.(lcol|lp|l5-)/.test(r.sel));
		expect(stuck).toEqual([]);
		// The check sees a planted scroll box: it is not blind.
		expect(/overflow(-[xy])?\s*:\s*(auto|scroll)/.test('.adp .lp { overflow-y: auto; }')).toBe(true);
	});

	it('MA-381 AC6: an opened kind’s rows rise into place, and cross-fade under Reduce Motion', () => {
		const css = readFileSync(here('../../styles/records.css'), 'utf8');
		const block = (media: string) => css.slice(css.indexOf(media), css.indexOf('}\n}', css.indexOf(media)));
		expect(block('@media (prefers-reduced-motion: no-preference) {\n\t.adp .l5-kbody')).toContain('mo-rise');
		expect(block('@media (prefers-reduced-motion: reduce) {\n\t.adp .l5-kbody')).toMatch(/mo-fade 150ms linear/);
	});

	it('MA-465 AC2: a kind’s address is its page with the kind’s list open, at Assets and at Debts', () => {
		for (const door of ['assets', 'debts']) {
			const route = readFileSync(here(`../../../routes/${door}/kind/[kind]/+page.svelte`), 'utf8');
			expect(route).toContain('<title>');
			const layout = readFileSync(here(`../../../routes/${door}/+layout.svelte`), 'utf8');
			expect(layout).toMatch(/kind=\{page\.params\.kind\}/);
		}
		for (const pane of ['KindsPane.svelte', 'ListPane.svelte'])
			expect(readFileSync(here(`./${pane}`), 'utf8')).toMatch(/<KindRows [^>]*asked=\{asked === g\.id\}/);
	});

	it('MA-381 AC6: the list pages hold no form, no Add button and no delete: new records are said in the chat', () => {
		const dir = here('.');
		const lists = here('../lists');
		const files = [
			...['KindsPane.svelte', 'KindRows.svelte', 'KindList.svelte', 'ListPane.svelte', 'RecordRow.svelte'].map(
				(f) => `${dir}/${f}`
			),
			...readdirSync(lists)
				.filter((f) => f.endsWith('.svelte'))
				.map((f) => `${lists}/${f}`)
		];
		expect(files.length).toBeGreaterThanOrEqual(6);
		for (const f of files) {
			const src = readFileSync(f, 'utf8');
			expect([f, /<form\b/.test(src), />\s*(Add|New|Delete)\b/.test(src)]).toEqual([f, false, false]);
		}
	});
});
