/** What the search is asked (MA-502): the words, the marks pressed, the order, and which answer the keys are at. The field,
 * the chips and the answers all read it here. It stays with its page, so that on the way back from a record the question
 * and its answer are as they were left. */
import { stepIn, layOut, type Option } from './lay.ts';
import { answer, indexOf, labelOf, narrowing, sorts, type Asked } from './match.ts';
import type { FacetId, FindMark, FindSource, Sort } from './types.ts';

const isType = (f: FacetId): boolean => f === 'type' || f === 'sub';

export class Finder {
	readonly #source: () => FindSource;
	readonly #hidden: () => boolean;

	text = $state('');
	marks = $state.raw<readonly FindMark[]>([]);
	#sort = $state<Sort>('big');
	/** What was typed before a type was pressed: it comes back when the type is let go. */
	#before: string | undefined;
	/** The option the keys or the mouse went to; the first one until then. */
	#at = $state.raw<string | null | undefined>();
	lately = $state.raw<readonly string[]>([]);

	constructor(source: () => FindSource, hidden: () => boolean) {
		this.#source = source;
		this.#hidden = hidden;
	}

	readonly index = $derived.by(() => indexOf(this.#source()));
	/** By size says which is the largest, so hidden amounts go by name. */
	readonly sort: Sort = $derived.by(() => (this.#sort === 'big' && this.#hidden() ? 'name' : this.#sort));
	readonly asked: Asked = $derived.by(() => ({ text: this.text, marks: this.marks, sort: this.#sort }));
	readonly answer = $derived.by(() => answer(this.index, this.asked, this.#hidden()));
	readonly layout = $derived.by(() => layOut(this.index, this.answer, { hidden: this.#hidden(), lately: this.lately }));
	readonly narrowing = $derived.by(() => narrowing(this.index, this.answer, this.marks));
	readonly sorts = $derived.by(() => sorts(this.answer, this.#hidden()));
	/** The marks' own words. */
	readonly named = $derived.by(() => this.marks.map((m) => ({ ...m, label: labelOf(this.index, m.f, m.v) })));
	readonly asks = $derived.by(() => this.text !== '' || this.marks.length > 0);

	/** On the wall, and where there is only a way to start again, nothing is aimed at before a key is. */
	readonly aimed: string | null = $derived.by(() => {
		const { all, lead } = this.layout;
		if (this.#at === null || (this.#at !== undefined && all.some((o) => o.key === this.#at))) return this.#at;
		if (this.answer.mode === 'wall') return null;
		return (lead[0] ?? (this.answer.nothing?.close ? all[0] : undefined))?.key ?? null;
	});
	readonly option: Option | undefined = $derived.by(() => this.layout.all.find((o) => o.key === this.aimed));

	/** What is announced once the typing rests: how many, and the first of them. */
	readonly count: string = $derived.by(() => {
		if (this.answer.mode === 'wall') return '';
		return this.answer.mode === 'none' ? 'Nothing found' : `${String(this.answer.rows.length)} found`;
	});

	aim(key: string | null): void {
		this.#at = key;
	}
	step(by: 1 | -1): void {
		this.#at = stepIn(this.layout.all, this.aimed, by);
	}

	type(text: string): void {
		this.text = text;
		this.#at = undefined;
	}
	order(by: Sort): void {
		this.#sort = by;
		this.#at = undefined;
	}
	/** The next order, for the one chip that goes round. */
	turn(): Sort {
		const { sorts } = this;
		return sorts[(sorts.indexOf(this.sort) + 1) % sorts.length] ?? 'name';
	}

	/** Narrows to one thing. A type takes the place of the words, which named it or something like it; pressed on the
	 * answers it opens, pressed above them (`keep`) the words stay. */
	put(mark: FindMark, keep = false): void {
		if (isType(mark.f)) {
			this.#before = this.text;
			if (!keep) this.text = '';
		}
		this.marks = [
			...this.marks.filter((m) => m.f !== mark.f && !(mark.f === 'type' && m.f === 'sub')),
			{ f: mark.f, v: mark.v }
		];
		this.#anew();
	}
	drop(f: FacetId): void {
		this.marks = this.marks.filter((m) => m.f !== f && !(f === 'type' && m.f === 'sub'));
		if (isType(f) && this.#before !== undefined && this.text === '') this.text = this.#before;
		this.#before = undefined;
		this.#anew();
	}
	/** The last one pressed goes first. */
	dropLast(): void {
		const last = this.marks.at(-1);
		if (last) this.drop(last.f);
	}
	clear(): void {
		this.text = '';
		this.marks = [];
		this.#before = undefined;
		this.#anew();
	}
	#anew(): void {
		this.#sort = 'big';
		this.#at = undefined;
	}
}
