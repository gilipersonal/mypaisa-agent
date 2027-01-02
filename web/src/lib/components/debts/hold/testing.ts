/** For the tests only (MA-505): the debts a held island is drawn from, the backend's own golden documents, some with
 * lengths made up over them, and the poses it is looked at in. */
import { readFileSync } from 'node:fs';
import type { CardDraw, DebtDrawn, LoanDraw, LoanMonth } from '#lib/wealth/debt-drawn.ts';
import type { Shape } from '#lib/world/flat/pen.ts';
import { ownOf, caseOf } from '../loan/golden.ts';
import type { Pose, Put } from '../../through/types.ts';
import type { Ink2D } from './faces.ts';

export type LoanDebt = DebtDrawn & { draw: LoanDraw };
const debt = (drawn: unknown): LoanDebt => drawn as LoanDebt;

/** One payment split as the server will: its lengths against the largest. */
const split = (rows: readonly LoanMonth[]): LoanMonth[] =>
	rows.map((row, i) => ({
		...row,
		pay: { fig: { amount: '1456', currency: 'GBP' }, offY: 0.3 + i / 1000, interestY: 0.7 - i / 1000 }
	}));
const withPay = (d: LoanDebt): LoanDebt => ({
	...d,
	draw: { ...d.draw, course: 1 / 13.25, ...(d.draw.months && { months: split(d.draw.months) }) }
});

/** A document from before its payments were sent. */
const withoutPay = ({ draw, ...d }: LoanDebt): LoanDebt => {
	const { course: _course, ...rest } = draw;
	return { ...d, draw: { ...rest, months: (draw.months ?? []).map(({ pay: _pay, ...row }) => row) } };
};

const unmeasured = debt(caseOf('nothing_known').drawn);
export const DEBTS = {
	mortgage: { ...withPay(debt(ownOf('mortgage').drawn)), what: 'mortgage', where: 'GB', form: 'house' },
	older: withoutPay(debt(ownOf('mortgage').drawn)),
	villa: { ...withPay(debt(ownOf('hdfc').drawn)), what: 'home_loan', where: 'IN', form: 'villa' },
	building: { ...debt(ownOf('home_loan_2').drawn), where: 'IN' },
	level: debt(caseOf('interest_only').drawn),
	bnpl: debt(ownOf('bnpl_1').drawn),
	/** One of a known size, a third of it repaid. */
	letter: debt(caseOf('payoff_sooner').drawn),
	car: debt(ownOf('car').drawn),
	clear: { ...debt(caseOf('closed').drawn), kind: 'car_loan' },
	open: { ...unmeasured, draw: { ...unmeasured.draw, read: '2026-08-01' } },
	reads: {
		...unmeasured,
		draw: {
			...unmeasured.draw,
			read: '2026-08-01',
			reads: [
				{ day: '2025-02-01', left: { amount: '4000', currency: 'GBP' }, leftY: 1 },
				{ day: '2026-08-01', left: { amount: '2100', currency: 'GBP' }, leftY: 0.5 }
			]
		}
	}
} satisfies Record<string, DebtDrawn>;

const CARDS = new URL('../../../../../../backend/tests/golden/debt-drawn/', import.meta.url);
/** A card in one of the states of `world.cards`. */
export function cardOf(state: string): DebtDrawn & { draw: CardDraw } {
	const text = readFileSync(new URL(`world.cards.${state}.json`, CARDS), 'utf8');
	return (JSON.parse(text) as { drawn: DebtDrawn & { draw: CardDraw } }).drawn;
}

/** At rest, in the light, with nothing picked. */
export const poseAt = (pos: number, more: Partial<Pose> = {}): Pose => ({
	pos,
	sway: 0,
	free: 0,
	spin: 0,
	hidden: 0,
	night: false,
	lit: () => 0,
	...more
});
/** A camera straight in front: 20 px a unit, 100 px down to the ground. */
export const put: Put = ([x, y, z]) => ({ x: 200 + x * 20, y: 100 - y * 20 + z * 6, k: 20, d: z });

/** Every shape of a drawing, those inside others too. */
export const allOf = (shapes: readonly Shape[]): Shape[] => shapes.flatMap((one) => [one, ...allOf(one.kids)]);
export const partsOf = (shapes: readonly Shape[]): Set<unknown> =>
	new Set(allOf(shapes).flatMap(({ at }) => at['data-part'] ?? []));

/** A canvas's pen that writes down what it is told. */
export function ink(): { c: Ink2D; said: string[] } {
	const said: string[] = [];
	const names = 'arc beginPath clearRect closePath fill fillRect fillText lineTo moveTo roundRect stroke'.split(' ');
	const pen = names.map((name) => [name, (...at: unknown[]) => said.push([name, ...at].join(' '))] as const);
	const band = { addColorStop: () => undefined };
	return { c: { ...Object.fromEntries(pen), createLinearGradient: () => band } as unknown as Ink2D, said };
}
/** As much of a page as a canvas asks for. */
export const pageOf = (c: Ink2D | null) => ({
	getComputedStyle: () => ({ getPropertyValue: () => '' }),
	document: {
		body: {},
		fonts: { load: () => Promise.resolve([]) },
		createElement: () => ({ getContext: () => c })
	}
});
