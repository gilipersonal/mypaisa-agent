/** Who listens to the turning island, and how they stop (MA-501). */
import type { ThroughEvents } from './types.ts';

type Ear = (said: never) => void;

export class Ears<P extends string> {
	readonly #ears = new Map<string, Set<Ear>>();

	on<K extends keyof ThroughEvents<P>>(event: K, f: (said: ThroughEvents<P>[K]) => void): () => void {
		const list = this.#ears.get(event) ?? new Set();
		this.#ears.set(event, list);
		// each call is its own, though the same function is given twice
		const ear = (said: never): void => {
			f(said);
		};
		list.add(ear);
		return () => {
			list.delete(ear);
		};
	}
	say<K extends keyof ThroughEvents<P>>(event: K, said: ThroughEvents<P>[K]): void {
		for (const ear of [...(this.#ears.get(event) ?? [])]) ear(said as never);
	}
	clear(): void {
		this.#ears.clear();
	}
	get size(): number {
		return [...this.#ears.values()].reduce((n, list) => n + list.size, 0);
	}
}
