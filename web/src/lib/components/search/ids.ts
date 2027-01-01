import { TestIDs } from '#lib/test-ids.ts';

/** The ids a test finds the search by (MA-502), by the short names its parts use. */
export const FindIDs = {
	input: TestIDs.findInput,
	open: TestIDs.findOpen,
	cancel: TestIDs.findCancel,
	clear: TestIDs.findClear,
	type: TestIDs.findType,
	record: TestIDs.findRecord,
	chip: TestIDs.findChip,
	sort: TestIDs.findSort,
	show: TestIDs.findShow,
	none: TestIDs.findNone,
	other: TestIDs.findOther,
	ask: TestIDs.findAsk
} as const;
