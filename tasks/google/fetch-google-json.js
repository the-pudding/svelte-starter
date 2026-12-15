// `npm run gdoc`: fetch Google Docs and Sheets as JSON using this
// project's Google service account. Unlike the legacy plain-text fetch
// (fetch-google.js), Docs keep their formatting (links, bold, italic,
// underline) and Sheets keep typed values.
// Reads the same google.config.js as fetch-google.js. Sheets are saved as
// JSON, so a sheet's .csv filepath is written as .json instead.
// Needs GOOGLE_APPLICATION_CREDENTIALS in .env pointing at the project's key
// file (see google-service-account.sh).
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import archieml from "archieml";
import { JWT } from "google-auth-library";
import files from "../../google.config.js";
import { camelCaseKeys } from "./camel-case-keys.js";
import { docToArchieML } from "./doc-to-archieml.js";
import { sheetToJSON } from "./sheet-to-json.js";

const CWD = process.cwd();
const DOCS_API = "https://docs.googleapis.com/v1/documents";
const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";
const SCOPES = [
	"https://www.googleapis.com/auth/documents.readonly",
	"https://www.googleapis.com/auth/spreadsheets.readonly"
];

async function readCredentials() {
	let keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
	if (!keyFile) {
		throw new Error(
			"GOOGLE_APPLICATION_CREDENTIALS is not set. Add the path to this project's service account key to .env (see .env.example)."
		);
	}
	if (keyFile.startsWith("~/"))
		keyFile = path.join(os.homedir(), keyFile.slice(2));
	keyFile = path.resolve(CWD, keyFile);

	try {
		return JSON.parse(await fs.readFile(keyFile, "utf8"));
	} catch (err) {
		throw new Error(
			`Could not read the service account key at ${keyFile}: ${err.message}`
		);
	}
}

function describeGoogleError(err, email) {
	const status = err.response?.status;
	const data = err.response?.data;
	let message = data?.error?.message ?? data?.error_description ?? err.message;

	const hint =
		status === 403 || status === 404
			? `Make sure the file is shared with ${email} (Viewer is enough).`
			: data?.error === "invalid_grant"
				? "The key may have been revoked or expired; ask for a new one."
				: "";
	return new Error(hint ? `${message.replace(/\.?$/, ".")} ${hint}` : message);
}

function createClient(credentials) {
	const auth = new JWT({
		email: credentials.client_email,
		key: credentials.private_key,
		keyId: credentials.private_key_id,
		scopes: SCOPES
	});

	return async (url, params) => {
		try {
			const { data } = await auth.request({ url, params });
			return data;
		} catch (err) {
			throw describeGoogleError(err, credentials.client_email);
		}
	};
}

async function fetchDoc(google, file) {
	const doc = await google(`${DOCS_API}/${file.id}`);
	return camelCaseKeys(archieml.load(docToArchieML(doc)));
}

async function fetchSheet(google, file) {
	let range = file.range;

	// A gid picks a specific tab. With no gid and no range, use the first tab.
	if (file.gid !== undefined || !range) {
		const meta = await google(`${SHEETS_API}/${file.id}`, {
			fields: "sheets.properties(sheetId,title)"
		});
		const sheet =
			file.gid === undefined
				? meta.sheets[0]
				: meta.sheets.find(
						(s) => String(s.properties.sheetId) === String(file.gid)
					);
		if (!sheet) throw new Error(`No tab with gid ${file.gid}`);

		const title = `'${sheet.properties.title.replaceAll("'", "''")}'`;
		range = range ? `${title}!${range}` : title;
	}

	const { values } = await google(
		`${SHEETS_API}/${file.id}/values/${encodeURIComponent(range)}`,
		{
			valueRenderOption: file.formatted
				? "FORMATTED_VALUE"
				: "UNFORMATTED_VALUE",
			dateTimeRenderOption: "FORMATTED_STRING"
		}
	);
	return sheetToJSON(values, file);
}

async function main() {
	const google = createClient(await readCredentials());

	const results = await Promise.allSettled(
		files.map(async (file) => {
			const isSheet =
				(file.type ?? (file.gid !== undefined ? "sheet" : "doc")) === "sheet";
			const data = isSheet
				? await fetchSheet(google, file)
				: await fetchDoc(google, file);

			const outPath = isSheet
				? file.filepath.replace(/\.csv$/i, ".json")
				: file.filepath;
			const filepath = path.join(CWD, outPath);
			await fs.mkdir(path.dirname(filepath), { recursive: true });
			await fs.writeFile(filepath, JSON.stringify(data, null, 2));
			return outPath;
		})
	);

	results.forEach((result, i) => {
		if (result.status === "fulfilled") {
			console.log(`✓ ${result.value}`);
		} else {
			console.error(
				`✗ ${files[i].filepath} (${files[i].id}): ${result.reason.message}`
			);
		}
	});

	if (results.some((r) => r.status === "rejected")) process.exitCode = 1;
}

main().catch((err) => {
	console.error(err.message);
	process.exit(1);
});
