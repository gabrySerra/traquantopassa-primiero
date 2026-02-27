/**
 * Hardcoded list of comuni in Valle di Primiero + Feltre.
 * Used as filter options in the homepage dropdown.
 */
export const PRIMIERO_TOWNS: string[] = [
	'Imer',
	'Mezzano',
	'Fiera di Primiero',
	'Siror',
	'Transacqua',
	'Tonadico',
	'San Martino di Castrozza',
	'Feltre'
];

/**
 * Normalizes API town names to the canonical Primiero town names.
 * E.g. "Primiero San Martino di Castrozza" could map to multiple sub-towns,
 * but the API usually already returns the old (pre-merger) names.
 */
const TOWN_ALIASES: Record<string, string> = {
	'primiero san martino di castrozza': 'Fiera di Primiero',
	'san martino di castrozza': 'San Martino di Castrozza',
	'fiera di primiero': 'Fiera di Primiero',
	'transacqua': 'Transacqua',
	'tonadico': 'Tonadico',
	'siror': 'Siror',
	'mezzano': 'Mezzano',
	'imer': 'Imer',
	'feltre': 'Feltre',
};

/**
 * Given a raw town name from the API, returns the canonical Primiero town name
 * or the original value if no mapping is found.
 */
export function normalizeTown(apiTown: string): string {
	if (!apiTown) return '';
	const key = apiTown.toLowerCase().trim();
	return TOWN_ALIASES[key] ?? apiTown;
}
