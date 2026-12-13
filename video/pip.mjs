// Run the shipped SVG components offline. Only the rig's two pure modules are
// compiled here. CSS motion is replaced by a frame clock and the voice envelope.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { loadImage } from "@napi-rs/canvas";

const require = createRequire(import.meta.url);
const web = createRequire(new URL("../src/web/package.json", import.meta.url));
const ts = web("typescript");
const { createElement } = web("react");
const { renderToStaticMarkup } = web("react-dom/server");

function compile(name) {
  const source = readFileSync(new URL("../src/web/src/features/pip/" + name, import.meta.url), "utf8")
    .replace('import styles from "./avatar.module.css";', 'const styles = {};')
    .replace('from "./pipRig"', 'from "./pipRig.cjs"');
  const { outputText } = ts.transpileModule(source, {
    fileName: name,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  });
  const file = "./work/" + name.split(".")[0] + ".cjs";
  writeFileSync(new URL(file, import.meta.url),
    outputText.replace('"react"', JSON.stringify(web.resolve("react")))
      .replace('"react/jsx-runtime"', JSON.stringify(web.resolve("react/jsx-runtime"))));
  return require(file);
}
const { gesture, rest } = compile("pipRig.ts");
const { default: PipArt } = compile("PipArt.tsx");
const poses = new Map();

export async function pencil(time, speech, action) {
  // Use finite poses so long renders need only a small set of rasterized sprites.
  const f = Math.min(48, Math.floor(time * 24));
  const blink = Math.abs((time % 3.5) - 2.65) < 0.075;
  const key = [action, f, blink, speech].join(".");
  if (!poses.has(key)) {
    const pose = action === "rest" ? { ...rest } :
      gesture(f / 48, action === "point" ? { x: 510, y: 155 } : undefined);
    if (action === "wave") pose.lift *= 1 + 0.13 * Math.sin(f * 0.36);
    if (blink) pose.blink = 1;
    const svg = renderToStaticMarkup(createElement(PipArt, { pose, state: "talking", reduced: true }))
      .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="680" height="680" ')
      .replace('data-part="mouth"', 'data-part="mouth" transform="scale(1 ' + (0.38 + 0.22 * speech) + ')"');
    if (poses.size > 90) poses.clear();
    poses.set(key, await loadImage(Buffer.from(svg)));
  }
  return poses.get(key);
}
