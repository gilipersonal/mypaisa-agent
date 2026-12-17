import { describe, expect, it } from 'vitest';
import { CHECKING_BUSY, GOING_BUSY, handToGoogle, type HandOff } from './handoff.ts';

/** A curtain that records what the press asked of it, in order, beside the page's own steps. */
function shade(log: string[]): HandOff {
	return {
		away: () => {
			log.push('away');
			return new Promise(() => undefined); // the motion never has to finish: Google's page cuts it short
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
			() => log.push('back')
		);
		expect(went).toBe(true);
		expect(log).toEqual(['away', 'go']);
	});

	it('MA-435 AC2: a nonce that fails puts the page back as it was first, then lifts the curtain onto it', async () => {
		const log: string[] = [];
		const went = await handToGoogle(
			shade(log),
			() => {
				log.push('go');
				return Promise.reject(new Error('no nonce'));
			},
			() => log.push('back')
		);
		expect(went).toBe(false);
		expect(log).toEqual(['away', 'go', 'back', 'release']);
	});

	it('MA-435 AC2: the pressed button says where it is: going to Google, then checking with MyPaisa', () => {
		expect(GOING_BUSY).toBe('Going to Google…');
		expect(CHECKING_BUSY).toBe('Checking with MyPaisa…');
	});
});
