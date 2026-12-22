// Which way each percentage in a line went, for its colour (MA-468). The arrow or the minus sign says it too, so colour
// is never the only sign.

export interface TintPiece {
	text: string;
	/** True for a rise, false for a fall; absent where the words say neither. */
	up?: boolean;
}

const MOVED = /([▲▼] ?[\d.,]+%)/;
const RATE = /([−-]?\d[\d.,]*%)/;

/** The line in pieces. With `rate` every percentage is a return: below nothing after a minus sign, above it without. */
export function tinted(text: string, rate = false): TintPiece[] {
	return text
		.split(rate ? RATE : MOVED)
		.filter((t) => t !== '')
		.map((t) => {
			if (!(rate ? RATE : MOVED).test(t)) return { text: t };
			if (!/[1-9]/.test(t)) return { text: t };
			return { text: t, up: rate ? !/^[−-]/.test(t) : t.startsWith('▲') };
		});
}
