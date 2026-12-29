/** The colours of the chains and of the islands' shadows (MA-496), made from the app's own tokens and asked of the page
 * itself, because a canvas does not know a token: day and night are then both right. */
import type { PartTone } from '#lib/wealth/records.ts';

const TOKEN: Record<PartTone, string> = {
	c1: '--mp-chart-line',
	c2: '--mp-chart-2',
	c3: '--mp-chart-3',
	c4: '--mp-chart-4',
	c5: '--mp-chart-5',
	owed: '--mp-hero-2'
};
export const toneOf = (tone: PartTone): string => `var(${TOKEN[tone]})`;

export interface ChainInk {
	/** Round every link, so that it is seen on paper and on sky. */
	deep: string;
	pale: string;
	/** From its shade to its light, in nine. */
	step: readonly string[];
}
export interface Ink {
	of: (tone: PartTone) => ChainInk;
	/** What an island keeps off the paper: whole, thinner, and none of it. */
	shade: readonly [string, string, string];
}

/** `ask` answers what the page makes of a colour. */
export function inkOf(ask: (css: string) => string, night: boolean): Ink {
	const made = new Map<PartTone, ChainInk>();
	const mix = (tone: PartTone, much: number, into: string): string =>
		ask(`color-mix(in oklab, ${toneOf(tone)} ${String(much)}%, ${into})`);
	const make = (tone: PartTone): ChainInk => ({
		deep: mix(tone, night ? 34 : 48, 'var(--mp-hero)'),
		pale: mix(tone, 26, 'white'),
		step: Array.from({ length: 9 }, (_, i) =>
			i < 4 ? mix(tone, 58 + i * 10, 'var(--mp-hero)') : mix(tone, 100 - (i - 4) * 14, 'white')
		)
	});
	const dusk = night ? 'var(--mp-bg)' : 'var(--mp-hero)';
	const thin = (much: number): string => ask(`color-mix(in srgb, ${dusk} ${String(much)}%, transparent)`);
	return {
		of(tone) {
			const had = made.get(tone) ?? make(tone);
			made.set(tone, had);
			return had;
		},
		shade: [thin(100), thin(66), thin(0)]
	};
}

/** Asks an element of the page, which has to be in it. */
export function asker(probe: HTMLElement): (css: string) => string {
	return (css) => {
		probe.style.color = '';
		probe.style.color = css;
		return getComputedStyle(probe).color;
	};
}
