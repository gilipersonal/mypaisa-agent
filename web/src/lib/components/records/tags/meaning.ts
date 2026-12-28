/** What a tag says when it is pressed (MA-491, 2a): what its word means, the record's own sentence, which of the dark
 * card's figures it counts in, and on Assets a way to show only the records with it. */
import type { ListRow } from '#lib/wealth/records.ts';
import { TAG_WORDS, type TagId, type Tags } from '#lib/wealth/tags.ts';
import type { TagView } from './view.svelte.ts';

export interface Meaning {
	id: TagId;
	/** The record it is a tag of, where the tag is one of a list's. */
	name?: string;
	/** The record's own sentence: "Pays on Wed 14 Apr 2027." */
	says?: string;
	foot?: string;
	act?: { label: string; go: () => void };
}

/** One tag of a record's own page. */
export function ofRecord(tags: Tags, which: 'nature' | 'liquidity'): Meaning {
	const id = tags[which];
	const { word, total } = TAG_WORDS[id];
	return {
		id,
		...(which === 'liquidity' && tags.says ? { says: tags.says } : {}),
		...(total && total !== word ? { foot: `On Assets it is part of “${total}”.` } : {})
	};
}

/** Both tags of a row. Its button shows only the records with the word, or every one again when they are all that is
 * shown; there is none off the page of assets, nor for a word its figures do not count. */
export function ofRow(row: Pick<ListRow, 'name'>, tags: Tags, view: TagView | undefined): Meaning[] {
	const act = (id: TagId): Pick<Meaning, 'act'> => {
		if (!view || view.count(id) === 0) return {};
		const label = view.chosen === id ? `Show all ${String(view.records)}` : `Show only these ${String(view.count(id))}`;
		const go = () => {
			view.pick(id, 'record');
		};
		return { act: { label, go } };
	};
	return [
		{ id: tags.liquidity, name: row.name, ...(tags.says ? { says: tags.says } : {}), ...act(tags.liquidity) },
		{ id: tags.nature, ...act(tags.nature) }
	];
}
