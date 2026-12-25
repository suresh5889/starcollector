import { copyFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const sourceHtml = "dev.html";

// GitHub Pages serves the repo root, so index.html is the built game.
// Vite still develops from dev.html and writes the portable dist/index.html.
function pagesRoot(): Plugin {
	return {
		name: "pages-root",
		enforce: "post",
		configureServer(server) {
			server.middlewares.use((req, _res, next) => {
				const path = req.url?.split("?")[0];
				if (path === "/" || path === "/index.html") {
					req.url = req.url?.replace(path, `/${sourceHtml}`);
				}
				next();
			});
		},
		generateBundle(_options, bundle) {
			const html = bundle[sourceHtml];
			if (html) html.fileName = "index.html";
		},
		closeBundle() {
			copyFileSync("dist/index.html", "index.html");
		},
	};
}

// The build is a self-contained document, including art and local fonts.
export default defineConfig({
	plugins: [viteSingleFile(), pagesRoot()],
	build: {
		reportCompressedSize: false,
		rollupOptions: {
			input: resolve(sourceHtml),
		},
	},
});
