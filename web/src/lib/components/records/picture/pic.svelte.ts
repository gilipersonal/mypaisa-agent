/** What is read of a pension's or an account's graph (MA-489, MA-501): a value under a finger, or a figure under it that was
 * pressed. One thing is lit at a time, and the line under the graph says it; with nothing lit it says the range. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { Picture } from '#lib/wealth/picture.ts';

export class PicState {
	readonly #picture: () => Picture;
	readonly #range: () => string;
	readonly #near: () => string | null;
	/** The key that is lit. */
	lit = $state<string | undefined>();
	/** A finger or an arrow is moving along the graph: the line follows it and is not read out at every step. */
	scrubbing = $state(false);

	/** `near` is the part the page itself has gone near to, as a figure of its band was pressed: the graph's own lights too. */
	constructor(picture: () => Picture, range: () => string, near: () => string | null = () => null) {
		this.#picture = picture;
		this.#range = range;
		this.#near = near;
	}

	/** Lights `key`, or puts it out when it is lit already. */
	press(key: string): void {
		this.scrubbing = false;
		this.lit = this.lit === key ? undefined : key;
	}

	/** Lights `key` as a finger or an arrow reaches it. */
	scrub(key: string | undefined): void {
		this.scrubbing = key !== undefined;
		this.lit = key;
	}

	clear(): void {
		this.scrub(undefined);
	}

	/** Escape puts out what was lit here and goes no further: the next one is the page's. */
	key(e: Pick<KeyboardEvent, 'key' | 'preventDefault'>): void {
		if (e.key !== 'Escape' || this.lit === undefined) return;
		e.preventDefault();
		this.clear();
	}

	/** What is lit, by either. */
	get #key(): string | undefined {
		return this.lit ?? this.#near() ?? undefined;
	}
	is(key: string): boolean {
		return this.#key === key;
	}
	/** The day whose value is read. */
	get day(): string | undefined {
		return this.#key?.startsWith('at:') ? this.#key.slice(3) : undefined;
	}

	readonly says = $derived.by<readonly Bit[]>(() => {
		const of = (key: string | undefined) => this.#picture().says?.find((s) => s.key === key)?.text;
		return of(this.lit) ?? of(`rest:${this.#range()}`) ?? [];
	});
}
