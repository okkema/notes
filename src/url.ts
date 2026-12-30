export function privateOrigin(origin: string): string {
	const url = new URL(origin)
	const parts = url.hostname.split(".")
	parts[0] = "private"
	url.hostname = parts.join(".")
	return url.origin
}

export function encodeDoi(doi: string): string {
	return doi.split("/").map(encodeURIComponent).join("/")
}

export function decodeDoi(doi: string): string {
	try {
		return decodeURIComponent(doi)
	} catch {
		return doi
	}
}
