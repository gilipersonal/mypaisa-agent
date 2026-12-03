import { describe, expect, it } from 'vitest';
import { isPlanCard, type PlanBody } from './plan.ts';
import type { CardEnvelope } from './types.ts';
import { isWaysCard, type WaysBody } from './ways.ts';
import { adminOf } from '#lib/stub/oracle.ts';

/** A name from the figure set: its admin's. */
const A = adminOf();

const env = (type: string, body: unknown): CardEnvelope => ({ type, version: 1, id: 'c', fallback: 'x', body });
const way = {
	id: 'pot',
	rank: 1,
	title: 'Start a school fees pot this month',
	changes: ['£690 a month into a School fees pot'],
	effects: [
		{ t: '2046 · £2,441,000', tone: 'neutral' },
		{ t: '0 months under £500', tone: 'good' }
	],
	why: 'It uses the room in today’s budget.',
	open: true,
	fold: false
};
const body: WaysBody = {
	over: 'Cover the gap',
	title: 'Three ways, best fit first',
	sub: '£19,058 short, Jan 2029 to Feb 2035',
	ways: [way as WaysBody['ways'][number]],
	apply: true,
	more: {
		label: 'Two more ways',
		open: false,
		ways: [{ id: 'later', title: 'Start the fees in Jan 2032 instead', note: 'Covers it', confirm: true }]
	},
	tech: { label: 'Technical', open: false, lines: ['rearrange_budget'] }
};

describe('MA-263 AC1: the ways card', () => {
	it('reads the ways, best fit first, each with its changes, effects and why; two more folded', () => {
		expect(isWaysCard(env('ways', body))).toBe(true);
		expect(
			isWaysCard(env('ways', { ...body, more: undefined, lock: `Only ${A.name}`, apply: false, done: 'Applied' }))
		).toBe(true);
	});

	it('refuses a ways card it cannot draw', () => {
		const broken: unknown[] = [
			null,
			{ ...body, title: 1 },
			{ ...body, sub: undefined },
			{ ...body, lock: 2 },
			{ ...body, ways: [] },
			{ ...body, ways: [{ ...way, id: 'Not An Id' }] },
			{ ...body, ways: [{ ...way, rank: '1' }] },
			{ ...body, ways: [{ ...way, changes: [1] }] },
			{ ...body, ways: [{ ...way, effects: [{ t: 'x', tone: 'loud' }] }] },
			{ ...body, ways: [{ ...way, open: 'yes' }] },
			{ ...body, ways: [{ ...way, fold: undefined }] },
			{ ...body, apply: 'yes' },
			{ ...body, done: 3 },
			{ ...body, more: { label: 'x', open: true, ways: [{ id: 'a', title: 't', note: 'n' }] } },
			{ ...body, more: { label: 'x', open: true, ways: 'none' } },
			{ ...body, tech: { label: 'x', open: false, lines: [2] } },
			{ ...body, tech: null }
		];
		for (const b of broken) expect(isWaysCard(env('ways', b))).toBe(false);
		expect(isWaysCard(env('plan', body))).toBe(false);
	});
});

describe('MA-263 AC3: the plan card carries a way applied', () => {
	const applied: PlanBody = {
		over: 'Applied · way 1 of 3',
		done: true,
		title: 'Start a school fees pot this month',
		blocks: [
			{ kind: 'aud', t: 'Audit · Plan item added', undo: 'pot' },
			{
				kind: 'bars',
				variant: 'cash',
				aria: 'Cash at each month’s end',
				values: ['21948', '-19871'],
				before: [],
				flagged: [false, true],
				max: '26000',
				min: '-22000',
				span: 0.86,
				grid: [{ amount: '0', label: '£0' }],
				axis: [{ label: 'Jan 2027', at: 0 }],
				legend: { bar: 'Cash at each month’s end', flag: 'Below zero' }
			}
		],
		links: [
			{ action: 'go.budget', label: 'See November’s budget' },
			{ action: 'ways.cash', label: 'See the three ways' }
		]
	};

	it('reads an Undo on an audit row, a cash chart and the buttons that go somewhere', () => {
		expect(isPlanCard(env('plan', applied))).toBe(true);
	});

	it('refuses what it cannot draw', () => {
		const bars = applied.blocks[1] as Record<string, unknown>;
		const broken: unknown[] = [
			{ ...applied, blocks: [{ kind: 'aud', t: 'x', undo: 3 }] },
			{ ...applied, blocks: [{ ...bars, variant: 'pie' }] },
			{ ...applied, blocks: [{ ...bars, span: 0 }] },
			{ ...applied, blocks: [{ ...bars, span: 2 }] },
			{ ...applied, blocks: [{ ...bars, legend: { bar: 'x' } }] },
			{ ...applied, blocks: [{ ...bars, legend: { bar: 'x', flag: 2 } }] },
			{ ...applied, blocks: [{ ...bars, legend: { bar: 'x', line: 2 } }] },
			{ ...applied, links: [{ action: 'delete.all', label: 'x' }] },
			{ ...applied, links: [{ action: 'go.budget' }] },
			{ ...applied, links: 'none' }
		];
		for (const b of broken) expect(isPlanCard(env('plan', b))).toBe(false);
	});
});
