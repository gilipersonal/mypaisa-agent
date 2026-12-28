// MA-489, MA-491: each of the drawings the api makes, from its own goldens (`backend/tests/golden/pictures/`, which the
// backend writes from made-up households), drawn on an asset's page by the web. An account's and a pension's graph are
// drawn from whole documents in asset-page.test.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { assetQuery } from '#lib/api/queries.ts';
import { sheetSeam } from '#lib/api/wealth-api.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { StubHousehold } from '#lib/stub/household.ts';
import { StubWealthSource } from '#lib/stub/source.ts';
import { TestIDs } from '#lib/test-ids.ts';

type Wire = components['schemas']['RecordSheet'];
type Bit = Drawn['picture']['rest'][number];
type Drawn = Pick<Wire, 'tags' | 'trail'> & { picture: NonNullable<Wire['picture']> };

const DIR = fileURLToPath(new URL('../../../../../../backend/tests/golden/', import.meta.url));
const read = (file: string): unknown => JSON.parse(readFileSync(`${DIR}${file}`, 'utf8'));
const drawnOf = (name: string) => read(`pictures/${name}.json`) as Drawn;
const NAMES = readdirSync(`${DIR}pictures`)
	.filter((f) => !/^(page|viewer|graph\..*)\.json$/.test(f))
	.map((f) => f.slice(0, -'.json'.length));
const HIDDEN = read('pictures/viewer.json') as Record<string, Drawn['picture']>;
const KINDS = ['flat', 'home', 'slice', 'steps', 'payouts', 'term', 'holding', 'plan'];

/** A record with nothing of its own but its head, so whatever else the page draws is the picture's. */
const BARE: Wire = {
	...(read('assets/asset.akash.sbi_fd.GBP.json') as Wire),
	title: 'The record',
	chips: [],
	sections: []
};

function page(of: Partial<Wire>, hidden = false): string {
	const { trail: _, ...bare } = BARE;
	const sheet = sheetSeam({ ...bare, ...of });
	const source = new StubWealthSource(new StubHousehold());
	const client = new QueryClient();
	client.setQueryData(assetQuery(source, sheet.id, 'GBP').queryKey, sheet);
	const html = render(PageAskCase, { props: { page: 'assets', source, client, hidden, id: sheet.id } }).body;
	return html.slice(html.indexOf('<article class="rec"'), html.indexOf('</article>'));
}
/** The words of a sentence that are not an amount, longest first: what the page must say, however it writes the amounts. */
const saidIn = (bits: readonly Bit[]) =>
	bits.flatMap((b) => (b.text === undefined ? [] : [b.text.trim()])).filter((t) => t.length > 8);
/** What a reader sees of the page's escaped text: each escape read once, in one pass, and a curly apostrophe as a plain one. */
const text = (s: string) => s.replace(/&amp;|&#39;|\u2019/g, (m) => (m === '&amp;' ? '&' : "'"));
const BROKEN = /undefined|NaN|\[object|Infinity/;

describe('MA-489: every drawing the api makes is drawn', () => {
	it('there is a golden for each kind but the graph', () => {
		const kinds = NAMES.map((n) => drawnOf(n).picture.draw?.kind ?? 'none');
		expect([...new Set(kinds)].sort()).toEqual([...KINDS].sort());
	});

	it.each(NAMES)('%s: its sentence, its figures and its two tags, with nothing broken', (name) => {
		const drawn = drawnOf(name);
		const h = text(page(drawn));
		expect(h).toContain(`data-testid="${TestIDs.picture}"`);
		expect(h).toContain('<svg');
		expect(h).not.toMatch(BROKEN);
		for (const words of saidIn(drawn.picture.rest)) expect(h).toContain(text(words));
		for (const fact of drawn.picture.facts ?? []) expect(h).toContain(text(fact.label));
		expect(h).toContain(drawn.tags?.nature === 'immovable' ? 'Immovable' : 'Movable');
	});

	it.each(NAMES)('%s: as a viewer is sent it, no amount is drawn or heard, and nothing is broken', (name) => {
		const picture = HIDDEN[name];
		if (picture === undefined) throw new Error(`viewer.json has no ${name}`);
		const { tags } = drawnOf(name);
		const { valueEdit: _, admin: __, ...rest } = BARE;
		const h = text(page({ ...rest, masked: true, ...(tags ? { tags } : {}), picture }, true));
		expect(h).toContain(`data-testid="${TestIDs.picture}"`);
		expect(h).not.toMatch(BROKEN);
		expect(h.match(/[£₹$€]\s?\d[\d,.]*/g)).toBeNull();
	});
});
