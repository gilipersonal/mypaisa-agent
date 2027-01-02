/** The turning island drawn on paper (MA-501, MA-505): what is seen before the 3D, and where there is none. The subject
 * draws it with the drawn world's pen (`world/flat/pen.ts`) through the same camera; here its shapes are laid over the last
 * frame's, so that only what has changed touches the page. */
import '#lib/styles/isles-flat.css';
import './through.css';
import { onto, sheet, svg, type Shape } from '#lib/world/flat/pen.ts';
import { seen, type Size } from './camera.ts';
import type { Painter, Point } from './painter.ts';
import type { FlatBody, Subject } from './types.ts';

/** As the pen writes it: two decimals. */
const written = (value: string | number): string =>
	typeof value === 'number' ? String(Math.round(value * 100) / 100) : value;

/** Makes one shape's node say what another shape says. */
function alter(node: Element, was: Shape, is: Shape): void {
	const old = new Map(Object.entries(was.at));
	for (const [at, value] of Object.entries(is.at)) {
		if (old.get(at) !== value) node.setAttribute(at, written(value));
		old.delete(at);
	}
	for (const at of old.keys()) node.removeAttribute(at);
}

/** Lays this frame's shapes over the last's, in the same order; a shape that is the very same object is passed by. */
export function lay(parent: Element, was: readonly Shape[], is: readonly Shape[]): void {
	const nodes = [...parent.childNodes] as Element[];
	is.forEach((shape, i) => {
		const [node, old] = [nodes[i], was[i]];
		if (old === shape && node) return;
		if (node && old?.tag === shape.tag) {
			alter(node, old, shape);
			lay(node, old.kids, shape.kids);
			return;
		}
		onto(parent, [shape]);
		const made = parent.childNodes[parent.childNodes.length - 1];
		if (node && made) {
			parent.insertBefore(made, node);
			node.remove();
		}
	});
	for (const node of nodes.slice(is.length)) node.remove();
}

/** What a pressed shape answers with: its `data-` words, as a mesh has its `userData`. */
export interface Standin {
	userData: Record<string, string | undefined>;
}

export function openFlat<P extends string>(o: { subject: Subject<P>; night: boolean }): Painter {
	const { subject } = o;
	const view = sheet('wf thr-flat');
	view.setAttribute('aria-hidden', 'true');
	const paper = svg('svg', { class: `wf-k wf-${subject.tone ?? 'c1'}`, width: '100%', height: '100%' });
	view.appendChild(paper);
	let night = o.night;
	let body: FlatBody = subject.flat(night);
	let size: Size = { w: 0, h: 0 };
	let shapes: readonly Shape[] = [];
	view.classList.toggle('wf-night', night);

	return {
		kind: 'flat',
		node: view,
		sized(to) {
			size = to;
		},
		draw({ pose, look }) {
			if (!size.w || !size.h) return;
			const next = body.draw(pose, (v) => seen(v, look));
			lay(paper, shapes, next);
			shapes = next;
		},
		under({ clientX, clientY }: Point) {
			const hit = document.elementsFromPoint(clientX, clientY).find((node) => paper.contains(node) && node !== paper);
			const chain: Standin[] = [];
			for (let node: Element | null = hit ?? null; node && node !== paper; node = node.parentElement)
				chain.push({ userData: Object.fromEntries(Object.entries((node as SVGElement).dataset)) });
			return chain;
		},
		night(on) {
			if (on === night) return;
			night = on;
			body = subject.flat(on);
			view.classList.toggle('wf-night', on);
		},
		free() {
			view.remove();
		}
	};
}
