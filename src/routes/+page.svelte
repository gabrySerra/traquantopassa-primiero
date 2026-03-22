<script lang="ts">
	import { resolve } from '$app/paths';
	import { slide } from 'svelte/transition';
	import StopBlock from './StopBlock.svelte';
	import type { StopGroup } from '$lib/StopGroup';

	import { onMount } from 'svelte';
	import {
		computeStopsDistances,
		getCurrentPosition,
		handleGeolocationError,
		isGeolocationGranted
	} from '$lib/location-helpers';

	let { data } = $props();

	let searchTerm = $state('');
	let selectedRouteId = $state('');
	let selectedTown = $state('');

	let showGeolocationButton = $state(false);
	let loadingGeolocationData = $state(false);
	let distances: Map<string, number> = $state(new Map());

	function normalizeText(value: string): string {
		return value
			.toLowerCase()
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.trim();
	}

	const sortedStops = $derived.by(() => {
		return [...data.stops].sort(
			(a, b) => (distances.get(a.code) ?? Infinity) - (distances.get(b.code) ?? Infinity)
		);
	});

	const filteredStops = $derived.by(() => {
		const normalizedTerm = normalizeText(searchTerm);
		const routeId = selectedRouteId ? Number(selectedRouteId) : null;

		return sortedStops.filter((stop: StopGroup) => {
			if (selectedTown && stop.town !== selectedTown) {
				return false;
			}

			if (routeId !== null && !stop.routeIds.includes(routeId)) {
				return false;
			}

			if (!normalizedTerm) {
				return true;
			}

			const byName = normalizeText(stop.name).includes(normalizedTerm);
			const byTown = normalizeText(stop.town || '').includes(normalizedTerm);
			const bySlug = stop.slugs.some(slug => normalizeText(slug).includes(normalizedTerm));

			return byName || byTown || bySlug;
		});
	});

	onMount(async () => {
		distances = computeStopsDistances(data.stops);

		if (await isGeolocationGranted()) {
			await updatePosition();
		} else {
			showGeolocationButton = true;
		}
	});

	async function updatePosition() {
		showGeolocationButton = false;
		loadingGeolocationData = true;

		let position;
		try {
			position = await getCurrentPosition();
		} catch (err) {
			handleGeolocationError(err);
			showGeolocationButton = true;
			return;
		} finally {
			loadingGeolocationData = false;
		}

		distances = computeStopsDistances(data.stops, position.coords);
	}

	export const snapshot = {
		capture: () => ({
			searchTerm, selectedRouteId, selectedTown
		}),
		restore: (values) => {
			searchTerm = values.searchTerm;
			selectedRouteId = values.selectedRouteId;
			selectedTown = values.selectedTown;
		}
	};
</script>

<svelte:head>
	<title>Tra quanto passa</title>
</svelte:head>

<header>
	<h1 class="font-semibold text-4xl text-center">Tra quanto passa in...</h1>
	<div class="mt-2 text-neutral-500 text-lg text-center">Valle di Primiero</div>
</header>

<main>
	<div class="mt-8">
		<div class="flex max-sm:flex-col gap-x-4 gap-y-3">
			<input
				type="text"
				placeholder="🔍 Cerca fermata o paese..."
				class="w-full basis-1/2 px-3.5 py-2 rounded-md bg-neutral-800 text-neutral-100 focus:outline-2 focus:outline-neutral-700"
				bind:value={searchTerm}
			/>

			<select
				bind:value={selectedTown}
				class="w-full basis-1/2 py-2 px-3.5 rounded-md bg-neutral-800 text-neutral-100 focus:outline-2 focus:outline-neutral-700">
				<option value="">Tutti i paesi</option>
				{#each data.towns as town}
					<option value={town}>{town}</option>
				{/each}
			</select>
		</div>

		<div class="mt-3 flex gap-x-4 gap-y-3">
			<select
				bind:value={selectedRouteId}
				class="w-full py-2 px-3.5 rounded-md bg-neutral-800 text-neutral-100 focus:outline-2 focus:outline-neutral-700">
				<option value="">Tutte le linee</option>
				{#each data.routes as route (route.id)}
					<option value={String(route.id)}>{route.name} - {route.longName}</option>
				{/each}
			</select>
		</div>

		{#if searchTerm || selectedRouteId || selectedTown}
			<button class="w-full mt-4 px-3.5 py-2 rounded-md bg-neutral-800 hover:bg-neutral-700"
							onclick={() => { searchTerm = ''; selectedRouteId = ''; selectedTown = ''; }}>
				❌ Rimuovi filtri
			</button>
		{/if}
	</div>

	<div class="{(showGeolocationButton || loadingGeolocationData) ? 'mt-4' : 'mt-8'}">
		{#if showGeolocationButton}
			<button onclick={updatePosition}
							in:slide
							class="block px-3.5 py-2 w-full text-center">
				⚠️ Consenti accesso alla posizione
			</button>
		{:else if loadingGeolocationData}
			<div class="px-3.5 py-2 w-full text-center">
				⏳ Caricamento posizione...
			</div>
		{/if}

		<div class="mt-4 text-lg grid sm:grid-cols-2 gap-4">
			{#each filteredStops as stop, i (`${stop.code}-${stop.slugs[0] ?? ''}-${i}`)}
				<StopBlock {stop} routes={data.routes} />
			{/each}
		</div>
	</div>
</main>

<footer class="mb-12 mt-14 text-center">
	<a class="px-3 py-2 rounded-md no-underline bg-neutral-800 hover:bg-neutral-700" href={resolve('/info')}>
		ℹ️ Informazioni
	</a>
</footer>
