import { DOI_PATTERN, type Submit } from "./ocr"

const DOI_RE = /10\.\d{4,9}(?:\/|%2F)[^\s"'<>#?]+/i

export function findDoi(...values: (string | null | undefined)[]): string | null {
	for (const value of values) {
		if (!value) continue
		const match = value.match(DOI_RE)
		if (!match) continue
		let doi: string
		try {
			doi = decodeURIComponent(match[0])
		} catch {
			continue
		}
		doi = doi.replace(/[.,;]+$/, "")
		if (DOI_PATTERN.test(doi)) return doi
	}
	return null
}

export async function handleShare(request: Request, submit: Submit): Promise<Response> {
	const body = await request.formData()
	const doi = findDoi(
		String(body.get("text") ?? ""),
		String(body.get("url") ?? ""),
		String(body.get("title") ?? ""),
	)
	if (!doi) return new Response("No DOI found in the shared link", { status: 400 })
	return submit(doi)
}
