<script lang="ts">
	// One message, as the chat boards draw it: the member's on the right (with a file, and Waiting or Sent while it was
	// offline), the agent's on the left with the mark: its words (a caret while they stream), Reading it… while a file is
	// read, the one question's chips, and its cards. A card this door does not know shows its plain line. MA-37: a file
	// shows its upload, where it is kept, and, when it was not sent, why, with Try again; a password sent shows only
	// that it was sent and not kept.
	import Check from '@lucide/svelte/icons/check';
	import CheckCheck from '@lucide/svelte/icons/check-check';
	import Clock from '@lucide/svelte/icons/clock';
	import CloudOff from '@lucide/svelte/icons/cloud-off';
	import Copy from '@lucide/svelte/icons/copy';
	import FileText from '@lucide/svelte/icons/file-text';
	import FileX from '@lucide/svelte/icons/file-x';
	import Folder from '@lucide/svelte/icons/folder';
	import ImageIcon from '@lucide/svelte/icons/image';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Lock from '@lucide/svelte/icons/lock';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import Shield from '@lucide/svelte/icons/shield';
	import Smartphone from '@lucide/svelte/icons/smartphone';
	import { isHelpCard, isNoticeCard } from '#lib/cards/basics.ts';
	import { isCheckInCard } from '#lib/cards/checkin.ts';
	import { isDraftCard } from '#lib/cards/draft.ts';
	import { isKindCard } from '#lib/cards/kind-approval.ts';
	import { isDeleteCard } from '#lib/cards/delete.ts';
	import { isQuestionCard } from '#lib/cards/flow.ts';
	import { isAddressCard, isConfirmCard, isFigureCard } from '#lib/cards/kinds.ts';
	import { isChangesCard } from '#lib/cards/changes.ts';
	import { isPlanCard } from '#lib/cards/plan.ts';
	import { isPortfolioCard } from '#lib/cards/portfolio.ts';
	import { canRender } from '#lib/cards/types.ts';
	import { isWaysCard } from '#lib/cards/ways.ts';
	import { timeOf } from '#lib/chat/days.ts';
	import { NOT_SENT_OFFLINE, NOT_SENT_STOPPED } from '#lib/chat/file-chat.ts';
	import { isPicture } from '#lib/chat/files.ts';
	import type { ChatMessage, MetaIcon } from '#lib/chat/timeline.ts';
	import { TestIDs } from '#lib/test-ids.ts';
	import '#lib/styles/files.css';
	import type { CardAction } from '#lib/chat/transport.ts';
	import Mark from '#lib/components/brand/Mark.svelte';
	import { usePrivacy } from '#lib/components/shell/privacy.svelte.ts';
	import { maskSaid } from '#lib/privacy/mask.ts';
	import AddressCard from './AddressCard.svelte';
	import Said from './Said.svelte';
	import ChangesCard from './ChangesCard.svelte';
	import CheckInCard from './CheckInCard.svelte';
	import ConfirmCard from './ConfirmCard.svelte';
	import DeleteCard from './DeleteCard.svelte';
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
		onTap,
		onRetry
	}: {
		message: ChatMessage;
		onChoose: (chipId: string) => void;
		onTap: (cardId: string, action: CardAction) => void;
		/** MA-37: Try again under a file not sent: the same file. */
		onRetry?: ((messageId: string) => void) | undefined;
	} = $props();
	// Privacy mode hides the amounts in the conversation too (board Browser · Dashboard, privacy on), a bare one in a
	// money context with them (MA-372, h1 board 3: "I put •••• into Balanced").
	const privacy = usePrivacy();
	const text = $derived(maskSaid(message.text, privacy.on));
	/** MA-35 (b1): the opening words drawn in bold, and the rest after them. */
	const lead = $derived(message.lead && message.text.startsWith(message.lead) ? message.lead : undefined);
	const rest = $derived(lead ? maskSaid(message.text.slice(lead.length), privacy.on) : text);
</script>

{#snippet icon(name: MetaIcon | undefined)}
	{#if name === 'phone'}<Smartphone class="lc" aria-hidden="true" />
	{:else if name === 'check'}<Check class="lc" aria-hidden="true" />
	{:else if name === 'copy'}<Copy class="lc" aria-hidden="true" />
	{:else if name === 'folder'}<Folder class="lc" aria-hidden="true" />
	{:else if name === 'lock'}<Lock class="lc" aria-hidden="true" />
	{:else if name === 'file-x'}<FileX class="lc" aria-hidden="true" />
	{:else if name === 'shield'}<Shield class="lc" aria-hidden="true" />{/if}
{/snippet}

{#if message.role === 'member'}
	{#if message.secretSent}
		<!-- MA-37: the password itself is never drawn, kept or logged -->
		<div class="me pwm"><KeyRound class="lc" aria-hidden="true" />Password sent · not kept</div>
		<div class="me-time">{timeOf(new Date(message.at))}</div>
	{:else if message.file}
		<div class="me mf" data-testid={TestIDs.chatFile}>
			<div class="file">
				<span class="ftile">
					{#if isPicture(message.file)}<ImageIcon class="lc" aria-hidden="true" />{:else}<FileText
							class="lc"
							aria-hidden="true"
						/>{/if}
				</span>
				<span class="flex min-w-0 flex-1 flex-col">
					<span class="fname">{message.file.name}</span>
					<span class="fmeta">{message.file.meta}</span>
				</span>
			</div>
			{#if message.delivery === 'sending'}
				<!-- MA-37 (cs): the upload; the preview's bar runs until the file is kept -->
				<span class="fprog" role="progressbar" aria-label="Sending {message.file.name}"><span></span></span>
			{/if}
			{#if message.text}<span class="mft">
					<Said text={message.text} privacy={privacy.on} spans={message.amounts} />
				</span>{/if}
		</div>
	{:else}
		<!-- MA-372 (R1-f2, R1-f6): the amounts the chat read in it, and the bare ones in a money context, are hidden -->
		<div class="me"><Said text={message.text} privacy={privacy.on} spans={message.amounts} /></div>
	{/if}
	{#if message.delivery === 'failed'}
		<!-- MA-37 (cs, cdraw): nothing was kept or read; it never tries again by itself -->
		<div class="mest">
			<span class="c-alert" role="alert">
				<CloudOff class="lc" aria-hidden="true" />{message.failure === 'offline' ? NOT_SENT_OFFLINE : NOT_SENT_STOPPED}
			</span>
		</div>
		<div class="ai">
			<Mark class="aim" size={26} />
			<div class="aib">
				<div class="chips" role="group" aria-label="Answers">
					<button
						type="button"
						class="chipb"
						data-testid={TestIDs.chatFileRetry}
						onclick={() => {
							onRetry?.(message.id);
						}}
					>
						<RefreshCw class="lc" aria-hidden="true" />Try again
					</button>
				</div>
			</div>
		</div>
	{:else if message.delivery === 'sending' && message.file}
		<div class="mest"><Clock class="lc" aria-hidden="true" />Sending</div>
	{:else if message.delivery === 'waiting'}
		<div class="mest"><Clock class="lc" aria-hidden="true" />Waiting · sends when you're back online</div>
	{:else if message.sentLate}
		<div class="mest"><CheckCheck class="lc" aria-hidden="true" />{message.sentLate}</div>
	{:else if message.meta}
		<!-- MA-39, MA-80: the door or the page it was sent from; MA-37: where its file is kept -->
		<div class="mest">{@render icon(message.metaIcon)}{message.meta}</div>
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
			{#if message.meta && message.metaIcon}
				<!-- MA-37 (cs): where the file stands, before its chips, as the boards draw it -->
				<span class="aimeta has-i">{@render icon(message.metaIcon)}{message.meta}</span>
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
				{:else if canRender(card) && isDeleteCard(card)}
					<DeleteCard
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
					<div class="ait">{maskSaid(card.fallback, privacy.on)}</div>
				{/if}
			{/each}
			{#if message.phase === 'streaming'}
				<span class="aimeta">Writing · the figures follow from the engine</span>
			{:else if message.meta && !message.metaIcon}
				<span class="aimeta">{message.meta}</span>
			{/if}
		</div>
	</div>
{/if}
