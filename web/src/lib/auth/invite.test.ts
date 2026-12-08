import { describe, expect, it } from 'vitest';
import { adminOf, nonAdmins } from '#lib/stub/oracle.ts';
import { CANCELLED_INVITE, MEMBER_INVITE, VIEWER_INVITE, inviteOf } from './invite.ts';

const FROM = adminOf().name;
const [JOINER] = nonAdmins();

describe('the invite link', () => {
	it('MA-380 AC2: opens the admin’s invite to the Dutta household for any token, for a member of the household', () => {
		expect(inviteOf('8Kq2Xw')).toEqual({ kind: 'open', invite: MEMBER_INVITE });
		expect(MEMBER_INVITE).toMatchObject({
			from: FROM,
			household: 'Dutta',
			until: 'Sun 6 Sep 18:00',
			joiner: JOINER?.id,
			role: 'member'
		});
	});

	it('says when a used link was used, and when an expired one ended', () => {
		expect(inviteOf('used')).toEqual({ kind: 'used', invite: MEMBER_INVITE, usedAt: 'Sun 6 Sep at 10:12' });
		expect(inviteOf('expired')).toEqual({ kind: 'expired', invite: MEMBER_INVITE, endedAt: 'Sun 6 Sep at 18:00' });
	});
});

describe('MA-32 AC3: a viewer’s invite and a cancelled link', () => {
	it('MA-32 AC3: the viewer’s invite carries its role, and Meera joins with it', () => {
		for (const token of ['viewer', 'k2v9Qh7RmT4x']) {
			expect(inviteOf(token)).toEqual({ kind: 'open', invite: VIEWER_INVITE });
		}
		expect(VIEWER_INVITE).toEqual({
			from: FROM,
			household: 'Dutta',
			until: 'Sun 18 Oct 18:30',
			joiner: 'meera',
			role: 'viewer'
		});
	});

	it('MA-32 AC3: a cancelled link says when it was cancelled, and nobody joins with it', () => {
		for (const token of ['cancelled', 'W8nd3PcV5xKa']) {
			expect(inviteOf(token)).toEqual({
				kind: 'cancelled',
				invite: CANCELLED_INVITE,
				cancelledAt: 'Mon 26 Oct at 10:24'
			});
		}
		expect(CANCELLED_INVITE).toMatchObject({ from: FROM, household: 'Dutta', joiner: '', role: 'member' });
	});

	it('MA-32 AC3: a member invite still says member', () => {
		expect(inviteOf('anything').invite.role).toBe('member');
		expect(inviteOf('used').invite.role).toBe('member');
	});
});
