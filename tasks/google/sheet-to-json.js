import { camelCase } from "change-case";

/**
 * Turn a Sheets API values array into JSON, using the first row as keys.
 * - Header names are camelCased ("Start Date" -> "startDate"). Columns with an
 *   empty header are dropped.
 * - The API trims trailing empty cells, so missing cells become null.
 * @param {Array<Array>} values `values` from a Sheets API values.get response
 * @param {object} [options]
 * @param {string[]} [options.dateColumns] Columns to convert to UNIX timestamps
 *   (milliseconds, via Date.parse). Use the header as written or camelCased.
 * @param {string} [options.hashKey] Return an object keyed by this column's
 *   values instead of an array. The column is removed from each row.
 * @returns {Array<object>|object}
 */
export function sheetToJSON(values = [], { dateColumns = [], hashKey } = {}) {
	const [headers = [], ...rows] = values;
	const columns = headers
		.map((header, i) => ({ name: String(header).trim(), i }))
		.filter(({ name }) => name !== "")
		.map(({ name, i }) => ({ name, key: camelCase(name), i }));

	const findColumn = (option, name) => {
		const column = columns.find((c) => c.name === name || c.key === name);
		if (!column) {
			throw new Error(
				`${option}: no column named "${name}". Columns: ${columns.map((c) => c.key).join(", ")}`
			);
		}
		return column;
	};

	const dateKeys = new Set(
		dateColumns.map((name) => findColumn("dateColumns", name).key)
	);

	const objects = rows.map((row) =>
		Object.fromEntries(
			columns.map(({ key, i }) => {
				const value = row[i] ?? null;
				return [key, dateKeys.has(key) ? toTimestamp(value) : value];
			})
		)
	);

	if (!hashKey) return objects;

	const { key: idKey } = findColumn("hashKey", hashKey);
	return Object.fromEntries(
		objects.map(({ [idKey]: id, ...rest }) => [id, rest])
	);
}

function toTimestamp(value) {
	if (value === null || value === "") return null;
	const time = Date.parse(String(value));
	return Number.isNaN(time) ? null : time;
}
