/** For the tests only (MA-496): a loan's own page as the backend writes it (`backend/tests/golden/debt-drawn/`), for the
 * cases the kit's samples have none of. `world.cases.<id>` is a whole document; household-v5's is laid over the page of
 * before. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import type { LoanDraw } from '#lib/wealth/debt-drawn.ts';
import type { DrawnSheet } from './picture.ts';

export type LoanSheet = DrawnSheet & { drawn: { draw: LoanDraw } };

const GOLDEN = new URL('../../../../../../backend/tests/golden/', import.meta.url);
const read = (file: string): Partial<LoanSheet> => {
	const at = new URL(file, GOLDEN);
	return existsSync(at) ? (JSON.parse(readFileSync(at, 'utf8')) as Partial<LoanSheet>) : {};
};

export const caseOf = (id: string): LoanSheet => read(`debt-drawn/world.cases.${id}.json`) as LoanSheet;
export const ownOf = (id: string): LoanSheet => {
	const file = `debt.akash.${id}.GBP.json`;
	return { ...read(`debts/${file}`), ...read(`debt-drawn/${file}`) } as LoanSheet;
};

const ids = (start: string, end: string): string[] =>
	readdirSync(new URL('debt-drawn/', GOLDEN))
		.filter((f) => f.startsWith(start) && f.endsWith(end) && f.length > start.length + end.length)
		.map((f) => f.slice(start.length, -end.length));

/** Every debt there is a page of, by name. */
export const EVERY: readonly (readonly [string, DrawnSheet])[] = [
	...ids('world.cases.', '.json').map((id): [string, DrawnSheet] => [id, caseOf(id)]),
	...ids('world.cards.', '.json').map((id): [string, DrawnSheet] => [
		`card ${id}`,
		read(`debt-drawn/world.cards.${id}.json`) as DrawnSheet
	]),
	...ids('debt.akash.', '.GBP.json').map((id): [string, DrawnSheet] => [`v5 ${id}`, ownOf(id)])
];
/** And every loan among them. */
export const LOANS: readonly (readonly [string, LoanSheet])[] = EVERY.flatMap(([name, sheet]) =>
	sheet.drawn.draw.kind === 'loan' ? [[name, sheet as LoanSheet] as const] : []
);
