/** The few sums the turning island is made of (MA-501). */
export const clamp = (x: number, from: number, to: number): number => Math.max(from, Math.min(to, x));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Slow at both ends. */
export const soft = (t: number): number => {
	const x = clamp(t, 0, 1);
	return x * x * (3 - 2 * x);
};
export const out = (t: number): number => 1 - Math.pow(1 - t, 3);
