import { captureException } from "@sentry/cloudflare"
import { GoogleFunction } from "@okkema/worker/google"
import type { Environment } from "./environment"

export const DOI_PATTERN = /^\d{2}\./

export type Submit = (doi: string) => Promise<Response>

export async function submitOcr(doi: string, env: Environment): Promise<Response> {
	const body = new FormData()
	body.set("doi", doi)
	const google = GoogleFunction(env.GOOGLE_CREDENTIALS, env.GOOGLE_FUNCTION_URL_OCR)
	const response = await google.fetch({
		method: "POST",
		body: body as any,
	})
	const text = await response.text()
	if (!response.ok) {
		captureException(new Error(`OCR failed with status ${response.status}: ${text}`), {
			extra: { doi, status: response.status },
		})
	}
	return new Response(text, { status: response.status })
}

export async function fetchOcr(
	request: Request,
	env: Environment,
	submit: Submit = (doi) => submitOcr(doi, env),
): Promise<Response> {
	const url = new URL(request.url)
	const doi = url.pathname.replace("/doi/", "")
	if (!doi) return new Response("Missing doi", { status: 400 })
	if (!DOI_PATTERN.test(doi)) return new Response("Invalid doi", { status: 400 })
	return submit(doi)
}
