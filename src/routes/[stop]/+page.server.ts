import * as stopsService from '$lib/server/stops-service';
import * as tripsService from '$lib/server/trips-service';
import * as routesService from '$lib/server/routes-service';
import { error } from '@sveltejs/kit';
import type StopGroupDetails from '$lib/StopGroupDetails';
import { getStationForStop } from '$lib/server/stops-stations-mapping';
import type { StopDirection } from '$lib/StopDirection';
import * as logger from '$lib/logger';
import { mapRouteIdsToRoutes } from '$lib/routes-helper';

export async function load({ params }) {
	const slug = params.stop;

	const stopGroup = await stopsService.getStopGroupBySlug(slug);
	if (!stopGroup) {
		error(404);
	}

	const directions: StopDirection[] = [];
	let cacheTime;
	const allRoutes = await routesService.getRoutes();
	const servedRoutes = mapRouteIdsToRoutes(stopGroup.routeIds, allRoutes).map(r => r.name);

	try {
		// Gather results for all directions in parallel
		const promises = stopGroup.stops.map(s => tripsService.getTrips(s));
		const results = await Promise.all(promises);
		for (const result of results) {
			// Each result now contains an array of directions
			for (const direction of result.value) {
				directions.push(direction);
			}
		}
		cacheTime = results[0].cachedAt;
	} catch (e) {
		logger.error(`Error while fetching trips for stop ${stopGroup.slugs[0]}:`, e);
		error(503);
	}

	// Sort by name
	directions.sort((a, b) => a.name.localeCompare(b.name));

	// Merge directions with the same name and deduplicate trips
	const mergedDirections: StopDirection[] = [];
	for (const direction of directions) {
		const existing = mergedDirections.find(d => d.name === direction.name);
		if (existing) {
			// Add trips that don't already exist, or update if this one arrives sooner
			for (const trip of direction.trips) {
				const existingTrip = existing.trips.find(t => t.id === trip.id);
				if (!existingTrip) {
					existing.trips.push(trip);
				} else if (trip.minutes < existingTrip.minutes) {
					// Replace with the earlier arrival time
					const index = existing.trips.indexOf(existingTrip);
					existing.trips[index] = trip;
				}
			}
		} else {
			mergedDirections.push(direction);
		}
	}

	// Sort trips by minutes within each direction
	for (const direction of mergedDirections) {
		direction.trips.sort((a, b) => a.minutes - b.minutes);
	}

	return {
		details: {
			name: stopGroup.name,
			code: stopGroup.code,
			canonicalSlug: stopGroup.slugs[0],
			lastUpdatedAt: cacheTime,
			directions: mergedDirections,
			servedRoutes,
			trainStationSlug: getStationForStop(stopGroup.slugs[0])
		} satisfies StopGroupDetails as StopGroupDetails // TODO: ???
	};
}
