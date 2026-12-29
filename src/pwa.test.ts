import { describe, expect, it } from "vitest"
import { fetchIcon } from "./icons"
import { fetchInstallPage, fetchManifest, fetchServiceWorker } from "./pwa"

describe("pwa", () => {
	it("serves a manifest with a text-only share target", async () => {
		const response = await fetchManifest()
		expect(response.headers.get("Content-Type")).toBe("application/manifest+json")
		const manifest = await response.json()
		expect(manifest.name).toBeTruthy()
		expect(manifest.display).toBe("standalone")
		expect(manifest.start_url).toBe("/share")
		expect(manifest.share_target).toEqual({
			action: "/share",
			method: "POST",
			enctype: "multipart/form-data",
			params: {
				title: "title",
				text: "text",
				url: "url",
			},
		})
		expect(manifest.icons).toHaveLength(2)
	})

	it("serves a service worker with a fetch listener", async () => {
		const response = await fetchServiceWorker()
		expect(response.headers.get("Content-Type")).toBe("application/javascript")
		expect(await response.text()).toContain('addEventListener("fetch"')
	})

	it("serves an install page wired to the manifest and service worker", async () => {
		const response = await fetchInstallPage()
		expect(response.headers.get("Content-Type")).toBe("text/html")
		const html = await response.text()
		expect(html).toContain('rel="manifest"')
		expect(html).toContain('href="/manifest.webmanifest"')
		expect(html).toContain('register("/sw.js")')
	})

	it("serves png icons", async () => {
		const response = await fetchIcon(192)
		expect(response.headers.get("Content-Type")).toBe("image/png")
		const bytes = new Uint8Array(await response.arrayBuffer())
		expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
	})
})
