import * as api from '$lib/server/trentino-trasporti-api';
import * as routesService from '$lib/server/routes-service';
import NodeCache from 'node-cache';
import type { StopGroup } from '$lib/StopGroup';
import type { Stop } from '$lib/Stop';
import type { Coordinates } from '$lib/Coordinates';
import customSlugs from '$lib/server/custom-slugs';
import customStopNames from '$lib/server/custom-stop-names';
import { normalizeTown } from '$lib/primiero-towns';

const cache = new NodeCache({
	stdTTL: 24 * 60 * 60 // 24 hours
});

const stopGroupsCacheKey = 'stop-groups-v7';

const excludedTowns = new Set([
	'lamon',
	'castel ivano',
	'levico terme',
	'ospedaletto',
	'pergine valsugana',
	'villa agnedo',
	'voltago agordino'
]);

const hybridGroupingTowns = new Set([
	'imer',
	'mezzano'
]);

// Gets auto-updated whenever the stopGroups cache expires
let stopNamesCache: Record<number, string> = {};

export function getStopName(id: number) {
	return stopNamesCache[id] || '';
}

export async function getStopGroups() {
	// Return from cache if available
	const cached = cache.get<StopGroup[]>(stopGroupsCacheKey);
	if (cached) {
		return cached;
	}

	const stopGroups: StopGroup[] = [];

	// Fetch routes from area 5 first to filter stops
	const area5Routes = await routesService.getRoutes();
	const area5RouteIds = new Set(area5Routes.map(r => Number(r.id)));

	// Fetch stops from the API
	const apiStops = await api.getStops();

	const newStopNamesCache: Record<number, string> = {};

	// Group stops by name
	for (const apiStop of apiStops) {
		// Filter: only include stops that are served by at least one route from area 5
		const hasArea5Route = apiStop.routes.some(r => area5RouteIds.has(Number(r.routeId)));
		if (!hasArea5Route) {
			continue;
		}

		const code = getCode(apiStop);

		// Keep names for all area-5 stops, including towns excluded from homepage lists,
		// because trip stopTimes can still pass through those intermediate stops.
		newStopNamesCache[apiStop.stopId] = customStopNames[code] ?? apiStop.stopName;

		const normalizedTown = normalizeTown(apiStop.town || '');
		if (excludedTowns.has(normalizedTown.toLowerCase())) {
			continue;
		}

		const stop = createStop(apiStop);

		// Find existing stop group with the same stop code
		const existing = stopGroups.find(sg =>
			sg.code === code
		);

		if (existing) {
			existing.stops.push(stop);
			addArea5RouteIds(existing.routeIds, apiStop.routes, area5RouteIds);
			existing.coordinates = calculateCoordinates(existing.stops);
		} else {
			const stopGroup = createStopGroup(code, apiStop);
			stopGroup.stops.push(stop);
			addArea5RouteIds(stopGroup.routeIds, apiStop.routes, area5RouteIds);
			stopGroup.coordinates = calculateCoordinates(stopGroup.stops);
			stopGroups.push(stopGroup);
		}
	}

	// Sort by name
	stopGroups.sort((a, b) => a.name.localeCompare(b.name));

	// Save to cache
	cache.set(stopGroupsCacheKey, stopGroups);
	stopNamesCache = newStopNamesCache;

	return stopGroups;
}

export async function getStopGroupBySlug(slug: string) {
	const stopGroups = await getStopGroups();
	return stopGroups.find(sg => sg.slugs.includes(slug));
}

function getCode(apiStop: api.ApiStop) {
	const baseCode = apiStop.stopCode.replace(/[^0-9]/g, '');

	// Feltre uses many alphanumeric variants with the same numeric prefix (5010).
	// Split hospital and station into dedicated groups instead of collapsing all into one.
	if (apiStop.town?.toLowerCase() === 'feltre') {
		const normalizedName = apiStop.stopName.toLowerCase();
		if (normalizedName.includes('ospedale')) {
			return '5010OSP';
		}
		if (normalizedName.includes('staz')) {
			return '5010STA';
		}
	}

	// Hybrid rule: split by meaningful stop name for selected towns
	// to expose all distinct stops.
	if (hybridGroupingTowns.has(apiStop.town?.toLowerCase() || '')) {
		const significantName = getSignificantStopName(apiStop.stopName, apiStop.town);
		if (significantName) {
			return `${baseCode}-${slugify(significantName)}`;
		}
	}

	// Keep only digits prefix
	return baseCode;
}

function getSignificantStopName(stopName: string, town: string): string {
	const escapedTown = town.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

	return stopName
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(new RegExp(`^${escapedTown}[\\s.\\-,:;]*`, 'i'), '')
		.replace(/[.]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

function slugify(value: string): string {
	return value
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

function createStop(apiStop: api.ApiStop): Stop {
	return {
		id: apiStop.stopId,
		code: apiStop.stopCode,
		type: apiStop.type,
		coordinates: {
			latitude: apiStop.stopLat,
			longitude: apiStop.stopLon
		}
	};
}

function createStopGroup(code: string, apiStop: api.ApiStop): StopGroup {
	// Use slug override as default slug if available
	const slugs = [code];
	const customSlug = customSlugs[code];
	if (customSlug) {
		slugs.splice(0, 0, customSlug);
	}

	let name = apiStop.stopName;
	if (customStopNames[code]) {
		name = customStopNames[code];
	}

	return {
		name,
		code,
		town: normalizeTown(apiStop.town || ''),
		slugs,
		coordinates: null!, // will be filled later
		stops: [],
		routeIds: []
	};
}

function calculateCoordinates(stops: Stop[]) {
	const lat = stops.reduce((acc, stop) => acc + stop.coordinates.latitude, 0) / stops.length;
	const lon = stops.reduce((acc, stop) => acc + stop.coordinates.longitude, 0) / stops.length;

	return {
		latitude: lat,
		longitude: lon
	} as Coordinates;
}

function addArea5RouteIds(
	targetRouteIds: number[],
	stopRoutes: { routeId: number }[],
	area5RouteIds: Set<number>
) {
	for (const r of stopRoutes) {
		const routeId = Number(r.routeId);
		if (!Number.isFinite(routeId) || !area5RouteIds.has(routeId)) {
			continue;
		}
		if (!targetRouteIds.includes(routeId)) {
			targetRouteIds.push(routeId);
		}
	}
}
