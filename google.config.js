/**
 * Google Docs and Sheets configuration
 * - `npm run gdoc` fetches & converts Docs/Sheets to JSON files, keeping Doc formatting
 * - `npm run gdoc-legacy` fetches plain text (Docs parsed as ArchieML, Sheets as .csv)
 *
 * JSON conversion:
 * - Object keys are camelCased ("hed-text" -> "hedText")
 * - Sheet's .csv filepath is saved as .json
 * - Sheets options:
 *  - type: "sheet" (fetch the first tab without a gid)
 *  - range: "A1:D20"
 *  - dateColumns: ["startDate"] (to UNIX ms timestamps)
 *  - hashKey: "id" (object keyed by that column)
 *  - formatted: true (values as displayed in Sheet)
 */
export default [
	{
		id: "1352iFuTSDDFPNAXBbOaEXkF8mCdjPu6B43hpUF2P3C4",
		filepath: "src/data/copy.json"
	},
	{
		id: "1te65h_nywgXVAzvV-9E5fmHGblcKvctf_cNZgeam9Tk",
		gid: "0",
		filepath: "src/data/test.csv"
	}
];
