/** Out of a door (MA-504, h1): what was pressed grows into the page it opens, and goes once that page is there. It is a
 * link's own press: one that asks for a new tab is the browser's, and under Reduce Motion the page simply opens. */
import type { KindTone } from '#lib/wealth/home.ts';

const GROW_MS = 380;
/** It goes even if the page never comes. */
const MOST_MS = 1500;

export interface Doorway {
	tone: KindTone | 'stone';
	/** What grows, by its own selector inside the link; the link itself when left out. */
	from?: string;
}
type Frame = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let going = false;

/** Grows from a place on the screen, opens the page, and is gone with `node`, which the page before held. */
export function leaveBy(node: Element, from: Frame, tone: Doorway['tone'], open: () => void): void {
	if (going) return;
	if (calm()) {
		open();
		return;
	}
	going = true;
	const leaf = document.createElement('i');
	leaf.className = `hh-door isl-${tone}`;
	leaf.setAttribute('aria-hidden', 'true');
	document.body.append(leaf);
	const scale = `scale(${String(from.width / window.innerWidth)}, ${String(from.height / window.innerHeight)})`;
	leaf.animate(
		[
			{ transform: `translate(${String(from.left)}px, ${String(from.top)}px) ${scale}`, opacity: 0.2 },
			{ opacity: 1, offset: 0.25 },
			{ transform: 'none', opacity: 1 }
		],
		{ duration: GROW_MS, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'both' }
	);
	setTimeout(() => {
		// gone another way meanwhile, by Back or a tab: the page that was pressed for is no longer wanted
		if (node.isConnected) open();
		const until = performance.now() + MOST_MS;
		const look = (): void => {
			if (node.isConnected && performance.now() < until) {
				requestAnimationFrame(look);
				return;
			}
			going = false;
			leaf.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' }).onfinish = () => {
				leaf.remove();
			};
		};
		look();
	}, GROW_MS);
}

/** Makes a link such a door. */
export function doorway(node: HTMLAnchorElement, way: Doorway): { update(next: Doorway): void; destroy(): void } {
	let now = way;
	/** It has grown, and the link's own press goes through. */
	let through = false;
	const press = (e: MouseEvent): void => {
		if (through || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || calm()) return;
		e.preventDefault();
		const from = (now.from ? node.querySelector(now.from) : null) ?? node;
		leaveBy(node, from.getBoundingClientRect(), now.tone, () => {
			through = true;
			node.click();
			through = false;
		});
	};
	node.addEventListener('click', press);
	return {
		update(next) {
			now = next;
		},
		destroy() {
			node.removeEventListener('click', press);
		}
	};
}
