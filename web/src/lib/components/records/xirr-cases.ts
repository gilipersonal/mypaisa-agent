/** The cases XirrCases.svelte renders for the tests (MA-217, 2c): the mark in a row, the chip on a record, its working
 * and the summary's card. */
import type { ListRow, XirrChip, XirrMethods, XirrWorking } from '#lib/wealth/records.ts';

export type XirrCase =
	| { kind: 'row'; row: ListRow }
	| { kind: 'chip'; chip: XirrChip; beside?: string }
	| { kind: 'working'; working: XirrWorking }
	| { kind: 'methods'; methods: XirrMethods };
