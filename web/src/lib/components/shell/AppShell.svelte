<script lang="ts">
	// The web app's shell (MA-199, picked on MA-193; the chat as a sheet, MA-357, picked in MA-355 a 1a): the sidebar
	// from 1024 px, the page, and the chat. From 600 px the chat is a sheet over the page, a window centred in the
	// browser window (the owner, 25 Nov 2026), 600 px wide, the page dimmed and the sidebar not; it opens from the sidebar's
	// Chat, the tab bar's Chat under 1024 px, ⌘J on a Mac, a page's Ask or Update, or ⌘K, and closes on Esc, Close, a
	// click on the dimmed page, its grabber, or ⌘J again, giving the focus back to what opened it. Under 600 px the Chat
	// tab is the chat's page. Under 1024 px the tab bar holds Chat, Home, Assets, Projection and More (the owner, 5 Nov 2026,
	// MA-334). The wealth
	// pages read a stub of the design figure set (MA-208), which the scripted chat's Confirm writes to, and privacy mode
	// is one switch for every page and the chat. ⌘K, or Search at the top of the sidebar, opens the palette (MA-353).
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { createQuery, useQueryClient } from '@tanstack/svelte-query';
	import { onMount, tick, untrack, type Snippet } from 'svelte';
	import { auditKeys } from '#lib/api/audit.ts';
	import { chatKeys, membersQuery, wealthKeys } from '#lib/api/queries.ts';
	import { createApiClient } from '#lib/api/client.ts';
	import type { WealthSource } from '#lib/api/wealth.ts';
	import { ApiWealthSource, signedInMember } from '#lib/api/wealth-api.ts';
	import { CompositeWealthSource } from '#lib/api/wealth-composite.ts';
	import { localMember, signInLocal } from '#lib/local/session.ts';
	import { CheckInScript, checkInScenario } from '#lib/chat/checkins.ts';
	import { askAboutOf } from '#lib/chat/chips.ts';
	import { FakeTransport, basicsOptionsOf } from '#lib/chat/fake.ts';
	import { RESUME } from '#lib/chat/basics.ts';
	import { setupMember, setupScenarioOf } from '#lib/chat/setup.ts';
	import { isDisplayCurrency } from '#lib/components/header/options.ts';
	import { HouseholdClock } from '#lib/stub/clock.ts';
	import { StubPause } from '#lib/stub/pause.ts';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import FileUp from '@lucide/svelte/icons/file-up';
	import { attach, carriesFiles, firstFile, measured, withShape } from '#lib/chat/files.ts';
	import { FileInbox } from '#lib/stub/file-inbox.ts';
	import '#lib/styles/files.css';
	import LogOut from '@lucide/svelte/icons/log-out';
	import { provideMember } from '#lib/auth/member.ts';
	import { browserSession, signedInLine } from '#lib/auth/session.ts';
	import { Outbox } from '#lib/chat/outbox.ts';
	import { ChatSession, provideChat } from '#lib/chat/session.svelte.ts';
	import { emptyTimeline, type Timeline } from '#lib/chat/timeline.ts';
	import Mark from '#lib/components/brand/Mark.svelte';
	import { CorrectionQueue, provideCorrections } from '#lib/components/correct/queue.svelte.ts';
	import ChatPanel from '#lib/components/chat/ChatPanel.svelte';
	import { ChatDraft } from '#lib/components/chat/draft.svelte.ts';
	import { freshThread } from '#lib/components/chat/thread.ts';
	import { HeaderChoice, provideHeaderChoice } from '#lib/components/header/choice.svelte.ts';
	import { provideAudit } from '#lib/components/audit/context.ts';
	import { provideWealth } from '#lib/components/wealth/context.ts';
	import { CorrectionOutbox } from '#lib/wealth/correct-outbox.ts';
	import { forecastRunOf } from '#lib/stub/forecast.ts';
	import { DEFAULT_MEMBERS, LOCAL_FIGURES, StubHousehold, localTitle } from '#lib/stub/household.ts';
	import { StubAuditSource, auditScenarioOf, filesSeedOf } from '#lib/stub/audit.ts';
	import {
		recordsMode,
		StubWealthSource,
		budgetReviewOf,
		homeReviewOf,
		signedInAs,
		startsEmpty
	} from '#lib/stub/source.ts';
	import { eveningOf, seedEvening } from '#lib/stub/ways.ts';
	import { personOf, youId } from '#lib/stub/you.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import { provideShell, shellActions } from './actions.ts';
	import { applyAppearance, systemDark } from './appearance.ts';
	import { Taps, browserThemeEnv, changeTheme } from './theme-change.ts';
	import { AppearanceSetting, provideAppearance } from './appearance.svelte.ts';
	import NavIcon from './NavIcon.svelte';
	import RefreshBanner from './RefreshBanner.svelte';
	import RouteLine from './RouteLine.svelte';
	import SignOutSheet from './SignOutSheet.svelte';
	import { signOutBehindCurtain } from '#lib/auth/signout.ts';
	import { provideAdminFlag } from './role.ts';
	import { ADMIN, CHAT_TAB, PAGES, TABS, cardTarget, isCurrentTab, placeOf } from './nav.ts';
	import Palette from './Palette.svelte';
	import { commandKeyLabel, nextAppearance, type PaletteAction } from './palette.ts';
	import { PauseState, providePause } from './pause.svelte.ts';
	import { PrivacyMode, providePrivacy } from './privacy.svelte.ts';
	import {
		ChatSheet,
		SHEET_FROM,
		chatKeyLabel,
		dimDuring,
		isChatShortcut,
		isMac,
		pullCloses,
		pullOffset,
		sheetFrame,
		trapIndex,
		type Focusable
	} from './sheet.svelte.ts';

	let { children }: { children: Snippet } = $props();

	function storage(): Storage | undefined {
		try {
			return window.localStorage;
		} catch {
			return undefined; // blocked: the outbox then lives only as long as the page
		}
	}

	// The stubbed household: the design figure set, or nothing with ?stub=empty, as its admin or with ?as=mashu as a
	// member who is not an admin. Each phase's backend story puts the api behind provideWealth, and the pages do not
	// change.
	// ?as= first (a dev switch), else whoever the stub session signed in on this browser (MA-185: the member who joined, after their join)
	// MA-35: ?setup=owner opens as a new owner's first sign-in, on an empty household, always as the household's owner;
	// ?setup=invited as an invited member's (?as= names which, else the household's first member who is not an admin).
	const setup = setupScenarioOf(window.location.search);
	const signedIn = setup
		? setupMember(setup.kind, DEFAULT_MEMBERS, signedInAs(window.location.search))
		: (signedInAs(window.location.search) ?? browserSession().current()?.member);
	const household = new StubHousehold({
		empty: startsEmpty(window.location.search) || setup?.kind === 'owner',
		...(signedIn ? { me: signedIn } : {})
	});
	// ?evening=pot or ?evening=wedding opens the household with the evening's plans saved, the School fees pot applied
	// and, with wedding, the wedding too, as the 2a states boards have them (MA-263).
	const evening = eveningOf(window.location.search);
	if (evening && !household.empty) seedEvening(household, evening);
	// ?forecast=pot or ?forecast=wedding opens the Budget forecast on a later state of the evening it draws (MA-262).
	// ?statements= and ?budget= open the Budget page on one of its review states (MA-96).
	// ?records=slow, fail or behind shows Assets and Debts loading, unread, or three prices a close behind (MA-217).
	// ?home=markets-fell, net-fell, no-prices or first-day opens Home's two new cards on that state (MA-95).
	const stubWealth = new StubWealthSource(
		household,
		undefined,
		forecastRunOf(window.location.search),
		budgetReviewOf(window.location.search),
		recordsMode(window.location.search),
		homeReviewOf(window.location.search)
	);
	// MA-411: the dev server reads every finished screen from the local stack's api by default (Home's overview, What we
	// own and owe and the rates since MA-388; Assets and one asset since MA-217), signed in as the stub's member; the
	// cards the api does not compose yet, and every other page, stay on the stub. `pnpm dev:stub` reads only the stub. A
	// build reads the stub, and refuses api mode until MA-75's sign-in (vite.config.ts). The rule is `sourceMode`'s, written
	// inline on import.meta.env's constants so a build drops the api path and the local sign-in (source-mode.test.ts holds
	// the two equal).
	const api =
		import.meta.env.VITE_WEALTH_SOURCE === 'api' ||
		(import.meta.env.DEV && import.meta.env.VITE_WEALTH_SOURCE !== 'stub')
			? new ApiWealthSource(createApiClient(), () => signInLocal(localMember(signedIn, household.me)))
			: undefined;
	const wealth: WealthSource = api ? new CompositeWealthSource(api, stubWealth) : stubWealth;
	provideWealth(wealth);
	/** MA-35: the household's clock (London's time on the figure set's day), shared by the chat, the pause's words and
	 * Audit's lists (R2-f2: a resume after the household's midnight is in Audit's Today). */
	const days = new HouseholdClock(household.today, new Date());
	// Audit, Files and Activity read the same member's ledger (MA-184), so ?as= set on Home carries over to them.
	const audit = new StubAuditSource({
		me: household.me,
		empty: startsEmpty(window.location.search) || setup?.kind === 'owner',
		scenario: auditScenarioOf(window.location.search),
		days,
		household,
		// MA-37: a member's file kept and not read waits on this browser for the admin; ?files=told seeds one
		inbox: new FileInbox(storage()),
		seed: filesSeedOf(window.location.search)
	});
	provideAudit(audit);
	const privacy = new PrivacyMode(storage());
	providePrivacy(privacy);
	const headerChoice = provideHeaderChoice(new HeaderChoice(storage()));

	// MA-352 swaps the fake for the transport over the chat api and the stream; nothing else here changes.
	// MA-205: ?checkin=emi or ?checkin=several puts that check-in in the chat, as the daily worker will.
	const scenario = checkInScenario(window.location.search);
	// MA-35: the household's pause flag lives in this browser's storage, as the api will keep it for every door.
	const fake = new FakeTransport(
		undefined,
		undefined,
		undefined,
		household,
		scenario ? new CheckInScript(household, scenario) : undefined,
		undefined,
		{
			...basicsOptionsOf(window.location.search),
			pause: new StubPause(storage()),
			days,
			// MA-37: a file sent in the chat is kept in Files before anything reads it
			files: audit,
			// MA-35: the pause and the resume each write their row to the ledger Audit reads
			audit: (what: 'paused' | 'resumed', by: string, at: Date) => {
				const w = days.wall(at);
				audit.paused(what, by, `${w.date}T${w.time}`);
				void queries.invalidateQueries({ queryKey: auditKeys.all });
			},
			// MA-309: a delete, a restore or a close writes its row to the ledger Audit reads; records.changed refreshes it
			records: (what, id, name, by, at) => {
				audit.recorded(what, id, name, by, at);
			}
		}
	);
	const queries = useQueryClient();
	const chat = new ChatSession(
		queries,
		fake,
		new Outbox(storage()),
		{
			online: () => navigator.onLine,
			addEventListener: (type, fn) => {
				window.addEventListener(type, fn);
			},
			removeEventListener: (type, fn) => {
				window.removeEventListener(type, fn);
			}
		},
		{
			signal: (event, data) => {
				onSignal(event, data);
			}
		}
	);
	provideChat(chat);
	// MA-201: corrections saved offline wait in this browser and are sent once when the connection is back, from any page;
	// each is kept with who saved it, and only their session sends or shows it (S1).
	const corrections = new CorrectionQueue(
		new CorrectionOutbox(storage()),
		wealth,
		() => queries.invalidateQueries({ queryKey: wealthKeys.all }),
		{
			online: () => navigator.onLine,
			addEventListener: (type, fn) => {
				window.addEventListener(type, fn);
			},
			removeEventListener: (type, fn) => {
				window.removeEventListener(type, fn);
			}
		},
		signedIn ?? household.me
	);
	provideCorrections(corrections);

	const sheet = new ChatSheet();
	/** What waits in the composer, one for the sheet and the Chat tab alike (MA-80: a page's Ask puts its question here). */
	const draft = new ChatDraft();
	/** MA-80: under 600 px, the page a page's Ask came from, for the Chat tab's pill back to it. */
	let backTo = $state<{ label: string } | undefined>();
	let askedFrom: { label: string } | undefined;
	/** MA-80: a card's foot row opened its page; the toast says so and takes the member back, for 6 s. */
	let landed = $state(false);
	let landedTimer: ReturnType<typeof setTimeout> | undefined;
	/** The window is 600 px or wider: the chat is the sheet, centred in the window. */
	let roomy = $state(false);
	let innerWidth = $state(0);
	let innerHeight = $state(0);
	const frame = $derived(sheetFrame(innerWidth, innerHeight));
	let pulled = $state(0);
	let pulling = $state(false);
	let sheetHeight = $state(0);
	let sheetEl: HTMLElement | undefined = $state();
	let chatButton: HTMLButtonElement | undefined = $state();
	let chatTab: HTMLButtonElement | undefined = $state();
	let field: HTMLTextAreaElement | undefined = $state();
	let picker: HTMLInputElement | undefined = $state();
	let paletteOpen = $state(false);
	// MA-390 (2a): a change of theme grows from the tap that made it, as one View Transition; see theme-change.ts.
	const taps = new Taps();
	const themes = browserThemeEnv();
	const appearance = provideAppearance(
		new AppearanceSetting(storage(), (commit, next) => {
			changeTheme(
				themes,
				() => {
					commit();
					applyAppearance(document.documentElement, next, systemDark());
				},
				taps.point(document.activeElement)
			);
		})
	);
	onMount(() => {
		const stopTaps = taps.watch(window);
		// The system turning light or dark while Appearance is System has no tap: it cross-fades.
		const media = window.matchMedia('(prefers-color-scheme: dark)');
		const onSystem = (e: MediaQueryListEvent) => {
			if (appearance.value !== 'system') return;
			changeTheme(themes, () => {
				applyAppearance(document.documentElement, 'system', e.matches);
			});
		};
		media.addEventListener('change', onSystem);
		return () => {
			stopTaps();
			media.removeEventListener('change', onSystem);
		};
	});
	const keyLabel = commandKeyLabel(navigator.platform);
	const mac = isMac(navigator.platform);
	const chatKey = chatKeyLabel(navigator.platform);
	const admin = household.members.find((m) => m.id === household.me)?.admin ?? true;
	provideAdminFlag(admin);
	// MA-35: the household's pause, shown in the chat and under every page's head; Resume says it in the chat. The focus
	// goes somewhere that stays (the composer in the chat, the page's main on a page), as the Resume leaves. Offline, a
	// page's Resume opens the chat, where the waiting "resume" and the offline line say nothing is resumed yet; a second
	// tap while it waits queues nothing.
	const pause = new PauseState(
		admin,
		(from) => {
			const offline = !chat.online;
			void chat.command('resume', RESUME);
			if (from === 'chat') field?.focus({ preventScroll: true });
			else if (offline) void showChat(false);
			else document.getElementById('main')?.focus({ preventScroll: true });
		},
		days
	);
	providePause(pause);
	/** MA-35: a member's everyday chip, about one of the household's holdings. */
	const askAbout = admin ? undefined : askAboutOf(household);

	/** MA-35: what the chat's stream asks of the door beside the conversation. */
	function onSignal(event: string, data: Record<string, unknown>) {
		if (event === 'privacy') privacy.set(data.on === true);
		else if (event === 'household.paused') pause.apply(data);
		else if (event === 'settings.currency' && typeof data.currency === 'string' && isDisplayCurrency(data.currency))
			headerChoice.setCurrency(data.currency);
		else if (event === 'open' && data.page === 'admin/people') {
			if (sheet.open) closeSheet();
			void goto(resolve('/admin/people'));
		}
	}
	// Who is signed in, for the pages that show the member themself (MA-32: You, the viewer Meera too).
	const me = youId(signedIn);
	provideMember(me);
	// Sign out at the sidebar's foot (MA-185, the owner, 25 Nov 2026), from 1024 px; under it, on More.
	// MA-412: in api mode the name and role are the signed-in member's as the database holds them ("Signed in" while
	// they load); in stub mode they are the stub's.
	const members = api ? createQuery(() => membersQuery(api)) : undefined;
	const who = $derived(members ? signedInLine(signedInMember(members.data)) : signedInLine(personOf(me)));
	// MA-390 (1c, t6): it asks first, then signs out behind the curtain.
	let asking = $state(false);
	async function signOut() {
		asking = false;
		await signOutBehindCurtain(queries, () => goto(resolve('/sign-in')));
	}
	const open = $derived(roomy && sheet.open);

	$effect(() => {
		applyAppearance(document.documentElement, appearance.value, systemDark());
	});

	const path = $derived(page.url.pathname);
	const onChat = $derived(path === '/chat');
	const place = $derived(placeOf(path));

	// MA-378: under `pnpm dev:local` with the owner's own figures, every page's title reads "Local figures · …", so a
	// tab of his real figures is never taken for the stub's. Pages set their titles from <svelte:head>; this marks each.
	onMount(() => {
		if (!LOCAL_FIGURES) return;
		const mark = () => {
			const marked = localTitle(document.title);
			if (marked !== document.title) document.title = marked;
		};
		mark();
		const watch = new MutationObserver(mark);
		watch.observe(document.head, { childList: true, characterData: true, subtree: true });
		return () => {
			watch.disconnect();
		};
	});

	// The pill back to the page lasts as long as the Chat tab it was put on.
	$effect(() => {
		if (!onChat) backTo = undefined;
	});

	onMount(() => {
		const wide = window.matchMedia(`(min-width: ${String(SHEET_FROM)}px)`);
		const sync = () => {
			roomy = wide.matches;
			if (!roomy) {
				sheet.drop();
				pulled = 0;
			}
		};
		sync();
		wide.addEventListener('change', sync);
		const stop = chat.start();
		const stopCorrections = corrections.start();
		// MA-35: a first sign-in opens the chat by itself, on its setup (the sheet from 600 px, the Chat tab under it).
		if (setup) void showChat(false);
		return () => {
			wide.removeEventListener('change', sync);
			clearTimeout(landedTimer);
			stop();
			stopCorrections();
		};
	});

	// The Chat tab's address, from 600 px: Home, with the sheet open over it.
	$effect(() => {
		if (onChat && roomy) untrack(() => void openSheet(undefined, false));
	});

	function focusable(el: Element | null | undefined): Focusable | undefined {
		return el instanceof HTMLElement && el !== document.body && !sheetEl?.contains(el) ? el : undefined;
	}

	/** Where the focus starts in the sheet: the message, so typing works at once; or, when a page opened it on a
	 * check-in, that card's first answer. */
	function focusInside(fromPage: boolean) {
		if (fromPage && sheetEl) {
			const rows = [...sheetEl.querySelectorAll<HTMLElement>('.msgs-row')];
			const last = rows.sort((x, y) => Number(y.dataset.index) - Number(x.dataset.index))[0];
			const answer = last
				?.querySelector(`[data-testid="${TestIDs.chatCheckIn}"]`)
				?.querySelector<HTMLButtonElement>('.cc-a button, .cc-b button.mp-btn');
			if (answer) {
				answer.focus({ preventScroll: true });
				return;
			}
		}
		field?.focus({ preventScroll: true });
	}

	async function openSheet(opener: Element | null | undefined, fromPage: boolean) {
		pulled = 0;
		if (!sheet.open) sheet.show(focusable(opener));
		await tick();
		// The sheet is laid out while closed, so its conversation is already measured: the focus can go in at once.
		requestAnimationFrame(() => {
			focusInside(fromPage);
		});
	}

	function closeSheet() {
		const back = sheet.hide();
		pulled = 0;
		pulling = false;
		// The page is inert until the sheet's close is drawn, and an inert control takes no focus: give it back after.
		// With no opener to go back to, the Chat that shows takes it: the sidebar's, or the tab bar's under 1024 px.
		void tick().then(() => {
			(back ?? [chatButton, chatTab].find((b) => b && b.getClientRects().length > 0))?.focus();
		});
	}

	function toggleSheet(opener: Element | null) {
		if (sheet.open) closeSheet();
		else void openSheet(opener, false);
	}

	/** Brings the chat into view at whatever width the window is: the sheet from 600 px, the Chat tab under it. */
	async function showChat(fromPage: boolean) {
		if (roomy) {
			await openSheet(document.activeElement, fromPage);
			return;
		}
		if (!onChat) await goto(resolve('/chat'));
		await tick();
		field?.focus();
	}

	provideShell(
		shellActions({
			show: (fromPage: boolean) => showChat(fromPage),
			send: (question: string, from?: string) => chat.send(question, from),
			put: (question: string, from: string) => {
				draft.put(question, from);
				// Under 600 px the chat is its own page: its tab gets a pill back to the page the question came from.
				askedFrom = roomy || onChat ? undefined : { label: from };
			},
			composed: () => {
				if (askedFrom) backTo = askedFrom;
				askedFrom = undefined;
				// After the sheet's own focus (a frame after it opens): the caret at the end of the question, Send lit.
				requestAnimationFrame(() => {
					requestAnimationFrame(() => {
						if (!field) return;
						field.focus({ preventScroll: true });
						field.setSelectionRange(field.value.length, field.value.length);
					});
				});
			},
			pick: () => picker?.click(),
			read: (fileId: string) => chat.readFile(fileId)
		})
	);

	/** MA-37 (cs, cdraw): a file dragged over the window. Over the open chat, it lands in the composer; over a page with
	 * the chat closed, the whole page is the drop target and the chat opens with the file in the composer, for an admin
	 * and a member alike. One file, a PDF or an image; nothing is sent until Send. */
	let dragging = $state<'sheet' | 'page' | undefined>();
	let drags = 0;
	const chatInView = () => (roomy ? sheet.open : onChat);

	function holdFile(file: File) {
		const held = attach(file);
		chat.attachment = held;
		void measured(file).then((shape) => {
			if (chat.attachment?.file === file) chat.attachment = withShape(held, shape);
		});
	}

	function ondragenter(event: DragEvent) {
		if (!carriesFiles([...(event.dataTransfer?.types ?? [])])) return;
		drags += 1;
		dragging = chatInView() ? 'sheet' : 'page';
	}

	function ondragover(event: DragEvent) {
		if (!carriesFiles([...(event.dataTransfer?.types ?? [])])) return;
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
		dragging ??= chatInView() ? 'sheet' : 'page';
	}

	function ondragleave(event: DragEvent) {
		if (!carriesFiles([...(event.dataTransfer?.types ?? [])])) return;
		drags = Math.max(0, drags - 1);
		if (drags === 0) dragging = undefined;
	}

	function ondrop(event: DragEvent) {
		if (!carriesFiles([...(event.dataTransfer?.types ?? [])])) return;
		event.preventDefault();
		const landed = dragging;
		drags = 0;
		dragging = undefined;
		const file = firstFile(event.dataTransfer?.files);
		if (!file) return;
		holdFile(file);
		if (landed === 'page' || !chatInView()) void showChat(false);
		else field?.focus({ preventScroll: true });
	}

	function holdLanded(held: boolean) {
		clearTimeout(landedTimer);
		if (!held && landed) landedTimer = setTimeout(() => (landed = false), 6000);
	}

	/** A card's button or foot row that opens a page (MA-263, MA-80): the sheet closes so the page shows, the page opens
	 * at the record, and a toast offers the way back to the chat. */
	async function goTo(to: string) {
		const target = cardTarget(to);
		if (!target) return;
		if (sheet.open) closeSheet();
		if ('query' in target) {
			await goto(resolve(`/audit?${target.query}`));
		} else if ('id' in target) {
			await goto(
				target.page === 'assets'
					? resolve('/assets/[id]', { id: target.id })
					: resolve('/debts/[id]', { id: target.id })
			);
		} else {
			const href = {
				home: '/',
				budget: '/budget',
				assets: '/assets',
				debts: '/debts',
				projection: '/projection',
				audit: '/audit',
				activity: '/activity'
			} as const;
			await goto(resolve(href[target.page]));
		}
		landed = true;
		holdLanded(false);
	}

	/** The toast's Back to the chat: the sheet again, where it was, or the Chat tab under 600 px. */
	function backToChat() {
		landed = false;
		clearTimeout(landedTimer);
		void showChat(false);
	}

	/** New conversation: an empty thread; a reply still being written stops where it is first. */
	async function newConversation() {
		await chat.stop();
		queries.setQueryData<Timeline>(chatKeys.timeline, (t) => freshThread(t ?? emptyTimeline()));
		await tick();
		field?.focus({ preventScroll: true });
	}

	function onPull(dy: number) {
		pulling = true;
		pulled = pullOffset(dy);
	}

	function onLetGo(dy: number, ms: number) {
		pulling = false;
		if (pullCloses(dy, ms)) closeSheet();
		else pulled = 0;
	}

	/** Tab stays inside the sheet while it is open. */
	function trap(event: KeyboardEvent) {
		if (event.key !== 'Tab' || !open || !sheetEl) return;
		const stops = [
			...sheetEl.querySelectorAll<HTMLElement>(
				'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])'
			)
		].filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length > 0);
		const current = stops.indexOf(document.activeElement as HTMLElement);
		const next = trapIndex(stops.length, current, event.shiftKey);
		if (next === -1) return;
		event.preventDefault();
		stops[next]?.focus();
	}

	async function onPalette(action: PaletteAction) {
		if (action.kind === 'go') {
			await goto(resolve(action.href));
		} else if (action.kind === 'ask') {
			await showChat(false);
			await chat.send(action.text);
		} else if (action.kind === 'flow') {
			await showChat(false);
			if (action.flow === 'statement') picker?.click();
			else await chat.send('Log money');
		} else {
			appearance.set(nextAppearance(appearance.value));
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			paletteOpen = !paletteOpen;
		} else if (paletteOpen) {
			// the palette's own keys while it is up
		} else if (isChatShortcut(event, mac)) {
			event.preventDefault();
			if (roomy) toggleSheet(document.activeElement);
			else void showChat(false);
		} else if (event.key === 'Escape' && open) {
			event.preventDefault();
			closeSheet();
		}
	}
</script>

<svelte:window {onkeydown} {ondragenter} {ondragover} {ondragleave} {ondrop} bind:innerWidth bind:innerHeight />

<a
	href="#main"
	class="sr-only z-50 rounded-md bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:min-h-11 focus:px-4 focus:py-3"
>
	Skip to content
</a>

<div class="mp mp-app mp-root">
	<div class="mp-shell shl" class:v-chat={onChat}>
		<aside class="mp-side mp-shell-side side" aria-label="MyPaisa">
			<div class="brand"><Mark size={32} live /><span class="mp-hl">MyPaisa</span></div>
			<nav class="flex flex-col gap-1" aria-label="Pages">
				<button
					type="button"
					class="mp-side-i"
					aria-haspopup="dialog"
					aria-keyshortcuts="Meta+K Control+K"
					onclick={() => (paletteOpen = true)}
				>
					<NavIcon name="search" />Search<span class="kbd" aria-hidden="true">{keyLabel}</span>
				</button>
				<button
					bind:this={chatButton}
					type="button"
					class="mp-side-i"
					class:pr={open}
					data-testid={CHAT_TAB.sideId}
					aria-haspopup="dialog"
					aria-controls="chat-sheet"
					aria-expanded={open}
					aria-keyshortcuts={chatKey ? 'Meta+J' : undefined}
					onclick={(event: MouseEvent) => {
						toggleSheet(event.currentTarget as Element);
					}}
				>
					<NavIcon name="message-circle" />Chat{#if chatKey}<span class="kbd" aria-hidden="true">{chatKey}</span>{/if}
				</button>
				{#each PAGES as p (p.href)}
					<a
						class="mp-side-i"
						class:on={place === p}
						href={resolve(p.href)}
						data-testid={p.sideId}
						aria-current={place === p ? 'page' : undefined}
					>
						<NavIcon name={p.icon} />{p.label}
					</a>
				{/each}
				{#if admin}
					<div class="side-sep" role="presentation"></div>
					<a
						class="mp-side-i"
						class:on={place === ADMIN}
						href={resolve(ADMIN.href)}
						data-testid={ADMIN.sideId}
						aria-current={place === ADMIN ? 'page' : undefined}
					>
						<NavIcon name={ADMIN.icon} />{ADMIN.label}
					</a>
				{/if}
			</nav>
			<div class="side-foot">
				<span class="side-who">
					<span class="mp-sub mp-w6 clip">{who.name}</span>
					{#if who.role}<span class="mp-foot mp-ink2">{who.role}</span>{/if}
				</span>
				<button type="button" class="side-out" onclick={() => (asking = true)}>
					<LogOut class="lc lc-s" aria-hidden="true" />Sign out
				</button>
			</div>
		</aside>

		<main id="main" tabindex="-1" class="mp-shell-main main outline-none" inert={open}>
			<!-- MA-390 (1c, t3): a refetch that failed keeps the last figures, under a calm banner -->
			<RefreshBanner />
			{@render children()}
		</main>

		<!-- The dimmed page: a click closes the sheet. For the pointer only; the keyboard has Esc and Close. -->
		<div
			class="mp-scrim scrim"
			class:open
			class:pulling
			style:--dim={dimDuring(pulled, sheetHeight)}
			title="Click to close the chat"
			aria-hidden="true"
			onclick={closeSheet}
		></div>

		<section
			bind:this={sheetEl}
			bind:clientHeight={sheetHeight}
			id="chat-sheet"
			class="csheet"
			class:open
			class:pulling
			style:--pull="{pulled}px"
			style:--away={roomy ? `${String(frame.away)}px` : undefined}
			style:left={roomy ? `${String(frame.left)}px` : undefined}
			style:top={roomy ? `${String(frame.top)}px` : undefined}
			style:width={roomy ? `${String(frame.width)}px` : undefined}
			style:height={roomy ? `${String(frame.height)}px` : undefined}
			role={roomy ? 'dialog' : 'region'}
			aria-modal={roomy ? true : undefined}
			aria-labelledby={roomy ? 'chat-title' : undefined}
			aria-label={roomy ? undefined : 'Chat'}
			inert={roomy && !sheet.open}
			onkeydown={trap}
		>
			<ChatPanel
				place={roomy ? 'sheet' : 'tab'}
				context={onChat ? undefined : place?.label}
				{admin}
				{askAbout}
				titleId="chat-title"
				bind:field
				bind:picker
				onClose={closeSheet}
				onNew={() => void newConversation()}
				{onPull}
				{onLetGo}
				onGo={(to: string) => void goTo(to)}
				{draft}
				back={backTo}
				onBack={() => {
					// The Chat tab was opened from that page a step ago: going back shows it as it was left.
					history.back();
				}}
			/>
			{#if dragging === 'sheet'}
				<div class="dropz" data-testid={TestIDs.chatFileDrop} aria-hidden="true">
					<FileUp class="lc" /><b>Drop it to send it to MyPaisa</b><span>
						A PDF or an image, one at a time. It is kept in Files before anything reads it, and nothing is saved until
						an admin confirms.
					</span>
				</div>
			{/if}
		</section>

		{#if dragging === 'page'}
			<div class="dropz page" data-testid={TestIDs.chatFilePageDrop} aria-hidden="true">
				<FileUp class="lc" /><b>Drop it to open the chat with it</b><span>
					A PDF or an image, one at a time. The chat opens with it in the message box, ready to send. It is kept in
					Files before anything reads it, and nothing is saved until an admin confirms.
				</span>
			</div>
		{/if}

		{#if landed && !open}
			<!-- MA-80: landed on a page from a card in the chat; over the tab bar under 1024 px, beside the sidebar from it. -->
			<div class="landw" role="status" data-testid={TestIDs.chatToast}>
				<!-- held while the pointer or the focus is on it, so its button never goes from under the member -->
				<div
					class="mp-toast landt"
					role="group"
					aria-label="Opened from the chat"
					onpointerenter={() => {
						holdLanded(true);
					}}
					onpointerleave={() => {
						holdLanded(false);
					}}
					onfocusin={() => {
						holdLanded(true);
					}}
					onfocusout={() => {
						holdLanded(false);
					}}
				>
					<span>Opened from the chat</span>
					<button type="button" class="landb" data-testid={TestIDs.chatToastBack} onclick={backToChat}>
						<ArrowLeft class="lc lc-s" aria-hidden="true" />Back to the chat
					</button>
				</div>
			</div>
		{/if}

		<!-- Under the dim while the sheet is open (600 to 1023 px), so out of reach until it closes. -->
		<nav class="mp-tabbar mp-shell-tabs tabs" aria-label="Sections" inert={open}>
			{#each TABS as t (t.href)}
				{@const on = isCurrentTab(t, path, roomy)}
				{#if t === CHAT_TAB && roomy}
					<!-- From 600 px the Chat tab opens the sheet over the page it is on, as the sidebar's Chat does. -->
					<button
						bind:this={chatTab}
						type="button"
						class="mp-tab"
						class:pr={open}
						data-testid={t.testId}
						aria-haspopup="dialog"
						aria-controls="chat-sheet"
						aria-expanded={open}
						onclick={(event: MouseEvent) => {
							toggleSheet(event.currentTarget as Element);
						}}
					>
						<NavIcon name={t.icon} />{t.label}
					</button>
				{:else}
					<a
						class="mp-tab"
						class:on
						href={resolve(t.href)}
						data-testid={t.testId}
						aria-current={on ? 'page' : undefined}
					>
						<NavIcon name={t.icon} />{t.label}
					</a>
				{/if}
			{/each}
		</nav>
	</div>
</div>

<!-- MA-390 (1c): the route line along the top of the window, and the sign-out question -->
<RouteLine />
{#if asking}
	<SignOutSheet name={who.name} role={who.role} onconfirm={() => void signOut()} onclose={() => (asking = false)} />
{/if}

<Palette
	bind:open={paletteOpen}
	appearance={appearance.value}
	onAction={(action: PaletteAction) => void onPalette(action)}
/>
