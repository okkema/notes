import { describe, expect, it } from "vitest"
import { escapeHtml, isHttpUrl, parseFrontmatter } from "./frontmatter"

describe("frontmatter", () => {
	it("parses quoted and unquoted fields and returns the body", () => {
		const { meta, body } = parseFrontmatter('---\ntitle: "A Paper"\nyear: 2014\n---\n\nHello\n')
		expect(meta).toEqual({ title: "A Paper", year: "2014" })
		expect(body).toBe("\nHello\n")
	})

	it("returns an empty meta map when there is no frontmatter", () => {
		expect(parseFrontmatter("Hello\n")).toEqual({ meta: {}, body: "Hello\n" })
	})

	it("escapes html characters", () => {
		expect(escapeHtml('<a href="x">&\'')).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;")
	})

	it("allows only http and https urls", () => {
		expect(isHttpUrl("https://example.org/x")).toBe(true)
		expect(isHttpUrl("http://example.org/x")).toBe(true)
		expect(isHttpUrl("javascript:alert(1)")).toBe(false)
		expect(isHttpUrl("not a url")).toBe(false)
	})
})
