/** The cases AccountCases.svelte renders for the tests (MA-459). */
import type {
	InsideSection,
	InvestmentsPage,
	LedgerSection,
	ReturnsSection,
	WentInSection,
	XirrWorking
} from '#lib/wealth/records.ts';
import type { LedgerTab } from './accounts.ts';

export type AccountCase =
	| { kind: 'ledger'; section: LedgerSection; tab?: LedgerTab; all?: boolean; editing?: string; kept?: string }
	| { kind: 'returns'; section: ReturnsSection; editing?: string }
	| { kind: 'inside'; section: InsideSection; all?: boolean }
	| { kind: 'went_in'; section: WentInSection }
	| { kind: 'working'; working: XirrWorking }
	| { kind: 'page'; page: InvestmentsPage; all?: boolean };
