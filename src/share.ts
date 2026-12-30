import { DOI_PATTERN, submitOcr, type Submit } from "./ocr"
import type { Environment } from "./environment"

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

async function sha256(bytes: ArrayBuffer): Promise<string> {
	const digest = await crypto.subtle.digest("SHA-256", bytes)
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

export async function handleShare(
	request: Request,
	env: Environment,
	submit: Submit = (input) => submitOcr(input, env),
): Promise<Response> {
	const body = await request.formData()
	const hint = findDoi(
		String(body.get("text") ?? ""),
		String(body.get("url") ?? ""),
		String(body.get("title") ?? ""),
	)
	const file = body.get("file")
	if (file instanceof File && (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"))) {
		const bytes = await file.arrayBuffer()
		const rawKey = `private/raw/${await sha256(bytes)}.pdf`
		if (!(await env.BUCKET.head(rawKey))) {
			await env.BUCKET.put(rawKey, bytes, {
				httpMetadata: { contentType: "application/pdf" },
			})
		}
		return submit({ rawKey, doiHint: hint ?? undefined })
	}
	if (!hint) return new Response("No DOI found in the shared link", { status: 400 })
	return submit({ doi: hint })
}
