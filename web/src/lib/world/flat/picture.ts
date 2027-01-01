/** A record's own picture on a drawn island (MA-503). It carries its own colours, by day or by night, so a change of light
 * draws it again; each is written so that the stylesheet can take it towards the quiet colour its island goes to when
 * the thing is out of the question (`isles-flat-things.css`). */
import { flatOf } from '#lib/pictures/flat/pictures.ts';
import type { Stood } from './layout.ts';
import { type Shape, way } from './pen.ts';

/** Under this scale it is drawn with its fewer, bolder shapes. */
const SMALL = 0.3;

const kept = (value: string | number): string | number =>
	typeof value === 'string' && value.startsWith('#') ? `color-mix(in srgb, ${value} var(--keep), var(--quiet))` : value;

const quietened = (shapes: readonly Shape[]): Shape[] =>
	shapes.map(({ tag, at, kids }) => ({
		tag,
		at: Object.fromEntries(Object.entries(at).map(([name, value]) => [name, kept(value)])),
		kids: quietened(kids)
	}));

/** What stands at 0,0: the middle of its foot is there, whatever its shape. */
export function pictureOf({ what, look, front, s }: Stood, night: boolean): Shape {
	const shapes = flatOf(what, { ...look, night, small: s < SMALL });
	const middle = (front.x0 + front.x1) / 2;
	return { tag: 'g', at: { transform: way`translate(${-middle} 0)` }, kids: quietened(shapes) };
}
