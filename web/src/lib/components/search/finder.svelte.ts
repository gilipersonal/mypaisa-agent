/** What the search is asked (MA-502): the words, the marks pressed, the order, and which answer the keys are at. The field,
 * the chips and the answers all read it here. Its page makes it and keeps it, so that on the way back from a record, and
 * when a phone that is turned is drawn as a wide page, the question and its answer are as they were left. */
import { spoken } from '../records/mask.ts';
import { stepIn, layOut, type Option } from './lay.ts';
import { answer, indexOf, labelOf, narrowing, sorts, type Asked } from './match.ts';
import type { FacetId, FindMark, FindSource, Sort } from './types.ts';

const isType = (f: FacetId): boolean => f === 'type' || f === 'sub';

export class Finder {
	readonly #source: () => FindSource;
	readonly #hidden: () => boolean;

	/** Its panel, or a phone's sheet, is there. */
	open = $state(false);
	/** It opened a record's own page, and its own page waits behind that as it was left. */
	away = false;
	text = $state('');
	marks = $state.raw<readonly FindMark[]>([]);
	#sort = $state<Sort>('big');
	/** What was typed before a type was pressed: it comes back when the type is let go. */
	#before: string | undefined;
	/** The option the keys or the mouse went to; the first one until then. */
	#at = $state.raw<string | null | undefined>();
	/** An arrow key went there, so where the keys stand is to be seen in a phone's sheet too. */
	keyed = $state(false);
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

	/** How many, in words. */
	readonly count: string = $derived.by(() => {
		if (this.answer.mode === 'wall') return '';
		return this.answer.mode === 'none' ? 'Nothing found' : `${String(this.answer.rows.length)} found`;
	});

	/** What is announced once the typing rests: how many, the word a slip was taken for, and the one the keys are at, or with nothing found what to try. */
	readonly said: string = $derived.by(() => {
		const { count, answer, option } = this;
		if (answer.nothing) return `${count}. ${answer.nothing.say}`;
		const taken = answer.took === undefined ? count : `${count} for “${answer.took}”`;
		const name = option && ('record' in option ? option.record.name : 'type' in option ? option.type.name : '');
		return count && name ? `${taken}. ${spoken(name, this.#hidden())}` : taken;
	});

	/** It opens a record's own page, and the page behind that is left as it is: what was in front, and the words. */
	leave(): void {
		this.away = true;
		this.open = false;
	}
	/** Its own page has been come to, and not a record's (`id`): said once, on the way back from the one it opened. */
	cameBack(id: string | undefined): boolean {
		const back = this.away && id === undefined;
		if (back) this.away = false;
		return back;
	}
	/** Whether the picture goes to the record whose page is opened, to be found at it on the way back: to one that was
	 * pressed there, and not to one the search opened. */
	follows = (id: string | undefined): id is string => id !== undefined && !this.away;

	/** `keyed`: by an arrow, and not by the mouse. */
	aim(key: string | null, keyed = false): void {
		this.#at = key;
		this.keyed = keyed;
	}
	step(by: 1 | -1): void {
		this.aim(stepIn(this.layout.all, this.aimed, by), true);
	}

	type(text: string): void {
		this.text = text;
		this.#afresh();
	}
	order(by: Sort): void {
		this.#sort = by;
		this.#afresh();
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
		this.#afresh();
	}
	/** Another answer: the keys are at its first again. */
	#afresh(): void {
		this.#at = undefined;
		this.keyed = false;
	}
}
