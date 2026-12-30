import { mkdirSync } from "node:fs"
import { build } from "esbuild"

mkdirSync(".build", { recursive: true })
await build({
	entryPoints: ["src/index.ts"],
	bundle: true,
	format: "esm",
	platform: "neutral",
	target: "es2024",
	conditions: ["workerd", "import"],
	mainFields: ["module", "main"],
	external: ["node:*"],
	loader: { ".png": "binary" },
	outfile: ".build/index.js",
})
