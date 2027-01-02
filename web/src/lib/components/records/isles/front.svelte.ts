/** What Assets' islands show (MA-497, 3a): the island in front, the record near, and what the records are kept to. One
 * object that the picture, the card, the plates and the parts under them read, and a press changes. It changes the view
 * only, never a record, and is kept for the visit, so Assets come back to is as it was left. */
import type { Isle, Isles, IsleThing } from '#lib/wealth/isles.ts';
import type { Fig } from '#lib/wealth/overview.ts';
import type { AssetsPage, KindId } from '#lib/wealth/records.ts';
import type { TrailWay } from '#lib/wealth/trail.ts';
import type { Level } from '#lib/world/types.ts';
import type { TagView } from '../tags/view.svelte.ts';
import { asksFor, beside, bestIsle, figOf, fitting, recordsOf, type Asked, type Rec } from './find.ts';

export type IslesPage = AssetsPage & { isles: Isles };

/** Where the page was left. */
interface Place {
	front?: KindId | undefined;
	thing: string | null;
}
const left: Place = { thing: null };

export class Front {
	/** What the picture is told, and tells back: a swipe sets them as a press does. */
	kind = $state<KindId | undefined>();
	level = $state<Level>(1);
	thing = $state<string | null>(null);

	who = $state<string | undefined>();
	where = $state<string | undefined>();
	step = $state<{ way: TrailWay; of?: KindId | undefined } | undefined>();
	/** What the search found (MA-502). */
	only = $state.raw<ReadonlySet<string> | undefined>();

	readonly records: ReadonlyMap<string, Rec> = $derived.by(() => recordsOf(this.page().isles, this.page().groups));
	readonly asked: Asked = $derived.by(() => ({
		who: this.who,
		where: this.where,
		word: this.tags.chosen,
		step: this.step,
		only: this.only
	}));
	readonly on: boolean = $derived(asksFor(this.asked));
	/** The island in front; the first where the one asked for is not in this view. */
	readonly isle: Isle | undefined = $derived.by(
		() => this.page().isles.kinds.find((k) => k.id === this.kind) ?? this.page().isles.kinds[0]
	);
	/** The record near, while it is one of this view's. */
	readonly rec: Rec | undefined = $derived(this.thing === null ? undefined : this.records.get(this.thing));
	/** The records of the island in front that fit, the largest first. */
	readonly things: readonly IsleThing[] = $derived(this.isle ? this.of(this.isle) : []);
	/** How many fit on every island together. */
	readonly count: number = $derived.by(() => this.page().isles.kinds.reduce((n, k) => n + this.of(k).length, 0));
	readonly fig: Fig | undefined = $derived(this.isle && figOf(this.isle, this.asked, this.things.length));
	/** The other islands that hold some that fit. */
	readonly others: readonly { isle: Isle; count: number }[] = $derived.by(() =>
		this.page()
			.isles.kinds.filter((k) => k.id !== this.isle?.id)
			.map((isle) => ({ isle, count: this.of(isle).length }))
			.filter((o) => o.count > 0)
	);

	constructor(
		private readonly page: () => IslesPage,
		private readonly tags: TagView,
		at?: KindId
	) {
		this.kind = at ?? left.front;
		if (left.thing !== null && (at === undefined || at === left.front)) this.near(left.thing);
	}

	of(isle: Isle): readonly IsleThing[] {
		return fitting(isle, this.records, this.asked);
	}

	/** To an island: from a record, back to all of them. */
	go(kind: KindId): void {
		this.kind = kind;
		this.thing = null;
		this.level = 1;
	}

	/** What the search found (MA-502): a `whole` kind is its island as it is, and some of it, or a finer type, are those
	 * records on theirs, the others pale. */
	found(ids: readonly string[], whole = false): void {
		if (whole) this.clear();
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- made whole and put in place of the last, never changed
		else this.keep({ only: new Set(ids) });
	}

	/** Near to a record, on whichever island it stands. */
	near(id: string): void {
		const rec = this.records.get(id);
		if (!rec) return;
		this.kind = rec.kind;
		this.thing = id;
		this.level = 2;
	}

	back(): void {
		this.thing = null;
		this.level = 1;
	}

	/** The records that fit, as they stand from left to right where the picture says so, or the largest first. */
	private along(order: readonly string[]): readonly IsleThing[] {
		if (order.length === 0) return this.things;
		const at = (t: IsleThing) => {
			const i = order.indexOf(t.id);
			return i < 0 ? order.length : i;
		};
		return [...this.things].sort((a, b) => at(a) - at(b));
	}

	/** A swipe on the picture has met a record. One that does not fit what is asked for is passed over, on to the next that
	 * does, the way the hand was going. */
	met(id: string | null, order: readonly string[] = []): void {
		const was = this.thing;
		this.thing = id;
		if (id === null || was === null || !this.on || this.things.some((t) => t.id === id)) return;
		const [from, to, n] = [order.indexOf(was), order.indexOf(id), order.length];
		if (from < 0 || to < 0) return;
		const on = (to - from + n) % n <= n / 2 ? 1 : -1;
		for (let i = 1; i < n; i++) {
			const next = order[(((to + i * on) % n) + n) % n];
			if (next !== undefined && this.things.some((t) => t.id === next)) {
				this.near(next);
				return;
			}
		}
	}

	/** What the arrows go to: the record beside the one near, of those that fit, or the island beside this one. */
	beside(by: 1 | -1, order: readonly string[] = []): { id: string; name: string; go: () => void } | undefined {
		const { isle, rec } = this;
		if (!isle) return undefined;
		if (rec) {
			const list = this.along(order);
			const to = beside(
				list,
				list.findIndex((t) => t.id === rec.thing.id),
				by
			);
			return to && to.id !== rec.thing.id
				? {
						id: to.id,
						name: to.name,
						go: () => {
							this.near(to.id);
						}
					}
				: undefined;
		}
		const kinds = this.page().isles.kinds;
		const to = beside(kinds, kinds.indexOf(isle), by);
		return to && to !== isle
			? {
					id: to.id,
					name: to.label,
					go: () => {
						this.go(to.id);
					}
				}
			: undefined;
	}

	/** Keeps the records to a member, a country or a step; the same press again lets it go. A step shows every record behind
	 * it, as its own list does, and what the search found is all of its answer, so each takes the place of whatever else was
	 * asked. */
	keep(to: Partial<Pick<Front, 'who' | 'where' | 'step' | 'only'>>): void {
		if (to.step || to.only) this.clear();
		if ('who' in to) this.who = to.who === this.who ? undefined : to.who;
		if ('where' in to) this.where = to.where === this.where ? undefined : to.where;
		if ('step' in to) this.step = to.step;
		if ('only' in to) this.only = to.only;
		this.settle();
	}

	clear(): void {
		this.who = undefined;
		this.where = undefined;
		this.step = undefined;
		this.only = undefined;
		this.tags.pick(undefined);
	}

	/** After what is asked for has changed: a record that no longer fits is stepped back from, and an island with none
	 * that do gives way to the one with the most. */
	settle(): void {
		const { rec, things } = this;
		if (rec && !things.some((t) => t.id === rec.thing.id)) this.back();
		if (!this.on || things.length > 0) return;
		const to = bestIsle(this.page().isles, this.records, this.asked);
		if (to) this.go(to);
	}

	/** The page is left: the next visit opens here. */
	leave(): void {
		left.front = this.isle?.id;
		left.thing = this.rec ? this.thing : null;
	}
}

/** For a test: as if Assets had never been opened. */
export function forget(): void {
	left.front = undefined;
	left.thing = null;
}
