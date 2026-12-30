const MANIFEST = {
	name: "Notes",
	short_name: "Notes",
	start_url: "/share",
	scope: "/share",
	display: "standalone",
	background_color: "#000000",
	theme_color: "#000000",
	icons: [
		{ src: "https://private.notes.okkema.org/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
		{ src: "https://private.notes.okkema.org/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" },
	],
	share_target: {
		action: "/share",
		method: "POST",
		enctype: "multipart/form-data",
		params: {
			title: "title",
			text: "text",
			files: [{ name: "file", accept: "application/pdf" }],
		},
	},
}

const STYLES = "body{font-family:system-ui,sans-serif;margin:2rem auto;max-width:32rem;padding:0 1rem;line-height:1.5;color:#ffffff;background:#000000}"

function htmlPage(title: string, body: string): Response {
	return new Response(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#000000">
<title>${title}</title>
<link rel="manifest" href="/manifest.webmanifest">
<style>${STYLES}</style>
</head>
<body>
${body}
<script>if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js")</script>
</body>
</html>`, { headers: { "Content-Type": "text/html" } })
}

export function fetchManifest(): Response {
	return new Response(JSON.stringify(MANIFEST), {
		headers: { "Content-Type": "application/manifest+json" },
	})
}

export function fetchServiceWorker(): Response {
	return new Response('self.addEventListener("fetch", () => {})\n', {
		headers: { "Content-Type": "application/javascript", "Service-Worker-Allowed": "/" },
	})
}

export function fetchInstallPage(): Response {
	return htmlPage("Notes", `<h1>Notes</h1>
<p>Install this site from your browser menu ("Add to Home screen" / "Install app"), then share a DOI link or PDF file from any app using <strong>Notes</strong> in the share sheet. PDFs are downloaded automatically when possible.</p>`)
}
