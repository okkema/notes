import { describe, expect, it } from "vitest"
import { fetchDirectory } from "./directory"

describe("fetchDirectory", () => {
	it("lists objects in the bucket", async () => {
		const env = {
			BUCKET: {
				async list() {
					return {
						objects: [{ key: "private/doi/10.1234/paper.md" }],
						truncated: false,
					}
				},
			},
		} as any

		const response = await fetchDirectory("notes.okkema.org", env)
		const html = await response.text()

		expect(html).toContain("private/doi/10.1234/paper.md")
	})
})
