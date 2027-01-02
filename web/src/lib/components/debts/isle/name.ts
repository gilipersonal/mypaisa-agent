import type { DebtLook } from '../parts.ts';

/** A word for all that makes one look another: what is kept is kept under it. */
export const nameOf = ({ what, tone, nth, where, form, repaid, pale }: DebtLook & { pale: boolean }): string =>
	[what, tone, nth, where ?? '', form ?? '', repaid ?? '', pale ? 'pale' : ''].join(' ');
