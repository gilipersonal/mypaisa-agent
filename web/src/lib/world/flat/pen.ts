/** The pen the drawn world is drawn with (MA-497): a drawing is a list of shapes, so it is worked out and tested without a
 * page, and `onto` makes SVG of it. Units are the drawing's own: 0,0 is a thing's foot and up is less than 0. */

/** What a shape is painted with; `isles-flat.css` says what colour each is, by day and by night.
 * i0 is a kind's deep colour, i1 its own, i2 to i4 paler; ia and ib lie between; w is a window, lit at night. l0 to l3 are
 * lines in i0 to i3. sd is a side in shade, sh a shadow on the ground, wa and wl water and its light. */
export type Ink =
	| 'i0' | 'i1' | 'i2' | 'i3' | 'i4' | 'ia' | 'ib' | 'w' | 'l0' | 'l1' | 'l2'
	| 'l3' | 'sd' | 'sh' | 'wa' | 'wl'
	| 'rose' | 'lost' | 'face' | 'edge' | 'cl' | 'cs' | 'h1' | 'h2' | 'disc' | 'halo' | 'ray' | 'pit' | 'star'
	| 'land' | 'land2'; // prettier-ignore

export type Tag = 'path' | 'rect' | 'ellipse' | 'circle' | 'g' | 'clipPath' | 'linearGradient' | 'stop';

export interface Shape {
	tag: Tag;
	at: Record<string, string | number>;
	kids: Shape[];
}

/** Two decimals: finer than anyone sees, and short. */
const short = (value: string | number): string =>
	typeof value === 'number' ? String(Math.round(value * 100) / 100) : value;

/** A path or a transform with numbers in it. */
export function way(words: TemplateStringsArray, ...holes: readonly (string | number)[]): string {
	return holes.reduce<string>((said, hole, i) => said + short(hole) + (words[i + 1] ?? ''), words[0] ?? '');
}

let ids = 0;

export class Pen {
	shapes: Shape[] = [];

	private put(tag: Tag, at: Shape['at'], kids: Shape[] = []): Shape {
		const shape = { tag, at, kids };
		this.shapes.push(shape);
		return shape;
	}
	path(ink: Ink, d: string, width?: number): void {
		this.put('path', width ? { class: `wf-${ink}`, d, 'stroke-width': width } : { class: `wf-${ink}`, d });
	}
	rect(ink: Ink, x: number, y: number, width: number, height: number, rx?: number): void {
		this.put('rect', { class: `wf-${ink}`, x, y, width, height, ...(rx ? { rx } : {}) });
	}
	oval(ink: Ink, cx: number, cy: number, rx: number, ry = rx): void {
		this.put('ellipse', { class: `wf-${ink}`, cx, cy, rx, ry });
	}
	/** What `draw` puts down, held together. */
	group(at: Shape['at'], draw: (pen: Pen) => void): Shape {
		const pen = new Pen();
		draw(pen);
		return this.put('g', at, pen.shapes);
	}
	/** A wall that goes back to the right: inside `draw`, x runs along its depth and y up it. */
	side(x: number, y: number, draw: (pen: Pen) => void): void {
		this.group({ transform: way`matrix(1 -0.42 0 1 ${x} ${y})` }, draw);
	}
	/** `draw`, cut to an outline. */
	within(outline: { tag: 'path' | 'rect'; at: Shape['at'] }, draw: (pen: Pen) => void): void {
		const id = `wf-cut${String(++ids)}`;
		this.put('clipPath', { id }, [{ ...outline, kids: [] }]);
		this.group({ 'clip-path': `url(#${id})` }, draw);
	}
	/** The lamp's beam at night: a wedge to the left that fades as it goes. */
	beam(x: number, y: number, s: number): void {
		const id = `wf-beam${String(++ids)}`;
		const stops = [
			[0, 0.5],
			[0.35, 0.2],
			[1, 0]
		] as const;
		this.put(
			'linearGradient',
			{ id, gradientUnits: 'userSpaceOnUse', x1: x, y1: y, x2: x - 150, y2: y },
			stops.map(([offset, opacity]) => ({
				tag: 'stop',
				at: { class: 'wf-bm', offset, 'stop-opacity': opacity },
				kids: []
			}))
		);
		const d = way`M${x} ${y - 1.5}L${x - 150} ${y - 30 * s}V${y + 36 * s}L${x} ${y + 1.5}Z`;
		this.put('path', { d, fill: `url(#${id})` });
	}
}

/** What a drawing puts down. */
export function drawn(draw: (pen: Pen) => void): Shape[] {
	const pen = new Pen();
	draw(pen);
	return pen.shapes;
}

export function svg(tag: string, at: Shape['at'] = {}): SVGElement {
	const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
	for (const [name, value] of Object.entries(at)) node.setAttribute(name, short(value));
	return node;
}

/** Shapes made into SVG inside a node; the nodes made, in order. */
export function onto(parent: Element, shapes: readonly Shape[]): SVGElement[] {
	return shapes.map((shape) => {
		const node = svg(shape.tag, shape.at);
		onto(node, shape.kids);
		parent.appendChild(node);
		return node;
	});
}

/** An empty div of the picture's. */
export function sheet(name: string, parent?: Element): HTMLDivElement {
	const node = document.createElement('div');
	node.className = name;
	parent?.appendChild(node);
	return node;
}

/** The same scatter for the same seed: a rock never changes between two visits. */
export function scatter(seed: number): (from: number, to: number) => number {
	let s = seed * 9301 + 49297;
	return (from, to) => {
		s = (s * 9301 + 49297) % 233280;
		return from + ((to - from) * s) / 233280;
	};
}

/** A number for a word, to put things in an order that says nothing about them: ids that count up do not stay in line. */
export function mixed(word: string): number {
	let h = 7;
	for (const letter of word) h = Math.imul(h ^ (letter.codePointAt(0) ?? 0), 0x01000193);
	h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
	h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
	return (h ^ (h >>> 15)) >>> 0;
}
