// MA-497 (3a): Assets drawn as the turning islands, on the made-up household: what is said of the island in front and of
// a record near, on a phone and on a wide page; what amounts hidden and a viewer's copy leave; the parts over the page;
// and that a document with no islands is drawn as it was before them.
import { QueryClient } from '@tanstack/svelte-query';
import { render } from 'svelte/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { assetsQuery } from '#lib/api/queries.ts';
import type { WealthSource } from '#lib/api/wealth.ts';
import PageAskCase from '#lib/components/header/PageAskCase.svelte';
import { TestIDs } from '#lib/test-ids.ts';
import { NO_FILTERS } from '#lib/wealth/records.ts';
import AssetsIslesCase from './AssetsIslesCase.svelte';
import { forget, type IslesPage } from './front.svelte.ts';
import IslesShape from './IslesShape.svelte';
import { pageOf } from './made-up.ts';

const page = pageOf();
type Case = Partial<{
	kind: string;
	id: string;
	word: 'marketable' | 'fixed_term';
	hidden: boolean;
	show: 'page' | 'made' | 'trail' | 'look';
	who: string;
}>;
const draw = (props: Case = {}, of: IslesPage = page) =>
	render(AssetsIslesCase, { props: { page: of, ...props } }).body;
const wide = (props: Case = {}, of: IslesPage = page) => {
	vi.stubGlobal('window', { innerWidth: 1440 });
	return draw(props, of);
};
const words = (h: string) =>
	h
		.split(/<[^<>]*>/)
		.join(' ')
		.replaceAll('&nbsp;', ' ')
		.replace(/\s+/g, ' ');
const count = (h: string, s: string) => h.split(s).length - 1;
const BROKEN = /undefined|NaN|\[object|Infinity/;

beforeEach(() => {
	forget();
});
afterEach(() => {
	vi.unstubAllGlobals();
});

describe('MA-497: Assets as the turning islands', () => {
	it('MA-497: the total, its three parts, what all of it rose by and the five', () => {
		for (const h of [draw(), wide()]) {
			const said = words(h);
			for (const s of ['What we own', '£1,178,527', '£197,766', '£78,877', '£901,884', '₹12,98,50,155'])
				expect(said).toContain(s);
			expect(count(h, `data-testid="${TestIDs.isleTab}"`)).toBe(5);
			expect(said).not.toMatch(BROKEN);
		}
	});

	it('MA-503: each record on the card has its type’s picture, and its letters or small one where no type was sent', () => {
		const typed: IslesPage = {
			...page,
			isles: {
				...page.isles,
				kinds: page.isles.kinds.map((k) => ({ ...k, things: k.things.map((t) => ({ ...t, what: 'etf' as const })) }))
			}
		};
		const rows = (h: string) => count(h, `data-testid="${TestIDs.isleRecord}"`);
		const h = draw({ kind: 'investments' }, typed);
		expect(rows(h)).toBeGreaterThan(0);
		expect(count(h, 'data-what="etf"')).toBe(rows(h));
		expect(draw({ kind: 'investments' })).not.toContain('data-what=');
	});

	it('MA-497: every island is said on the card: its figure, how many, its records, and all of them a press away', () => {
		for (const k of page.isles.kinds) {
			const said = words(wide({ kind: k.id }));
			expect(said, k.id).toContain(`${k.count} · ${k.pct}`);
			for (const t of k.things.slice(0, 3)) expect(said, k.id).toContain(t.name.replaceAll('&', '&amp;'));
			if (k.things.length > 5) expect(said).toContain(`Show all ${k.count}`);
			else expect(said).not.toContain('Show all 5');
			expect(said).not.toMatch(BROKEN);
		}
	});

	it('MA-502 R1-f706 QA-s4: there is a field to look in wherever there is a record, one included, and none with none', () => {
		const few = (n: number): IslesPage => {
			const kinds = page.isles.kinds.slice(0, 1).map((k) => ({ ...k, things: k.things.slice(0, n) }));
			return { ...page, isles: { ...page.isles, kinds } };
		};
		for (const [drawn, id] of [
			[draw, TestIDs.findOpen],
			[wide, TestIDs.findInput]
		] as const) {
			expect([page, few(2), few(1)].map((p) => count(drawn({}, p), `data-testid="${id}"`))).toEqual([1, 1, 1]);
			expect(count(drawn({}, few(0)), `data-testid="${id}"`)).toBe(0);
		}
	});

	it('MA-497: the arrows name what they go to', () => {
		const h = wide();
		expect(h).toContain('aria-label="Back to Cash"');
		expect(h).toContain('aria-label="On to Pensions"');
	});

	it('MA-497: near to a record: its figure, what went in and what it did, its tags, and the way to its own page', () => {
		const h = wide({ id: 'home' });
		const said = words(h);
		expect(h).toContain('aria-label="Back to Property"');
		expect(said).toContain('£415,000');
		expect(said).toMatch(/Paid £330,000/);
		expect(said).toContain('Rose');
		expect(said).toContain('Illiquid');
		const [, link = ''] = h.split('href="/assets/home"');
		const [own = ''] = link.split('</a>');
		expect(words(`<a ${own}`).trim()).toMatch(/^Open this record/);
	});

	it('MA-497: every record can be come near to', () => {
		for (const k of page.isles.kinds)
			for (const t of k.things) {
				const said = words(wide({ id: t.id }));
				expect(said, t.id).toContain('Open this record');
				expect(said, t.id).not.toMatch(BROKEN);
			}
	});

	it('MA-497: kept to a word: how many fit, where the others are, and the way to let go', () => {
		const h = wide({ kind: 'deposits', word: 'fixed_term' });
		const n = page.groups.flatMap((g) => g.rows).filter((r) => r.tags?.liquidity === 'fixed_term').length;
		expect(h).toContain(`data-testid="${TestIDs.isleFound}"`);
		expect(words(h)).toContain(`${String(n)} of 87 records`);
		expect(words(h)).toContain('Clear');
	});

	it('MA-497: under a wide picture is the rest of the page; on a phone it is behind rows in the sheet', () => {
		const desk = words(wide());
		for (const s of ['Needs a look · 3', 'Maturing next', 'Home, Reading', page.summary.hero.line])
			expect(desk).toContain(s);
		vi.unstubAllGlobals();
		const phone = draw();
		expect(words(phone)).toContain('All that we own');
		for (const row of ['look', 'due', 'trail', 'made']) expect(phone).toContain(`data-more="${row}"`);
		expect(phone).not.toContain('asl-under');
	});

	it('MA-497: a page with no trail, nothing to look at and nothing maturing has no empty card', () => {
		const { trail: _t, tags: _g, change: _c, ...rest } = page;
		const { look: _l, methods: _m, ...summary } = page.summary;
		const bare: IslesPage = { ...rest, summary: { ...summary, maturing: { ...summary.maturing, rows: [] } } };
		for (const h of [draw({}, bare), wide({}, bare)]) {
			expect(words(h)).not.toMatch(/How it got here|Needs a look|Maturing next|XIRR is worked out/);
			expect(words(h)).toContain('What we own');
		}
	});

	it('MA-497: a price a close behind is said over the picture', () => {
		const stale = { title: 'Prices are a close behind', text: 'As of Fri 27 Nov.' };
		const h = words(draw({}, { ...page, summary: { ...page.summary, stale } }));
		expect(h).toContain(`${stale.title} ${stale.text}`);
	});
});

describe('MA-497: amounts hidden on the islands', () => {
	/** An amount anywhere in the markup, but the day's rate, which is no one's. */
	const AMOUNT = /[£₹$€]\s?\d/;
	const shown = (h: string) => AMOUNT.exec(h.replace(/£1 = [₹$€][\d.,]+/g, ''))?.[0];

	it('MA-497: no amount is in the page, near or far, and the key says why the sizes are the same', () => {
		for (const props of [{}, { kind: 'deposits' }, { id: 'home' }, { show: 'made' as const }]) {
			expect(shown(draw({ ...props, hidden: true }))).toBeUndefined();
			expect(shown(wide({ ...props, hidden: true }))).toBeUndefined();
			vi.unstubAllGlobals();
		}
		expect(words(wide({ hidden: true }))).toContain('All one size while amounts are hidden');
	});

	it('MA-497: no length says how large a part is, hidden or in a viewer’s copy', () => {
		const lengths = (h: string) => [...h.matchAll(/style="([^"]*(?:flex|scaleX)[^"]*)"/g)].map((m) => m[1]);
		const near = lengths(wide({ id: 'home', hidden: true }));
		expect(new Set(near.map((s) => /flex: ?([\d.]+)/.exec(s ?? '')?.[1])).size).toBeLessThanOrEqual(1);
		const even = pageOf({ even: true });
		const parts = [...wide({ kind: 'deposits', hidden: true }, even).matchAll(/scaleX\(([\d.]+)\)/g)].map((m) => m[1]);
		expect(new Set(parts).size).toBeLessThanOrEqual(1);
	});
});

describe('MA-497: over the page', () => {
	it('MA-497: what it is made of by kind, member and country, the one kept to pressed', () => {
		const h = draw({ show: 'made', who: 'mashu' });
		for (const s of ['By kind', 'Whose', 'Where', 'Akash', 'Mashu', 'Mani', 'UK', 'India'])
			expect(words(h)).toContain(s);
		expect(h).toMatch(/aria-pressed="true"[^>]*data-keep="mashu"/);
		expect(count(h, 'aria-pressed="true"')).toBe(1);
	});

	it('MA-497: how it got here for all of it, or for one kind that has its own', () => {
		const h = draw({ show: 'trail' });
		expect(words(h)).toContain('All of it');
		expect(count(h, `data-testid="${TestIDs.isleTrailOf}"`)).toBe(1 + page.groups.filter((g) => g.trail).length);
	});

	it('MA-497: each thing that needs a look leads to it', () => {
		const h = draw({ show: 'look' });
		for (const r of page.summary.look ?? []) expect(words(h)).toContain(r.title);
	});
});

describe('MA-497: the switch on the Assets screen', () => {
	async function screen(of: object): Promise<string> {
		const source = {
			assets: () => Promise.resolve(of),
			asset: () => new Promise(() => undefined)
		} as Partial<WealthSource> as WealthSource;
		const client = new QueryClient();
		await client.query(assetsQuery(source, 'household', 'GBP', NO_FILTERS));
		return render(PageAskCase, { props: { page: 'assets', source, client } }).body;
	}
	const { isles: _i, ...flat } = page;

	it('MA-497: a document with no islands is drawn as it was before them, and one with them is not', async () => {
		expect(words(await screen(flat))).toContain('By kind');
		expect(await screen(flat)).not.toContain('asl-');
		expect(words(await screen(page))).not.toContain('By kind');
	});

	it('MA-497: while they are read their place is held, at the size they come in, and says nothing twice', () => {
		const phone = render(IslesShape).body;
		vi.stubGlobal('window', { innerWidth: 1440 });
		const desk = render(IslesShape).body;
		expect(phone).toMatch(/class="asl-stage asl-wait phone"[^>]*aria-hidden="true"/);
		expect(phone).not.toContain('asl-w-card');
		expect(desk).toContain('asl-w-card');
		expect(words(desk).trim()).toBe('Reading the records…');
	});
});
