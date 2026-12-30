import { describe, expect, it, vi } from "vitest"
import { createRouter } from "./router"

const env = {
	BUCKET: {
		async head() { return null },
		async put() {},
		async get() { return null },
		async list() { return { objects: [], truncated: false } },
		async delete() {},
	},
	GOOGLE_CREDENTIALS: "creds",
	GOOGLE_FUNCTION_URL_OCR: "https://example.com/ocr",
} as any

describe("router", () => {
	it("serves the manifest on the private subdomain", async () => {
		const response = await createRouter().fetch(new Request("https://private.example.com/manifest.webmanifest"), env)
		expect(response.status).toBe(200)
		const manifest = await response.json()
		expect(manifest.share_target.action).toBe("/share")
		expect(manifest.share_target.params.files).toEqual([{ name: "file", accept: "application/pdf" }])
	})

	it("does not serve the manifest on the public subdomain", async () => {
		const response = await createRouter().fetch(new Request("https://public.example.com/manifest.webmanifest"), env)
		expect(response.status).toBe(404)
	})

	it("serves the service worker on the private subdomain", async () => {
		const sw = await createRouter().fetch(new Request("https://private.example.com/sw.js"), env)
		expect(sw.status).toBe(200)
		expect(sw.headers.get("Content-Type")).toBe("application/javascript")
	})

	it.each([192, 512] as const)("serves the %i png icon on the private subdomain", async (size) => {
		const response = await createRouter().fetch(new Request(`https://private.example.com/icons/icon-${size}.png`), env)
		expect(response.status).toBe(200)
		expect(response.headers.get("Content-Type")).toBe("image/png")
		const bytes = new Uint8Array(await response.arrayBuffer())
		expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
	})

	it("does not serve local icons on the public subdomain", async () => {
		const response = await createRouter().fetch(new Request("https://public.example.com/icons/icon-512.png"), env)
		expect(response.status).toBe(404)
	})

	it("serves the install page on GET /share", async () => {
		const response = await createRouter().fetch(new Request("https://private.example.com/share"), env)
		expect(response.status).toBe(200)
		expect(await response.text()).toContain("Add to Home screen")
	})

	it("routes POST /share to the share handler", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))
		const body = new FormData()
		body.set("url", "https://doi.org/10.1234/paper")

		const response = await createRouter(submit).fetch(
			new Request("https://private.example.com/share", { method: "POST", body }),
			env,
		)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledOnce()
		expect(submit).toHaveBeenCalledWith({ doi: "10.1234/paper" })
	})

	it("routes a shared PDF file through the share handler", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))
		const body = new FormData()
		body.set("file", new File(["%PDF-1.4 test"], "chapter.pdf", { type: "application/pdf" }))

		const response = await createRouter(submit).fetch(
			new Request("https://private.example.com/share", { method: "POST", body }),
			env,
		)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledOnce()
		expect(submit.mock.calls[0][0].rawKey).toMatch(/^private\/raw\/[0-9a-f]{64}\.pdf$/)
	})

	it("routes POST /doi/<doi> to the submit helper", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))

		const response = await createRouter(submit).fetch(
			new Request("https://private.example.com/doi/10.1234/paper", { method: "POST" }),
			env,
		)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledOnce()
		expect(submit).toHaveBeenCalledWith({ doi: "10.1234/paper" })
	})

	it("routes reprocess requests through the submit helper and redirects", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))

		const response = await createRouter(submit).fetch(
			new Request("https://private.example.com/doi/10.1234/test?from_pdf=1", { method: "POST" }),
			env,
		)

		expect(response.status).toBe(303)
		expect(response.headers.get("Location")).toBe("https://private.example.com/doi/10.1234/test")
		expect(submit).toHaveBeenCalledWith({
			doi: "10.1234/test",
			doiHint: "10.1234/test",
			rawKey: "private/doi/10.1234/test.pdf",
		})
	})

	it("serves the directory on GET private root but not on POST", async () => {
		const get = await createRouter().fetch(new Request("https://private.example.com"), env)
		const post = await createRouter().fetch(new Request("https://private.example.com", { method: "POST" }), env)
		expect(get.status).toBe(200)
		expect(post.status).toBe(404)
	})

	it("does not route /share/confirm", async () => {
		const submit = vi.fn()
		const response = await createRouter(submit).fetch(
			new Request("https://private.example.com/share/confirm", { method: "POST" }),
			env,
		)
		expect(response.status).toBe(404)
		expect(submit).not.toHaveBeenCalled()
	})
})
