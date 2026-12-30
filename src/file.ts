import { Marked } from "marked"
import type { R2ObjectBody } from "@cloudflare/workers-types"
import type { Environment } from "./environment"
import { escapeHtml, isHttpUrl, parseFrontmatter } from "./frontmatter"
import { DOI_PATTERN } from "./ocr"
import { encodeDoi, privateOrigin } from "./url"

const marked = new Marked({
	renderer: {
		html({ text }) {
			return escapeHtml(text)
		},
		image({ text }) {
			return escapeHtml(text)
		},
		link({ href, title, tokens }) {
			const text = this.parser.parseInline(tokens)
			if (!isHttpUrl(href)) return text
			return `<a href="${escapeHtml(href)}"${title ? ` title="${escapeHtml(title)}"` : ""}>${text}</a>`
		},
	},
})

function externalLink(href: string | undefined, label: string): string {
	return href && isHttpUrl(href) ? `<a href="${escapeHtml(href)}">${label}</a>` : ""
}

const STYLES = `
	:root { color-scheme: light dark; }
	body { margin: 0 auto; padding: 2rem 1.25rem 4rem; max-width: 68ch; font-family: system-ui, -apple-system, sans-serif; line-height: 1.7; }
	header { margin-bottom: 2rem; padding-bottom: 1rem; border-bottom: 1px solid #8884; }
	h1 { font-size: 1.5rem; line-height: 1.3; margin: 0 0 0.5rem; }
	.meta { color: #888; font-size: 0.9rem; margin: 0.25rem 0; }
	.frontmatter { display: grid; grid-template-columns: auto 1fr; gap: 0.15rem 0.75rem; margin: 0.75rem 0 0; font-size: 0.85rem; }
	.frontmatter dt { color: #888; }
	.frontmatter dd { margin: 0; overflow-wrap: anywhere; }
	a { color: #4a90d9; }
	.actions { display: flex; align-items: center; gap: 1rem; font-size: 0.85rem; margin-top: 0.75rem; }
	.actions form { margin: 0; }
	.actions button { font: inherit; color: #4a90d9; background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; }
	h2 { font-size: 1rem; color: #888; font-weight: 500; margin-top: 2rem; }
	p { overflow-wrap: anywhere; }
	@media print { body { max-width: none; } header { display: none; } }
`

function renderMarkdown(text: string, origin: string): string {
	const { meta, body } = parseFrontmatter(text)
	const title = meta.title || "Notes"
	const byline = [meta.authors, meta.journal, meta.year].filter(Boolean).map(escapeHtml).join(" · ")
	const links = [externalLink(meta.pdf, "PDF"), externalLink(meta.url, "DOI")]
		.filter(Boolean).join(" · ")
	const fields = Object.entries(meta)
		.map(([key, value]) => {
			const content = isHttpUrl(value)
				? `<a href="${escapeHtml(value)}">${escapeHtml(value)}</a>`
				: escapeHtml(value)
			return `<dt>${escapeHtml(key)}</dt><dd>${content}</dd>`
		})
		.join("")
	const root = privateOrigin(origin)
	const indexLink = `<a href="${escapeHtml(root)}/">Index</a>`
	const reprocess = DOI_PATTERN.test(meta.doi)
		? `<form method="post" action="${escapeHtml(`${root}/doi/${encodeDoi(meta.doi)}?from_pdf=1`)}"><button type="submit">Reprocess from PDF</button></form>`
		: ""
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${STYLES}</style>
</head>
<body>
<header>
<h1>${escapeHtml(title)}</h1>
${byline ? `<p class="meta">${byline}</p>` : ""}
${links ? `<p class="meta">${links}</p>` : ""}
${fields ? `<dl class="frontmatter">${fields}</dl>` : ""}
<nav class="actions">${indexLink}${reprocess}</nav>
</header>
<main>${marked.parse(body)}</main>
</body>
</html>
`
}

export async function fetchFile(base: string, origin: string, env: Environment): Promise<Response> {
	let html: R2ObjectBody | null
	html = await env.BUCKET.get(base)
	if (!html) html = await env.BUCKET.get(`${base}.html`)
	if (!html) html = await env.BUCKET.get(`${base}/index.html`)
	if (html) {
		const headers = new Headers()
		// @ts-expect-error
		html.writeHttpMetadata(headers)
		headers.set("etag", html.httpEtag)
		// @ts-expect-error
		return new Response(html.body, { headers })
	}
	const markdown = await env.BUCKET.get(`${base}.md`)
	if (markdown) {
		return new Response(renderMarkdown(await markdown.text(), origin), {
			headers: {
				"Content-Type": "text/html; charset=utf-8",
				"etag": markdown.httpEtag,
			},
		})
	}
	return new Response("Not Found", { status: 404 })
}
