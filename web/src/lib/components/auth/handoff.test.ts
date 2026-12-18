import { describe, expect, it } from 'vitest';
import { CHECKING_BUSY, GOING_BUSY, handToGoogle, liftOnto, type DoorShade, type HandOff } from './handoff.ts';

/** A curtain that records what the press asked of it, in order, beside the page's own steps. */
function shade(log: string[]): HandOff {
	return {
		away: (restore) => {
			log.push(restore ? 'away, with the page’s way back' : 'away');
			return new Promise(() => undefined); // the motion never has to finish: Google's page cuts it short
		},
		gone: () => {
			log.push('gone');
		},
		release: () => {
			log.push('release');
			return Promise.resolve();
		}
	};
}

describe('MA-435 AC2: the press of Google’s button brings the curtain at once (board 1c, s1)', () => {
	it('MA-435 AC2: the curtain comes over before the nonce is asked for, and the browser goes without waiting on the motion', async () => {
		const log: string[] = [];
		const went = await handToGoogle(
			shade(log),
			() => {
				log.push('go');
				return Promise.resolve();
			},
			() => log.push('back'),
			() => log.push('restore')
		);
		expect(went).toBe(true);
		// once it is sent, the curtain watches that it left (F2); the page's way back is the curtain's to call
		expect(log).toEqual(['away, with the page’s way back', 'go', 'gone']);
	});

	it('MA-435 AC2: a nonce that fails puts the page back as it was first, then lifts the curtain onto it', async () => {
		const log: string[] = [];
		const went = await handToGoogle(
			shade(log),
			() => {
				log.push('go');
				return Promise.reject(new Error('no nonce'));
			},
			() => log.push('back'),
			() => log.push('restore')
		);
		expect(went).toBe(false);
		expect(log).toEqual(['away, with the page’s way back', 'go', 'back', 'release']);
	});

	it('MA-435 AC2: the focus goes to the page’s message at once with no hand-off, and after the release with one', async () => {
		for (const handing of [false, true]) {
			const log: string[] = [];
			const door: DoorShade = {
				...shade(log),
				handing,
				accepted: () => undefined,
				arrive: () => Promise.resolve()
			};
			await liftOnto(door, () => log.push('focus'));
			expect(log).toEqual(handing ? ['release', 'focus'] : ['focus', 'release']);
		}
		await liftOnto(
			{ ...shade([]), handing: true, accepted: () => undefined, arrive: () => Promise.resolve() },
			undefined
		);
	});

	it('MA-435 AC2: the pressed button says where it is: going to Google, then checking with MyPaisa', () => {
		expect(GOING_BUSY).toBe('Going to Google…');
		expect(CHECKING_BUSY).toBe('Checking with MyPaisa…');
	});
});
