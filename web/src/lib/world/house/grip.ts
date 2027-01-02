/** The handle on the cloth of what is owed (MA-504): the cloth's top edge, pulled down, makes the months go by. It is a
 * second way, which nobody is told of: the page's own slider is the first, so this is hidden from a screen reader. */

/** How high the handle is, and the least it is wide, in px. */
const HIGH = 52;
const LEAST = 44;
/** Less than this, in px, is a press. */
const SLOP = 4;

export interface Grip {
	/** Over the cloth's edge, from `x` and `w` wide, at `y`; null where there is nothing to pull. */
	put: (at: { x: number; w: number; y: number } | null) => void;
	free: () => void;
}
export interface GripOptions {
	/** The edge has been pulled to `y`, in px of the host. */
	pull: (y: number) => void;
	/** It was only pressed: said on the click, the last thing a tap sends, or what opens under the finger gets that. */
	press: (e: MouseEvent) => void;
}

export function makeGrip(host: HTMLElement, { pull, press }: GripOptions): Grip {
	const node = document.createElement('div');
	node.setAttribute('aria-hidden', 'true');
	node.setAttribute('data-still', '');
	node.style.cssText = `position:absolute;left:0;top:0;height:${String(HIGH)}px;cursor:ns-resize;touch-action:none;z-index:1;-webkit-tap-highlight-color:transparent`;
	node.style.display = 'none';
	host.appendChild(node);
	let edge = 0;
	/** The finger on it: how far from the edge it took hold, and whether it has pulled. */
	let held: { id: number; off: number; y: number; pulled: boolean } | null = null;
	let pressed = false;

	const inHost = (e: PointerEvent): number => {
		const box = host.getBoundingClientRect();
		return (e.clientY - box.top) * (host.clientWidth / (box.width || 1));
	};
	node.addEventListener('pointerdown', (e) => {
		pressed = false;
		if (e.button) return;
		held = { id: e.pointerId, off: inHost(e) - edge, y: e.clientY, pulled: false };
		try {
			node.setPointerCapture(e.pointerId);
		} catch {
			// a made-up pointer, in a test
		}
	});
	node.addEventListener('pointermove', (e) => {
		if (e.pointerId !== held?.id) return;
		if (!held.pulled && Math.abs(e.clientY - held.y) < SLOP) return;
		held.pulled = true;
		pull(inHost(e) - held.off);
	});
	node.addEventListener('pointerup', () => {
		pressed = held !== null && !held.pulled;
		held = null;
	});
	node.addEventListener('click', (e) => {
		if (pressed) press(e);
		pressed = false;
	});
	node.addEventListener('pointercancel', () => {
		held = null;
	});

	return {
		put(at) {
			node.style.display = at ? '' : 'none';
			if (!at) return;
			edge = at.y;
			node.style.width = `${String(Math.max(LEAST, at.w))}px`;
			const x = at.x - Math.max(0, LEAST - at.w) / 2;
			node.style.transform = `translate(${x.toFixed(1)}px,${(at.y - HIGH / 2).toFixed(1)}px)`;
		},
		free() {
			node.remove();
		}
	};
}
