import { describe, expect, it } from 'vitest';
import { provideMember, useMember } from './member.ts';

describe('who is signed in', () => {
	it('is provided only inside the shell', () => {
		expect(() => useMember()).toThrow();
		expect(() => {
			provideMember('meera');
		}).toThrow();
	});
});
