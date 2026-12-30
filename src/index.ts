import { SentryWorker } from "@okkema/worker/sentry"
import type { Environment } from "./environment"
import { createRouter } from "./router"

const app = createRouter()

export default SentryWorker<Environment>({
	// @ts-expect-error
	fetch: app.fetch as any,
})
