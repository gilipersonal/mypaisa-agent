import { describe, expect, it } from 'vitest';
import { stubAudit } from './context.ts';

describe('MA-184 AC6: the stub the pages make for themselves follows who is signed in', () => {
	it('makes one stub for the page load, for the member the address names', async () => {
		const first = stubAudit('?as=asha', 'arun');
		expect(stubAudit('', 'arun')).toBe(first);
		const list = await first.files('household', { who: null, record: null, range: { kind: 'all' } });
		expect(list.count).toBe('2 files · 388 KB kept · newest first');
	});
});
