// MA-391: the parts a wealth card still draws are the empty Home's, a line of text and a list of ways to begin. The
// overview the backend writes for a household with no records is the proof: a part of it this cannot draw fails here.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Overview, Part } from '#lib/wealth/overview.ts';
import CardPartsCase from './CardPartsCase.svelte';

const EMPTY = new URL('../../../../../backend/tests/golden/home/overview.empty.json', import.meta.url);
const overview = JSON.parse(readFileSync(fileURLToPath(EMPTY), 'utf8')) as Overview;
/** Every part of the empty Home but the ring's, which is a card of its own (OwnOweCard). */
const parts = overview.rows
	.flatMap((row) => row.columns.flat())
	.flatMap((card) => card.parts)
	.filter((part) => part.kind !== 'ownowe');

const html = (of: Part[], on = false) => render(CardPartsCase, { props: { parts: of, on } }).body;
const TEXT: Record<string, string> = { '&quot;': '"', '&amp;': '&', '&#39;': "'", '&lt;': '<' };
const words = (h: string) =>
	h
		.replace(/<[^>]*>/g, ' ')
		.replace(/&[a-z#0-9]+;/g, (entity) => TEXT[entity] ?? entity)
		.replace(/\s+/g, ' ')
		.trim();

describe('MA-391: the parts of the empty Home’s cards', () => {
	it('draws every part the backend writes for a household with no records', () => {
		expect(parts.length).toBeGreaterThan(3);
		for (const part of parts) {
			const said = words(html([part]));
			if (part.kind === 'text') expect(said).toBe(part.text);
			else if (part.kind === 'list')
				expect(said).toBe(part.items.map((it) => `${it.title} ${it.note} ${it.action}`).join(' '));
			else throw new Error(`the empty Home has a part nothing draws: ${part.kind}`);
		}
	});

	it('each way to begin is a button, its icon left out of its name', () => {
		const list = parts.filter((part) => part.kind === 'list');
		const h = html(list);
		expect(h.match(/<button type="button"/g)).toHaveLength(list.flatMap((part) => part.items).length);
		expect(h.match(/<svg/g)).toHaveLength(h.match(/<svg[^>]*aria-hidden="true"/g)?.length ?? 0);
	});

	it('a figure in a line of text is hidden with the amounts', () => {
		const line: Part[] = [
			{ kind: 'text', text: 'Set aside', fig: { amount: '1200', currency: 'GBP' }, after: 'a year' }
		];
		expect(words(html(line))).toBe('Set aside £1,200 a year');
		expect(html(line, true)).not.toMatch(/[£₹$€]\s?\d/);
	});
});
