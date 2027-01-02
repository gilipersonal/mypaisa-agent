/** The large figure as reels (MA-501): each digit in its own place, counted from the right, so that when a figure gains a
 * digit the others keep theirs and only turn. Pure. */
export interface Cell {
	/** Its place from the right, and whether it is a digit: another thing in the same place is another cell. */
	id: string;
	char: string;
	/** What a digit's reel is turned to; null for a sign, a comma or a letter, which stand still. */
	digit: number | null;
	/** How long it waits before it turns, in ms: the small places first. */
	wait: number;
}

export function cellsOf(text: string): Cell[] {
	const chars = Array.from(text);
	return chars.map((char, i) => {
		const place = chars.length - i;
		const digit = char >= '0' && char <= '9' ? Number(char) : null;
		return {
			id: `${String(place)}${digit === null ? 'c' : 'd'}`,
			char: char === ' ' ? '\u00a0' : char,
			digit,
			wait: Math.min(place, 7) * 14
		};
	});
}

/** Words alone are written smaller, and may break. */
export const isWords = (text: string): boolean => !/\d/.test(text);
