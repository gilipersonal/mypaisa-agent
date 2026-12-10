import { beforeEach, describe, expect, it, vi } from 'vitest';

const steps: string[] = [];
vi.mock('#lib/components/shell/curtain.ts', () => ({
	curtain: () => ({
		fall: (line: string) => {
			steps.push(`fall: ${line}`);
			return Promise.resolve();
		},
		say: (line: string) => steps.push(`say: ${line}`)
	})
}));
vi.mock('./session.ts', () => ({
	browserSession: () => ({ signOut: () => steps.push('session gone') })
}));

const { signOutBehindCurtain } = await import('./signout.ts');

describe('MA-390 AC2: signing out happens behind the curtain', () => {
	beforeEach(() => {
		steps.length = 0;
	});

	it('covers the window first, then forgets the session and the kept figures, then goes to sign-in', async () => {
		await signOutBehindCurtain({ clear: () => steps.push('figures cleared') }, () => {
			steps.push('to sign-in');
			return Promise.resolve();
		});
		expect(steps).toEqual([
			'fall: Signing out…',
			'session gone',
			'figures cleared',
			'say: Signed out safely',
			'to sign-in'
		]);
	});
});
