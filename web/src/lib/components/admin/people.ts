/** What People's dialogs say (MA-32 1a, MA-102; Web v4 · Members and invites 1a and Admin center 1a section 6): each
 * member action's title, icon, consequences and the check's words, from the member's devices and ways in. */
import type { MemberDevices } from '#lib/api/admin.ts';
import type { Rich } from './rich.ts';

export type MemberAct = 'pause' | 'restore' | 'remove' | 'sign-out-everywhere' | 'sign-out-device' | 'unlink';

export interface ActWords {
	title: string;
	/** Destructive: its tile is in the alert colour. */
	alert: boolean;
	cons: { icon: 'slash' | 'out' | 'shield' | 'play' | 'audit' | 'phone' | 'unlink'; words: Rich }[];
	what: string;
}

const list = (xs: readonly string[], word: 'and' | 'or') =>
	xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} ${word} ${xs[xs.length - 1] ?? ''}`;
const and = (xs: readonly string[]) => list(xs, 'and');

/** "Her iPhone and iPad": a member's devices said with her pronoun, from their names ("Asha’s iPad"). */
function theirs(d: MemberDevices, her: string, names: readonly string[]): string {
	const short = names.map((n) => n.replace(`${d.first}’s `, ''));
	return `${her.charAt(0).toUpperCase()}${her.slice(1)} ${and(short)}`;
}

export function actWords(
	act: MemberAct,
	d: MemberDevices,
	role: 'member' | 'viewer' | 'owner',
	opts: { device?: string | undefined; way?: string | undefined } = {}
): ActWords {
	const who = d.first;
	const her = 'her';
	const devices = d.devices.map((x) => x.name);
	const linked = d.ways.filter((w) => w.linked && w.way !== 'passkey').map((w) => w.title);
	switch (act) {
		case 'pause':
			return {
				title: `Pause ${who}?`,
				alert: true,
				cons: [
					{
						icon: 'slash',
						words: [
							'Her sign-in is refused, with Apple, Google or a passkey alike, with one line: “The household’s owner has paused your access to MyPaisa.”'
						]
					},
					{
						icon: 'out',
						words: [devices.length ? `${and(devices)} sign out at once.` : 'Nothing is signed in to sign out.']
					},
					{ icon: 'shield', words: ['Her records and history stay as they are. Only you can restore her, from here.'] }
				],
				what: `pause ${who}`
			};
		case 'restore':
			return {
				title: `Restore ${who}?`,
				alert: false,
				cons: [
					{ icon: 'play', words: [`She signs in as before, with ${list(linked, 'or')}.`] },
					{ icon: 'out', words: ['Her devices stay signed out until she signs in on them.'] },
					{ icon: 'audit', words: ['A security log row, and a line in the chat for you.'] }
				],
				what: `restore ${who}`
			};
		case 'sign-out-device': {
			const dev = d.devices.find((x) => x.id === opts.device);
			const name = dev?.name ?? 'This device';
			const seen = dev?.line.split(' · last seen ')[1];
			const others = d.devices.filter((x) => x.id !== opts.device).map((x) => x.name);
			return {
				title: `Sign out ${name}?`,
				alert: true,
				cons: [
					{ icon: 'out', words: [`${name} signs out at once.${seen ? ` It was last seen ${seen}.` : ''}`] },
					...(others.length
						? [
								{
									icon: 'phone' as const,
									words: [`${theirs(d, her, others)} ${others.length === 1 ? 'stays' : 'stay'} signed in.`]
								}
							]
						: []),
					{ icon: 'shield', words: ['She can sign in on it again as before: this takes access away, nothing else.'] }
				],
				what: `sign out ${name}`
			};
		}
		case 'sign-out-everywhere':
			return {
				title: `Sign ${who} out everywhere?`,
				alert: true,
				cons: [
					{
						icon: 'out',
						words: [devices.length ? `${and(devices)} sign out at once.` : 'Nothing is signed in now.']
					},
					{
						icon: 'shield',
						words: ['She can sign in again as before: this takes access away, nothing else. Her records are kept.']
					}
				],
				what: `sign ${who} out everywhere`
			};
		case 'unlink': {
			const way = d.ways.find((w) => w.way === opts.way);
			const title = way?.title ?? 'it';
			const rest = linked.filter((t) => t !== title);
			return {
				title: `Unlink ${who}’s ${title}?`,
				alert: true,
				cons: [
					{
						icon: 'unlink',
						words: [`${title} no longer signs ${who} in; she signs in with ${and(rest)}.`]
					},
					{ icon: 'shield', words: [`She can link it again from You, with a fresh ${title} sign-in.`] }
				],
				what: `unlink ${who}’s ${title}`
			};
		}
		case 'remove': {
			const browsersOnly = d.devices.length > 0 && d.devices.every((x) => x.kind === 'browser');
			const where = browsersOnly
				? 'in every browser she uses'
				: d.devices.length
					? `on ${her} ${and(d.devices.map((x) => x.name.replace(`${who}’s `, '')))}`
					: 'everywhere';
			const ways =
				linked.length === 1 ? `Her sign-in with ${linked[0] ?? ''} ends` : `Her sign-ins with ${and(linked)} end`;
			return {
				title: `Remove ${who} from the household?`,
				alert: true,
				cons: [
					{
						icon: 'out',
						words: [`${ways} at once, ${where}. She can’t sign in again unless you invite her again.`]
					},
					{
						icon: 'shield',
						words: [
							role === 'viewer'
								? 'Nothing in the household changes: a viewer adds no records.'
								: 'Her records stay with the household: what is held in her name stays on Home and in Assets, still marked as hers.'
						]
					},
					{
						icon: 'slash',
						words: [
							linked.length === 1
								? `If she signs in, she is told her ${linked[0] ?? ''} account isn’t linked to MyPaisa.`
								: 'If she signs in, she is told her account isn’t linked to MyPaisa.'
						]
					},
					{ icon: 'audit', words: ['An audit row, and a line in your chat.'] }
				],
				what: `remove ${who}`
			};
		}
	}
}

/** Unlink is refused before any check for a member's last way in: she would be locked out. */
export function lastWayIn(d: MemberDevices, way: string): string | undefined {
	const linked = d.ways.filter((w) => w.linked);
	if (linked.length !== 1 || linked[0]?.way !== way) return undefined;
	const title = linked[0].title;
	return `${title} is ${d.first}’s only way in, so it can’t be unlinked: she would be locked out. To end her access, pause or remove her from the members list.`;
}
