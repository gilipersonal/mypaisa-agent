/** Whether two plain values say the same (MA-496). A page may hand over the same months and sheets in a new array each
 * time its walker moves; the range is cut again only when something in them is another. */
export function alike(a: unknown, b: unknown): boolean {
	if (Object.is(a, b)) return true;
	if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
	if (Array.isArray(a)) {
		return Array.isArray(b) && a.length === b.length && a.every((q, i) => alike(q, b[i]));
	}
	const left = Object.entries(a);
	const right = b as Record<string, unknown>;
	return left.length === Object.keys(b).length && left.every(([k, v]) => alike(v, right[k]));
}
