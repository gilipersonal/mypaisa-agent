/** The shades of a debt's colour (MA-496): the second, the third and the fourth loan of a kind are each a little deeper, as
 * their sheets of paper are, and one on a card in its kind's own colour is pale. Plain colours, for the 3D islands and the
 * flat pictures alike. */
import type { PartTone } from '#lib/wealth/records.ts';
import { NAVY, STEPS } from './paint.ts';

/** How much deeper each of a kind is. */
const DEEPER = [0, 0.22, 0.4, 0.12] as const;

/** Two colours mixed as the page mixes them, not as light does: a pale shade stays clean. */
function blend(from: string, to: string, much: number): string {
	const part = (hex: string, i: number): number => parseInt(hex.slice(i, i + 2), 16);
	const mix = (i: number): string =>
		Math.round(part(from, i) + (part(to, i) - part(from, i)) * much)
			.toString(16)
			.padStart(2, '0');
	return `#${mix(1)}${mix(3)}${mix(5)}`;
}

export interface Shade {
	tone: PartTone;
	/** Which of its kind it is, 0 the first. */
	nth?: number;
	/** In pale shades, for one that stands on the kind's own colour. */
	pale?: boolean;
}

/** A debt's own colour, as #rrggbb. `paint` says what each kind's is, in the light it is drawn in. */
export function shadeOf(
	{ tone, nth = 0, pale = false }: Shade,
	night: boolean,
	paint: (kind: 'c1' | 'c2' | 'c3' | 'c4' | 'c5') => string
): string {
	const place = nth % DEEPER.length;
	const deeper = DEEPER[place] ?? 0;
	let own = tone !== 'owed' ? paint(tone) : pale ? paint('c2') : night ? NAVY.night : NAVY.day;
	// brown only goes grey when it is darkened, so the second of the amber ones turns to rust
	if (tone === 'c4' && place === 1) own = blend(own, paint('c1'), 0.42);
	else if (deeper) own = blend(own, STEPS.dark[0], night ? deeper * 0.8 : deeper);
	return pale ? blend(own, '#FFFFFF', 0.56) : own;
}
