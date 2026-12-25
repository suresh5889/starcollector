import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// The build is a self-contained document, including art and local fonts.
export default defineConfig({
	plugins: [viteSingleFile()],
	build: { reportCompressedSize: false },
});
