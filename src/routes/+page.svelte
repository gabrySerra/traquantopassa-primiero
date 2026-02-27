<script lang="ts">
	import { resolve } from '$app/paths';
	import { slide } from 'svelte/transition';
	import StopBlock from './StopBlock.svelte';
	import type { StopGroup } from '$lib/StopGroup';
	import type { Route } from '$lib/Route';

	import { onMount } from 'svelte';
	import {
		computeStopsDistances,
		getCurrentPosition,
		handleGeolocationError,
		isGeolocationGranted
	} from '$lib/location-helpers';

	let { data } = $props();

	let searchTerm = $state('');
	let selectedRoute = $state('');
	let selectedTown = $state('');

	let showGeolocationButton = $state(false);
	let loadingGeolocationData = $state(false);
	let distances: Map<string, number> = $state(new Map());

	// Pure function: takes all inputs as parameters, returns filtered stops
	function filterStops(
		stops: StopGroup[],
		routes: Route[],
		dist: Map<string, number>,
		term: string,
		town: string,
		route: string
	): StopGroup[] {
		let result = [...stops].sort(
			(a, b) => (dist.get(a.code) ?? Infinity) - (dist.get(b.code) ?? Infinity)
		);

		if (town !== '') {
			result = result.filter(s => s.town === town);
		}

		if (route !== '') {
			const r = routes.find(x => x.name === route);
			if (r) {
				result = result.filter(s => s.routeIds.includes(r.id));
			}
		}

		const t = term.trim().toLowerCase();
		if (t !== '') {
			result = result.filter(s => {
				return s.name.toLowerCase().includes(t)
					|| (s.town && s.town.toLowerCase().includes(t))
					|| s.slugs.some(sl => sl.toLowerCase().includes(t));
			});
		}

		return result;
	}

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
			searchTerm, selectedRoute, selectedTown
		}),
		restore: (values) => {
			searchTerm = values.searchTerm;
			selectedRoute = values.selectedRoute;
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
				<option value="Canal San Bovo">Canal San Bovo</option>
				<option value="Feltre">Feltre</option>
				<option value="Fiera di Primiero">Fiera di Primiero</option>
				<option value="Imer">Imer</option>
				<option value="Mezzano">Mezzano</option>
				<option value="Primiero San Martino di Castrozza">Primiero San Martino di Castrozza</option>
				<option value="Sagron Mis">Sagron Mis</option>
				<option value="Siror">Siror</option>
				<option value="Tonadico">Tonadico</option>
				<option value="Transacqua">Transacqua</option>
			</select>
		</div>

		<div class="mt-3 flex gap-x-4 gap-y-3">
			<select
				bind:value={selectedRoute}
				class="w-full py-2 px-3.5 rounded-md bg-neutral-800 text-neutral-100 focus:outline-2 focus:outline-neutral-700">
				<option value="">Tutte le linee</option>
				{#each data.routes as route (route.name)}
					<option value={route.name}>{route.name} - {route.longName}</option>
				{/each}
			</select>
		</div>

		{#if searchTerm || selectedRoute || selectedTown}
			<button class="w-full mt-4 px-3.5 py-2 rounded-md bg-neutral-800 hover:bg-neutral-700"
							onclick={() => { searchTerm = ''; selectedRoute = ''; selectedTown = ''; }}>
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
			{#each filterStops(data.stops, data.routes, distances, searchTerm, selectedTown, selectedRoute) as stop, i (`${stop.code}-${stop.slugs[0] ?? ''}-${i}`)}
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
