/** How wide each of the five is drawn in the picker (MA-497): by its area, on the one scale the api gives them. */

/** No island is drawn smaller than this, so there is something to see. */
const LEAST = 7;
/** With amounts hidden they are all one size, a little under the largest, so that five of them fit. */
const EVEN = 0.76;

export function sizesOf(kinds: readonly { part: number }[], most: number, even: boolean): number[] {
	const largest = Math.max(...kinds.map((k) => k.part), 0) || 1;
	return kinds.map((k) => (even ? most * EVEN : Math.max(LEAST, most * Math.sqrt(k.part / largest))));
}
