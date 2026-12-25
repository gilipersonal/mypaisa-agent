// MA-459: Home's record rows keep the saved line of a value corrected in place, written from the api's answer; a line
// the page's own document carries still shows where there is no answer. The record and its figures are made up.
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { RecordCorrecting } from '#lib/components/correct/record-correcting.ts';
import { TestIDs } from '#lib/test-ids.ts';
import { keptLine } from '#lib/wealth/edit.ts';
import type { Part } from '#lib/wealth/overview.ts';
import CardPartsCase from './CardPartsCase.svelte';

const parts: Part[] = [
	{
		kind: 'rows',
		items: [
			{
				id: 'flat',
				lead: 'FL',
				name: 'Flat, Pune',
				place: 'India · ₹',
				note: 'valued Thu 30 Apr',
				fig: { amount: '900000', currency: 'INR' },
				edit: {
					recordId: 'flat',
					field: 'value',
					kind: 'amount',
					label: 'Value of Flat, Pune',
					current: '900000',
					currency: 'INR',
					note: ''
				},
				saved: { audit: 'Audit · from the page' }
			}
		]
	}
];
const line = keptLine(
	{ title: 'Flat, Pune · value', words: '₹8,00,000 → ₹9,00,000', field: 'value' },
	{ version: 2, changed: true, by: 'Akash', day: 'Mon 21 Dec', time: '09:52' }
);
/** Home's corrections with every place saved last, whatever a row calls its place. */
const correcting = (over: Partial<RecordCorrecting>, place: string): RecordCorrecting => ({
	editing: () => false,
	open: () => undefined,
	save: () => undefined,
	cancel: () => undefined,
	saved: place,
	line: undefined,
	error: undefined,
	busy: false,
	...over
});
const body = (c: RecordCorrecting, on = false) => render(CardPartsCase, { props: { parts, c, on } }).body;
/** The row's own place on the page, read from its pencil. */
const PLACE = /id="home-fig-([^"]+)"/.exec(body(correcting({}, '')))?.[1] ?? '';
const drawn = (over: Partial<RecordCorrecting>, on = false) => body(correcting(over, PLACE), on);

describe('MA-459 AC27: the saved line on Home', () => {
	it('MA-459 AC27: is the api’s answer, or the page’s own line when there is none', () => {
		expect(PLACE).toContain('flat');
		expect(drawn({ line })).toContain('₹8,00,000 → ₹9,00,000 · Akash · Mon 21 Dec 09:52');
		expect(drawn({ line })).not.toContain('from the page');
		expect(drawn({})).toContain('from the page');
	});

	it('MA-459 AC27: shows under the row saved last alone, never beside its open editor, and hides its amounts', () => {
		expect(drawn({ line, saved: undefined })).not.toContain(TestIDs.correctSaved);
		expect(drawn({ line, editing: () => true })).not.toContain(TestIDs.correctSaved);
		expect(drawn({ line }, true)).not.toMatch(/[£₹$€]\s?\d/);
	});
});

describe('MA-479: a bar whose share a viewer is not sent', () => {
	const bar = (share?: number): Part[] => [
		{
			kind: 'meters',
			items: [
				{
					label: 'United Kingdom',
					fig: { amount: '0', currency: 'GBP' },
					...(share === undefined ? {} : { share }),
					tone: 'meter',
					note: '2 assets, 1 loan, held in pounds',
					aria: 'United Kingdom'
				}
			]
		}
	];
	const html = (share?: number) =>
		render(CardPartsCase, { props: { parts: bar(share), c: correcting({}, ''), on: true } }).body;

	it('MA-479: is left out, with its name and its note still there', () => {
		expect(html(0.25)).toContain('width: 25%');
		expect(html()).not.toContain('mbar');
		expect(html()).toContain('United Kingdom');
		expect(html()).toContain('2 assets, 1 loan, held in pounds');
	});
});
