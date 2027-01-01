import { TestIDs } from '#lib/test-ids.ts';

/** The ids a test finds the asset page's own controls by (MA-501), by the short names its parts use. */
export const IDS = {
	back: TestIDs.pictureBack,
	before: TestIDs.pictureBefore,
	next: TestIDs.pictureNext,
	event: TestIDs.pictureEvent,
	ask: TestIDs.pictureAsk
} as const;
