import { describe, expect, it } from "vitest"
import { fetchFile } from "./file"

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

describe("fetchFile", () => {
	it("renders markdown notes dynamically with frontmatter and reader styling", async () => {
		const env = envWith({ "private/doi/10.1163/9789004273993_003.md": object(MARKDOWN) })

		const response = await fetchFile("private/doi/10.1163/9789004273993_003", "https://private.example.com", env)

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

		const response = await fetchFile("private/doi/10.1000/example", "https://private.example.com", env)
		const html = await response.text()

		expect(html).toContain("<dt>title</dt><dd>&lt;script&gt;alert(1)&lt;/script&gt;</dd>")
		expect(html).not.toContain("<script>")
	})

	it("renders http(s) frontmatter values as links and guards other schemes", async () => {
		const text = [
			"---",
			'title: "Links"',
			"url: https://doi.org/10.1000/example",
			"pdf: https://private.notes.okkema.org/doi/10.1000/example.pdf",
			"evil: javascript:alert(1)",
			"doi: 10.1000/example",
			"---",
			"",
			"Body",
		].join("\n")
		const env = envWith({ "private/doi/10.1000/example.md": object(text) })

		const html = await (await fetchFile("private/doi/10.1000/example", "https://private.example.com", env)).text()

		expect(html).toContain('<dd><a href="https://doi.org/10.1000/example">https://doi.org/10.1000/example</a></dd>')
		expect(html).toContain('<dd><a href="https://private.notes.okkema.org/doi/10.1000/example.pdf">https://private.notes.okkema.org/doi/10.1000/example.pdf</a></dd>')
		expect(html).toContain("<dt>evil</dt><dd>javascript:alert(1)</dd>")
		expect(html).toContain("<dt>doi</dt><dd>10.1000/example</dd>")
		expect(html).not.toContain('<a href="javascript:')
	})

	it("escapes frontmatter url hrefs and supports http links", async () => {
		const text = '---\ntitle: "Escaped"\nlink: http://example.org/?a=1&b="2"&c=3\n---\n\nBody\n'
		const env = envWith({ "private/doi/10.1000/example.md": object(text) })

		const html = await (await fetchFile("private/doi/10.1000/example", "https://private.example.com", env)).text()

		expect(html).toContain('<dd><a href="http://example.org/?a=1&amp;b=&quot;2&quot;&amp;c=3">http://example.org/?a=1&amp;b=&quot;2&quot;&amp;c=3</a></dd>')
	})

	it("links to the index and offers reprocessing from the stored pdf", async () => {
		const env = envWith({ "private/doi/10.1163/9789004273993_003.md": object(MARKDOWN) })

		const html = await (await fetchFile(
			"private/doi/10.1163/9789004273993_003",
			"https://private.notes.okkema.org",
			env,
		)).text()

		expect(html).toContain('<a href="https://private.notes.okkema.org/">Index</a>')
		expect(html).toContain('<form method="post" action="https://private.notes.okkema.org/doi/10.1163/9789004273993_003?from_pdf=1">')
		expect(html).toContain("Reprocess from PDF")
	})

	it("omits the reprocess form when there is no doi and points index at private subdomain", async () => {
		const text = '---\ntitle: "Note"\n---\n\nBody\n'
		const env = envWith({ "public/note.md": object(text) })

		const html = await (await fetchFile("public/note", "https://public.notes.okkema.org", env)).text()

		expect(html).toContain('<a href="https://private.notes.okkema.org/">Index</a>')
		expect(html).not.toContain("from_pdf=1")
	})

	it("prefers an exact object over generated HTML", async () => {
		const env = envWith({
			"private/doi/10.1000/example": object("%PDF-1.4", "application/pdf"),
			"private/doi/10.1000/example.md": object(MARKDOWN),
		})

		const response = await fetchFile("private/doi/10.1000/example", "https://private.example.com", env)

		expect(response.headers.get("Content-Type")).toBe("application/pdf")
		expect(await response.text()).toBe("%PDF-1.4")
	})

	it("prefers a precomputed html notebook over markdown", async () => {
		const env = envWith({
			"private/doi/10.1000/example.html": object("<h1>Notebook</h1>", "text/html"),
			"private/doi/10.1000/example.md": object(MARKDOWN),
		})

		const response = await fetchFile("private/doi/10.1000/example", "https://private.example.com", env)

		expect(response.headers.get("Content-Type")).toBe("text/html")
		expect(await response.text()).toBe("<h1>Notebook</h1>")
	})

	it("serves raw markdown when the .md path is requested directly", async () => {
		const env = envWith({ "private/doi/10.1000/example.md": object(MARKDOWN, "text/markdown") })

		const response = await fetchFile("private/doi/10.1000/example.md", "https://private.example.com", env)

		expect(response.headers.get("Content-Type")).toBe("text/markdown")
		expect(await response.text()).toBe(MARKDOWN)
	})

	it("returns 404 when no matching object exists", async () => {
		const response = await fetchFile("private/missing", "https://private.example.com", envWith({}))
		expect(response.status).toBe(404)
	})
})
