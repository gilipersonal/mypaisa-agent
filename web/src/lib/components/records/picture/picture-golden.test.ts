// MA-489, MA-491, MA-501: every kind of picture the api makes, from its own goldens (`backend/tests/golden/pictures/`, which
// the backend writes from made-up households), on an asset's page: with its dates, and from an api that sends none. An
// account's and a pension's are drawn from whole documents in asset-page.test.ts.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { components } from '#lib/api-types.d.ts';
import { assetQuery } from '#lib/api/queries.ts';
import { sheetSeam } from '#lib/api/wealth-api.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { ThroughIDs } from '#lib/components/through/ids.ts';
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

/** What the record comes to: as on Assets, the figure of its latest date. */
const valued = ({ time }: Drawn['picture']): Partial<Wire> => {
	const fig = time?.stops[time.here]?.fig;
	return fig ? { value: fig } : {};
};
/** As an api from before MA-501 sends it: no dates of its own. */
const undated = <P extends Drawn['picture']>({ time: _, ...picture }: P): Omit<P, 'time'> => picture;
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
		const h = text(page({ ...drawn, picture: undated(drawn.picture) }));
		expect(h).toContain(`data-testid="${TestIDs.picture}"`);
		expect(h).not.toMatch(BROKEN);
		for (const words of saidIn(drawn.picture.rest)) expect(h).toContain(text(words));
		for (const fact of drawn.picture.facts ?? []) expect(h).toContain(text(fact.label));
		expect(h).toContain(drawn.tags?.nature === 'immovable' ? 'Immovable' : 'Movable');
	});

	it.each(NAMES)(
		'MA-501: %s with its dates: each can be turned to, and its figures and tags are still there',
		(name) => {
			const drawn = drawnOf(name);
			const { time } = drawn.picture;
			if (!time) throw new Error(`${name} has no dates`);
			const h = text(page({ ...drawn, ...valued(drawn.picture) }));
			expect(h).not.toMatch(BROKEN);
			for (const words of saidIn(time.stops[time.here]?.text ?? [])) expect(h).toContain(text(words));
			for (const fact of drawn.picture.facts ?? []) expect(h).toContain(text(fact.label));
			expect(h.includes(`data-testid="${ThroughIDs.ruler}"`)).toBe(time.stops.length > 1);
			expect(h.match(/aria-live=/g)).toHaveLength(1);
		}
	);

	it.each(NAMES)(
		'MA-501 R1-f309, MA-501 R1-b1: %s has no graph, and a list of what each year adds only if it is sent one',
		(name) => {
			const drawn = drawnOf(name);
			const h = text(page({ ...drawn, ...valued(drawn.picture) }));
			// the owner picked two: a pension's and an investment account's
			expect(h).not.toContain('data-draw="graph"');
			const title = { steps: 'What each year adds', payouts: 'What each year pays' }[name];
			expect(/What each year (?:adds|pays)/.exec(h)?.[0]).toBe(title);
			if (title === undefined) return;
			const years = drawn.picture.says?.filter(({ key }) => key.startsWith('year:')) ?? [];
			expect(years.length).toBeGreaterThan(1);
			const list = h.slice(h.indexOf(`${title}</h3>`));
			for (const words of saidIn(years[0]?.text ?? [])) expect(list).toContain(text(words));
		}
	);

	it.each(NAMES)('%s: as a viewer is sent it, no amount is drawn or heard, and nothing is broken', (name) => {
		const picture = HIDDEN[name];
		if (picture === undefined) throw new Error(`viewer.json has no ${name}`);
		const { tags } = drawnOf(name);
		const { valueEdit: _, admin: __, ...rest } = BARE;
		for (const sent of [undated(picture), picture]) {
			const h = text(page({ ...rest, masked: true, ...(tags ? { tags } : {}), picture: sent }, true));
			expect(h).toContain(`data-testid="${TestIDs.picture}"`);
			expect(h).not.toMatch(BROKEN);
			expect(h.match(/[£₹$€]\s?\d[\d,.]*/g)).toBeNull();
		}
	});
});
