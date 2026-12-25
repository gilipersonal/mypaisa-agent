# MA-481: Paying out next, so it feels like money arriving

## The request

Arun, 25 Dec 2026, with a picture of Home's card: "On home page, I need the animation. I mean the UI UX of this particular
section of paying out to be bettered. It doesn't look good with this circle thing. Doesn't give me the vibe. Better it."

## What is wrong with the card today

- The empty circle at the start of each row reads as an unticked box, so money about to arrive looks like a to-do list.
- Every row weighs the same, whether it pays a few pounds or a few thousand.
- Deposits that pay on the same day repeat the day, and deposits at one bank repeat its name.
- Nothing moves until a month is picked, and then only a tick appears.

## The options

Host page: `options.html` in this folder. Every name and figure is made up (`payouts.py`): five deposits
close together, some on the same day and some tiny, and five across a year and a half.

Where Arun looks: a private Claude Artifact, https://claude.ai/artifact/Ji3eurqtB4GfGfapaz2Azh.

| | Option | Best at | Gives up | Card's height on a laptop (442 px today) |
| --- | --- | --- | --- | --- |
| **1a, recommended** | **Calendar leaves.** A tear-off calendar page for each day money arrives. The pages flip to their day as Home opens; a paid page tears off to a tick and its money flies into the total | Reading what, whose, how much and how soon at once, with no tap. A shared day is said once; bigger money is in bigger type | The soonest gets the big page, even when it pays only a few pounds | Shorter than today |
| 1b | **Rising steps.** Money piles up from left to right, a step for each payout, as thick as what it brings. A ball hops up the stairs as the months pass | Seeing how much each payout matters and how the total grows | One payout is named at a time | 442 px |
| 1c | **Ticket stack.** Each payout is a ticket with a coral stub, the soonest on top. A paid one has its stub torn off, is stamped and slides to the bottom of the pile | Feel: the most fun to touch | The big ticket is the soonest, not the largest; long account names are cut short in the pile; on a phone the four behind take two taps to open | 466 px |

**Why 1a.** It answers the request (no circles, and money seen to arrive) while everything stays readable at rest, and it needs the
least new code: no drag, no reordering, no chart.

The same in all three: a payout opens its record, a day takes Home to its month, Reduce Motion lands everything at once, and Hide
amounts hides every amount while the card keeps its shape.

## What the build would touch

- `web/src/lib/components/home/month/PayoutsCard.svelte`, the payouts part of `home-cards.css`, and tests. 1c adds a pile and drag
  helper; 1b adds its steps.
- The api sends each payout's month but not how soon it is, so `GET /v1/home` gains a real date (or the days to go) for every option,
  and the name in its parts (kind, place, last digits). 1a and 1b also need each payout's share of the total, worked out in the api.
- A viewer's masked copy gets no shares: one type size and no strip in 1a, equal steps in 1b, one figure size in 1c.
- The iPhone boards are drawn for the record; the iOS app is built only when Arun says.

## The pick

**1a, Calendar leaves.** Arun, 25 Dec 2026: "1a: Calendar leaves". Built in the browser on the same branch; the iPhone's
boards wait until he says.
