import type { Coordinates } from '$lib/Coordinates';

export interface Stop {
	id: number;
	code: string;
	type: 'U' | 'E';
	coordinates: Coordinates;
}
