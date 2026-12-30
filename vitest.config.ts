import { readFileSync } from "node:fs"
import { defineWorkersConfig } from "@cloudflare/vitest-pool-workers/config"

function pngBinary() {
  return {
    name: "png-binary",
    enforce: "pre" as const,
    load(id: string) {
      if (!id.endsWith(".png")) return
      const bytes = Array.from(readFileSync(id))
      return `export default new Uint8Array(${JSON.stringify(bytes)})`
    },
  }
}

export default defineWorkersConfig({
  plugins: [pngBinary()],
  test: {
    poolOptions: {
      workers: {
        wrangler: { configPath: "./wrangler.toml" },
      },
    },
  },
})
