/** For the tests only (MA-497): the made-up Assets page the backend writes, with the tags, the changes and the money trail
 * of its trails' golden laid over it, and its islands as the api makes them (docs/backend/isles-design.md). A part's own
 * figure is made up here, since no page has one: only the api adds up. */
import { readFileSync } from 'node:fs';
import type { Isle, IslePart, Isles, IslesOf } from '#lib/wealth/isles.ts';
import type { AssetsPage, KindId, ListRow } from '#lib/wealth/records.ts';
import type { LiquidityId } from '#lib/wealth/tags.ts';
import type { IslesPage } from './front.svelte.ts';

// the address is taken first: written as one, a build for the browser would make it a picture's or a font's
const here = import.meta.url;
const read = (file: string): unknown =>
	JSON.parse(readFileSync(new URL(`../../../../../../backend/tests/golden/${file}`, here), 'utf8'));
type Extra = Pick<AssetsPage, 'trail' | 'tags' | 'change'> & {
	groups: (Pick<AssetsPage['groups'][number], 'id' | 'trail'> & { rows: Partial<ListRow>[] })[];
};

const TONES = { property: 'c1', pensions: 'c2', investments: 'c3', deposits: 'c4', cash: 'c5' } as const;
const NOUNS = {
	property: 'homes',
	pensions: 'pensions',
	investments: 'investments',
	deposits: 'deposits',
	cash: 'accounts'
};
export const MEMBERS = ['akash', 'mashu', 'mani'];
const SOON: LiquidityId[] = ['liquid', 'marketable', 'fixed_term', 'locked_in', 'illiquid'];
const title = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);
/** A made-up figure for a part: one a test can tell from every other. */
const made = (n: number) => ({ amount: String(1000 + n), currency: 'GBP' as const });

function isleOf(id: KindId, rows: readonly ListRow[], total: Isle['fig'], even: boolean): Isle {
	const things = rows.map((r) => ({
		id: r.id,
		name: r.name,
		short: r.name.split(' · ')[0] ?? r.name,
		href: r.href,
		fig: r.fig,
		...(r.alt ? { alt: r.alt } : {}),
		note: r.note,
		part: 1,
		...(r.tags ? { tags: r.tags } : {}),
		...(r.change ? { change: r.change, ...(r.change.way === 'up' ? { up: 0.2 } : { down: 0.25 }) } : {}),
		who: r.note.startsWith('Joint') ? ['akash', 'mashu'] : MEMBERS.filter((m) => r.note.includes(title(m))),
		where: r.note.includes('India') ? 'IN' : 'GB'
	}));
	const parts = <T extends string>(ids: readonly T[], label: (id: T) => string, has: (id: T) => number, at: number) =>
		ids.flatMap((p, i): (IslePart & { id: T })[] => {
			const count = has(p);
			return count === 0 ? [] : [{ id: p, label: label(p), fig: made(at + i), share: even ? 1 : 0.5, count }];
		});
	const nth = Object.keys(TONES).indexOf(id) * 100;
	const soon = parts(
		SOON,
		(s) => s,
		(s) => things.filter((t) => t.tags?.liquidity === s).length,
		nth + 60
	);
	return {
		id,
		tone: TONES[id],
		label: title(id),
		count: `${String(rows.length)} ${NOUNS[id]}`,
		fig: total,
		brief: '£1k',
		pct: '20% of what we own',
		part: 1,
		changes: rows.flatMap((r) => r.change ?? []).slice(0, 1),
		who: parts(MEMBERS, title, (m) => things.filter((t) => t.who.includes(m)).length, nth + 1),
		where: parts(
			['GB', 'IN'],
			(c) => (c === 'GB' ? 'UK' : 'India'),
			(c) => things.filter((t) => t.where === c).length,
			nth + 30
		),
		soon,
		href: `/assets/kind/${id}`,
		things
	};
}

/** The page as an admin is sent it, or a viewer (`even`: every size the same). */
export function pageOf({ even = false }: { even?: boolean } = {}): IslesPage {
	const page = read('assets/assets.akash.household.GBP.json') as AssetsPage;
	const more = read('trails/page.json') as Extra;
	const extra = new Map(more.groups.flatMap((g) => g.rows.map((r) => [r.id, r] as const)));
	const groups = page.groups.map((g) => {
		const trail = more.groups.find((m) => m.id === g.id)?.trail;
		return { ...g, ...(trail ? { trail } : {}), rows: g.rows.map((r) => ({ ...r, ...extra.get(r.id) })) };
	});
	const of = (id: string, label: string, n: number): IslesOf => ({
		id,
		label,
		fig: made(900 + n),
		pct: '30%',
		share: 0.3,
		count: '9 records',
		kinds: groups.map((g) => ({ id: g.id as KindId, share: 0.2, ofIsle: 0.5, fig: made(n), brief: '£1k' }))
	});
	const isles: Isles = {
		...(even ? { even: true as const } : {}),
		kinds: groups.map((g) => isleOf(g.id as KindId, g.rows, g.total, even)),
		members: MEMBERS.map((m, i) => of(m, title(m), i)),
		places: [of('GB', 'UK', 10), of('IN', 'India', 11)]
	};
	const { trail, tags, change } = more;
	return {
		...page,
		groups,
		isles,
		...(trail ? { trail } : {}),
		...(tags ? { tags } : {}),
		...(change ? { change } : {})
	};
}
