import type { StopDirection } from '$lib/StopDirection';

export default interface StopGroupDetails {
	name: string;
	code: string;
	canonicalSlug: string;
	lastUpdatedAt: Date;
	directions: StopDirection[];
	servedRoutes: string[];
	trainStationSlug: string | null;
}
