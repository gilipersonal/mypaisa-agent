# MA-32: members and invites on the web, the owner's people and every member's You

An options round. Tue 1 Dec 2026.

## The request, in Arun's words

The story, MA-32: "The first person to sign in owns the household and invites and removes members with one-time
links", drawn with MA-77 ("A member adds a second sign-in, Apple or Google, or a passkey, to their identity from You"),
MA-172 (signing out and leaving the household, from You) and MA-288 (what MyPaisa remembers about a member, in You)
where they meet it.

Arun, 1 Dec 2026:

> complete the UI implementation end to end with stub data. Leave the iOS for now

and "Browser only". His rule of 25 Nov 2026: an options round and his pick before any build. So these are the web
app's boards, at 1440 and 390, light and dark; the iPhone and iPad boards in `ios-v1/` follow the pick and are not
touched here.

## Where it lives

- The boards, one file per option, in this folder: `1a · Members and devices, in the Admin center.dc.html`,
  `1b · Your household, in You.dc.html`, `1c · Made in the chat.dc.html`. Each opens with the request and the three
  options side by side, then its sections; `?embed=s<n>` shows one section.
- The round's page: `options.html`, published as a private Claude Artifact with root `docs/design`:
  https://claude.ai/artifact/LavYFM65ohRUigs5epK1Bu (published Tue 1 Dec 2026).
- `current/`: the planned boards this round starts from, as they are drawn today. The web app has no You page and
  no Admin center page yet (both open the shell's "not here yet"), so these are the current look:
  - `admin-people-1440-dark.png`, `admin-people-390-dark.png`: Web v4 · Admin center, People (a spec sheet);
  - `you-1440.png`, `you-390.png`: Web v4 · Chat and guided flows, You (a spec sheet);
  - `iphone-cancel-invite-dark.png`: iPhone · Cancel invite confirm, the card's words;
  - `join-1440-light.png`: the join page a link opens, built (MA-185 1b), which every option agrees with.
- `tokens.css` here is the snapshot of `docs/design/ds-v1/tokens.css` on the day; the round changes no token. The
  only colours that are not DS tokens are Apple's and Google's own button colours, the built sign-in page's
  (`web/src/lib/styles/auth.css`).
- The boards were written from a generator kept outside the repo, as MA-355's were; the boards are flat files and are
  the record.

## The options

Recommended first.

| | What it is | Best at | Trade-off |
| --- | --- | --- | --- |
| **1a · Members and devices, in the Admin center** | The owner's list is a page of the Admin center: the members, the invites waiting and the security log. Invite someone, Cancel invite and a member's Remove each open a dialog over the page (a sheet under 600 px): the card, Confirm, the second check, the result, its log row. You is the same page for every member. | It is what ARCHITECTURE §4.5, Prototype v5's Members and devices and the iOS Admin · People boards already say, and what the built join page tells someone ("he makes it in the Admin center"), so the pick changes no record. Every owner security action (MA-102's sign out and pause, MA-32's remove) sits in one menu per member. | Phase 1 ships the Admin center's first page ahead of MA-184 (phase 8). The dialog covers the list while it runs. |
| 1b · Your household, in You | The owner's You opens with "Your household" (members, invites waiting, Invite someone) above his own sign-ins. Every action opens in place, in its own row, the second check included; nothing covers the page. A member's You has no household part. | One page for the owner; the list never leaves the screen and the new invite lands where it lives. Needs no Admin center page in phase 1. | Changes §4.5's "in the Admin center", the join page's words, the iOS boards, and where MA-102's actions live. No security log beside the list (it is in Audit). On a phone a panel can sit below a long list. |
| 1c · Made in the chat | Members and devices is a list with nothing to fill in. Invite someone, Cancel and Remove open the chat with a card: Confirm, the second check inside the card, then the card becomes the link or the result. Leave the household on You opens the chat too. | Everything new is made in the chat, as rule 4 says for records; the same card at both doors; the conversation keeps what the owner did; `/invite` already exists in §4.5. | The list is dimmed behind the chat sheet; a link is copied out of a conversation; the check inside a chat card is a new pattern; §4.5's Invite button becomes "opens the chat". |

**Recommended: 1a.** It is the only option that changes no record: §4.5, Prototype v5 (which Arun walked), the iOS
boards and the built join page all put inviting and removing in the Admin center's Members and devices. It keeps every
action that decides who can get in on one page with its log, and You stays one simple page for every member. The cost,
shipping one Admin center page early, is small: the sidebar's Admin center link is already built.

### The undrawn items, and where each option draws them

MA-32's `undrawn` list: "the web's cancel-an-invite card and the first-run setup row, which left Web v4 · Login, invite
and responsive when MA-185 redrew its section 1 as 1b (25 Nov 2026)".

| Undrawn item | 1a | 1b | 1c |
| --- | --- | --- | --- |
| The web's cancel-an-invite card | Section 3: a dialog (a sheet at 390), Cancel the invite in crimson and Keep it, the second check, the row gone, a toast and the log row | Section 3: a panel under the invite row, then the check in the same panel, then a toast | Section 3: a chat card, done state (checked with Apple, written to the audit log) |
| The first-run setup row | Section 5: Members and devices with only the owner and one row, "Invite the people you share money with", at 1440 and 390 | Section 4: the owner's You, "Your household · just you, so far", the row as a panel, at 1440 and 390 | Section 4: the chat's first words to the owner, Invite someone as the first suggestion; the list shows the same row |

Every option also draws: inviting (who it's for, the second check, the link with Copy and Share, what the invitee
sees), removing a member (the card, Confirm, the check), the page's loading, error and long-name states, 320 px, and
You for every member: ways to sign in with adding Apple (MA-77, no second check), adding a passkey, where you are signed
in with Sign out and Sign out everywhere (MA-172), what MyPaisa remembers with its empty state (MA-288's place only),
and leaving the household with its check (Google again for a member with Google only).

### The figures

Names, devices and times are `docs/design/figures/talk-v5.json`'s: Arun owns the Dutta household since his first
sign-in (Fri 4 Sep 19:29), Asha joined from his invite (Sun 6 Sep 10:12), Arun linked Google (Mon 12 Oct), his
devices and browsers, the 10:07 pause and restore and Asha's 10:14 sign-in on Mon 26 Oct, and the remembered notes.
The round adds, after the set's last event: Meera Rao, the viewer (the stub's `viewer_guest`), invited Sat 17 Oct
18:30 and joined 18:40 with Google on Chrome on an Android phone; a member invite at 10:20 on Mon 26 Oct, cancelled at
10:24; Meera removed at 10:31. The link `dashboard.mypaisapp.com/join/k2v9Qh7RmT4x` is illustrative. No page here
shows an amount.

## How it relates to the Admin center's People (MA-184)

MA-184's lane is designing the Admin center in parallel. In **1a** and **1c**, Members and devices is a page of the
Admin center (`/admin/people` on the boards), reached from its first row, as Prototype v5 has it; MA-184's People
section is this page, so whichever drawing Arun picks for the members list, the other lane's People follows it, and
the Admin center's home lists it. In **1b** the Admin center has no People page: MA-184's People section moves to the
owner's You, and its sign out and pause (MA-102) with it.

## To draw after the pick

- An invite in the owner's list once it is used (the row becomes the member), once it expires (Make a new one), and
  the join page for a cancelled link (MA-185's page has used and expired only).
- The second check refused: Apple's or Google's window cancelled, a sign-in over five minutes old, the wrong account.
- Adding a sign-in already linked to someone else, refused, on the web; removing your last way in, refused (drawn as a
  note only).
- Removing a member who owns records (Asha): one line changes, her records stay with the household.
- The new-device message after a sign-in added on a device not used before (§4.5).
- A passkey this browser does not hold; a session that ends while the dialog is open.
- 1920 wide: the page is capped at 1180 and centred past 1360, so it is the 1440 layout with wider margins; not drawn.
- Reduce Motion (dialogs and sheets fade in place), keyboard focus inside the dialog and Esc, for the build's QA.
- MA-288's own page (correct or forget a note, forget all) is its own round; only its place in You is drawn.
- The iPhone and iPad boards in `ios-v1/`, after the pick.

## His to settle with the pick

1. **Who invites and removes.** ARCHITECTURE §4.5's role table says the owner alone invites and removes members; the
   brief for this round said admins. Drawn as the owner alone: another admin sees no Members and devices.
2. **The link shown once.** Drawn as shown only when it is made, so the server keeps no copy it could show again; to
   send it again, cancel and make a new one. The other way: Copy link again while it waits.
3. **The four header pills** (MA-358, "every page's head") sit on Members and devices and You, where nothing has an
   amount. Drawn there, as the rule says; or leave them off pages with no amounts.
4. **The owner cannot leave.** Drawn as one line on his You: "As the owner you can't leave the household."
5. **`/invite` in the chat** (§4.5): in 1a it opens the same dialog over the page; in 1c it is the card itself.
6. **The viewer's name.** Meera is named for this round only; the figure set holds Arun and Asha.

## Found along the way

- The join page (MA-185, built) has a member's words only ("As a member you see the household's whole wealth...");
  an invite for a viewer needs a viewer's line, and a cancelled link needs its own state. Both are MA-185's page.
- The iOS cancel-invite board names the invite by an email address and an audit row number (#1845); an invite
  carries no address (§4.5: bound to the household and a role) and the audit rows in the
  figure set carry no numbers. The web boards here name an invite by its role and when it was made. The iOS board
  follows the pick.
- The iOS sign-in boards and the old web sheet show what look like real personal addresses; the boards here use
  talk-v5's masked ones (`ar•••@icloud.com`).
- The sheet's old "first-run setup" row was the joiner's setup (currency, quiet hours, app lock: MA-35's three
  setup questions in the chat). This round draws the owner's, for a household with no members yet, as the brief
  asked; the joiner's stays MA-35's.

## Not checked

Motion at full frame rate (the screenshots are taken with `?static=1`); contrast and 25% brightness (QA on the built
code, MA-304); WebKit; the iPhone and iPad frames.

## The pick

Pick: **1a, members and devices, in the Admin center (the owner alone invites and removes, as drawn)**. Arun, Tue 1 Dec 2026, asked to take the recommended options, all recommended: "All recommended, ship". The questions this round left open keep the answers it drew, unless Arun says otherwise.

## Carried into app-v1

Tue 1 Dec 2026. The pick, 1a, is the web spec for members, invites and You in
`docs/design/app-v1/Web v4 · Members and invites 1a.dc.html`: the round's 1a frames retitled `Browser · …`, under the
Admin center's head and page row as `Web v4 · Admin center 1a` (MA-184) draws them (Admin center, Prod, the day, owner
only; Appearance and Hide amounts; then People, Spend and Alerts; Members and devices is the People page), with the
states this round left to draw. It loads `support.js`, `tokens.css`, `motion.css` and `motion.js` from its own folder. Browser only (Arun, 1 Dec 2026).
`Web v4 · Login, invite and responsive` is unchanged.

The questions the round left open keep the answers it drew. Three things follow `Web v4 · Admin center 1a`, which owns
the Admin center and the second check (MA-184, MA-76):

- the Admin center's head carries its two controls, Appearance and Hide amounts, not the four pills; You keeps the
  four (MA-358);
- the second check is the change's own Confirm, inside one dialog: what the change does, then "Confirm it's you" with
  Continue with Apple and Continue with Google (a passkey first, once the member has one; Google alone for a member who
  signs in only with Google), and Cancel at its foot. The round's separate "Check it's you" step is gone; inviting,
  cancelling, removing and leaving are each one dialog, and the link follows in it once the check passes. The cancel
  dialog's foot says Keep it, so "Cancel" is not said twice;
- a member's menu opens with Devices and sign-ins… (MA-102), then Sign out everywhere, Pause and Remove from the
  household….

Alerts shows no count on any frame: the one job waiting was replayed at 10:12 on Mon 26 Oct (talk-v5.json), and
nothing had failed on Sat 17 Oct or Fri 4 Sep.

The boards, by section (a `states` title is a strip of states beside the frames):

1. The owner's page
   - Browser · Admin · Members and devices · Light
   - Browser · Admin · Members and devices, a member’s actions · Dark
   - Browser · Admin · Members and devices, phone · Light
   - Browser · Admin · Members and devices, the invites and the log, phone · Dark
   - Browser · Admin · Members and devices, 320 · Light
   - Browser · Admin · Members and devices, 1920 · Dark
2. Invite someone
   - Browser · Invite someone · Light
   - Browser · Invite someone, waiting for Apple’s window · Dark
   - Browser · Invite someone, the link · Light
   - Browser · Invite someone, phone · Light
   - Browser · Invite someone, the link, phone · Dark
   - Browser · Invite someone, the link, 320 · Light
   - Browser · Invite someone, states · Light
3. An invite waiting, used or expired (new)
   - Browser · Admin · Members and devices, the invite waiting · Light
   - Browser · Admin · Members and devices, the invite used · Dark
   - Browser · Admin · Members and devices, the invite used, phone · Light
   - Browser · Admin · An invite expired, states · Light
4. Cancel an invite
   - Browser · Cancel an invite · Dark
   - Browser · Cancel an invite, the check with a passkey · Light
   - Browser · Cancel an invite, keyboard focus · Light (new)
   - Browser · Cancel an invite, phone · Light
   - Browser · Admin · Invite cancelled, phone · Dark
5. The second check refused (new)
   - Browser · Second check refused, Apple’s window closed · Light
   - Browser · Second check refused, over five minutes old · Dark
   - Browser · Second check refused, the wrong account, phone · Light
   - Browser · Second check refused, states · Dark
6. Remove a member
   - Browser · Remove a member · Light
   - Browser · Remove a member, phone · Dark
   - Browser · Admin · Member removed, phone · Light
   - Browser · Remove a member who owns records, states · Light (new)
7. First run, and the page's states
   - Browser · First run, just the owner · Light
   - Browser · First run, just the owner, phone · Dark
   - Browser · Admin · Members and devices, states · Dark
8. The join page (new; MA-185's built page)
   - Browser · Join, a viewer’s invite · Light
   - Browser · Join, a viewer’s invite, phone · Dark
   - Browser · Join, a cancelled link · Dark
   - Browser · Join, a cancelled link, phone · Light
9. You
   - Browser · You · Light
   - Browser · You, adding a passkey · Dark
   - Browser · You, a viewer, phone · Light
   - Browser · You, a viewer, 320 · Dark (new)
   - Browser · You, Apple added, phone · Dark
   - Browser · You, leaving the household, phone · Light
   - Browser · You, states · Light (adds: an account already linked to someone else, and removing your last way in, refused)
   - Browser · You, a new sign-in, states · Dark (new)

What "to draw after the pick" listed, and where it went:

- An invite used, expired and cancelled: section 3, and section 8 for the cancelled link's join page. The expired
  invite is drawn on its card alone: in the figures the Mon 26 Oct invite is cancelled at 10:24 and never expires.
- The second check refused (a window closed, over five minutes old, the wrong account): section 5, with a passkey this
  browser does not hold and a session that ends while the dialog is open.
- Adding a sign-in already linked to someone else, and removing your last way in, refused: section 9's states.
- Removing a member who owns records (Asha): section 6's states, as the dialog alone (she is not removed in the figures).
- The new-device message (§4.5): section 9's states, as a what-if after Apple added.
- 1920 wide: section 1. Keyboard focus inside the dialog and Esc: section 4. Reduce Motion: a note in section 4 (a
  board shows no motion).
- Not drawn: MA-288's own page (its own round) and the iPhone and iPad boards in `ios-v1/` (Arun, 1 Dec 2026:
  "Browser only").

The join page's two states need the built page to know an invite's role and a `cancelled` kind with its time
(`web/src/lib/auth/invite.ts`, `JoinPage.svelte`, `Door.svelte`): MA-185's page, for the build to place.
