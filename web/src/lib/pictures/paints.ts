/** The colours a 3D picture is painted with (MA-503): its own tone from dark to pale, and what has a colour of its own. */
import type * as THREE from 'three';
import { NAVY, WHITE } from '#lib/world/paint.ts';
import { STEPS } from '#lib/world/paint.ts';
import type { PaintStep, Stuff } from '#lib/world/types.ts';
import type { PicTone } from './types.ts';

/** A tone at one of its steps, the navy included, which is no kind's. */
export function toneOf(s: Stuff, tone: PicTone, step: PaintStep = 'base'): THREE.Color {
	if (tone !== 'navy') return s.paint(tone, step);
	const [into, much] = STEPS[step];
	return new s.T.Color(s.night ? NAVY.night : NAVY.day).lerp(new s.T.Color(into), much);
}

export function paintsOf(s: Stuff, tone: PicTone) {
	const { T, night } = s;
	const of = (step?: PaintStep): THREE.Color => toneOf(s, tone, step);
	const [base, line, lit] = [of(), of('dark'), of('lit')];
	const [wall, glass, gold] = [s.paint('cream'), s.paint('glass'), s.paint('gold')];
	return {
		tone: base,
		deep: base.clone().lerp(line, 0.45),
		line,
		lit,
		pale: of('pale'),
		wash: of('wash'),
		wall,
		shade: wall.clone().lerp(lit, 0.4),
		white: new T.Color(night ? WHITE.night : WHITE.day),
		glass,
		/** Seen into at night, a cabin is warmer than a room. */
		cab: night ? glass.clone().lerp(new T.Color('#C9783A'), 0.3) : glass,
		ink: s.paint('ink'),
		gold,
		coral: s.paint('c1'),
		tyre: new T.Color(night ? '#141B33' : '#22283A'),
		/** Amber paint is brighter than the amber a figure is written in; the other kinds' own colours are bright enough. */
		paint: tone === 'c4' ? base.clone().lerp(gold, night ? 0.8 : 0.62) : base.clone(),
		/** Another morning: what a door opens on. */
		sky: new T.Color(night ? '#6E93F2' : '#7FA3F0'),
		dawn: new T.Color(night ? '#FFD9B8' : '#FFE3CC')
	};
}
export type Paints = ReturnType<typeof paintsOf>;
