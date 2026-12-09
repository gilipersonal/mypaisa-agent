<script lang="ts">
	// One message, as the chat boards draw it: the member's on the right (with a file, and Waiting or Sent while it was
	// offline), the agent's on the left with the mark: its words (a caret while they stream), Reading it… while a file is
	// read, the one question's chips, and its cards. A card this door does not know shows its plain line.
	import CheckCheck from '@lucide/svelte/icons/check-check';
	import Clock from '@lucide/svelte/icons/clock';
	import FileText from '@lucide/svelte/icons/file-text';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import { isHelpCard, isNoticeCard } from '#lib/cards/basics.ts';
	import { isCheckInCard } from '#lib/cards/checkin.ts';
	import { isDraftCard } from '#lib/cards/draft.ts';
	import { isKindCard } from '#lib/cards/kind-approval.ts';
	import { isQuestionCard } from '#lib/cards/flow.ts';
	import { isAddressCard, isConfirmCard, isFigureCard } from '#lib/cards/kinds.ts';
	import { isChangesCard } from '#lib/cards/changes.ts';
	import { isPlanCard } from '#lib/cards/plan.ts';
	import { isPortfolioCard } from '#lib/cards/portfolio.ts';
	import { canRender } from '#lib/cards/types.ts';
	import { isWaysCard } from '#lib/cards/ways.ts';
	import type { ChatMessage } from '#lib/chat/timeline.ts';
	import type { CardAction } from '#lib/chat/transport.ts';
	import Mark from '#lib/components/brand/Mark.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskAmounts } from '#lib/privacy/mask.ts';
	import AddressCard from './AddressCard.svelte';
	import ChangesCard from './ChangesCard.svelte';
	import CheckInCard from './CheckInCard.svelte';
	import ConfirmCard from './ConfirmCard.svelte';
	import DraftCard from './DraftCard.svelte';
	import FigureCard from './FigureCard.svelte';
	import HelpCard from './HelpCard.svelte';
	import NoticeCard from './NoticeCard.svelte';
	import KindApprovalCard from './KindApprovalCard.svelte';
	import PlanCard from './PlanCard.svelte';
	import PortfolioCard from './PortfolioCard.svelte';
	import QuestionCard from './QuestionCard.svelte';
	import WaysCard from './WaysCard.svelte';

	let {
		message,
		onChoose,
		onTap
	}: {
		message: ChatMessage;
		onChoose: (chipId: string) => void;
		onTap: (cardId: string, action: CardAction) => void;
	} = $props();
	// Privacy mode hides the amounts in the conversation too (board Browser · Dashboard, privacy on).
	const privacy = usePrivacy();
	const text = $derived(maskAmounts(message.text, privacy.on));
	/** MA-35 (b1): the opening words drawn in bold, and the rest after them. */
	const lead = $derived(message.lead && message.text.startsWith(message.lead) ? message.lead : undefined);
	const rest = $derived(lead ? maskAmounts(message.text.slice(lead.length), privacy.on) : text);
</script>

{#if message.role === 'member'}
	{#if message.file}
		<div class="me mf">
			<div class="file">
				<span class="ftile"><FileText class="lc" aria-hidden="true" /></span>
				<span class="flex min-w-0 flex-1 flex-col">
					<span class="fname">{message.file.name}</span>
					<span class="fmeta">{message.file.meta}</span>
				</span>
			</div>
			{#if message.text}<span class="mft">{text}</span>{/if}
		</div>
	{:else}
		<div class="me">{text}</div>
	{/if}
	{#if message.delivery === 'waiting'}
		<div class="mest"><Clock class="lc" aria-hidden="true" />Waiting · sends when you're back online</div>
	{:else if message.sentLate}
		<div class="mest"><CheckCheck class="lc" aria-hidden="true" />{message.sentLate}</div>
	{:else if message.meta}
		<!-- MA-39, MA-80: the door or the page it was sent from -->
		<div class="mest">
			{#if message.metaIcon === 'phone'}<Smartphone class="lc" aria-hidden="true" />{/if}{message.meta}
		</div>
	{/if}
{:else if message.phase === 'done' && !message.text && !message.chips && (message.cards?.length ?? 0) === 0}
	<!-- MA-39: a turn whose question moved under a typed answer has nothing left to show -->
{:else}
	<div class="ai">
		<Mark class="aim" size={26} />
		<div class="aib">
			{#if message.phase === 'reading'}
				<div class="reading">
					<span class="typing" aria-hidden="true"><i></i><i></i><i></i></span><span>{text}</span>
				</div>
			{:else if message.text}
				<div class="ait">
					{#if lead}<b>{lead}</b>{/if}{rest}{#if message.phase === 'streaming'}<span class="caret" aria-hidden="true"
						></span>{/if}
				</div>
			{/if}
			{#if message.chips}
				<div class="chips" role="group" aria-label="Answers">
					{#each message.chips as chip (chip.id)}
						{@const chosen = message.chosen === chip.id}
						<button
							type="button"
							class="chipb"
							class:sel={chosen}
							aria-pressed={chosen}
							aria-disabled={message.chosen !== undefined}
							onclick={() => {
								if (message.chosen === undefined) onChoose(chip.id);
							}}
						>
							{chip.label}
						</button>
					{/each}
				</div>
			{/if}
			{#each message.cards ?? [] as card (card.id)}
				{#if canRender(card) && isConfirmCard(card)}
					<ConfirmCard
						{card}
						privacy={privacy.on}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isFigureCard(card)}
					<FigureCard
						{card}
						privacy={privacy.on}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isAddressCard(card, import.meta.env.DEV)}
					<AddressCard {card} />
				{:else if canRender(card) && isPlanCard(card)}
					<PlanCard
						{card}
						privacy={privacy.on}
						{onChoose}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isWaysCard(card)}
					<WaysCard
						{card}
						privacy={privacy.on}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isDraftCard(card)}
					<DraftCard
						{card}
						privacy={privacy.on}
						{onChoose}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isKindCard(card)}
					<KindApprovalCard
						{card}
						privacy={privacy.on}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isQuestionCard(card)}
					<QuestionCard
						{card}
						privacy={privacy.on}
						waiting={message.waiting?.[card.id]}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isCheckInCard(card)}
					<CheckInCard
						{card}
						privacy={privacy.on}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isHelpCard(card)}
					<!-- MA-35: Help; a row runs its command as if typed (`chat.run:`), or the door's own -->
					<HelpCard
						{card}
						onRun={(run: string) => {
							onTap(card.id, `chat.run:${run}`);
						}}
					/>
				{:else if canRender(card) && isNoticeCard(card)}
					<NoticeCard
						{card}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isPortfolioCard(card)}
					<!-- MA-36: the holdings, read through the wealth source in the head's view and currency -->
					<PortfolioCard
						privacy={privacy.on}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else if canRender(card) && isChangesCard(card)}
					<!-- MA-40: the week's changes, read through the audit source as the member may see them -->
					<ChangesCard
						{card}
						onTap={(action: CardAction) => {
							onTap(card.id, action);
						}}
					/>
				{:else}
					<div class="ait">{maskAmounts(card.fallback, privacy.on)}</div>
				{/if}
			{/each}
			{#if message.phase === 'streaming'}
				<span class="aimeta">Writing · the figures follow from the engine</span>
			{:else if message.meta}
				<span class="aimeta">{message.meta}</span>
			{/if}
		</div>
	</div>
{/if}
