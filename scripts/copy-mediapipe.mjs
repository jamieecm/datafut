import { copyFile, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const destination = new URL("../public/mediapipe/", import.meta.url);
const files = [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_module_internal.js",
  "vision_wasm_module_internal.wasm",
];

await mkdir(destination, { recursive: true });
await Promise.all(files.map((file) =>
  copyFile(require.resolve(`@mediapipe/tasks-vision/${file}`), new URL(file, destination))
));
