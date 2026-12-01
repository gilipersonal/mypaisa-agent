/** The invite link's stub (MA-185, 1b "An invite link"; MA-32, Web v4 · Members and invites 1a, section 8): the figure
 * set's invites (`docs/design/figures/talk-v5.json`, with what the MA-32 round added after its last event).
 * - Arun's member invite of Sat 5 Sep 18:00 to the Dutta household, good until Sun 6 Sep 18:00, used by Asha on Sun 6 Sep
 *   at 10:12.
 * - Arun's viewer invite of Sat 17 Oct 18:30, good until Sun 18 Oct 18:30, which Meera Rao, the viewer, used at 18:40.
 * - Arun's member invite of Mon 26 Oct 10:20, cancelled at 10:24 before anyone used it.
 * MA-143 reads the real invite from the api. Review switches: `/join/used`, `/join/expired`, `/join/viewer` and
 * `/join/cancelled`, and the board's own addresses (`/join/k2v9Qh7RmT4x` for the viewer's invite, `/join/W8nd3PcV5xKa`
 * for the cancelled link); any other token opens Arun's member invite. */

/** The role an invite joins with (§4.5: a link is bound to the household and that role). */
export type InviteRole = 'member' | 'viewer';

export interface Invite {
	/** Who sent it, by first name. */
	from: string;
	household: string;
	/** The last moment it works, as the page says it. */
	until: string;
	/** Who joins with it: the stub signs them in as this member. Nobody, for a link that can no longer be used. */
	joiner: string;
	role: InviteRole;
}

export type InviteState =
	| { kind: 'open'; invite: Invite }
	| { kind: 'used'; invite: Invite; usedAt: string }
	| { kind: 'expired'; invite: Invite; endedAt: string }
	| { kind: 'cancelled'; invite: Invite; cancelledAt: string };

export const ARUN_INVITE: Invite = {
	from: 'Arun',
	household: 'Dutta',
	until: 'Sun 6 Sep 18:00',
	joiner: 'asha',
	role: 'member'
};

/** The viewer's invite (Sat 17 Oct 18:30): Meera, the viewer, joins with it. */
export const VIEWER_INVITE: Invite = {
	from: 'Arun',
	household: 'Dutta',
	until: 'Sun 18 Oct 18:30',
	joiner: 'meera',
	role: 'viewer'
};

/** The member invite of Mon 26 Oct 10:20, cancelled at 10:24: nobody joins with it. */
export const CANCELLED_INVITE: Invite = {
	from: 'Arun',
	household: 'Dutta',
	until: 'Tue 27 Oct 10:20',
	joiner: '',
	role: 'member'
};

/** The addresses the board draws, which open the same states as the review switches. */
const VIEWER_TOKENS: readonly string[] = ['viewer', 'k2v9Qh7RmT4x'];
const CANCELLED_TOKENS: readonly string[] = ['cancelled', 'W8nd3PcV5xKa'];

export function inviteOf(token: string): InviteState {
	if (token === 'used') return { kind: 'used', invite: ARUN_INVITE, usedAt: 'Sun 6 Sep at 10:12' };
	if (token === 'expired') return { kind: 'expired', invite: ARUN_INVITE, endedAt: 'Sun 6 Sep at 18:00' };
	if (CANCELLED_TOKENS.includes(token)) {
		return { kind: 'cancelled', invite: CANCELLED_INVITE, cancelledAt: 'Mon 26 Oct at 10:24' };
	}
	if (VIEWER_TOKENS.includes(token)) return { kind: 'open', invite: VIEWER_INVITE };
	return { kind: 'open', invite: ARUN_INVITE };
}
