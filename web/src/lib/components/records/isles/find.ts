/** Finding records on the islands (MA-497, 3a): what the picture and the card are kept to, which records that leaves, and
 * the one figure the api has for them. A count is a count of records; every amount is the api's own, and where it has none
 * for what was asked, none is said. No framework, no Intl. */
import { formatMoney } from '#lib/formatting/money.ts';
import type { Isle, Isles, IsleThing } from '#lib/wealth/isles.ts';
import type { DisplayCurrency, Fig } from '#lib/wealth/overview.ts';
import type { AssetsPage, KindId, ListGroup, ListRow } from '#lib/wealth/records.ts';
import type { TrailWay } from '#lib/wealth/trail.ts';
import { wordsOf, type Choice } from '../tags/keep.ts';

/** What the reader asked for; everything left out keeps every record. */
export interface Asked {
	/** A member's id, "akash", and a country's, "GB". */
	who?: string | undefined;
	where?: string | undefined;
	/** A word a record is tagged with, or two of them (MA-491). */
	word?: Choice | undefined;
	/** A step of How it got here (MA-469), of every kind or of one. */
	step?: { way: TrailWay; of?: KindId | undefined } | undefined;
	/** These alone, by their ids: what the search found (MA-502). */
	only?: ReadonlySet<string> | undefined;
}

/** A record on its island, with its row in the document's lists, where it has one. */
export interface Rec {
	thing: IsleThing;
	kind: KindId;
	row?: ListRow | undefined;
}

export const asksFor = ({ who, where, word, step, only }: Asked): boolean =>
	[who, where, word, step, only].some((x) => x !== undefined);

/** Every record on the islands, by its id. */
export function recordsOf(isles: Isles, groups: readonly ListGroup[]): ReadonlyMap<string, Rec> {
	const rows = new Map(groups.flatMap((g) => g.rows.map((r) => [r.id, r] as const)));
	return new Map(
		isles.kinds.flatMap((k) => k.things.map((t) => [t.id, { thing: t, kind: k.id, row: rows.get(t.id) }] as const))
	);
}

function carries({ thing, row }: Rec, word: Choice): boolean {
	const tags = thing.tags ?? row?.tags;
	if (!tags) return false;
	const words = wordsOf(word);
	return words.includes(tags.nature) || words.includes(tags.liquidity);
}

export function fits(rec: Rec, { who, where, word, step, only }: Asked): boolean {
	return (
		(only === undefined || only.has(rec.thing.id)) &&
		(who === undefined || rec.thing.who.includes(who)) &&
		(where === undefined || rec.thing.where === where) &&
		(word === undefined || carries(rec, word)) &&
		(step === undefined ||
			((step.of === undefined || step.of === rec.kind) && (rec.row?.moved ?? []).some((m) => m.way === step.way)))
	);
}

/** An island's records that fit, the largest first, as the api sends them. */
export const fitting = (isle: Isle, records: ReadonlyMap<string, Rec>, asked: Asked): IsleThing[] =>
	asksFor(asked)
		? isle.things.filter((t) => {
				const rec = records.get(t.id);
				return rec !== undefined && fits(rec, asked);
			})
		: isle.things;

/** What the records that fit come to: the island's own figure for a member, a country or a word, and only when that alone
 * was asked. Two asked together have no figure of their own, and none is made up here. */
export function figOf(isle: Isle, asked: Asked, some: number): Fig | undefined {
	if (some === isle.things.length) return isle.fig;
	const { who, where, word, step, only } = asked;
	const one = [who, where, word, step, only].filter((x) => x !== undefined).length === 1;
	if (!one) return undefined;
	if (who !== undefined) return isle.who.find((p) => p.id === who)?.fig;
	if (where !== undefined) return isle.where.find((p) => p.id === where)?.fig;
	if (word === undefined) return undefined;
	const words = wordsOf(word);
	const parts = isle.soon.filter((p) => words.includes(p.id));
	return parts.length === 1 ? parts[0]?.fig : undefined;
}

/** The island with the most records that fit, the largest of them on a tie; none when nothing fits anywhere. */
export function bestIsle(isles: Isles, records: ReadonlyMap<string, Rec>, asked: Asked): KindId | undefined {
	let best: { id: KindId; n: number } | undefined;
	for (const isle of isles.kinds) {
		const n = fitting(isle, records, asked).length;
		if (n > (best?.n ?? 0)) best = { id: isle.id, n };
	}
	return best?.id;
}

/** The page's currency first, so that one list reads in one, and the record's own beside it where they differ. */
export function inPage({ fig, alt }: { fig: Fig; alt?: Fig }, currency: DisplayCurrency): { main: Fig; own?: Fig } {
	return fig.currency === currency || !alt ? { main: fig } : { main: alt, own: fig };
}

/** The place before or after in a list that goes round. */
export function beside<T>(list: readonly T[], at: number, by: 1 | -1): T | undefined {
	return list.length === 0 ? undefined : list[(Math.max(at, 0) + by + list.length) % list.length];
}

/** Money put into a record and what became of it, end to end: two lengths from zero on one scale, and what each says. */
export interface Grew {
	verb: 'Paid' | 'Put in';
	put: Fig;
	/** The length of what was put in, 0 to 1 of the whole; the rest is what it rose by, or the part of it that was lost. */
	share: number;
	way: 'up' | 'down';
}

/** What went in and what it did, when both are on record. The lengths are the api's (`up`, `down`, parts of what it is
 * worth now); with amounts hidden they are two halves, for a length would tell. */
export function grewOf({ thing, kind, row }: Rec, hidden: boolean): Grew | undefined {
	const change = thing.change ?? row?.change;
	if (!change) return undefined;
	const put =
		row?.moved?.find((m) => m.way === 'in')?.fig ?? change.note.flatMap((b) => ('fig' in b ? [b.fig] : []))[1];
	if (!put) return undefined;
	const up = Math.min(1, Math.max(0, thing.up ?? 0));
	const down = Math.max(0, thing.down ?? 0);
	const known = change.way === 'up' ? thing.up !== undefined : thing.down !== undefined;
	const share = hidden || !known ? 0.5 : change.way === 'up' ? 1 - up : 1 / (1 + down);
	return { verb: kind === 'property' ? 'Paid' : 'Put in', put, share, way: change.way };
}

/** What a record pays on its day, from Maturing next, when that is not what it is worth already. */
export function paysOf(id: string, page: Pick<AssetsPage, 'summary'>, now: Fig): { main: Fig; own?: Fig } | undefined {
	const due = page.summary.maturing.rows.find((r) => r.id === id);
	if (!due?.fig) return undefined;
	const main = due.sub ?? due.fig;
	if (main.currency === now.currency && main.amount === now.amount) return undefined;
	return due.sub ? { main, own: due.fig } : { main };
}

/** "3 of 30 homes", or "30 homes" when they all fit. */
export function countText(isle: Isle, some: number): string {
	return some === isle.things.length ? isle.count : `${String(some)} of ${isle.count}`;
}

/** Whether amounts that stand side by side are to be written in short: all of them, when one has more characters than the
 * room there is. In rupees a crore is twelve. */
export function tooLong(figs: readonly (Fig | undefined)[], most: number): boolean {
	return figs.some((f) => f && formatMoney(f.amount, f.currency, { whole: true }).length > most);
}
