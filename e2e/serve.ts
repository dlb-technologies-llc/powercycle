Bun.serve({
	hostname: "127.0.0.1",
	port: Number(process.env.PORT ?? 4173),
	async fetch(req) {
		const path = decodeURIComponent(new URL(req.url).pathname);
		const file = Bun.file(`dist${path}`);
		return new Response(path !== "/" && (await file.exists()) ? file : Bun.file("dist/index.html"));
	},
});
