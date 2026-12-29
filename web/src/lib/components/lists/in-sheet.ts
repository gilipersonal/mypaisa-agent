/** A long list inside a sheet opens in that sheet, never over it (MA-497: a second sheet, never a third). `sheets/Over` says
 * so to whatever is drawn in it, and `ShowAll` asks. */
import { getContext, setContext } from 'svelte';

const KEY = Symbol('in a sheet');

export function holdLists(): void {
	setContext(KEY, true);
}
export function inSheet(): boolean {
	return getContext<true | undefined>(KEY) ?? false;
}
