/** The cases MaskCases.svelte renders for the tests (MA-95): one amount at each door's mask component. */
import type { Amt } from '#lib/api/admin.ts';
import type { Money as AuditMoney } from '#lib/api/audit.ts';
import type { Fig } from '#lib/wealth/overview.ts';

export type MaskCase =
	| { kind: 'records'; fig: Fig }
	| { kind: 'words'; text: string; secrets?: string[] }
	| { kind: 'admin'; amt: Amt }
	| { kind: 'audit'; m: AuditMoney }
	| { kind: 'stepper'; value: number; sign: '$' | '£' };
