const HTML_ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&#39;",
}

export function escapeHtml(value: string): string {
	return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char])
}

export function isHttpUrl(value: string): boolean {
	return /^https?:\/\//i.test(value)
}

export function parseFrontmatter(text: string): { meta: Record<string, string>, body: string } {
	const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
	if (!match) return { meta: {}, body: text }
	const meta: Record<string, string> = {}
	for (const line of match[1].split(/\r?\n/)) {
		const field = line.match(/^([a-z_]+):\s*"?(.*?)"?\s*$/i)
		if (field) meta[field[1]] = field[2]
	}
	return { meta, body: text.slice(match[0].length) }
}
