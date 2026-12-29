/** For the tests only (MA-497): islands and stones for a made-up Home, as the api makes them, from the shares its document
 * already has. The figures are the goldens' own. */
import type { HomeMonths } from '#lib/wealth/home.ts';
import type { Isle, Isles, IslesOf } from '#lib/wealth/isles.ts';
import type { KindId } from '#lib/wealth/records.ts';

const kindOf = (id: string) => id.replace('kind:', '') as KindId;

export function islesFrom(page: HomeMonths, masked = false): Isles {
	const all = page.picks[0];
	const kinds = (all?.own.kinds ?? []).map((k): Isle => ({
		id: kindOf(k.id),
		tone: k.tone,
		label: k.label,
		count: '3 records',
		fig: k.fig,
		brief: masked ? '' : `in short ${k.label}`,
		pct: `${k.pct} of what we own`,
		part: masked ? 1 : k.share,
		changes: [],
		who: [],
		where: [],
		soon: [],
		href: `/assets/kind/${kindOf(k.id)}`,
		things: (all?.largest.rows ?? [])
			.filter((r) => r.tone === k.tone)
			.map((r) => ({
				id: r.id,
				name: r.name,
				short: r.name,
				href: r.href,
				fig: r.fig,
				note: r.note,
				part: 1,
				who: [],
				where: ''
			}))
	}));
	const of = (id: string): IslesOf[] => {
		const pick = page.picks.find((p) => p.id === id);
		const bar = [...(all?.whose.members ?? []), ...(all?.whose.countries ?? [])].find((b) => b.id === id);
		if (!bar) return [];
		return [
			{
				id: id.slice(id.indexOf(':') + 1),
				label: bar.label,
				fig: bar.fig,
				pct: bar.pct,
				share: masked ? 0 : bar.share,
				count: '',
				kinds: (pick?.own.kinds ?? []).map((k) => ({
					id: kindOf(k.id),
					share: masked ? 0 : k.share,
					ofIsle: masked ? 1 : 0.5,
					fig: k.fig,
					brief: masked ? '' : `part of ${k.label}`
				}))
			}
		];
	};
	return {
		...(masked ? { even: true as const } : {}),
		kinds,
		stones: page.loans.map((l) => ({
			id: l.id,
			name: l.name,
			short: l.short,
			href: l.href,
			fig: l.left[0]?.fig ?? { amount: '0', currency: 'GBP' },
			part: masked ? 1 : (l.part ?? 1),
			...(/mortgage|home loan/i.test(l.name) ? { on: 'property' as const, ...(masked ? {} : { repaid: 0.13 }) } : {})
		})),
		members: (all?.whose.members ?? []).flatMap((b) => of(b.id)),
		places: (all?.whose.countries ?? []).flatMap((b) => of(b.id))
	};
}
