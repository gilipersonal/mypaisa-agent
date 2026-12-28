/** The shadow that shows what belongs to what on an asset's page (MA-489, 1a): it leaves what was pressed, travels to the
 * figure or the part of the picture it lit, and is gone when it arrives. It says nothing the light does not, so with
 * less motion there is none, nor where either end is off the screen. */
import { Player, type LeavesEnv } from '#lib/components/home/month/leaves-motion.ts';
import { comeFrom, placeOf, type Place } from '#lib/components/motion/travel.ts';

export const GHOST_MS = 380;
/** The tab bar at the foot of a phone, which covers what is under it. */
const TABS = 90;

/** Whether all of it can be seen: `low` is where the page's window ends. */
export const inSight = (p: Place, low: number): boolean => p.width > 0 && p.top > 0 && p.top + p.height < low;

/** What a press belongs to: from the picture or its sum, a figure round it; from a figure, its part of the picture. */
export function partners(root: ParentNode, from: Element): Element[] {
	const inside = from.closest('.pg-pic') !== null;
	const lit = inside ? ':is(.pg-t, .gx-t).is-lit' : '.pg-draw :is(.on, .is-lit, [aria-pressed="true"])';
	return [...root.querySelectorAll(lit)];
}

export class Ghost {
	readonly #player: Player;
	#shade: HTMLElement | undefined;

	/** `make` puts an empty shadow over the page. */
	constructor(
		env: LeavesEnv,
		readonly make: () => HTMLElement
	) {
		this.#player = new Player(env);
	}

	go(root: ParentNode, from: Element, view: { width: number; height: number }): void {
		this.stop();
		if (this.#player.env.reduced()) return;
		const low = view.width < 600 ? view.height - TABS : view.height;
		const start = placeOf(from);
		const end = partners(root, from)
			.map(placeOf)
			.find((p) => inSight(p, low));
		if (!end || !inSight(start, low)) return;
		const shade = this.make();
		this.#shade = shade;
		const px = (n: number) => `${String(n)}px`;
		shade.style.left = px(end.left);
		shade.style.top = px(end.top);
		shade.style.width = px(end.width);
		shade.style.height = px(end.height);
		comeFrom(this.#player, shade, start, { ms: GHOST_MS, lift: 0 });
		const fades = [{ opacity: 0.22 }, { opacity: 0.16, offset: 0.8 }, { opacity: 0 }];
		this.#player.move(shade, fades, GHOST_MS, { easing: 'linear' });
		this.#player.later(() => {
			this.stop();
		}, GHOST_MS);
	}

	stop(): void {
		this.#player.stop();
		this.#shade?.remove();
		this.#shade = undefined;
	}
}
