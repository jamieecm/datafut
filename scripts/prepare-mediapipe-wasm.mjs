import { cpSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const source = resolve("node_modules/@mediapipe/tasks-vision/wasm");
const destination = resolve("public/mediapipe/wasm");
const files = [
  "vision_wasm_internal.js",
  "vision_wasm_internal.wasm",
  "vision_wasm_module_internal.js",
  "vision_wasm_module_internal.wasm",
];

mkdirSync(destination, { recursive: true });
for (const file of files) {
  cpSync(resolve(source, file), resolve(destination, file));
}

console.log(`Prepared ${files.length} local MediaPipe WASM assets.`);
