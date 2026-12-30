import { API, type AuthBindings, type AuthVariables } from "@okkema/worker/api"
import { fetchDirectory } from "./directory"
import type { Environment } from "./environment"
import { fetchIcon } from "./icons"
import { fetchNotebook } from "./notebook"
import { fetchOcr, submitOcr, type Submit } from "./ocr"
import { fetchInstallPage, fetchManifest, fetchServiceWorker } from "./pwa"
import { handleShare } from "./share"

type Bindings = Environment & AuthBindings

function parseRequest(request: Request) {
	const url = new URL(request.url)
	const parts = url.hostname.split(".")
	const subdomain = parts.shift() ?? ""
	const root = parts.join(".")
	const base = `${subdomain}${url.pathname.replace(/\/$/, "")}`
	return { pathname: url.pathname, subdomain, root, base }
}

export function createRouter(submit?: Submit) {
	const app = API<Bindings, AuthVariables>()
	const run = (c: { env: Bindings }) => submit ?? ((input) => submitOcr(input, c.env))

	app.get("/manifest.webmanifest", (c) => {
		return parseRequest(c.req.raw).subdomain === "private" ? fetchManifest() : c.notFound()
	})
	app.get("/sw.js", (c) => {
		return parseRequest(c.req.raw).subdomain === "private" ? fetchServiceWorker() : c.notFound()
	})
	app.get("/icons/icon-192.png", (c) => {
		return parseRequest(c.req.raw).subdomain === "private" ? fetchIcon(192) : c.notFound()
	})
	app.get("/icons/icon-512.png", (c) => {
		return parseRequest(c.req.raw).subdomain === "private" ? fetchIcon(512) : c.notFound()
	})
	app.get("/share", (c) => {
		return parseRequest(c.req.raw).subdomain === "private" ? fetchInstallPage() : c.notFound()
	})
	app.post("/share", (c) => {
		return parseRequest(c.req.raw).subdomain === "private"
			? handleShare(c.req.raw, c.env, run(c))
			: c.notFound()
	})
	app.post("/doi/*", (c) => {
		return parseRequest(c.req.raw).subdomain === "private"
			? fetchOcr(c.req.raw, c.env, run(c))
			: c.notFound()
	})
	app.get("*", (c) => {
		const { pathname, subdomain, root, base } = parseRequest(c.req.raw)
		if (subdomain === "private" && base === subdomain) return fetchDirectory(root, c.env)
		return fetchNotebook(base, pathname, c.env)
	})
	return app
}
