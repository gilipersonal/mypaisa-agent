/** How a long list is shortened (MA-465, the pick 1a), as the api does it (`wealth/folds.py`): five rows or fewer stay
 * whole; a longer one shows its first three on the page. */
export const WHOLE_ROWS = 5;
export const FIRST_ROWS = 3;

/** How many of a list's `n` rows stay on the page. */
export function firstRows(n: number): number {
	return n <= WHOLE_ROWS ? n : FIRST_ROWS;
}
