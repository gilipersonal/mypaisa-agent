/** What a reader who sees nothing of the picture is given (MA-505): each thing that stands there said once, and the focus
 * never lost with a label that has gone. Pure: the stage hands in what is there. */

/** A node, as far as this asks of one. */
export interface Spot {
	isConnected: boolean;
	closest: (selector: string) => unknown;
}
/** The first of these that the focus can go to: still on the page, and in no part of it that is out of use. */
export const heir = <N extends Spot>(nodes: readonly (N | null | undefined)[]): N | undefined =>
	nodes.find((node): node is N => node?.isConnected === true && !node.closest('[inert]'));

/** Where to find a label, or the button under the words, when it is made again after its part was looked into: the node that
 * was pressed has gone with what stood there. Empty for anything else, which stays. */
export function madeAgain(
	node: (Pick<Spot, 'closest'> & { dataset: { plate?: string | undefined } }) | undefined
): string {
	if (node?.dataset.plate !== undefined) return `[data-plate="${node.dataset.plate}"]`;
	return node?.closest('.dh-rest .dh-acts') ? '.dh-rest .dh-acts .dl-btn' : '';
}

/** Whether what stands there is still to be said. How the page opens is what it was asked for, and needs no saying; the
 * first press on it does. */
export function tellerOf(opens: string): (what: string) => boolean {
	let told = opens;
	return (what) => {
		const news = what !== told;
		told = what;
		return news;
	};
}
