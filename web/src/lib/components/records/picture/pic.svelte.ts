/** What is lit on an asset's page, and what its What if tries (MA-489, 1a): press a part of the picture or a figure round
 * it and both light, and the line above says it. One thing is lit at a time. */
import type { Bit } from '#lib/wealth/curve.ts';
import type { Picture } from '#lib/wealth/picture.ts';
import type { WhatIfStop } from '#lib/wealth/trail.ts';

export class PicState {
	readonly #picture: () => Picture;
	/** The key that is lit. */
	lit = $state<string | undefined>();
	/** A finger or an arrow is moving along a graph: the line follows it and is not read out at every step. */
	scrubbing = $state(false);
	/** Where the press came from, so the page can show what it belongs to; none when a finger scrubs. */
	from = $state.raw<HTMLElement | undefined>();
	/** The What if is open. */
	trying = $state(false);
	/** The stop tried; none is the record's own figure. */
	stop = $state.raw<WhatIfStop | undefined>();

	/** `asks` says whether there is a What if to try: once there is none (amounts were hidden while a figure was tried), the
	 * picture goes back to the record. */
	constructor(picture: () => Picture, asks?: () => boolean) {
		this.#picture = picture;
		if (asks)
			$effect(() => {
				if (!asks() && this.trying) this.ask(false);
			});
	}

	/** Lights `key`, or puts it out when it is lit already. */
	press(key: string, from?: HTMLElement): void {
		this.scrubbing = false;
		this.from = from;
		this.lit = this.lit === key ? undefined : key;
	}

	/** Lights `key` as a finger or an arrow reaches it. */
	scrub(key: string | undefined): void {
		this.scrubbing = key !== undefined;
		this.from = undefined;
		this.lit = key;
	}

	clear(): void {
		this.scrub(undefined);
	}

	/** Escape puts the light out, wherever the focus is on the page. */
	key(name: string): void {
		if (name === 'Escape' && this.lit !== undefined) this.clear();
	}

	/** Opens the What if, or closes it: the picture goes back to the record either way, with nothing lit. */
	ask(open: boolean): void {
		this.clear();
		this.stop = undefined;
		this.trying = open;
	}

	is(key: string): boolean {
		return this.lit === key;
	}

	/** The line above the picture: what is lit says, else the record at rest. */
	readonly says = $derived.by<readonly Bit[]>(() => {
		const picture = this.#picture();
		const lit = picture.says?.find((s) => s.key === this.lit);
		return lit ? lit.text : picture.rest;
	});
}
