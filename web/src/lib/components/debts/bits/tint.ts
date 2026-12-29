/** The classes a debt's colour comes by (MA-496): `--c` its field and `--on` what is read on it, a shade deeper for the
 * second and third of a kind (styles/debts-tint.css, on isles.css's kinds). */
import type { DebtLook } from '../parts.ts';

export const tint = ({ tone, nth }: Pick<DebtLook, 'tone' | 'nth'>): string =>
	`isl-${tone === 'owed' ? 'stone' : tone} dr-k dr-n${String(nth % 4)}`;
