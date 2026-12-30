import { captureException } from "@sentry/cloudflare"
import { GoogleFunction } from "@okkema/worker/google"
import type { Environment } from "./environment"

export const DOI_PATTERN = /^\d{2}\./

export type SubmitInput = {
	doi?: string
	doiHint?: string
	rawKey?: string
}

export type Submit = (input: SubmitInput) => Promise<Response>

export async function submitOcr(input: SubmitInput, env: Environment): Promise<Response> {
	const body = new FormData()
	if (input.doi) body.set("doi", input.doi)
	if (input.doiHint) body.set("doi_hint", input.doiHint)
	if (input.rawKey) body.set("raw_key", input.rawKey)
	const google = GoogleFunction(env.GOOGLE_CREDENTIALS, env.GOOGLE_FUNCTION_URL_OCR)
	const response = await google.fetch({
		method: "POST",
		body: body as any,
	})
	const text = await response.text()
	if (!response.ok) {
		captureException(new Error(`OCR failed with status ${response.status}: ${text}`), {
			extra: { doi: input.doi, doiHint: input.doiHint, rawKey: input.rawKey, status: response.status },
		})
	}
	return new Response(text, { status: response.status })
}

export async function fetchOcr(
	request: Request,
	env: Environment,
	submit: Submit = (input) => submitOcr(input, env),
): Promise<Response> {
	const url = new URL(request.url)
	const doi = url.pathname.replace("/doi/", "")
	if (!doi) return new Response("Missing doi", { status: 400 })
	if (!DOI_PATTERN.test(doi)) return new Response("Invalid doi", { status: 400 })
	return submit({ doi })
}
