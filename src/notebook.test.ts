import { describe, expect, it } from "vitest"
import { fetchNotebook } from "./notebook"

function object(text: string, contentType = "text/plain") {
	return {
		httpEtag: `"etag-${text.length}"`,
		body: text,
		async text() { return text },
		writeHttpMetadata(headers: Headers) { headers.set("Content-Type", contentType) },
	}
}

function envWith(objects: Record<string, ReturnType<typeof object>>) {
	return {
		BUCKET: {
			async get(key: string) { return objects[key] ?? null },
		},
	} as any
}

const MARKDOWN = `---
title: "What Is the Third Estate?"
authors: "Lembcke, Oliver W.; Weber, Florian"
journal: "Emmanuel Joseph Sieyès: The Essential Political Writings"
year: 2014
doi: "10.1163/9789004273993_003"
url: https://doi.org/10.1163/9789004273993_003
pdf: https://private.notes.okkema.org/doi/10.1163/9789004273993_003.pdf
---

## Page 1

What is the third estate? <script>alert(1)</script>

[Read more](https://example.org/more) [Bad](javascript:alert(1))
`

describe("fetchNotebook", () => {
	it("renders markdown notes dynamically with frontmatter and reader styling", async () => {
		const env = envWith({ "private/doi/10.1163/9789004273993_003.md": object(MARKDOWN) })

		const response = await fetchNotebook("private/doi/10.1163/9789004273993_003", "/doi/10.1163/9789004273993_003", env)

		expect(response.status).toBe(200)
		expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8")
		expect(response.headers.get("etag")).toBe(`"etag-${MARKDOWN.length}"`)
		const html = await response.text()
		expect(html).toContain("<title>What Is the Third Estate?</title>")
		expect(html).toContain("Lembcke, Oliver W.; Weber, Florian")
		expect(html).toContain("Emmanuel Joseph Sieyès: The Essential Political Writings")
		expect(html).toContain('<a href="https://private.notes.okkema.org/doi/10.1163/9789004273993_003.pdf">PDF</a>')
		expect(html).toContain('<a href="https://doi.org/10.1163/9789004273993_003">DOI</a>')
		expect(html).toContain('<dl class="frontmatter">')
		for (const field of ["title", "authors", "journal", "year", "doi", "url", "pdf"]) {
			expect(html).toContain(`<dt>${field}</dt>`)
		}
		expect(html).toContain("<dt>doi</dt><dd>10.1163/9789004273993_003</dd>")
		expect(html).toContain("What is the third estate?")
		expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;")
		expect(html).not.toContain("<script>")
		expect(html).toContain('<a href="https://example.org/more">Read more</a>')
		expect(html).toContain("Bad")
		expect(html).not.toContain("javascript:")
	})

	it("escapes frontmatter values in the metadata block", async () => {
		const text = '---\ntitle: "<script>alert(1)</script>"\n---\n\nBody\n'
		const env = envWith({ "private/doi/10.1000/example.md": object(text) })

		const response = await fetchNotebook("private/doi/10.1000/example", "/doi/10.1000/example", env)
		const html = await response.text()

		expect(html).toContain("<dt>title</dt><dd>&lt;script&gt;alert(1)&lt;/script&gt;</dd>")
		expect(html).not.toContain("<script>")
	})

	it("prefers an exact object over generated HTML", async () => {
		const env = envWith({
			"private/doi/10.1000/example": object("%PDF-1.4", "application/pdf"),
			"private/doi/10.1000/example.md": object(MARKDOWN),
		})

		const response = await fetchNotebook("private/doi/10.1000/example", "/doi/10.1000/example", env)

		expect(response.headers.get("Content-Type")).toBe("application/pdf")
		expect(await response.text()).toBe("%PDF-1.4")
	})

	it("prefers a precomputed html notebook over markdown", async () => {
		const env = envWith({
			"private/doi/10.1000/example.html": object("<h1>Notebook</h1>", "text/html"),
			"private/doi/10.1000/example.md": object(MARKDOWN),
		})

		const response = await fetchNotebook("private/doi/10.1000/example", "/doi/10.1000/example", env)

		expect(response.headers.get("Content-Type")).toBe("text/html")
		expect(await response.text()).toBe("<h1>Notebook</h1>")
	})

	it("serves raw markdown when the .md path is requested directly", async () => {
		const env = envWith({ "private/doi/10.1000/example.md": object(MARKDOWN, "text/markdown") })

		const response = await fetchNotebook("private/doi/10.1000/example.md", "/doi/10.1000/example.md", env)

		expect(response.headers.get("Content-Type")).toBe("text/markdown")
		expect(await response.text()).toBe(MARKDOWN)
	})

	it("returns 404 when no matching object exists", async () => {
		const response = await fetchNotebook("private/missing", "/missing", envWith({}))
		expect(response.status).toBe(404)
	})
})
