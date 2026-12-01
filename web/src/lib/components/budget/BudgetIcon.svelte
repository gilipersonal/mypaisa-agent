<script lang="ts">
	// The Budget page's Lucide icons by name (MA-263), so a line stays plain data in the view model. The names are the
	// board's icons as docs/design/ds-v1/lucide.js maps them.
	import type { Component } from 'svelte';
	import Building2 from '@lucide/svelte/icons/building-2';
	import Car from '@lucide/svelte/icons/car';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import HandHeart from '@lucide/svelte/icons/hand-heart';
	import Heart from '@lucide/svelte/icons/heart';
	import PiggyBank from '@lucide/svelte/icons/piggy-bank';
	import Plane from '@lucide/svelte/icons/plane';
	import Receipt from '@lucide/svelte/icons/receipt';
	import Shield from '@lucide/svelte/icons/shield';
	import ShoppingBag from '@lucide/svelte/icons/shopping-bag';
	import ShoppingCart from '@lucide/svelte/icons/shopping-cart';
	import Sigma from '@lucide/svelte/icons/sigma';
	import Tv from '@lucide/svelte/icons/tv';
	import User from '@lucide/svelte/icons/user';
	import Users from '@lucide/svelte/icons/users';
	import Utensils from '@lucide/svelte/icons/utensils';

	let { name }: { name: string } = $props();
	const ICONS: Record<string, Component<{ class?: string; 'aria-hidden'?: 'true' }>> = {
		building: Building2,
		car: Car,
		ellipsis: Ellipsis,
		'hand-heart': HandHeart,
		heart: Heart,
		'piggy-bank': PiggyBank,
		plane: Plane,
		receipt: Receipt,
		shield: Shield,
		'shopping-bag': ShoppingBag,
		'shopping-cart': ShoppingCart,
		sigma: Sigma,
		tv: Tv,
		user: User,
		users: Users,
		utensils: Utensils
	};
	const Icon = $derived(ICONS[name] ?? Ellipsis);
</script>

<Icon class="lc lc-s" aria-hidden="true" />
