/** How the phone's sheet was left when Home was (MA-504). Gone back to by the browser's Back or Forward, it stands as it
 * was, at the same place in it, as the page itself does (shell/places.ts); any other way to Home finds it low. Never
 * stored: it lasts as long as the app is open. */
import type { Height } from '#lib/components/sheets/drag.ts';

export interface Left {
	height: Height;
	/** How far down its content was. */
	top: number;
}

export class SheetPlace {
	#left: Left | undefined;

	leave(left: Left): void {
		this.#left = left;
	}

	/** What to put back, once; nothing where it was low. */
	back(): Left | undefined {
		const left = this.#left;
		this.#left = undefined;
		return left?.height === 'low' ? undefined : left;
	}
}
export const sheetPlace = new SheetPlace();
