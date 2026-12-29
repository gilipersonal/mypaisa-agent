/** The drawn parts that move (MA-496, 1d), by name, for the one place that moves them all. A part says its own name as it
 * is drawn (`{@attach part('boat')}`) and is let go of with it. */
import type { Attachment } from 'svelte/attachments';

export type PartName =
	| `bed${number}`
	| `wave-${string}`
	| 'strip'
	| 'rail'
	| 'tags'
	| 'ridge'
	| 'cool'
	| 'boat'
	| 'pill'
	| 'raft'
	| 'bank'
	| 'shine'
	| 'foil';
export type Drawn = HTMLElement | SVGElement;
export type PartOf = (name: PartName) => Attachment<Drawn>;

export class Parts {
	readonly #all = new Map<PartName, Drawn>();

	readonly part: PartOf = (name) => (node) => {
		this.#all.set(name, node);
		return () => {
			if (this.#all.get(name) === node) this.#all.delete(name);
		};
	};

	style(name: PartName, style: Partial<Pick<CSSStyleDeclaration, 'transform' | 'opacity' | 'visibility'>>): void {
		const node = this.#all.get(name);
		if (node) Object.assign(node.style, style);
	}
}
