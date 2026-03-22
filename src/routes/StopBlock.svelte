<script lang="ts">
	import { resolve } from '$app/paths';
	import { mapRouteIdsToRoutes } from '$lib/routes-helper';
	import type { StopGroup } from '$lib/StopGroup';
	import type { Route } from '$lib/Route';
	import StopFavoriteButton from '$lib/components/StopFavoriteButton.svelte';

	interface Props {
		stop: StopGroup;
		routes: Route[];
	}

	let { stop, routes }: Props = $props();
</script>

<a href={resolve('/[stop]', { stop: stop.slugs[0] })}
	 class="w-full h-full bg-neutral-800 rounded-lg px-4 pt-3 pb-4 no-underline"
>
	<div class="flex gap-2 justify-between items-start">
		<div class="flex flex-col gap-1">
			<span class="leading-snug">{stop.name}</span>
			<span class="text-sm no-underline text-neutral-500">
				/{stop.slugs[0]}
			</span>
		</div>

		<StopFavoriteButton stopCode={stop.code} className="pl-2 shrink-0" />
	</div>
	<div class="mt-4 flex flex-wrap gap-2">
		{#each mapRouteIdsToRoutes(stop.routeIds, routes) as route (route.id)}
			<div
				class="h-7 min-w-8 px-1.5 shrink-0 inline-flex items-center justify-center whitespace-nowrap rounded-sm text-sm font-semibold leading-none select-none"
				style="background-color: {route.color}"
			>
				{route.name}
			</div>
		{/each}
	</div>
</a>
