/** Where alerts go, being changed (Web v4 · Admin center 1a section 7): each push and email cell steps through what
 * its channel can take, the changed cells carry the focus ring until confirmed, and the before and after names them. */
import { reachChoices, type Reach, type Route } from '#lib/api/admin.ts';

export type Channel = 'push' | 'email';

const WORD: Record<Reach, string> = { Always: 'always', All: 'all', Off: 'off', Own: 'their own' };
const CELL: Record<Reach, string> = { Always: 'Always', All: 'All', Off: 'Off', Own: 'Their own' };

/** A cell as the matrix shows it: "Always", "All", "Off", "Their own". */
export function cellWord(r: Reach): string {
	return CELL[r];
}

/** The next value a cell takes when pressed. */
export function nextReach(route: Route, channel: Channel): Reach {
	const choices = reachChoices(route);
	const at = choices.indexOf(route[channel]);
	return choices[(at + 1) % choices.length] ?? route[channel];
}

export interface RoutingPreview {
	/** "holding:email", for each cell that differs from now. */
	changed: ReadonlySet<string>;
	ba: { was: string; now: string }[];
	what: string;
	off?: string;
}

export function routingPreview(
	next: readonly Route[],
	was: readonly Route[],
	values: boolean,
	wasValues: boolean
): RoutingPreview {
	const changed = new Set<string>();
	const ba: RoutingPreview['ba'] = [];
	for (const r of next) {
		const old = was.find((w) => w.id === r.id);
		if (!old) continue;
		for (const ch of ['push', 'email'] as const) {
			if (r[ch] === old[ch]) continue;
			changed.add(`${r.id}:${ch}`);
			const name = ch === 'push' ? 'Push' : 'Email';
			const withValues = r.id === 'holding' && ch === 'email' && r.email !== 'Off' && values ? ', with values' : '';
			ba.push({
				was: `${name} for ${r.title.charAt(0).toLowerCase()}${r.title.slice(1)}: ${WORD[old[ch]]}`,
				now: `${WORD[r[ch]]}${withValues}`
			});
		}
	}
	const holdingEmail = changed.has('holding:email');
	if (values !== wasValues && !holdingEmail) {
		ba.push({ was: `Holding values in email: ${wasValues ? 'on' : 'off'}`, now: values ? 'on' : 'off' });
	}
	const any = changed.size > 0 || values !== wasValues;
	return {
		changed,
		ba,
		what: 'change where alerts go',
		...(any ? {} : { off: 'Nothing to confirm until a channel changes.' })
	};
}
