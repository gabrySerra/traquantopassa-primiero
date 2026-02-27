import type { Stop } from '$lib/Stop';
import type { Coordinates } from '$lib/Coordinates';

export interface StopGroup {
	name: string;
	slugs: string[];
	code: string;
	town: string;
	coordinates: Coordinates;
	stops: Stop[];
	routeIds: number[];
}
