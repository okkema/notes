import { describe, expect, it, vi } from "vitest"
import { findDoi, handleShare } from "./share"

function shareRequest(fields: Record<string, string>) {
	const body = new FormData()
	for (const [key, value] of Object.entries(fields)) body.set(key, value)
	return new Request("https://private.example.com/share", { method: "POST", body })
}

describe("findDoi", () => {
	it("extracts a doi from a doi.org url", () => {
		expect(findDoi("See https://doi.org/10.1234/abc.def for details")).toBe("10.1234/abc.def")
	})

	it("extracts a doi from plain text", () => {
		expect(findDoi(null, "10.1234/abc-def", "Paper title")).toBe("10.1234/abc-def")
	})

	it("decodes an encoded doi", () => {
		expect(findDoi("10.1234%2Fabc")).toBe("10.1234/abc")
	})

	it("returns null when no doi is present", () => {
		expect(findDoi("Some paper", "https://example.com/paper", "Title")).toBeNull()
	})
})

describe("handleShare", () => {
	it("submits the doi found in the shared url", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))
		const request = shareRequest({ url: "https://doi.org/10.1234/paper", title: "Paper" })

		const response = await handleShare(request, submit)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledOnce()
		expect(submit).toHaveBeenCalledWith("10.1234/paper")
	})

	it("submits the doi found in shared text", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))
		const request = shareRequest({ text: "Read 10.1234/paper when you can" })

		const response = await handleShare(request, submit)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledWith("10.1234/paper")
	})

	it("returns 400 when no doi is found", async () => {
		const submit = vi.fn()
		const request = shareRequest({ url: "https://example.com/paper", title: "Some paper" })

		const response = await handleShare(request, submit)

		expect(response.status).toBe(400)
		expect(submit).not.toHaveBeenCalled()
	})

	it("passes through the Google function response", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("No open access PDF found", { status: 422 }))
		const request = shareRequest({ url: "https://doi.org/10.1234/paper" })

		const response = await handleShare(request, submit)

		expect(response.status).toBe(422)
		expect(await response.text()).toBe("No open access PDF found")
	})
})
