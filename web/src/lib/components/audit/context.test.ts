import { describe, expect, it } from 'vitest';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';
import { stubAudit } from './context.ts';

describe('MA-184 AC6: the stub the pages make for themselves follows who is signed in', () => {
	it('makes one stub for the page load, for the member the session names (MA-185: never an address switch)', async () => {
		const member = nonAdmins()[0]?.id ?? '';
		const first = stubAudit(`?as=${adminOf().id}`, member);
		expect(stubAudit('', adminOf().id)).toBe(first);
		const list = await first.files('household', { who: null, record: null, range: { kind: 'all' } });
		expect(list.count).toBe('2 files · 388 KB kept · newest first');
	});
});
