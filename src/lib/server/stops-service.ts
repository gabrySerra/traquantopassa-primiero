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

const stopGroupsCacheKey = 'stop-groups';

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
	const area5RouteIds = new Set(area5Routes.map(r => r.id));

	// Fetch stops from the API
	const apiStops = await api.getStops();

	const newStopNamesCache: Record<number, string> = {};

	// Group stops by name
	for (const apiStop of apiStops) {
		// Filter: only include stops that are served by at least one route from area 5
		const hasArea5Route = apiStop.routes.some(r => area5RouteIds.has(r.routeId));
		if (!hasArea5Route) {
			continue;
		}

		const code = getCode(apiStop);
		const stop = createStop(apiStop);

		// Populate stop names cache
		newStopNamesCache[apiStop.stopId] = customStopNames[code] ?? apiStop.stopName;

		// Find existing stop group with the same stop code
		const existing = stopGroups.find(sg =>
			sg.code === code
		);

		if (existing) {
			existing.stops.push(stop);
			for (const r of apiStop.routes) {
				if (!existing.routeIds.includes(r.routeId)) {
					existing.routeIds.push(r.routeId);
				}
			}
			existing.coordinates = calculateCoordinates(existing.stops);
		} else {
			const stopGroup = createStopGroup(code, apiStop);
			stopGroup.stops.push(stop);
			for (const r of apiStop.routes) {
				if (!stopGroup.routeIds.includes(r.routeId)) {
					stopGroup.routeIds.push(r.routeId);
				}
			}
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
	// Keep only digits prefix
	return apiStop.stopCode.replace(/[^0-9]/g, '');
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
