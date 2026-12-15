import { camelCase } from "change-case";

/**
 * Recursively camelCase every object key ("hed-text" -> "hedText"). Values,
 * including strings inside arrays, are left alone.
 */
export function camelCaseKeys(input) {
	if (Array.isArray(input)) return input.map(camelCaseKeys);
	if (input === null || typeof input !== "object") return input;
	return Object.fromEntries(
		Object.entries(input).map(([key, value]) => [
			camelCase(key),
			camelCaseKeys(value)
		])
	);
}
