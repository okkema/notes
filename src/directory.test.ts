import { describe, expect, it } from "vitest"
import { fetchDirectory } from "./directory"

function note(title: string) {
	return `---\ntitle: "${title}"\n---\n\nBody\n`
}

function envWith(objects: Record<string, string>) {
	return {
		BUCKET: {
			async list() {
				return {
					objects: Object.keys(objects).sort().map((key) => ({ key })),
					truncated: false,
				}
			},
			async get(key: string) {
				return objects[key] ? { async text() { return objects[key] } } : null
			},
		},
	} as any
}

describe("fetchDirectory", () => {
	it("lists only markdown files with title text and .md-less links", async () => {
		const env = envWith({
			"private/doi/10.1234/paper.md": note("A Paper"),
			"private/doi/10.1234/paper.pdf": "%PDF-1.4",
			"private/index.html": "<h1>Notebook</h1>",
			"public/other.md": note("Other Note"),
		})

		const response = await fetchDirectory("notes.okkema.org", env)
		const html = await response.text()

		expect(html).toContain('<a href="https://private.notes.okkema.org/doi/10.1234/paper">A Paper</a>')
		expect(html).toContain('<a href="https://public.notes.okkema.org/other">Other Note</a>')
		expect(html).not.toContain(".md")
		expect(html).not.toContain(".pdf")
		expect(html).not.toContain(".html")
	})

	it("falls back to the key without .md when title is missing and escapes titles", async () => {
		const env = envWith({
			"private/doi/10.1234/untitled.md": "No frontmatter here",
			'private/doi/10.1234/xss.md': '---\ntitle: "<script>alert(1)</script>"\n---\n\nBody\n',
		})

		const html = await (await fetchDirectory("notes.okkema.org", env)).text()

		expect(html).toContain('<a href="https://private.notes.okkema.org/doi/10.1234/untitled">private/doi/10.1234/untitled</a>')
		expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;")
		expect(html).not.toContain("<script>")
	})

	it("paginates bucket listings", async () => {
		const env = {
			BUCKET: {
				async list(cursor?: string) {
					if (!cursor) return { objects: [{ key: "private/a.md" }], truncated: true, cursor: "next" }
					return { objects: [{ key: "private/b.md" }], truncated: false }
				},
				async get(key: string) {
					return { async text() { return note(key) } }
				},
			},
		} as any

		const html = await (await fetchDirectory("notes.okkema.org", env)).text()

		expect(html).toContain("https://private.notes.okkema.org/a")
		expect(html).toContain("https://private.notes.okkema.org/b")
	})
})
