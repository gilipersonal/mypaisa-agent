/** What lies over the picture on Assets (MA-497, 3a): how much of it the total, the card and the sheet cover, where the
 * arrows are, and which labels it carries. Lengths of the page only, no amount. No framework, no DOM. */
import type { Plate } from '#lib/components/isles/plate.ts';
import type { DisplayCurrency } from '#lib/wealth/overview.ts';
import type { Box, Spot, WorldPad } from '#lib/world/types.ts';
import { inPage } from './find.ts';
import type { Front } from './front.svelte.ts';

/** The page as it was last measured, in px. */
export interface Sizes {
	/** The picture. */
	w: number;
	h: number;
	/** What stands at its top, and that down to the total's own line. */
	top: number;
	sum: number;
	/** The card beside it; 0 on a phone. */
	card: number;
	/** How much of the page the screen shows, how far down it the picture starts, and how far it is scrolled. */
	view: number;
	at: number;
	scrolled: number;
}

/** The room at the foot of a wide picture for the shadow under an island, and the line on what size means. */
const FOOT = 84;
/** From the card's edge to the picture's. */
const CARD_EDGE = 24;
const ARROW = 44;

/** What is covered, so that the island is composed in the rest. */
export function coversOf(
	{ w, h, top, sum, card, view, at, scrolled }: Sizes,
	{ phone, tuck, covered }: { phone: boolean; tuck: boolean; covered: number }
): WorldPad {
	if (w === 0) return { top: 0, right: 0, bottom: 0, left: 0 };
	if (!phone) return { top: Math.max(0, top - 8), right: card + CARD_EDGE, bottom: FOOT, left: 0 };
	// how much of the picture is still under the screen's foot before the page scrolls to its top
	const under = tuck ? 0 : at - Math.min(scrolled, at);
	return { top: (tuck ? sum : top) + 2, right: 0, bottom: Math.max(0, under + h - (view - covered)), left: 0 };
}

/** The two arrows, which no label stands on. */
export function barsOf({ w }: Sizes, { right }: WorldPad, middle: number): Box[] {
	const across = w - right;
	const at = { t: middle, b: middle + ARROW };
	return [
		{ l: 0, r: ARROW + 12, ...at },
		{ l: across - ARROW - 12, r: across, ...at }
	];
}

/** Wider than this on the screen, a record carries its own label at its foot: beside it, it would point at a neighbour. */
const WIDE = { property: 40, phone: 104, page: 200 } as const;

export interface PlatesFor {
	phone: boolean;
	/** The phone's sheet is at its lowest. */
	low: boolean;
	w: number;
	at: (id: string) => Spot | null;
	near: (id: string) => void;
	back: () => void;
}

/** The labels: the largest records of the island in front that fit, at most five; near to one, its own alone. */
export function platesOf(
	{ isle, rec, things }: Pick<Front, 'isle' | 'rec' | 'things'>,
	currency: DisplayCurrency,
	{ phone, low, w, at, near, back }: PlatesFor
): Plate[] {
	if (!isle) return [];
	if (rec) {
		const { thing } = rec;
		return [
			{
				id: thing.id,
				name: thing.short,
				fig: inPage(thing, currency).main,
				tone: isle.tone,
				small: true,
				on: true,
				up: 8,
				say: `Back to all of ${isle.label}`,
				go: back
			}
		];
	}
	const most = phone ? (low ? 3 : 2) : w < 900 ? 3 : 5;
	const wide = isle.id === 'property' ? WIDE.property : phone ? WIDE.phone : WIDE.page;
	return things.slice(0, most).map((t, i) => {
		const box = i === 0 ? at(t.id)?.box : undefined;
		return {
			id: t.id,
			name: t.short,
			fig: inPage(t, currency).main,
			tone: isle.tone,
			small: true,
			up: i === 0 ? 6 : phone ? 14 : 22,
			...(box && box.r - box.l > wide ? { like: 'on' as const } : {}),
			go: () => {
				near(t.id);
			}
		};
	});
}
