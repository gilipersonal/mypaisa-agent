/** The light of the home being paid for (MA-504), which goes with the months. By day: the first light of this morning, a
 * clear day, gold, then dusk with the lamps lit on the day all is paid. By night: deep night, then the first light of the
 * morning after. Pure colours, mixed from the app's tokens. */
import { clamp, mix, soft } from '../ring.ts';
import { blend, css, type Rgb } from '../sky.ts';
import { BLACK, BROWN, CORAL, CREAM, GOLD, INK, INK2, LEAF, STONE, VIOLET, WATER, WHITE } from './hues.ts';

type Four = readonly [Rgb, Rgb, Rgb, Rgb];

export interface HouseHour {
	/** From its top to the horizon. */
	sky: Four;
	/** The far roofs. */
	town: Rgb;
	/** The lawn, near and far. */
	lawn: readonly [Rgb, Rgb];
	path: Rgb;
	road: Rgb;
	sun: Rgb;
	glow: Rgb;
	/** How strongly the windows and the lamps shine, 0 to 1. */
	lamp: number;
}
interface Stop extends HouseHour {
	/** Where along the months it stands. */
	t: number;
}

/** White with some of a colour in it. */
const tint = (by: Rgb, much: number): Rgb => blend(WHITE, by, much);

const BY_DAY: readonly [Stop, Stop, ...Stop[]] = [
	{
		t: 0,
		sky: [tint(CORAL, 0.5), blend(tint(CORAL, 0.38), GOLD, 0.16), blend(CREAM, GOLD, 0.36), blend(CREAM, WHITE, 0.35)],
		town: blend(tint(CORAL, 0.42), VIOLET, 0.16),
		lawn: [blend(tint(LEAF, 0.5), GOLD, 0.2), blend(tint(LEAF, 0.5), GOLD, 0.2)],
		path: blend(CREAM, CORAL, 0.07),
		road: blend(tint(STONE, 0.4), CORAL, 0.16),
		sun: tint(GOLD, 0.16),
		glow: blend(CREAM, GOLD, 0.3),
		lamp: 0.5
	},
	{
		t: 0.2,
		sky: [tint(GOLD, 0.62), tint(GOLD, 0.44), blend(CREAM, GOLD, 0.16), blend(CREAM, WHITE, 0.5)],
		town: blend(tint(GOLD, 0.44), BROWN, 0.2),
		lawn: [blend(tint(LEAF, 0.56), GOLD, 0.16), blend(tint(LEAF, 0.52), GOLD, 0.14)],
		path: blend(CREAM, GOLD, 0.1),
		road: blend(tint(STONE, 0.38), GOLD, 0.12),
		sun: blend(CREAM, WHITE, 0.7),
		glow: WHITE,
		lamp: 0.36
	},
	{
		t: 0.44,
		sky: [tint(GOLD, 0.74), tint(GOLD, 0.48), tint(GOLD, 0.24), blend(CREAM, WHITE, 0.7)],
		town: blend(tint(GOLD, 0.5), LEAF, 0.2),
		lawn: [blend(tint(LEAF, 0.62), GOLD, 0.12), blend(tint(LEAF, 0.56), GOLD, 0.1)],
		path: blend(CREAM, WHITE, 0.3),
		road: blend(tint(STONE, 0.36), GOLD, 0.06),
		sun: WHITE,
		glow: WHITE,
		lamp: 0.3
	},
	{
		t: 0.68,
		sky: [
			blend(tint(GOLD, 0.7), CORAL, 0.14),
			blend(CREAM, GOLD, 0.44),
			blend(CREAM, GOLD, 0.52),
			blend(CREAM, CORAL, 0.2)
		],
		town: blend(blend(CREAM, GOLD, 0.44), BROWN, 0.22),
		lawn: [blend(tint(LEAF, 0.56), GOLD, 0.34), blend(tint(LEAF, 0.54), GOLD, 0.26)],
		path: blend(CREAM, GOLD, 0.22),
		road: blend(tint(STONE, 0.42), GOLD, 0.16),
		sun: blend(CREAM, GOLD, 0.5),
		glow: CREAM,
		lamp: 0.6
	},
	{
		t: 0.86,
		sky: [tint(CORAL, 0.52), blend(tint(CORAL, 0.44), GOLD, 0.3), blend(CREAM, GOLD, 0.66), blend(CREAM, GOLD, 0.4)],
		town: blend(tint(CORAL, 0.5), VIOLET, 0.24),
		lawn: [blend(tint(LEAF, 0.56), CORAL, 0.16), blend(tint(LEAF, 0.54), CORAL, 0.14)],
		path: blend(CREAM, CORAL, 0.16),
		road: blend(tint(STONE, 0.46), CORAL, 0.2),
		sun: blend(CREAM, GOLD, 0.4),
		glow: CREAM,
		lamp: 0.84
	},
	{
		t: 1,
		sky: [
			blend(tint(VIOLET, 0.38), CORAL, 0.14),
			blend(tint(VIOLET, 0.24), CORAL, 0.34),
			blend(CREAM, CORAL, 0.5),
			blend(CREAM, GOLD, 0.62)
		],
		town: blend(tint(VIOLET, 0.5), CORAL, 0.26),
		lawn: [blend(tint(LEAF, 0.68), VIOLET, 0.16), blend(tint(LEAF, 0.62), VIOLET, 0.16)],
		path: blend(blend(CREAM, CORAL, 0.2), VIOLET, 0.1),
		road: blend(tint(STONE, 0.5), VIOLET, 0.2),
		sun: blend(CREAM, GOLD, 0.3),
		glow: blend(CREAM, GOLD, 0.5),
		lamp: 1
	}
];

const BY_NIGHT: readonly [Stop, Stop, ...Stop[]] = [
	{
		t: 0,
		sky: [
			blend(BLACK, INK, 0.75),
			blend(INK, WATER, 0.1),
			blend(INK2, WATER, 0.24),
			blend(blend(INK2, WATER, 0.34), GOLD, 0.16)
		],
		town: blend(INK, WATER, 0.1),
		lawn: [blend(INK, LEAF, 0.3), blend(INK, LEAF, 0.22)],
		path: blend(INK2, STONE, 0.72),
		road: blend(INK, STONE, 0.3),
		sun: blend(CREAM, WHITE, 0.4),
		glow: tint(WATER, 0.5),
		lamp: 1
	},
	{
		t: 0.6,
		sky: [
			blend(BLACK, INK, 0.8),
			blend(INK, WATER, 0.13),
			blend(INK2, VIOLET, 0.26),
			blend(blend(INK2, VIOLET, 0.42), CORAL, 0.16)
		],
		town: blend(INK, VIOLET, 0.14),
		lawn: [blend(INK, LEAF, 0.3), blend(INK, LEAF, 0.22)],
		path: blend(INK2, STONE, 0.74),
		road: blend(INK, STONE, 0.32),
		sun: blend(CREAM, WHITE, 0.3),
		glow: tint(VIOLET, 0.4),
		lamp: 1
	},
	{
		t: 1,
		sky: [
			blend(BLACK, INK, 0.9),
			blend(INK, VIOLET, 0.36),
			blend(blend(INK2, VIOLET, 0.5), CORAL, 0.34),
			blend(CORAL, GOLD, 0.42)
		],
		town: blend(blend(INK, VIOLET, 0.3), CORAL, 0.1),
		lawn: [blend(blend(INK, LEAF, 0.34), CORAL, 0.08), blend(INK, LEAF, 0.24)],
		path: blend(blend(INK2, STONE, 0.8), CORAL, 0.14),
		road: blend(blend(INK, STONE, 0.36), CORAL, 0.06),
		sun: blend(CREAM, GOLD, 0.35),
		glow: blend(GOLD, CORAL, 0.35),
		lamp: 1
	}
];

/** The light at a place along the months, 0 today to 1 when all is paid. */
export function hourAt(night: boolean, along: number): HouseHour {
	const t = clamp(along, 0, 1);
	const stops = night ? BY_NIGHT : BY_DAY;
	let [a, b] = [stops[0], stops[1]];
	for (const stop of stops.slice(2)) if (t > b.t) [a, b] = [b, stop];
	const f = soft((t - a.t) / (b.t - a.t));
	const between = (x: Rgb, y: Rgb): Rgb => blend(x, y, f);
	return {
		sky: [
			between(a.sky[0], b.sky[0]),
			between(a.sky[1], b.sky[1]),
			between(a.sky[2], b.sky[2]),
			between(a.sky[3], b.sky[3])
		],
		town: between(a.town, b.town),
		lawn: [between(a.lawn[0], b.lawn[0]), between(a.lawn[1], b.lawn[1])],
		path: between(a.path, b.path),
		road: between(a.road, b.road),
		sun: between(a.sun, b.sun),
		glow: between(a.glow, b.glow),
		lamp: mix(a.lamp, b.lamp, f)
	};
}

/** A window with a light in it: in the morning it is only warm, at dusk and at night it shines. */
export const litAt = (night: boolean, lamp: number): Rgb =>
	blend(blend(CREAM, GOLD, 0.34), blend(GOLD, CREAM, 0.3), night ? 1 : lamp);

/** What stands in the picture's place until it is drawn: its sky and its lawn, as css. */
export function groundCss(night: boolean, along = 0): string {
	const { sky, lawn } = hourAt(night, along);
	const [a, b, c, d] = sky.map(css);
	return `linear-gradient(${String(a)},${String(b)} 34%,${String(c)} 54%,${String(d)} 68%,${css(lawn[1])} 70%,${css(lawn[0])})`;
}
