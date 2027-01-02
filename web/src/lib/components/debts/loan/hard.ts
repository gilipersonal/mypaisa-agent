/** For the tests only (MA-505): the debts a page says too much of most easily, each one of a made-up household's, as the
 * backend writes them (`world.hard.*` in `backend/tests/golden/debt-drawn/`, from `HARD` in `backend/tests/debt_worlds.py`).
 * Every one is a whole document the api does send. Their day is Thu 24 Dec 2026. */
import { readdirSync, readFileSync } from 'node:fs';
import type { DrawnSheet } from './picture.ts';

const GOLDEN = new URL('../../../../../../backend/tests/golden/debt-drawn/', import.meta.url);
const [START, END] = ['world.hard.', '.json'];

/** One of them by its id; an id with no file is an error, never an empty document. */
export const hardOf = (id: string): DrawnSheet =>
	JSON.parse(readFileSync(new URL(`${START}${id}${END}`, GOLDEN), 'utf8')) as DrawnSheet;

const ids = readdirSync(GOLDEN)
	.filter((f) => f.startsWith(START) && f.length > START.length + END.length)
	.map((f) => f.slice(START.length, -END.length));
export const HARD: readonly (readonly [string, DrawnSheet])[] = ids.map((id) => [id, hardOf(id)]);
export const HARD_LOANS = HARD.filter(([, { drawn }]) => drawn.draw.kind === 'loan');
export const HARD_CARDS = HARD.filter(([, { drawn }]) => drawn.draw.kind === 'card');
