/** The records the scripted chat can add to the stub household: what its Confirm card proposes, as a record. */
import type { Decimal } from '#lib/formatting/money.ts';
import { SCENES } from './figures-v5.ts';
import type { Share, StubAsset } from './household.ts';
import { largestRemainder } from './sums.ts';

/** Equal shares of a record for the members named, in hundredths of a per cent that add up to 100: one member's is
 * 100, two hold 50 each, three hold 33.34, 33.33 and 33.33. */
export function equalShares(members: readonly string[]): Share[] {
	const ids = [...new Set(members)];
	const parts = largestRemainder(
		ids.map(() => 10000 / ids.length),
		10000
	);
	return ids.map((id, i) => [id, (parts[i] ?? 0) / 100]);
}

/** "£5,000 in Monzo savings" (MA-380: the scenes' first record): instant access, so liquid; held in equal shares by
 * the members the chat was told, or as the scene holds it when it was told none. */
export function monzoSavings(amount: Decimal, owners: readonly string[]): StubAsset {
	const { record } = SCENES.first_record;
	return {
		...record,
		owners: owners.length > 0 ? equalShares(owners) : record.owners,
		value: Number(amount)
	};
}
