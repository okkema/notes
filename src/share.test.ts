import { describe, expect, it, vi } from "vitest"
import { findDoi, handleShare } from "./share"

const HASH = "d663640088750cf16276d623c2588d7233f2b84b45f4b2e20832f47b16aa5618"

function shareRequest(fields: Record<string, string>, file?: File) {
	const body = new FormData()
	for (const [key, value] of Object.entries(fields)) body.set(key, value)
	if (file) body.set("file", file)
	return new Request("https://private.example.com/share", { method: "POST", body })
}

function makeEnv() {
	return {
		BUCKET: {
			head: vi.fn().mockResolvedValue(null),
			put: vi.fn().mockResolvedValue(undefined),
		},
	} as any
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

		const response = await handleShare(request, makeEnv(), submit)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledOnce()
		expect(submit).toHaveBeenCalledWith({ doi: "10.1234/paper" })
	})

	it("submits the doi found in shared text", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))
		const request = shareRequest({ text: "Read 10.1234/paper when you can" })

		const response = await handleShare(request, makeEnv(), submit)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledWith({ doi: "10.1234/paper" })
	})

	it("returns 400 when no doi is found and no file is shared", async () => {
		const submit = vi.fn()
		const request = shareRequest({ url: "https://example.com/paper", title: "Some paper" })

		const response = await handleShare(request, makeEnv(), submit)

		expect(response.status).toBe(400)
		expect(submit).not.toHaveBeenCalled()
	})

	it("uploads a shared PDF to raw by hash and submits the raw key with any doi hint", async () => {
		const env = makeEnv()
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))
		const file = new File(["%PDF-1.4 test"], "chapter.pdf", { type: "application/pdf" })
		const request = shareRequest({ text: "10.1234/paper" }, file)

		const response = await handleShare(request, env, submit)

		expect(response.status).toBe(201)
		expect(env.BUCKET.head).toHaveBeenCalledWith(`private/raw/${HASH}.pdf`)
		expect(env.BUCKET.put).toHaveBeenCalledOnce()
		expect(env.BUCKET.put.mock.calls[0][0]).toBe(`private/raw/${HASH}.pdf`)
		expect(env.BUCKET.put.mock.calls[0][2]).toEqual({ httpMetadata: { contentType: "application/pdf" } })
		expect(submit).toHaveBeenCalledWith({ rawKey: `private/raw/${HASH}.pdf`, doiHint: "10.1234/paper" })
	})

	it("skips uploading a raw PDF that already exists", async () => {
		const env = makeEnv()
		env.BUCKET.head.mockResolvedValue({ key: `private/raw/${HASH}.pdf` })
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))
		const file = new File(["%PDF-1.4 test"], "chapter.pdf", { type: "application/pdf" })
		const request = shareRequest({}, file)

		const response = await handleShare(request, env, submit)

		expect(response.status).toBe(201)
		expect(env.BUCKET.put).not.toHaveBeenCalled()
		expect(submit).toHaveBeenCalledWith({ rawKey: `private/raw/${HASH}.pdf`, doiHint: undefined })
	})

	it("passes through the Google function response", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("Saved metadata only", { status: 201 }))
		const request = shareRequest({ url: "https://doi.org/10.1234/paper" })

		const response = await handleShare(request, makeEnv(), submit)

		expect(response.status).toBe(201)
		expect(await response.text()).toBe("Saved metadata only")
	})
})
