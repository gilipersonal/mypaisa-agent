/** Whether this device can have 3D, and wants it: the one answer for every picture (MA-501). It is asked when a picture is
 * opened and not before. Beside it, the two ways a picture waits its turn. */

/** A device does not change its graphics, and a browser allows only so many at once: asked for once, and remembered. */
let graphics: boolean | null = null;

function hasGraphics(): boolean {
	const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
	// the one that was asked with is given back
	gl?.getExtension('WEBGL_lose_context')?.loseContext();
	return gl !== null;
}

/** Not with no WebGL 2, or only a slow, software one, and not for a reader who saves data, which may change at any time. */
export function able(): boolean {
	const saves = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
	if (saves || window.matchMedia('(prefers-reduced-data: reduce)').matches) return false;
	return (graphics ??= hasGraphics());
}

/** Answers how to call it off. */
export function later(f: () => void, ms: number): () => void {
	const timer = setTimeout(f, ms);
	return () => {
		clearTimeout(timer);
	};
}

/** Once the page has nothing better to do. Answers how to call it off. */
export function idle(f: () => void): () => void {
	// Safari has no idle callback, whatever the DOM types say
	if (typeof window.requestIdleCallback !== 'function') return later(f, 50);
	const wait = window.requestIdleCallback(f, { timeout: 300 });
	return () => {
		window.cancelIdleCallback(wait);
	};
}
