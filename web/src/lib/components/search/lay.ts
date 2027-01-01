/** An answer as it lies on the page (MA-502): what stands large, what is listed under it, and in which order the keys meet
 * them. Every option has a name of its own, so that one that is in the next answer too goes to its new place. Pure. */
import { inOrder, isA, tally, type Answer, type Found, type Index } from './match.ts';
import type { FacetId, FindRecord, FindType } from './types.ts';

interface Base {
	/** "T:deposits", "R:home", "W:year:2027". */
	key: string;
}
export interface TypeOption extends Base {
	form: 'tile' | 'cell' | 'whole' | 'card';
	type: FindType;
	/** How many of it there are here. */
	count: number;
}
export interface RecordOption extends Base {
	form: 'best' | 'row' | 'mini';
	record: FindRecord;
	why: string;
	/** What is said at its end: why it was found, or when it ends. */
	note: string;
}
export interface WayOption extends Base {
	form: 'way';
	facet: FacetId;
	value: string;
	label: string;
	count: number;
}
export type Option = TypeOption | RecordOption | WayOption;

export interface Group {
	id: string;
	title?: string;
	aside?: string;
	/** What it is called where it has no title of its own. */
	label?: string;
	options: readonly Option[];
}
export interface Layout {
	tiles: readonly TypeOption[];
	cells: readonly TypeOption[];
	ways: readonly Group[];
	lead: readonly Option[];
	groups: readonly Group[];
	/** With nothing found: the nearest type, or a type to start from. */
	instead: readonly Option[];
	/** Every one of them, in the order it is read. */
	all: readonly Option[];
}

/** At most this many values of one way stand on the wall, and this many records as looked at lately. */
const WAYS = 12;
export const LATELY = 4;

const keyOf = (type: FindType): string => `${type.of === undefined ? 'T' : 'S'}:${type.id}`;
const typed = (type: FindType, form: TypeOption['form'], count = type.count): TypeOption => ({
	key: keyOf(type),
	form,
	type,
	count
});
function listed({ record, why }: Found, form: RecordOption['form'], same = false): RecordOption {
	const note = why || (same ? '' : (record.end?.say ?? record.state));
	return { key: `R:${record.id}`, form, record, why, note };
}

function waysOf(index: Index): Group[] {
	const { source } = index;
	return source.facets.flatMap((facet): Group[] => {
		if (facet.title === undefined) return [];
		const values = tally(index, facet, source.records)
			.filter((v) => v.count < source.records.length && v.count >= (facet.least ?? 1))
			.slice(0, WAYS);
		if (values.length === 0 || (values.length === 1 && facet.id === 'where')) return [];
		const options = values.map(({ id, label, count }): WayOption => ({
			key: `W:${facet.id}:${id}`,
			form: 'way',
			facet: facet.id,
			value: id,
			label,
			count
		}));
		return [{ id: facet.id, title: facet.title, options }];
	});
}

/** What was found under the type at its head, or the best of it alone and the rest under their kinds. */
function answers({ source }: Index, { mode, whole, types, rows }: Answer): Pick<Layout, 'lead' | 'groups'> {
	// a note every one of them would carry says nothing
	const say = (f: Found) => f.record.end?.say ?? f.record.state;
	const same = rows.length > 2 && rows.every((f) => rows[0] && say(f) === say(rows[0]));
	const list = (of: readonly Found[]) => of.map((f) => listed(f, 'row', same));
	if (mode === 'type' && whole)
		return {
			lead: [typed(whole, 'whole', rows.length)],
			groups: [{ id: whole.id, label: whole.name, options: list(rows) }]
		};
	const [best] = rows;
	const lead =
		types.length > 0 ? types.map(({ type, count }) => typed(type, 'card', count)) : best ? [listed(best, 'best')] : [];
	const rest = types.length > 0 ? rows : rows.slice(1);
	const kinds = [...new Set(rest.map((f) => f.record.type))];
	const groups = kinds.map((id): Group => {
		const mine = list(rest.filter((f) => f.record.type === id));
		const name = source.types.find((t) => t.id === id)?.name ?? id;
		// one kind alone is not named again, unless what stands large is of another
		const alone = kinds.length === 1 && (types.length > 0 || best?.record.type === id);
		return alone ? { id, label: name, options: mine } : { id, title: name, aside: String(mine.length), options: mine };
	});
	return { lead, groups };
}

export function layOut(index: Index, answer: Answer, o: { hidden: boolean; lately: readonly string[] }): Layout {
	const { source } = index;
	const none: Omit<Layout, 'all'> = { tiles: [], cells: [], ways: [], lead: [], groups: [], instead: [] };
	const whole = (parts: Partial<Layout>): Layout => {
		const { tiles, cells, ways, lead, groups, instead } = { ...none, ...parts };
		const all = [...tiles, ...cells, ...[...ways, ...groups].flatMap((g) => g.options), ...instead];
		return { tiles, cells, ways, lead, groups, instead, all: [...lead, ...all] };
	};
	if (answer.mode === 'wall') {
		const types = inOrder(source.types, o.hidden);
		const late = o.lately.flatMap((id) => source.records.find((r) => r.id === id) ?? []).slice(0, LATELY);
		return whole({
			tiles: types.map((t) => typed(t, 'tile')),
			cells: types.flatMap((t) =>
				inOrder(
					source.subs.filter((s) => s.of === t.id),
					o.hidden
				).map((s) => typed(s, 'cell'))
			),
			ways: waysOf(index),
			groups:
				late.length === 0
					? []
					: [
							{
								id: 'late',
								title: 'Looked at lately',
								aside: 'On this device',
								options: late.map((record) => listed({ record, why: '' }, 'mini'))
							}
						]
		});
	}
	if (answer.nothing) {
		const { close } = answer.nothing;
		return whole({
			instead: close
				? [typed(close, 'card')]
				: source.types.map(({ id, name, count }): WayOption => ({
						key: `W:type:${id}`,
						form: 'way',
						facet: 'type',
						value: id,
						label: name,
						count
					}))
		});
	}
	return whole(answers(index, answer));
}

/** The option the arrows go to in a list: one on, round and round. */
export function stepIn(all: readonly Option[], from: string | null, by: 1 | -1): string | null {
	const at = all.findIndex((o) => o.key === from);
	const to = at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length;
	return all[to]?.key ?? null;
}

/** How an option is said: its words in one line. */
export const countOf = (type: FindType, n: number): string => `${String(n)} ${n === 1 ? type.one : type.many}`;
/** A type by its name, or by what one of it is called. */
export const calledAs = (type: FindType, n: number): string => (n === 1 ? type.each : type.name);
export const kindOf = ({ source }: Index, record: FindRecord): FindType | undefined =>
	source.subs.find((t) => t.id === record.sub) ?? source.types.find((t) => isA(record, t));
