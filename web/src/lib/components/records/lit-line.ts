/** Keeps the line a figure was read from on the screen (MA-463, MA-466). A file beside a record's history opens while
 * the pop-up is still widening to make room for it, so the picture grows after it has loaded: the line is brought back
 * a third of the way down each time the size changes, until the reader moves the picture. */
interface Stage extends EventTarget {
	readonly clientHeight: number;
	scrollTop: number;
}
interface Picture {
	readonly offsetHeight: number;
}
/** Calls back on each change of size, until the function it gives is called. */
type Watch = (changed: () => void) => () => void;

const MOVES = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const;

const sizes =
	(...of: unknown[]): Watch =>
	(changed) => {
		const seen = new ResizeObserver(changed);
		for (const one of of) if (one instanceof Element) seen.observe(one);
		return () => {
			seen.disconnect();
		};
	};

/** Brings the lit line into view and holds it there; gives what ends it. */
export function holdLit(
	stage: Stage,
	picture: Picture,
	lit: { top: number },
	watch: Watch = sizes(stage, picture)
): () => void {
	const place = () => {
		stage.scrollTop = lit.top * picture.offsetHeight - stage.clientHeight / 3;
	};
	const moved = new AbortController();
	const unwatch = watch(place);
	const stop = () => {
		moved.abort();
		unwatch();
	};
	for (const move of MOVES) {
		stage.addEventListener(
			move,
			() => {
				if (!moved.signal.aborted) stop();
			},
			{ signal: moved.signal, passive: true }
		);
	}
	place();
	return () => {
		if (!moved.signal.aborted) stop();
	};
}
