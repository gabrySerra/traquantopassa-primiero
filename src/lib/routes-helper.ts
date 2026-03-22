import type { Route } from '$lib/Route';

export function mapRouteIdsToRoutes(routeIds: number[], routes: Route[]) {
	const routeIdSet = new Set(
		routeIds
			.map((id) => Number(id))
			.filter((id) => Number.isFinite(id))
	);

	const filteredRoutes = routes.filter(r => routeIdSet.has(Number(r.id)));

	// Sort by route name
	filteredRoutes.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

	return filteredRoutes;
}
