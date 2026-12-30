import { fetchDirectory } from "./directory"
import type { Environment } from "./environment"
import { fetchIcon } from "./icons"
import { fetchNotebook } from "./notebook"
import { fetchOcr, submitOcr, type Submit } from "./ocr"
import { fetchInstallPage, fetchManifest, fetchServiceWorker } from "./pwa"
import { handleShare } from "./share"

export async function handleRequest(
	request: Request,
	env: Environment,
	submit: Submit = (doi) => submitOcr(doi, env),
): Promise<Response> {
	const url = new URL(request.url)
	const { pathname, hostname } = url
	const parts = hostname.split(".")
	const subdomain = parts.shift()
	const root = parts.join(".")
	const base = `${subdomain}${pathname.replace(/\/$/, "")}` // remove trailing slash
	if (subdomain === "public") {
		if (pathname === "/icons/icon-192.png") return fetchIcon(192)
		if (pathname === "/icons/icon-512.png") return fetchIcon(512)
	}
	if (subdomain === "private") {
		if (request.method === "POST" && pathname.startsWith("/doi/"))
			return fetchOcr(request, env, submit)
		if (pathname === "/manifest.webmanifest") return fetchManifest()
		if (pathname === "/sw.js") return fetchServiceWorker()
		if (pathname === "/share") {
			if (request.method === "POST") return handleShare(request, submit)
			if (request.method === "GET") return fetchInstallPage()
		}
		if (base === subdomain && request.method === "GET") return fetchDirectory(root, env)
	}
	return fetchNotebook(base, pathname, env)
}
