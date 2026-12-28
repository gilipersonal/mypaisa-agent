/** Where everything on the picture of a finished home stands (MA-489, 1a). The house is drawn from nothing and its eaves
 * are its value, so what is owed, what is owned and what it has gained are heights of one scale, and the same house at
 * each value it had before is drawn on it too. Every height is the api's; here each is laid on the box. */
import type { HomeDraw, PicValue } from '#lib/wealth/picture.ts';
import type { WhatIf, WhatIfStop } from '#lib/wealth/trail.ts';
import { within } from './home-draw.ts';

/** Three heights of the front, 0 to 1 of the box: owed below `owed`, owned to `paid`, and gained to `top`. */
export interface Levels {
	top: number;
	owed: number;
	paid: number;
}

export interface HomeSize {
	/** The box the fronts are drawn in, in pixels: room for the largest value drawn or tried. */
	height: number;
	/** The front of the house as it stands today. */
	tall: number;
}

/** An earlier value, and its place in the record's own list. */
export interface Before {
	value: PicValue;
	index: number;
}

/** The earlier values there is room for: the first and the latest ones. Every one is in Events. */
export function beforeOf(values: readonly PicValue[], room: number): Before[] {
	const before = values.slice(0, -1).map((value, index) => ({ value, index }));
	return before.length > room ? before.filter((_, i) => i === 0 || i > before.length - room) : before;
}

/** The record's own place on the slider's scale, so a height tried stands on the drawing's. */
function scaleOf(whatIf: WhatIf | undefined, last: number): number {
	const own = whatIf?.real === true ? whatIf.stops[whatIf.at]?.heights?.[0] : undefined;
	return own ? last / own : 0;
}

/** How tall the house and its box are. The house is `usual` tall unless the largest value would then leave the box. */
export function sizeOf(drawn: readonly number[], whatIf: WhatIf | undefined, usual: number, most: number): HomeSize {
	const last = drawn.at(-1) ?? 0;
	if (last <= 0) return { height: usual, tall: usual };
	const largest = Math.max(...drawn, scaleOf(whatIf, last)) / last;
	const tall = Math.min(usual, most / largest);
	return { height: Math.ceil(tall * largest), tall };
}

const cutAt = (top: number, owed: number, paid: number | undefined): Levels => {
	const low = within(owed, 0, top);
	return { top, owed: low, paid: paid === undefined ? top : within(paid, low, top) };
};

/** The house on the record, or as a What if tries it: its value, and what of it is owned. */
export function levelsOf(
	draw: HomeDraw,
	whatIf: WhatIf | undefined,
	stop: WhatIfStop | undefined,
	{ height, tall }: HomeSize
): Levels {
	const last = draw.values.at(-1)?.y ?? 0;
	const on = (y: number) => (last > 0 ? ((y / last) * tall) / height : 0);
	const bought = draw.values.slice(0, -1).find((v) => v.bought);
	const paid = bought ? on(draw.putY ?? bought.y) : undefined;
	const scale = scaleOf(whatIf, last);
	const [value, owned] = stop?.heights ?? [];
	if (value === undefined || owned === undefined || !scale) {
		return cutAt(tall / height, (tall / height) * (draw.owed ?? 0), paid);
	}
	return cutAt(on(value * scale), on((value - owned) * scale), paid);
}

/** Where the words stand on the house, from the ground in pixels: each in the middle of its own part, and never on one
 * another. What is gained goes up to the roof when the green is too thin for it. */
export function signsOf(
	{ top, owed, paid }: Levels,
	{ height, tall }: HomeSize,
	{ roof, tags, lift }: { roof: number; tags: number; lift: number }
): { loan: number; own: number; gain: number } {
	const [t, a, b] = [top * height, owed * height, paid * height];
	const loan = Math.max(a / 2 + lift, 14);
	const least = owed > 0 ? Math.max(loan + 34, tall * 0.25 + tags) : tall * 0.25 + tags;
	const own = Math.max((a + b) / 2, Math.min(b - 14, least));
	const gain = t - b >= 27 ? (b + t) / 2 : t + roof / 2;
	return { loan, own, gain: Math.max(gain, own + 27) };
}
