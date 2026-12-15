// Converts a Google Docs API document (documents.get JSON) into ArchieML text,
// keeping links, bold, italic and underline as HTML.
// Adapted from https://github.com/rdmurphy/doc-to-archieml and
// https://github.com/The-Politico/gootenberg.

const STYLES = [
	{
		when: (style) => style.link?.url,
		wrap: (text, style) => `<a href="${style.link.url}">${text}</a>`
	},
	{ when: (style) => style.bold, wrap: (text) => `<strong>${text}</strong>` },
	{ when: (style) => style.italic, wrap: (text) => `<em>${text}</em>` },
	{
		when: (style) => style.underline && !style.link,
		wrap: (text) => `<u>${text}</u>`
	}
];

function applyStyles(content, style = {}) {
	// Keep surrounding whitespace (including the paragraph's trailing newline)
	// outside the tags, so a styled run at the end of a line doesn't push
	// `</strong>` onto the next ArchieML line.
	const [, lead, core, trail] = content.match(/^(\s*)([\s\S]*?)(\s*)$/);
	if (!core) return content;

	const styled = STYLES.reduce(
		(text, s) => (s.when(style) ? s.wrap(text, style) : text),
		core
	);
	return lead + styled + trail;
}

function readParagraphElement(element) {
	if (element.textRun) {
		const { textStyle } = element.textRun;
		// \u000b is a soft line break (shift+enter); the text export turns it into a newline
		const content = (element.textRun.content ?? "").replaceAll("\u000b", "\n");

		// Text in Consolas is treated as ArchieML syntax (keys, [+body] markers,
		// etc.), so any bold/italic/link styling on it is ignored.
		if (textStyle?.weightedFontFamily?.fontFamily === "Consolas")
			return content;

		return applyStyles(content, textStyle);
	}

	// Smart chips
	if (element.richLink) {
		const { title, uri } = element.richLink.richLinkProperties ?? {};
		return uri ? `<a href="${uri}">${title ?? uri}</a>` : (title ?? "");
	}
	if (element.person) {
		const { name, email } = element.person.personProperties ?? {};
		return name ?? email ?? "";
	}

	return "";
}

function readStructuralElements(elements = []) {
	let text = "";

	for (const element of elements) {
		if (element.paragraph) {
			const { bullet, elements: parts = [] } = element.paragraph;
			if (bullet) text += "* ";
			text += parts.map(readParagraphElement).join("");
		} else if (element.table) {
			// Read table cells top-to-bottom, left-to-right, like the text export
			for (const row of element.table.tableRows ?? []) {
				for (const cell of row.tableCells ?? []) {
					text += readStructuralElements(cell.content);
				}
			}
		} else if (element.tableOfContents) {
			text += readStructuralElements(element.tableOfContents.content);
		}
	}

	return text;
}

/**
 * @param {object} doc A Docs API document resource
 * @returns {string} ArchieML text, ready for archieml.load()
 */
export function docToArchieML(doc) {
	const text = readStructuralElements(doc?.body?.content);

	// Straighten smart quotes inside HTML tags and ArchieML [arrays] / {objects}
	return text.replace(/<[^<>]*>|\[[^[\]]*\]|\{[^{}]*\}/g, (match) =>
		match.replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
	);
}
