import icon192 from "./icons/icon-192.png"
import icon512 from "./icons/icon-512.png"

const ICONS: Record<192 | 512, Uint8Array> = {
	192: icon192,
	512: icon512,
}

export function fetchIcon(size: 192 | 512): Response {
	return new Response(ICONS[size], {
		headers: {
			"Content-Type": "image/png",
			"Access-Control-Allow-Origin": "*",
			"Cache-Control": "public, max-age=31536000, immutable",
		},
	})
}
