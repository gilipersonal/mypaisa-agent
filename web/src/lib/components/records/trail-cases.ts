/** For the tests only (MA-469): what `TrailCases.svelte` can draw. */
import type { ListGroup, ListRow } from '#lib/wealth/records.ts';
import type { RowPic, SheetTrail, Trail, TrailPart } from '#lib/wealth/trail.ts';

export type TrailCase =
	| { kind: 'page'; trail: Trail; rows: ListRow[]; onAll?: () => void }
	| { kind: 'sheet'; trail: SheetTrail; place?: number }
	| { kind: 'chart'; trail: Trail; width: number; chosen?: number }
	| { kind: 'kinds'; groups: ListGroup[]; open?: string }
	| { kind: 'row'; row: ListRow; part?: TrailPart }
	| { kind: 'pic'; pic: RowPic };
