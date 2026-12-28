/** The word the Assets page is kept to (MA-491, 2a): one place that the key, the dark card's figures, a record's tags and
 * the lists read, and a press changes. It is the page's own, so it stays while a record is open and is gone once Assets
 * is left; it hides rows and changes nothing. */
import { getContext, setContext } from 'svelte';
import type { Fig } from '#lib/wealth/overview.ts';
import type { AssetsPage, AssetsSummary } from '#lib/wealth/records.ts';
import type { TagTotal } from '#lib/wealth/tags.ts';
import { kindCount } from '../kinds.ts';
import { countOf, figOf, type Choice } from './keep.ts';

type Page = Pick<AssetsPage, 'groups' | 'tags'> & { summary: Pick<AssetsSummary, 'hero'> };
/** Where a press came from: a record's tag, whose word the key then shows, or a figure of the dark card. */
export type From = 'record' | 'card';
/** How the list takes a new choice: it makes the change by calling `turn`, and moves what stays. */
export type Taking = (choice: Choice | undefined, turn: () => void, from: From | undefined) => void;

export class TagView {
	#asked = $state<Choice | undefined>();
	#taking: Taking | undefined;

	constructor(private readonly page: () => Page | undefined) {}

	/** Each word and what carries it; none from a server that sends no tags. */
	get totals(): readonly TagTotal[] {
		return this.page()?.tags ?? [];
	}

	/** The word the page is kept to: none when nothing on it carries the one asked for, as in another member's view. */
	get chosen(): Choice | undefined {
		return this.#asked !== undefined && this.count(this.#asked) > 0 ? this.#asked : undefined;
	}

	/** How many records are on the page. */
	get records(): number {
		return (this.page()?.groups ?? []).reduce((n, g) => n + kindCount(g), 0);
	}

	count(choice: Choice): number {
		return countOf(choice, this.totals);
	}

	fig(choice: Choice): Fig | undefined {
		return figOf(choice, this.totals, this.page()?.summary.hero.parts ?? []);
	}

	/** Keeps the page to a word; the one it is kept to already, or none, shows every record again. */
	pick(choice: Choice | undefined, from?: From): void {
		const to = choice === this.chosen ? undefined : choice;
		const turn = () => {
			this.#asked = to;
		};
		if (this.#taking) this.#taking(to, turn, from);
		else turn();
	}

	/** The list, while it is drawn, says how it takes a choice. */
	taken(by: Taking): () => void {
		this.#taking = by;
		return () => {
			if (this.#taking === by) this.#taking = undefined;
		};
	}
}

const KEY = Symbol('mp.tags');

export function provideTags(view: TagView): void {
	setContext(KEY, view);
}

/** The page's, where there is one with tags on it: Assets, and a record opened from it. */
export function tagsIfAny(): TagView | undefined {
	return getContext<TagView | undefined>(KEY);
}
