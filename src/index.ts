import { SentryWorker } from "@okkema/worker/sentry"
import type { Environment } from "./environment"
import { handleRequest } from "./router"


export default SentryWorker<Environment>({
	// @ts-expect-error
	async fetch(request, env, ctx) {
		return handleRequest(request, env)
	},
})
