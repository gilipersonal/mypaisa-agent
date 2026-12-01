import { describe, expect, it } from 'vitest';
import {
	CHECK_NOTE,
	LEAVE_CARD,
	NOTHING_REMEMBERED,
	OWNER_STAYS,
	addLabel,
	addWay,
	addedLine,
	addedToast,
	canLeave,
	canRemove,
	checkButton,
	checkClosed,
	checkFine,
	checkWaiting,
	checkWays,
	headLine,
	lastWayRefusal,
	lastWayState,
	leaveLines,
	newSignInAnswer,
	onlyWay,
	orList,
	personOf,
	removeWay,
	removeWords,
	removedLine,
	signOutAll,
	signOutPlace,
	signedOutToast,
	takenRefusal,
	takenWay,
	waitingLine,
	wayLine,
	waysHint,
	youId,
	youOf,
	youStateOf,
	type You
} from './you.ts';

const AT = new Date(2026, 9, 26, 20, 16);

function row(you: You, way: 'apple' | 'google' | 'passkey') {
	const r = you.ways.find((w) => w.way === way);
	if (!r) throw new Error(`no ${way} row`);
	return r;
}

describe('MA-32 AC1: You for every member', () => {
	it('MA-32 AC1: opens for whoever is signed in, and for the owner when the stub does not know them', () => {
		expect(youId('arun')).toBe('arun');
		expect(youId('asha')).toBe('asha');
		expect(youId('meera')).toBe('meera');
		expect(youId('viewer_guest')).toBe('meera');
		expect(youId('somebody')).toBe('arun');
		expect(youId(undefined)).toBe('arun');
		expect(youOf('somebody').id).toBe('arun');
	});

	it('MA-32 AC1: gives each its own copy, so the page’s changes never reach the next one', () => {
		const one = youOf('arun');
		one.places.length = 0;
		expect(youOf('arun').places).toHaveLength(5);
	});

	it('MA-32 AC1: names the member and their role under the title, and at the sidebar’s foot', () => {
		expect(headLine(youOf('arun'))).toBe('Arun Dutta · owner of the Dutta household');
		expect(headLine(youOf('asha'))).toBe('Asha Dutta · member of the Dutta household');
		expect(headLine(youOf('meera'))).toBe('Meera Rao · viewer in the Dutta household');
		expect(personOf('meera')).toEqual({ name: 'Meera', role: 'viewer' });
		expect(personOf(undefined)).toEqual({ name: 'Arun', role: 'owner' });
	});

	it('MA-32 AC1: the owner’s ways, devices and notes are the figure set’s, as the board draws them', () => {
		const arun = youOf('arun');
		expect(arun.ways.map((w) => [w.way, w.added, wayLine(arun, w)])).toEqual([
			['apple', true, 'ar•••@icloud.com · your first way in, since Fri 4 Sep'],
			['google', true, 'Linked Mon 12 Oct'],
			['passkey', false, 'Not added. Sign in with your fingerprint, face or screen lock.']
		]);
		expect(row(arun, 'passkey').lead).toBe(true);
		expect(arun.places.map((p) => p.name)).toEqual([
			'Chrome on a MacBook Air',
			'Safari on an iPhone',
			'Arun’s iPhone',
			'Arun’s iPad',
			'Arun’s foldable'
		]);
		expect(arun.places.filter((p) => p.here).map((p) => p.line)).toEqual([
			'This browser · signed in with Apple today at 09:30'
		]);
		expect(arun.notes.map((n) => n.line)).toEqual([
			'About you · Mon 26 Oct',
			'About you · Wed 14 Oct',
			'About the household · Sat 3 Oct'
		]);
	});

	it('MA-32 AC1: the owner can’t leave, and his card points to Members and devices', () => {
		const arun = youOf('arun');
		expect(canLeave(arun)).toBe(false);
		expect(arun.owns).toBe(
			'You own the Dutta household: 3 members and 1 invite waiting. Who can get in is in the Admin center.'
		);
		expect(OWNER_STAYS).toBe('As the owner you can’t leave the household.');
		expect(canLeave(youOf('asha'))).toBe(true);
		expect(canLeave(youOf('meera'))).toBe(true);
		expect(LEAVE_CARD).toBe('Your sign-in ends and your account is deleted. Nothing in the household changes.');
	});

	it('MA-32 AC1: a viewer’s You: Google her only way in, one browser, nothing remembered yet', () => {
		const meera = youOf('meera');
		expect(meera.role).toBe('viewer');
		expect(onlyWay(meera)).toBe('google');
		expect(wayLine(meera, row(meera, 'google'))).toBe('me•••@gmail.com · since Sat 17 Oct · your only way in');
		expect(canRemove(meera, row(meera, 'google'))).toBe(false);
		expect(waysHint(meera)).toBe('Google is your only way in, so it can’t be removed until you add another.');
		expect(meera.ways.map((w) => [w.way, wayLine(meera, w)])).toEqual([
			['google', 'me•••@gmail.com · since Sat 17 Oct · your only way in'],
			['apple', 'Not added'],
			['passkey', 'Not added']
		]);
		expect(meera.places).toEqual([
			{
				id: 'meera_chrome',
				name: 'Chrome on an Android phone',
				line: 'This browser · since Sat 17 Oct',
				kind: 'phone',
				here: true
			}
		]);
		expect(signOutAll(meera)).toEqual({ label: 'Sign out of this browser' });
		expect(meera.notes).toEqual([]);
		expect(NOTHING_REMEMBERED.title).toBe('Nothing yet.');
	});

	it('MA-32 AC1: a member with two ways sees Remove on each, and the no-extra-check line', () => {
		const asha = youOf('asha');
		expect(onlyWay(asha)).toBeUndefined();
		expect(canRemove(asha, row(asha, 'apple'))).toBe(true);
		expect(canRemove(asha, row(asha, 'passkey'))).toBe(false);
		expect(waysHint(asha)).toBe(
			'Adding one needs no extra check: you sign in with it once, and it is written to the audit log.'
		);
		expect(asha.notes.map((n) => n.text)).toEqual([
			'Prefers short answers, with the detail one tap away',
			'Calls the Monzo pot ‘the joint pot’'
		]);
	});
});

describe('MA-32 AC1: where you’re signed in', () => {
	it('MA-32 AC1: signs one device out, with no check, and says so', () => {
		const arun = youOf('arun');
		const safari = arun.places[1];
		if (!safari) throw new Error('no Safari');
		const after = signOutPlace(arun, safari.id);
		expect(after.places.map((p) => p.id)).not.toContain('arun_safari');
		expect(after.places).toHaveLength(4);
		expect(signedOutToast(safari)).toBe('Signed out Safari on an iPhone.');
	});

	it('MA-32 AC1: Sign out everywhere while there is more than this browser', () => {
		expect(signOutAll(youOf('arun'))).toEqual({
			label: 'Sign out everywhere',
			line: 'Every device and browser, this one too. No extra check: it only takes access away.'
		});
		const alone = youOf('arun');
		alone.places = alone.places.filter((p) => p.here);
		expect(signOutAll(alone).label).toBe('Sign out of this browser');
	});
});

describe('MA-77 AC1: adding a second sign-in, or a passkey, from You', () => {
	it('MA-77 AC1: names each Add as the board does', () => {
		expect(addLabel('apple')).toBe('Add Apple');
		expect(addLabel('google')).toBe('Add Google');
		expect(addLabel('passkey')).toBe('Add a passkey');
	});

	it('MA-77 AC1: while its window is open, the row says where to finish', () => {
		expect(waitingLine(youOf('arun'), 'passkey')).toBe('Finish in Chrome’s window: Touch ID on this Mac');
		expect(waitingLine(youOf('meera'), 'apple')).toBe('Finish in Apple’s window');
		expect(waitingLine(youOf('meera'), 'google')).toBe('Finish in Google’s window');
	});

	it('MA-77 AC1: Apple added: the New chip, the time, Google can now be removed, and the audit line', () => {
		const meera = addWay(youOf('meera'), 'apple', AT);
		const apple = row(meera, 'apple');
		expect(apple).toMatchObject({ added: true, fresh: true, line: 'Added just now, at 20:16' });
		expect(onlyWay(meera)).toBeUndefined();
		expect(wayLine(meera, row(meera, 'google'))).toBe('me•••@gmail.com · since Sat 17 Oct');
		expect(canRemove(meera, row(meera, 'google'))).toBe(true);
		expect(addedLine(meera, 'apple')).toBe(
			'Sign in with Apple added. You can sign in with Apple or Google now. Written to the audit log.'
		);
		expect(addedToast('apple')).toBe('Sign in with Apple added.');
	});

	it('MA-77 AC1: a passkey added names all three ways', () => {
		const arun = addWay(youOf('arun'), 'passkey', new Date(2026, 9, 26, 9, 5));
		expect(row(arun, 'passkey')).toMatchObject({ added: true, lead: false, line: 'Added just now, at 09:05' });
		expect(addedLine(arun, 'passkey')).toBe(
			'A passkey added. You can sign in with Apple, Google or a passkey now. Written to the audit log.'
		);
		expect(addedToast('passkey')).toBe('A passkey added.');
	});

	it('MA-77 AC1: lists ways as a sentence does', () => {
		expect(orList([])).toBe('');
		expect(orList(['Apple'])).toBe('Apple');
		expect(orList(['Apple', 'Google'])).toBe('Apple or Google');
		expect(orList(['Apple', 'Google', 'a passkey'])).toBe('Apple, Google or a passkey');
	});
});

describe('MA-77 AC2: the refusals', () => {
	it('MA-77 AC2: an account already linked to someone else is refused, without saying whose', () => {
		expect(takenRefusal('apple')).toEqual({
			kind: 'err',
			bold: 'That Apple account is already linked to someone in MyPaisa,',
			rest: ' so it wasn’t added. Nothing changed. Try a different Apple account.'
		});
		expect(takenWay(youOf('meera'))).toBe('apple');
		expect(takenWay(youOf('arun'))).toBeUndefined();
	});

	it('MA-77 AC2: removing a way while another is left', () => {
		const arun = youOf('arun');
		const result = removeWay(arun, 'google');
		if (!('you' in result)) throw new Error('refused');
		expect(row(result.you, 'google')).toMatchObject({ added: false, line: 'Removed just now' });
		expect(onlyWay(result.you)).toBe('apple');
		expect(removedLine(result.you, 'google')).toBe(
			'Google removed. You sign in with Apple now. Written to the audit log.'
		);
		expect(removeWords(arun, 'google')).toEqual({
			title: 'Remove Google?',
			body: 'You won’t sign in with Google any more; you still can with Apple. It is written to the audit log.'
		});
	});

	it('MA-77 AC2: removing the last way in is refused, and nothing changes', () => {
		const meera = youOf('meera');
		expect(removeWay(meera, 'google')).toEqual({ refused: lastWayRefusal('google') });
		expect(lastWayRefusal('apple')).toEqual({
			kind: 'off',
			bold: 'Apple is your only way in now,',
			rest: ' so it can’t be removed. Add another way first.'
		});
		expect(removeWay(meera, 'apple')).toEqual({ you: meera });
	});

	it('MA-77 AC2: a passkey removed is named as yours', () => {
		const arun = addWay(youOf('arun'), 'passkey', AT);
		const result = removeWay(arun, 'passkey');
		if (!('you' in result)) throw new Error('refused');
		expect(removeWords(arun, 'passkey').title).toBe('Remove your passkey?');
		expect(removedLine(result.you, 'passkey')).toBe(
			'Your passkey removed. You sign in with Apple or Google now. Written to the audit log.'
		);
	});

	it('MA-77 AC2: ?state=lastway: Google removed from another tab, so Apple can’t be', () => {
		const state = lastWayState(youOf('arun'));
		if (!state) throw new Error('no state');
		expect(row(state.you, 'google')).toMatchObject({ added: false, line: 'Removed just now, from another tab' });
		expect(wayLine(state.you, row(state.you, 'apple'))).toBe('ar•••@icloud.com · your only way in');
		expect(canRemove(state.you, row(state.you, 'apple'))).toBe(false);
		expect(state.refusal).toEqual(lastWayRefusal('apple'));
		expect(lastWayState(youOf('meera'))).toBeUndefined();
	});
});

describe('MA-77 AC3: the new-device message', () => {
	it('MA-77 AC3: Meera’s first Apple sign-in on a browser she has not used asks whether it was her', () => {
		const sign = youOf('meera').newSignIn;
		expect(sign).toEqual({
			where: 'In Meera’s chat, and as a push to her other devices',
			what: 'Safari on a Mac, with Apple, today at 20:31. Was this you?',
			place: 'Safari on a Mac'
		});
		if (!sign) throw new Error('no message');
		expect(newSignInAnswer(sign, true)).toBe('Thanks: Safari on a Mac stays signed in.');
		expect(newSignInAnswer(sign, false)).toBe('Safari on a Mac is signed out.');
		expect(youOf('arun').newSignIn).toBeUndefined();
	});
});

describe('MA-32 AC2: leaving the household, with the second check in its one dialog', () => {
	it('MA-32 AC2: says what leaving does, naming the accounts MyPaisa lets go of', () => {
		expect(leaveLines(youOf('meera'))).toEqual([
			'Your sign-in ends and your MyPaisa account is deleted. MyPaisa gives up its access to your Google account.',
			'Nothing in the household changes.',
			'You can’t undo this. To come back, ask Arun for a new invite.',
			'Written to the household’s audit log.'
		]);
		expect(leaveLines(youOf('asha'))[0]).toBe(
			'Your sign-in ends and your MyPaisa account is deleted. MyPaisa gives up its access to your Apple and Google accounts.'
		);
	});

	it('MA-32 AC2: Google alone for a member who signs in only with Google', () => {
		const meera = youOf('meera');
		expect(checkWays(meera)).toEqual(['google']);
		expect(checkButton('google')).toBe('Continue with Google');
		expect(checkFine(meera)).toBe(
			'You sign in only with Google, so the check is Google again. Add Apple or a passkey in You, and they can answer it too.'
		);
	});

	it('MA-32 AC2: Apple and Google for a member with both, and the passkey first once she has one', () => {
		const asha = youOf('asha');
		expect(checkWays(asha)).toEqual(['apple', 'google']);
		expect(checkFine(asha)).toBe('No passkey on your account yet: add one in You, and it can answer this check too.');
		const keyed = addWay(asha, 'passkey', AT);
		expect(checkWays(keyed)).toEqual(['passkey', 'apple', 'google']);
		expect(checkButton('passkey')).toBe('Use a passkey');
		expect(checkFine(keyed)).toBe(
			'Your passkey is first: the browser’s own sheet asks for Touch ID, your face or the screen lock.'
		);
		const appleOnly = youOf('asha');
		appleOnly.ways = appleOnly.ways.filter((w) => w.way !== 'google');
		expect(checkFine(appleOnly)).toBe(
			'You sign in only with Apple, so the check is Apple again. Add Google or a passkey in You, and they can answer it too.'
		);
		expect(leaveLines(appleOnly)[0]).toContain('your Apple account.');
	});

	it('MA-32 AC2: waits for the provider’s window, and a window closed changes nothing', () => {
		expect(CHECK_NOTE).toBe('Sign in again to leave the household. The sign-in is made for this one change.');
		expect(checkWaiting('google')).toEqual({
			line: 'Google’s window is open. Finish there; this waits for it.',
			button: 'Waiting for Google…'
		});
		expect(checkWaiting('passkey').button).toBe('Waiting for the passkey…');
		expect(checkClosed('google')).toBe(
			'Google’s window closed before you signed in. Nothing has changed; you are still in the household.'
		);
		expect(checkClosed('passkey')).toBe(
			'The browser’s sheet closed before you signed in. Nothing has changed; you are still in the household.'
		);
	});
});

describe('the review switches', () => {
	it.each(['taken', 'lastway', 'closed', 'newsignin'] as const)('?state=%s opens that state', (s) => {
		expect(youStateOf(`?state=${s}`)).toBe(s);
	});

	it('anything else is You as it is', () => {
		expect(youStateOf('')).toBeUndefined();
		expect(youStateOf('?state=nonsense')).toBeUndefined();
		expect(youStateOf('?as=meera')).toBeUndefined();
	});
});
