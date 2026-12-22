import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { PaymentWay } from '#lib/wealth/curve.ts';
import WayMark from './WayMark.svelte';

const css = (file: string) => readFileSync(new URL(`../../styles/${file}`, import.meta.url), 'utf8');
const RECORDS = css('records.css');
const TOKENS = css('tokens.css');
const rule = (sheet: string, selector: string) => {
	const at = sheet.indexOf(`\n${selector} {`);
	expect(at, `${selector} is gone`).toBeGreaterThan(-1);
	return sheet.slice(at, sheet.indexOf('}', at));
};

describe('a payment’s colour', () => {
	it('MA-468 AC3: an investment, a withdrawal and a fee each have their own, never the green or red of a rise or a fall', () => {
		const colours = ['in', 'out', 'fee'].map(
			(w) => /--way: var\((--mp-[\w-]+)\)/.exec(rule(RECORDS, `.way-${w}`))?.[1]
		);
		expect(colours).toEqual(['--mp-chart-2', '--mp-chart-4', '--mp-chart-5']);
	});

	it('MA-468 AC3: and its own icon, which a screen reader skips for the words beside it', () => {
		const icons = (['in', 'out', 'fee'] as PaymentWay[]).map((way) => render(WayMark, { props: { way } }).body);
		expect(new Set(icons.map((h) => /<svg[\s\S]*<\/svg>/.exec(h)?.[0])).size).toBe(3);
		for (const h of icons) expect(h).toContain('aria-hidden="true"');
	});

	it('MA-468 AC4: a fall is red and a rise green, in every theme', () => {
		expect(rule(TOKENS, '.mp-dq  ')).toContain('var(--mp-down)');
		expect(TOKENS.match(/--mp-down: #(B5123F|FF9AAE);/g)).toHaveLength(3);
		expect(TOKENS.match(/--mp-up: #(1D7A3E|44D17A);/g)).toHaveLength(3);
	});

	it('MA-467 AC1: the XIRR pop-up stands on the drop-downs’ raised paper, edge and shadow', () => {
		const pop = rule(RECORDS, '.xw-pop');
		for (const token of ['--mp-raised)', '--mp-raised-line)', '--mp-shadow-raised)']) expect(pop).toContain(token);
	});
});
