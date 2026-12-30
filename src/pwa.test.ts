import { describe, expect, it } from "vitest"
import { fetchInstallPage, fetchManifest, fetchServiceWorker } from "./pwa"

describe("pwa", () => {
	it("serves a manifest with private 192 and 512 icons, black colors, and a share target accepting PDF files", async () => {
		const response = await fetchManifest()
		expect(response.headers.get("Content-Type")).toBe("application/manifest+json")
		const manifest = await response.json()
		expect(manifest.name).toBeTruthy()
		expect(manifest.display).toBe("standalone")
		expect(manifest.start_url).toBe("/share")
		expect(manifest.scope).toBe("/share")
		expect(manifest.background_color).toBe("#000000")
		expect(manifest.theme_color).toBe("#000000")
		expect(manifest.icons).toEqual([
			{
				src: "https://private.notes.okkema.org/icons/icon-192.png",
				sizes: "192x192",
				type: "image/png",
				purpose: "any maskable",
			},
			{
				src: "https://private.notes.okkema.org/icons/icon-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "any maskable",
			},
		])
		expect(manifest.share_target).toEqual({
			action: "/share",
			method: "POST",
			enctype: "multipart/form-data",
			params: {
				title: "title",
				text: "text",
				files: [{ name: "file", accept: "application/pdf" }],
			},
		})
	})

	it("serves a service worker with a fetch listener", async () => {
		const response = await fetchServiceWorker()
		expect(response.headers.get("Content-Type")).toBe("application/javascript")
		expect(await response.text()).toContain('addEventListener("fetch"')
	})

	it("serves an install page with white text on black wired to the manifest and service worker", async () => {
		const response = await fetchInstallPage()
		expect(response.headers.get("Content-Type")).toBe("text/html")
		const html = await response.text()
		expect(html).toContain('rel="manifest"')
		expect(html).toContain('href="/manifest.webmanifest"')
		expect(html).toContain('register("/sw.js")')
		expect(html).toContain('name="theme-color" content="#000000"')
		expect(html).toContain("color:#ffffff")
		expect(html).toContain("background:#000000")
	})
})
