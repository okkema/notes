import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetchMock, captureExceptionMock } = vi.hoisted(() => ({
	fetchMock: vi.fn(),
	captureExceptionMock: vi.fn(),
}))
vi.mock("@okkema/worker/google", () => ({
	GoogleFunction: () => ({ fetch: fetchMock }),
}))
vi.mock("@sentry/cloudflare", () => ({
	captureException: captureExceptionMock,
}))

import { fetchOcr, submitOcr } from "./ocr"

const env = {
	GOOGLE_CREDENTIALS: "creds",
	GOOGLE_FUNCTION_URL_OCR: "https://example.com/ocr",
} as any

describe("submitOcr", () => {
	beforeEach(() => {
		fetchMock.mockReset()
		captureExceptionMock.mockReset()
	})

	it("posts only the doi to the Google function and returns its response", async () => {
		fetchMock.mockImplementation(() => Promise.resolve(new Response("OK", { status: 201 })))

		const response = await submitOcr({ doi: "10.1234/test" }, env)

		expect(response.status).toBe(201)
		expect(await response.text()).toBe("OK")
		expect(captureExceptionMock).not.toHaveBeenCalled()
		expect(fetchMock).toHaveBeenCalledOnce()
		const init = fetchMock.mock.calls[0][0]
		expect(init.method).toBe("POST")
		expect(init.body).toBeInstanceOf(FormData)
		expect(init.body.get("doi")).toBe("10.1234/test")
		expect(init.body.get("doi_hint")).toBeNull()
		expect(init.body.get("raw_key")).toBeNull()
	})

	it("forwards the raw key and doi hint to the Google function", async () => {
		fetchMock.mockImplementation(() => Promise.resolve(new Response("OK", { status: 201 })))

		const response = await submitOcr({ rawKey: "private/raw/abc.pdf", doiHint: "10.1234/test" }, env)

		expect(response.status).toBe(201)
		const init = fetchMock.mock.calls[0][0]
		expect(init.body.get("doi")).toBeNull()
		expect(init.body.get("doi_hint")).toBe("10.1234/test")
		expect(init.body.get("raw_key")).toBe("private/raw/abc.pdf")
	})

	it("reports upstream failures to Sentry and returns the upstream response", async () => {
		fetchMock.mockImplementation(() => Promise.resolve(new Response("Internal Server Error", { status: 500 })))

		const response = await submitOcr({ doi: "10.1234/test" }, env)

		expect(response.status).toBe(500)
		expect(await response.text()).toBe("Internal Server Error")
		expect(captureExceptionMock).toHaveBeenCalledOnce()
		const [error, options] = captureExceptionMock.mock.calls[0]
		expect(error).toBeInstanceOf(Error)
		expect(error.message).toContain("500")
		expect(error.message).toContain("Internal Server Error")
		expect(options.extra).toEqual({
			doi: "10.1234/test",
			doiHint: undefined,
			rawKey: undefined,
			status: 500,
		})
	})
})

describe("fetchOcr", () => {
	it("validates the doi before submitting", async () => {
		const submit = vi.fn()
		const missing = await fetchOcr(new Request("https://private.example.com/doi/"), env, submit)
		const invalid = await fetchOcr(new Request("https://private.example.com/doi/not-a-doi"), env, submit)
		expect(missing.status).toBe(400)
		expect(invalid.status).toBe(400)
		expect(submit).not.toHaveBeenCalled()
	})

	it("submits the doi", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))

		const response = await fetchOcr(
			new Request("https://private.example.com/doi/10.1234/test", { method: "POST" }),
			env,
			submit,
		)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledOnce()
		expect(submit).toHaveBeenCalledWith({ doi: "10.1234/test" })
	})

	it("reprocesses from the stored pdf when from_pdf=1 and redirects to the note", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))

		const response = await fetchOcr(
			new Request("https://private.example.com/doi/10.1234/test?from_pdf=1", { method: "POST" }),
			env,
			submit,
		)

		expect(response.status).toBe(303)
		expect(response.headers.get("Location")).toBe("https://private.example.com/doi/10.1234/test")
		expect(submit).toHaveBeenCalledWith({
			doi: "10.1234/test",
			doiHint: "10.1234/test",
			rawKey: "private/doi/10.1234/test.pdf",
		})
	})

	it("returns the upstream response on failed reprocessing", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("Internal Server Error", { status: 500 }))

		const response = await fetchOcr(
			new Request("https://private.example.com/doi/10.1234/test?from_pdf=1", { method: "POST" }),
			env,
			submit,
		)

		expect(response.status).toBe(500)
		expect(await response.text()).toBe("Internal Server Error")
	})
})
