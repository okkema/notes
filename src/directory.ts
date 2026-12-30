import { escapeHtml, parseFrontmatter } from "./frontmatter"
import type { Environment } from "./environment"

function keyToUrl(root: string, key: string): string {
	const parts = key.split("/")
	const subdomain = parts.shift()
	const domain = `${subdomain}.${root}`
	return `https://${domain}/${parts.join("/")}`
}

export async function fetchDirectory(root: string, env: Environment): Promise<Response> {
	const results = await env.BUCKET.list()
	let truncated = results.truncated
	// @ts-ignore
	let cursor = truncated ? results.cursor : undefined
	while (truncated) {
		const next = await env.BUCKET.list({ cursor })
		results.objects.push(...next.objects)
		truncated = next.truncated
		// @ts-ignore
		cursor = next.cursor
	}
	const markdown = results.objects
		.filter((object) => object.key.endsWith(".md"))
		.sort((a, b) => (a.key < b.key ? -1 : 1))
	const entries = await Promise.all(markdown.map(async (object) => {
		const key = object.key
		const url = keyToUrl(root, key.replace(/\.md$/, ""))
		const stored = await env.BUCKET.get(key)
		const text = stored ? await stored.text() : ""
		const { meta } = parseFrontmatter(text)
		const title = meta.title || key.replace(/\.md$/, "")
		return `<li><a href="${escapeHtml(url)}">${escapeHtml(title)}</a></li>`
	}))
	const html = `
		<!doctype html>
		<html>
      <head>
        <title>directory</title>
      </head>
			<body>
				<ul>
					${entries.join("\n")}
				</ul>
			</body>
		</html>
	`
	return new Response(html, { headers: { "Content-Type": "text/html" } })
}
