import { describe, expect, it, vi } from "vitest"
import { handleRequest } from "./router"

const env = {
	BUCKET: {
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
		const response = await handleRequest(new Request("https://private.example.com/manifest.webmanifest"), env)
		expect(response.status).toBe(200)
		const manifest = await response.json()
		expect(manifest.share_target.action).toBe("/share")
	})

	it("does not serve the manifest on the public subdomain", async () => {
		const response = await handleRequest(new Request("https://public.example.com/manifest.webmanifest"), env)
		expect(response.status).toBe(404)
	})

	it("serves the service worker and icons on the private subdomain", async () => {
		const sw = await handleRequest(new Request("https://private.example.com/sw.js"), env)
		expect(sw.status).toBe(200)
		expect(sw.headers.get("Content-Type")).toBe("application/javascript")

		const icon = await handleRequest(new Request("https://private.example.com/icons/icon-512.png"), env)
		expect(icon.status).toBe(200)
		expect(icon.headers.get("Content-Type")).toBe("image/png")
	})

	it("serves the install page on GET /share", async () => {
		const response = await handleRequest(new Request("https://private.example.com/share"), env)
		expect(response.status).toBe(200)
		expect(await response.text()).toContain("Add to Home screen")
	})

	it("routes POST /share to the share handler", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))
		const body = new FormData()
		body.set("url", "https://doi.org/10.1234/paper")

		const response = await handleRequest(
			new Request("https://private.example.com/share", { method: "POST", body }),
			env,
			submit,
		)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledOnce()
		expect(submit).toHaveBeenCalledWith("10.1234/paper")
	})

	it("routes POST /doi/<doi> to the submit helper", async () => {
		const submit = vi.fn().mockResolvedValue(new Response("OK", { status: 201 }))

		const response = await handleRequest(
			new Request("https://private.example.com/doi/10.1234/paper", { method: "POST" }),
			env,
			submit,
		)

		expect(response.status).toBe(201)
		expect(submit).toHaveBeenCalledOnce()
		expect(submit).toHaveBeenCalledWith("10.1234/paper")
	})

	it("does not route /share/confirm", async () => {
		const submit = vi.fn()
		const response = await handleRequest(
			new Request("https://private.example.com/share/confirm", { method: "POST" }),
			env,
			submit,
		)
		expect(response.status).toBe(404)
		expect(submit).not.toHaveBeenCalled()
	})
})
