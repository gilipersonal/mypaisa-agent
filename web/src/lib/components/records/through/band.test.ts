// MA-501 (1b): what stands under an asset's large figure, its band of figures, and how it grew, as they are drawn. The
// records are the backend's own, from made-up households, or made up here.
import { createRawSnippet, type Component, type ComponentProps } from 'svelte';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { PicFact, TimeStop } from '#lib/wealth/picture.ts';
import PartCase from './PartCase.svelte';
import Strip from './Strip.svelte';
import Under from './Under.svelte';

/** A part of the page, drawn inside the shell's privacy. */
const draw = <P extends object>(part: Component<P>, of: P, masked = false): string =>
	drawn(render(PartCase as unknown as Component<object>, { props: { part, of, masked } }).body);
const drawn = (html: string) => html.split(/<!--[^>]*-->/).join('');
const words = (html: string) =>
	drawn(html)
		.replace(/<[^>]+>/g, ' ')
		.replace(/&nbsp;/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
const sheet = {
	alt: { amount: '5101', currency: 'GBP' as const },
	valueNote: 'valued Thu 30 Apr 2026',
	valueSource: { kind: 'file' as const, file: 'doc1', n: 1 }
};
const stop: TimeStop = {
	id: 'value:0',
	mark: 'value',
	name: 'Valued',
	label: 'Mon 1 Jan 2024',
	short: '',
	text: [],
	at: 0
};
const kept = createRawSnippet(() => ({ render: () => '<p>Waiting to send</p>' }));
const under = (more: Partial<ComponentProps<typeof Under>>) =>
	draw(Under, { sheet, stop, resting: true, beside: [], kept, ...more });

describe('MA-501: under an asset’s large figure', () => {
	it('MA-501 R1-f308: today’s money, its day and its file stand under today’s figure alone', () => {
		expect(words(under({}))).toContain('£5,101 · valued Thu 30 Apr 2026');
		const then = under({ resting: false });
		expect(words(then)).toBe('Waiting to send');
		expect(then).not.toContain('ap-under');
		const beside = [{ fig: { amount: '12', currency: 'GBP' as const } }, { text: ' at today’s rate.' }];
		expect(words(under({ resting: false, beside }))).toBe('£12 at today’s rate. Waiting to send');
		// the date in front says the day already
		expect(words(under({ stop: { ...stop, label: 'Thu 30 Apr 2026' } }))).not.toContain('valued');
	});

	it('MA-501 R1-f313: a correction that waits, or was refused, is in sight whatever stands in front', () => {
		for (const resting of [true, false]) expect(words(under({ resting }))).toContain('Waiting to send');
	});
});

describe('MA-501: the band of an asset’s figures', () => {
	const facts: PicFact[] = ['price', 'units', 'first', 'whose'].map((id) => ({ id, label: id, text: id }));
	const LEADS: Record<string, 'date' | 'part'> = { price: 'part', units: 'part', first: 'date' };
	const band = (pressed: string | undefined): string[] => {
		const stand = {
			leads: (f: PicFact) => LEADS[f.id],
			isLit: () => true,
			isPressed: (f: Pick<PicFact, 'id'>) => f.id === pressed
		};
		const nothing = () => undefined;
		const html = draw(Strip, {
			facts,
			stand,
			title: 'A',
			uid: 's',
			editing: undefined,
			claimed: [],
			onPress: nothing,
			onEdit: nothing
		});
		return [...html.matchAll(/<(?:button|div)[^>]*class="ap-f"[^>]*>/g)].map(
			([tag]) => /aria-pressed="(\w+)"/.exec(tag)?.[1] ?? 'none'
		);
	};

	it('MA-501 R1-f311: none is told as pressed until it is, and one that turns to a date holds nothing down', () => {
		expect(band(undefined)).toEqual(['false', 'false', 'none', 'none']);
		expect(band('units')).toEqual(['false', 'true', 'none', 'none']);
	});
});
