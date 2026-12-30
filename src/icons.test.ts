import { describe, expect, it } from "vitest"
import { fetchIcon } from "./icons"

describe("icons", () => {
	it.each([192, 512] as const)("serves a %ix%i png icon", async (size) => {
		const response = await fetchIcon(size)
		expect(response.headers.get("Content-Type")).toBe("image/png")
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*")
		const bytes = new Uint8Array(await response.arrayBuffer())
		expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
		const view = new DataView(bytes.buffer)
		expect(view.getUint32(16)).toBe(size)
		expect(view.getUint32(20)).toBe(size)
	})
})
